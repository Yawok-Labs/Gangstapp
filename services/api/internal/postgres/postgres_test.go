package postgres_test

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/postgres"
)

// testPool gives each test its own empty schema in the database named by
// TEST_DATABASE_URL (CI starts a Postgres service; locally: docker compose up -d postgres).
func testPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	admin, err := postgres.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	// Random, not time-based: parallel tests asking for the clock at the same
	// instant got the same name and CREATE SCHEMA failed in CI.
	suffix := make([]byte, 8)
	if _, err := rand.Read(suffix); err != nil {
		t.Fatal(err)
	}
	schema := "test_" + hex.EncodeToString(suffix)
	if _, err := admin.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		t.Fatal(err)
	}
	cfg.ConnConfig.RuntimeParams["search_path"] = schema
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		pool.Close()
		_, _ = admin.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE")
		admin.Close()
	})
	return pool
}

func TestMigrateIsIdempotent(t *testing.T) {
	t.Parallel()
	pool := testPool(t)
	ctx := context.Background()

	applied, err := postgres.Migrate(ctx, pool)
	if err != nil {
		t.Fatal(err)
	}
	if len(applied) == 0 || applied[0] != "0001_ledger.sql" {
		t.Fatalf("applied = %v", applied)
	}
	again, err := postgres.Migrate(ctx, pool)
	if err != nil || len(again) != 0 {
		t.Fatalf("second run applied %v, err %v", again, err)
	}
}

const agent = "0.0.11750901"

func entry(ts string, leg ledger.Leg, kind ledger.Kind, category ledger.Category, amount int64, eligible bool) ledger.Entry {
	at, err := hedera.ParseTimestamp(ts)
	if err != nil {
		panic(err)
	}
	return ledger.Entry{
		Network: hedera.Testnet, Agent: agent, TransactionID: "0.0.9185802-" + ts, ConsensusTimestamp: ts,
		ConsensusAt: at, Leg: leg, Kind: kind, Category: category, Asset: ledger.AssetHBAR, Amount: amount,
		Counterparty: "0.0.5555555", EligibleRevenue: eligible, TxName: "CRYPTOTRANSFER", TxResult: "SUCCESS",
	}
}

func TestLedgerStore(t *testing.T) {
	t.Parallel()
	pool := testPool(t)
	ctx := context.Background()
	if _, err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	store := postgres.NewLedgerStore(pool)

	if c, err := store.Cursor(ctx, hedera.Testnet, agent); err != nil || c != "" {
		t.Fatalf("empty cursor = %q, %v", c, err)
	}
	if st, err := store.SyncedThrough(ctx, hedera.Testnet, agent); err != nil || st != nil {
		t.Fatalf("empty sync state = %v, %v", st, err)
	}

	// Two transactions in the same microsecond: only nanoseconds tell them apart.
	first := []ledger.Entry{
		entry("1796527038.000000001", ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 100_000_000, true),
		entry("1796527038.000000002", ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeDelivery, 1_948_316, false),
	}
	if err := store.Append(ctx, hedera.Testnet, agent, first, "1796527038.000000002"); err != nil {
		t.Fatal(err)
	}
	// Replaying the same batch changes nothing.
	if err := store.Append(ctx, hedera.Testnet, agent, first, "1796527038.000000002"); err != nil {
		t.Fatal(err)
	}
	second := []ledger.Entry{
		entry("1796527054.000000000", ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 10_000_000, false),
	}
	if err := store.Append(ctx, hedera.Testnet, agent, second, "1796527054.000000000"); err != nil {
		t.Fatal(err)
	}
	// An older cursor never moves the sync position backwards.
	if err := store.Append(ctx, hedera.Testnet, agent, nil, "1796527000.000000000"); err != nil {
		t.Fatal(err)
	}
	if c, _ := store.Cursor(ctx, hedera.Testnet, agent); c != "1796527054.000000000" {
		t.Fatalf("cursor = %q", c)
	}

	all, err := store.Entries(ctx, hedera.Testnet, agent, ledger.Query{})
	if err != nil {
		t.Fatal(err)
	}
	if len(all) != 3 || all[0].ConsensusTimestamp != "1796527054.000000000" ||
		all[1].ConsensusTimestamp != "1796527038.000000002" {
		t.Fatalf("entries newest first = %+v", all)
	}
	if got := all[2]; got.Kind != ledger.KindRevenue || !got.EligibleRevenue || got.Amount != 100_000_000 ||
		got.Counterparty != "0.0.5555555" || !got.ConsensusAt.Equal(first[0].ConsensusAt.Truncate(time.Microsecond)) {
		t.Fatalf("round trip = %+v", got)
	}

	page, err := store.Entries(ctx, hedera.Testnet, agent, ledger.Query{Limit: 1, Before: "1796527038.000000002"})
	if err != nil || len(page) != 1 || page[0].ConsensusTimestamp != "1796527038.000000001" {
		t.Fatalf("page before = %+v, %v", page, err)
	}

	// Paging one entry at a time through a transaction with two legs returns each leg once.
	both := []ledger.Entry{
		entry("1796527100.000000000", ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeOperations, 400_000, false),
		entry("1796527100.000000000", ledger.LegFlow, ledger.KindRefund, ledger.CategoryBuyerRefund, 100_000_000, false),
	}
	if err := store.Append(ctx, hedera.Testnet, agent, both, "1796527100.000000000"); err != nil {
		t.Fatal(err)
	}
	var seen []string
	cursor := ""
	for range 10 {
		p, err := store.Entries(ctx, hedera.Testnet, agent, ledger.Query{Limit: 1, Before: cursor})
		if err != nil {
			t.Fatal(err)
		}
		if len(p) == 0 {
			break
		}
		seen = append(seen, p[0].Cursor())
		cursor = p[0].Cursor()
	}
	want := "1796527100.000000000/flow 1796527100.000000000/fee 1796527054.000000000/flow " +
		"1796527038.000000002/fee 1796527038.000000001/flow"
	if strings.Join(seen, " ") != want {
		t.Fatalf("paged = %v", seen)
	}
	if _, err := store.Entries(ctx, hedera.Testnet, agent, ledger.Query{Before: "1796527100.000000000/x"}); err == nil {
		t.Fatal("bad cursor leg must fail")
	}

	aggs, err := store.Aggregates(ctx, hedera.Testnet, agent)
	if err != nil {
		t.Fatal(err)
	}
	s := ledger.BuildSummary(agent, hedera.Testnet, aggs, nil)
	if s.Revenue != 110_000_000 || s.RevenueExternal != 100_000_000 || s.Refunds != 100_000_000 ||
		s.OperatingExpenses != 1_948_316+400_000 || s.OperatingProfit != 110_000_000-100_000_000-2_348_316 {
		t.Fatalf("summary = %+v", s)
	}

	st, err := store.SyncedThrough(ctx, hedera.Testnet, agent)
	if err != nil || st == nil || st.LastConsensusAt.Unix() != 1796527100 {
		t.Fatalf("sync state = %+v, %v", st, err)
	}
}

