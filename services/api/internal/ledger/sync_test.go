package ledger_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"sort"
	"sync"
	"testing"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
)

// memoryStore mimics the Postgres store: idempotent by (agent, timestamp, leg).
type memoryStore struct {
	mu      sync.Mutex
	cursors map[string]string
	entries map[string]ledger.Entry
	failOn  int // fail the Nth Append (1-based), 0 = never
	appends int
}

func newMemoryStore() *memoryStore {
	return &memoryStore{cursors: map[string]string{}, entries: map[string]ledger.Entry{}}
}

func (m *memoryStore) Cursor(_ context.Context, _, a string) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.cursors[a], nil
}

func (m *memoryStore) Append(_ context.Context, _, a string, es []ledger.Entry, cursor string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.appends++
	if m.failOn == m.appends {
		return errors.New("database down")
	}
	for _, e := range es {
		m.entries[a+e.ConsensusTimestamp+string(e.Leg)] = e
	}
	m.cursors[a] = cursor
	return nil
}

func (m *memoryStore) Entries(context.Context, string, string, ledger.Query) ([]ledger.Entry, error) {
	return nil, nil
}

func (m *memoryStore) Aggregates(context.Context, string, string) ([]ledger.Aggregate, error) {
	return nil, nil
}

type fakeSource struct {
	txs   []hedera.Transaction
	calls []string
	err   error
}

func (f *fakeSource) TransactionsAfter(_ context.Context, account, after string, _ int) ([]hedera.Transaction, error) {
	f.calls = append(f.calls, account+"@"+after)
	if f.err != nil {
		return nil, f.err
	}
	var out []hedera.Transaction
	for _, tx := range f.txs {
		if after == "" || hedera.CompareTimestamps(tx.ConsensusTimestamp, after) > 0 {
			out = append(out, tx)
		}
	}
	return out, nil
}

func sortedFixtures(t *testing.T) []hedera.Transaction {
	t.Helper()
	var txs []hedera.Transaction
	for _, tx := range fixtures(t) {
		txs = append(txs, tx)
	}
	sort.Slice(txs, func(i, j int) bool {
		return hedera.CompareTimestamps(txs[i].ConsensusTimestamp, txs[j].ConsensusTimestamp) < 0
	})
	return txs
}

func newSyncer(store ledger.Store, source ledger.Source) *ledger.Syncer {
	return &ledger.Syncer{
		Store: store, Source: source, Policy: policy, Agents: []string{agent},
		Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), BatchSize: 3,
	}
}

func TestSyncRecordsEveryTransactionOnceAndResumesFromTheCursor(t *testing.T) {
	t.Parallel()
	txs := sortedFixtures(t)
	store, source := newMemoryStore(), &fakeSource{txs: txs}
	s := newSyncer(store, source)

	if err := s.SyncOnce(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got, want := len(store.entries), len(txs); got != want {
		t.Fatalf("entries = %d, want %d (one per fixture)", got, want)
	}
	last := txs[len(txs)-1].ConsensusTimestamp
	if store.cursors[agent] != last {
		t.Fatalf("cursor = %q, want %q", store.cursors[agent], last)
	}

	// Second run asks only for newer transactions and adds nothing.
	if err := s.SyncOnce(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := source.calls[len(source.calls)-1]; got != agent+"@"+last {
		t.Fatalf("second call = %q", got)
	}
	if len(store.entries) != len(txs) {
		t.Fatal("a second sync must not duplicate entries")
	}
}

func TestSyncKeepsProgressWhenABatchFails(t *testing.T) {
	t.Parallel()
	txs := sortedFixtures(t)
	store := newMemoryStore()
	store.failOn = 2
	s := newSyncer(store, &fakeSource{txs: txs})

	if err := s.SyncOnce(context.Background()); err == nil {
		t.Fatal("expected the failing batch to be reported")
	}
	if want := txs[2].ConsensusTimestamp; store.cursors[agent] != want {
		t.Fatalf("cursor = %q, want first batch end %q", store.cursors[agent], want)
	}
	if err := s.SyncOnce(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(store.entries) != len(txs) {
		t.Fatalf("after retry entries = %d, want %d", len(store.entries), len(txs))
	}
}

func TestSyncReportsSourceErrorsAndRunStopsOnCancel(t *testing.T) {
	t.Parallel()
	s := newSyncer(newMemoryStore(), &fakeSource{err: errors.New("mirror down")})
	if err := s.SyncOnce(context.Background()); err == nil {
		t.Fatal("expected mirror error")
	}

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		s.Run(ctx, time.Hour)
		close(done)
	}()
	cancel()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("Run did not stop after cancel")
	}
}
