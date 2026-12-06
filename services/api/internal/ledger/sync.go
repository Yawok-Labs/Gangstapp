package ledger

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
)

// Source lists an account's transactions after a consensus timestamp, oldest first.
type Source interface {
	TransactionsAfter(ctx context.Context, account, after string, maxTx int) ([]hedera.Transaction, error)
}

// Query selects entries, newest first.
type Query struct {
	Limit int
	// Before is a cursor from Entry.Cursor: entries strictly after it in
	// newest-first order ("" = start from the newest).
	Before string
}

// Cursor identifies an entry's position in newest-first order: "<consensus timestamp>/<leg>".
// The leg matters because one transaction can have a flow and a fee entry.
func (e Entry) Cursor() string {
	return e.ConsensusTimestamp + "/" + string(e.Leg)
}

// Store persists entries and how far each agent's account has been read.
type Store interface {
	// Cursor is the consensus timestamp of the last transaction read ("" = none).
	Cursor(ctx context.Context, network, agent string) (string, error)
	// Append stores entries and moves the cursor in one atomic step.
	// Entries already stored are ignored, so a replay is harmless.
	Append(ctx context.Context, network, agent string, entries []Entry, cursor string) error
	Entries(ctx context.Context, network, agent string, q Query) ([]Entry, error)
	Aggregates(ctx context.Context, network, agent string) ([]Aggregate, error)
}

// SyncState says how fresh an agent's ledger is.
type SyncState struct {
	// LastConsensusAt is the consensus time of the newest transaction read.
	LastConsensusAt time.Time
	// SyncedAt is when the ledger last read the Mirror Node.
	SyncedAt time.Time
}

// Syncer reads new transactions of the tracked agents and records them.
type Syncer struct {
	Store  Store
	Source Source
	Policy Policy
	Agents []string
	Logger *slog.Logger
	// MaxPerSync bounds one Mirror Node read per agent (default 5000).
	MaxPerSync int
	// BatchSize is how many transactions are stored per database transaction (default 100).
	BatchSize int
}

// SyncOnce brings every tracked agent up to date. It keeps going after an
// agent fails and returns all errors joined.
func (s *Syncer) SyncOnce(ctx context.Context) error {
	var errs []error
	for _, agent := range s.Agents {
		n, err := s.syncAgent(ctx, agent)
		if err != nil {
			errs = append(errs, fmt.Errorf("agent %s: %w", agent, err))
			continue
		}
		if n > 0 {
			s.Logger.InfoContext(ctx, "ledger synced", slog.String("agent", agent), slog.Int("transactions", n))
		}
	}
	return errors.Join(errs...)
}

func (s *Syncer) syncAgent(ctx context.Context, agent string) (int, error) {
	maxTx := s.MaxPerSync
	if maxTx <= 0 {
		maxTx = 5000
	}
	batch := s.BatchSize
	if batch <= 0 {
		batch = 100
	}

	cursor, err := s.Store.Cursor(ctx, s.Policy.Network, agent)
	if err != nil {
		return 0, err
	}
	txs, err := s.Source.TransactionsAfter(ctx, agent, cursor, maxTx)
	if err != nil {
		return 0, err
	}
	for start := 0; start < len(txs); start += batch {
		end := min(start+batch, len(txs))
		var entries []Entry
		for _, tx := range txs[start:end] {
			entries = append(entries, Classify(agent, tx, s.Policy)...)
		}
		if err := s.Store.Append(ctx, s.Policy.Network, agent, entries, txs[end-1].ConsensusTimestamp); err != nil {
			return start, err
		}
	}
	return len(txs), nil
}

// Run syncs now and then every interval until ctx is cancelled. Failures are
// logged and retried on the next tick: the Mirror Node is eventually consistent.
func (s *Syncer) Run(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		if err := s.SyncOnce(ctx); err != nil && ctx.Err() == nil {
			s.Logger.ErrorContext(ctx, "ledger sync failed", slog.String("error", err.Error()))
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