func TestLedgerStoreMarksRoundTrips(t *testing.T) {
	t.Parallel()
	pool := testPool(t)
	ctx := context.Background()
	if _, err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	store := postgres.NewLedgerStore(pool)

	from := func(e ledger.Entry, account string) ledger.Entry { e.Counterparty = account; return e }
	swapper, customer := "0.0.777", "0.0.888"
	entries := []ledger.Entry{
		from(entry("1796600000.000000000", ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 100_000_000, true), swapper),
		from(entry("1796600001.000000000", ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 50_000_000, true), customer),
		// The agent later buys from the swapper: its earlier payment becomes a round trip.
		from(entry("1796600002.000000000", ledger.LegFlow, ledger.KindExpense, ledger.CategoryX402Input, 6_000_000, false), swapper),
		// A refund to the customer is not a purchase: its revenue stays external.
		from(entry("1796600003.000000000", ledger.LegFlow, ledger.KindRefund, ledger.CategoryBuyerRefund, 1, false), customer),
	}
	if err := store.Append(ctx, hedera.Testnet, agent, entries, "1796600003.000000000"); err != nil {
		t.Fatal(err)
	}

	aggs, err := store.Aggregates(ctx, hedera.Testnet, agent)
	if err != nil {
		t.Fatal(err)
	}
	s := ledger.BuildSummary(agent, hedera.Testnet, aggs, nil)
	if s.Revenue != 150_000_000 || s.RevenueExternal != 50_000_000 || s.RevenueRoundTrip != 100_000_000 ||
		s.SalesExternal != 1 || s.SalesRoundTrip != 1 {
		t.Fatalf("summary = %+v", s)
	}

	all, err := store.Entries(ctx, hedera.Testnet, agent, ledger.Query{})
	if err != nil {
		t.Fatal(err)
	}
	flags := map[string]bool{}
	for _, e := range all {
		flags[e.Counterparty+"/"+string(e.Kind)] = e.RoundTrip
	}
	if !flags[swapper+"/revenue"] || flags[customer+"/revenue"] || flags[swapper+"/expense"] {
		t.Fatalf("round trip flags = %v", flags)
	}
}

func TestLedgerStoreRejectsForeignEntriesAndBadInput(t *testing.T) {
	t.Parallel()
	pool := testPool(t)
	ctx := context.Background()
	if _, err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	store := postgres.NewLedgerStore(pool)

	foreign := entry("1796527038.000000001", ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 1, false)
	foreign.Agent = "0.0.999999"
	if err := store.Append(ctx, hedera.Testnet, agent, []ledger.Entry{foreign}, "1796527038.000000001"); err == nil {
		t.Fatal("an entry of another agent must be rejected")
	}
	// The database refuses eligible non-revenue entries.
	bad := entry("1796527038.000000001", ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeDelivery, 1, true)
	if err := store.Append(ctx, hedera.Testnet, agent, []ledger.Entry{bad}, "1796527038.000000001"); err == nil {
		t.Fatal("eligible expense must violate the check constraint")
	}
	if c, _ := store.Cursor(ctx, hedera.Testnet, agent); c != "" {
		t.Fatalf("failed appends must not move the cursor, got %q", c)
	}
	if err := store.Append(ctx, hedera.Testnet, agent, nil, "bad"); err == nil {
		t.Fatal("bad cursor must fail")
	}
	if _, err := store.Entries(ctx, hedera.Testnet, agent, ledger.Query{Before: "bad"}); err == nil {
		t.Fatal("bad before must fail")
	}
}
