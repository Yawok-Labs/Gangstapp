package postgres

import (
	"context"
	"errors"
	"fmt"
	"math"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
)

// LedgerStore implements ledger.Store on Postgres.
type LedgerStore struct {
	pool *pgxpool.Pool
}

var _ ledger.Store = (*LedgerStore)(nil)

// NewLedgerStore returns a store backed by pool.
func NewLedgerStore(pool *pgxpool.Pool) *LedgerStore {
	return &LedgerStore{pool: pool}
}

// Cursor returns the last consensus timestamp read for the agent ("" = none).
func (s *LedgerStore) Cursor(ctx context.Context, network, agent string) (string, error) {
	var cursor string
	err := s.pool.QueryRow(ctx,
		"SELECT last_consensus_timestamp FROM ledger_sync WHERE network = $1 AND agent_account = $2",
		network, agent).Scan(&cursor)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("ledger cursor: %w", err)
	}
	return cursor, nil
}

// Append inserts entries (existing ones are skipped) and moves the cursor
// forward, atomically. The cursor never moves backwards.
func (s *LedgerStore) Append(ctx context.Context, network, agent string, entries []ledger.Entry, cursor string) error {
	cursorAt, err := hedera.ParseTimestamp(cursor)
	if err != nil {
		return fmt.Errorf("ledger append: %w", err)
	}
	cursorNs := cursorAt.UnixNano()
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		batch := &pgx.Batch{}
		for _, e := range entries {
			if e.Network != network || e.Agent != agent {
				return fmt.Errorf("entry %s belongs to %s/%s", e.TransactionID, e.Network, e.Agent)
			}
			batch.Queue(`INSERT INTO ledger_entries (
					network, agent_account, transaction_id, consensus_timestamp, consensus_ns, consensus_at, leg,
					kind, category, asset, amount_tinybar, counterparty, counterparty_is_team,
					eligible_revenue, tx_name, tx_result, memo)
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
				ON CONFLICT ON CONSTRAINT ledger_entries_unique_leg DO NOTHING`,
				e.Network, e.Agent, e.TransactionID, e.ConsensusTimestamp, e.ConsensusAt.UnixNano(), e.ConsensusAt, string(e.Leg),
				string(e.Kind), string(e.Category), e.Asset, e.Amount, e.Counterparty, e.CounterpartyIsTeam,
				e.EligibleRevenue, e.TxName, e.TxResult, e.Memo)
		}
		batch.Queue(`INSERT INTO ledger_sync
				(network, agent_account, last_consensus_timestamp, last_consensus_ns, last_consensus_at, synced_at)
			VALUES ($1, $2, $3, $4, $5, now())
			ON CONFLICT (network, agent_account) DO UPDATE SET
				last_consensus_timestamp = EXCLUDED.last_consensus_timestamp,
				last_consensus_ns = EXCLUDED.last_consensus_ns,
				last_consensus_at = EXCLUDED.last_consensus_at,
				synced_at = now()
			WHERE ledger_sync.last_consensus_ns <= EXCLUDED.last_consensus_ns`,
			network, agent, cursor, cursorNs, cursorAt)
		return tx.SendBatch(ctx, batch).Close()
	})
	if err != nil {
		return fmt.Errorf("ledger append: %w", err)
	}
	return nil
}

// Entries returns entries newest first.
func (s *LedgerStore) Entries(ctx context.Context, network, agent string, q ledger.Query) ([]ledger.Entry, error) {
	limit := q.Limit
	if limit <= 0 || limit > 500 {
		limit = 100
	}
	// Row comparison (ns, leg) < (cursor ns, cursor leg) pages without
	// splitting or repeating the two legs of one transaction.
	beforeNs, beforeLeg := int64(math.MaxInt64), "~" // "~" sorts after every leg
	if q.Before != "" {
		ts, leg, _ := strings.Cut(q.Before, "/")
		ns, err := hedera.TimestampNanos(ts)
		if err != nil {
			return nil, fmt.Errorf("ledger entries: %w", err)
		}
		if leg != "" && leg != string(ledger.LegFlow) && leg != string(ledger.LegFee) {
			return nil, fmt.Errorf("ledger entries: invalid cursor leg %q", leg)
		}
		// A bare timestamp keeps leg "": it sorts before every leg, so the
		// whole transaction at that timestamp is excluded.
		beforeNs, beforeLeg = ns, leg
	}
	rows, err := s.pool.Query(ctx, paidCounterparties+`
		SELECT network, agent_account, transaction_id, consensus_timestamp, consensus_at, leg, kind,
		       category, asset, amount_tinybar, counterparty, counterparty_is_team, eligible_revenue,
		       tx_name, tx_result, memo, `+roundTrip+`
		FROM ledger_entries
		WHERE network = $1 AND agent_account = $2 AND (consensus_ns, leg) < ($3, $4)
		ORDER BY consensus_ns DESC, leg DESC
		LIMIT $5`, network, agent, beforeNs, beforeLeg, limit)
	if err != nil {
		return nil, fmt.Errorf("ledger entries: %w", err)
	}
	entries, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ledger.Entry, error) {
		var e ledger.Entry
		var leg, kind, category string
		err := row.Scan(&e.Network, &e.Agent, &e.TransactionID, &e.ConsensusTimestamp, &e.ConsensusAt, &leg, &kind,
			&category, &e.Asset, &e.Amount, &e.Counterparty, &e.CounterpartyIsTeam, &e.EligibleRevenue,
			&e.TxName, &e.TxResult, &e.Memo, &e.RoundTrip)
		e.Leg, e.Kind, e.Category = ledger.Leg(leg), ledger.Kind(kind), ledger.Category(category)
		e.ConsensusAt = e.ConsensusAt.UTC()
		return e, err
	})
	if err != nil {
		return nil, fmt.Errorf("ledger entries: %w", err)
	}
	return entries, nil
}

// paidCounterparties lists the accounts the agent paid for something (expense
// transfers; refunds and team withdrawals don't count). Uses $1 network, $2 agent.
const paidCounterparties = `
		WITH paid AS (
			SELECT DISTINCT counterparty FROM ledger_entries
			WHERE network = $1 AND agent_account = $2 AND leg = 'flow' AND kind = 'expense'
			  AND counterparty <> ''
		)`

// roundTrip: eligible revenue from an account the agent also paid.
const roundTrip = `(kind = 'revenue' AND eligible_revenue AND counterparty IN (SELECT counterparty FROM paid))`

// Aggregates sums entries per kind, category, eligibility and round trip.
func (s *LedgerStore) Aggregates(ctx context.Context, network, agent string) ([]ledger.Aggregate, error) {
	rows, err := s.pool.Query(ctx, paidCounterparties+`
		SELECT kind, category, eligible_revenue, `+roundTrip+` AS round_trip,
		       sum(amount_tinybar)::bigint, count(*)
		FROM ledger_entries
		WHERE network = $1 AND agent_account = $2
		GROUP BY kind, category, eligible_revenue, round_trip
		ORDER BY kind, category, eligible_revenue, round_trip`, network, agent)
	if err != nil {
		return nil, fmt.Errorf("ledger aggregates: %w", err)
	}
	aggs, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ledger.Aggregate, error) {
		var a ledger.Aggregate
		var kind, category string
		err := row.Scan(&kind, &category, &a.EligibleRevenue, &a.RoundTrip, &a.Amount, &a.Count)
		a.Kind, a.Category = ledger.Kind(kind), ledger.Category(category)
		return a, err
	})
	if err != nil {
		return nil, fmt.Errorf("ledger aggregates: %w", err)
	}
	return aggs, nil
}

// SyncedThrough is the consensus time of the newest transaction read, nil before the first sync.
func (s *LedgerStore) SyncedThrough(ctx context.Context, network, agent string) (*ledger.SyncState, error) {
	var st ledger.SyncState
	err := s.pool.QueryRow(ctx,
		"SELECT last_consensus_at, synced_at FROM ledger_sync WHERE network = $1 AND agent_account = $2",
		network, agent).Scan(&st.LastConsensusAt, &st.SyncedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("ledger sync state: %w", err)
	}
	st.LastConsensusAt, st.SyncedAt = st.LastConsensusAt.UTC(), st.SyncedAt.UTC()
	return &st, nil
}
