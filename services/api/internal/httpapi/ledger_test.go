package httpapi_test

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/httpapi"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
)

const ledgerAgent = "0.0.11750901"

type fakeLedger struct {
	entries []ledger.Entry
	aggs    []ledger.Aggregate
	state   *ledger.SyncState
	err     error
	lastQ   ledger.Query
}

func (f *fakeLedger) Entries(_ context.Context, _, _ string, q ledger.Query) ([]ledger.Entry, error) {
	f.lastQ = q
	if f.err != nil {
		return nil, f.err
	}
	n := min(q.Limit, len(f.entries))
	return f.entries[:n], nil
}

func (f *fakeLedger) Aggregates(context.Context, string, string) ([]ledger.Aggregate, error) {
	return f.aggs, f.err
}

func (f *fakeLedger) SyncedThrough(context.Context, string, string) (*ledger.SyncState, error) {
	return f.state, f.err
}

func ledgerRouter(reader httpapi.LedgerReader) http.Handler {
	deps := httpapi.Deps{Logger: slog.New(slog.NewJSONHandler(io.Discard, nil)), Version: "test"}
	if reader != nil {
		deps.Ledger = &httpapi.LedgerDeps{Reader: reader, Network: hedera.Testnet, Agents: map[string]bool{ledgerAgent: true}}
	}
	return httpapi.NewRouter(deps)
}

func get(t *testing.T, h http.Handler, path string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
	return rec
}

func sampleEntries() []ledger.Entry {
	at := time.Unix(1796527038, 295825671).UTC()
	return []ledger.Entry{
		{Network: hedera.Testnet, Agent: ledgerAgent, TransactionID: "0.0.9185802-1796527038-295825671",
			ConsensusTimestamp: "1796527038.295825671", ConsensusAt: at, Leg: ledger.LegFlow, Kind: ledger.KindRevenue,
			Category: ledger.CategoryX402Payment, Asset: ledger.AssetHBAR, Amount: 100_000_000,
			Counterparty: "0.0.10486953", CounterpartyIsTeam: true, TxName: "CRYPTOTRANSFER", TxResult: "SUCCESS"},
		{Network: hedera.Testnet, Agent: ledgerAgent, TransactionID: "0.0.11750901-1796527039-273853782",
			ConsensusTimestamp: "1796527039.273853782", ConsensusAt: at, Leg: ledger.LegFee, Kind: ledger.KindExpense,
			Category: ledger.CategoryFeeDelivery, Asset: ledger.AssetHBAR, Amount: 1_948_316,
			TxName: "CRYPTOTRANSFER", TxResult: "SUCCESS", Memo: "Gangstapp Agent Card #22"},
	}
}

func TestLedgerEntries(t *testing.T) {
	t.Parallel()
	fake := &fakeLedger{entries: sampleEntries()}
	rec := get(t, ledgerRouter(fake), "/api/v1/agents/"+ledgerAgent+"/ledger?limit=2")

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body %s", rec.Code, rec.Body)
	}
	if rec.Header().Get("Access-Control-Allow-Origin") != "*" {
		t.Error("ledger must be readable from any origin")
	}
	var page httpapi.LedgerPageResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	first := page.Entries[0]
	if first.Kind != "revenue" || first.Amount.Hbar != "1" || first.Amount.Tinybar != "100000000" ||
		first.HashscanURL != "https://hashscan.io/testnet/transaction/0.0.9185802-1796527038-295825671" ||
		first.ConsensusAt != "2026-12-06T03:17:18.295825671Z" || !first.CounterpartyIsTeam {
		t.Errorf("entry = %+v", first)
	}
	if page.Entries[1].Amount.Hbar != "0.01948316" || page.Entries[1].Memo != "Gangstapp Agent Card #22" {
		t.Errorf("fee entry = %+v", page.Entries[1])
	}
	// A full page links to the next one with the last entry's cursor.
	if page.Next == nil || !strings.Contains(*page.Next, "before=1796527039.273853782%2Ffee") {
		t.Errorf("next = %v", page.Next)
	}
}

func TestLedgerEntriesRoundTripIsNotEligible(t *testing.T) {
	t.Parallel()
	e := sampleEntries()[0]
	e.CounterpartyIsTeam, e.Counterparty, e.EligibleRevenue, e.RoundTrip = false, "0.0.777", true, true
	rec := get(t, ledgerRouter(&fakeLedger{entries: []ledger.Entry{e}}), "/api/v1/agents/"+ledgerAgent+"/ledger")
	var page httpapi.LedgerPageResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if got := page.Entries[0]; !got.RoundTrip || got.EligibleRevenue {
		t.Errorf("round-trip entry = %+v", got)
	}
}

func TestLedgerEntriesLastPageAndCursor(t *testing.T) {
	t.Parallel()
	fake := &fakeLedger{entries: sampleEntries()}
	rec := get(t, ledgerRouter(fake), "/api/v1/agents/"+ledgerAgent+"/ledger?before=1796527040.000000000%2Fflow")
	var page httpapi.LedgerPageResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if page.Next != nil || fake.lastQ.Before != "1796527040.000000000/flow" || fake.lastQ.Limit != 50 {
		t.Errorf("next = %v, query = %+v", page.Next, fake.lastQ)
	}
}

func TestLedgerSummary(t *testing.T) {
	t.Parallel()
	synced := ledger.SyncState{LastConsensusAt: time.Unix(1796527054, 0).UTC(), SyncedAt: time.Unix(1796530000, 0).UTC()}
	fake := &fakeLedger{state: &synced, aggs: []ledger.Aggregate{
		{Kind: ledger.KindRevenue, Category: ledger.CategoryX402Payment, Amount: 110_000_000, Count: 2},
		{Kind: ledger.KindExpense, Category: ledger.CategoryFeeDelivery, Amount: 1_948_316, Count: 1},
		{Kind: ledger.KindExpense, Category: ledger.CategoryFeeSetup, Amount: 50_000_000, Count: 3},
		{Kind: ledger.KindFunding, Category: ledger.CategoryTeamFunding, Amount: 10_000_000_000, Count: 1},
	}}
	rec := get(t, ledgerRouter(fake), "/api/v1/agents/"+ledgerAgent+"/ledger/summary")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body %s", rec.Code, rec.Body)
	}
	var s httpapi.LedgerSummaryResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &s); err != nil {
		t.Fatal(err)
	}
	if s.Revenue.Total.Hbar != "1.1" || s.Revenue.External.Hbar != "0" || s.Revenue.Team.Hbar != "1.1" ||
		s.Profit.Operating.Hbar != "1.08051684" || s.Profit.NetAfterSetup.Hbar != "0.58051684" ||
		s.Capital.Funding.Hbar != "100" || s.Expenses.ByCategory["fee_delivery"].Tinybar != "1948316" ||
		s.Sales.Total != 2 || s.Sales.External != 0 || s.Sync == nil || len(s.Notes) == 0 ||
		s.LedgerBalance.Hbar != "100.58051684" {
		t.Errorf("summary = %+v", s)
	}
}

func TestLedgerErrors(t *testing.T) {
	t.Parallel()
	cases := []struct {
		name   string
		reader httpapi.LedgerReader
		path   string
		status int
		code   string
	}{
		{"disabled", nil, "/api/v1/agents/" + ledgerAgent + "/ledger", 503, "ledger_disabled"},
		{"bad account", &fakeLedger{}, "/api/v1/agents/abc/ledger", 400, "invalid_account"},
		{"not an agent", &fakeLedger{}, "/api/v1/agents/0.0.5/ledger/summary", 404, "agent_not_tracked"},
		{"bad limit", &fakeLedger{}, "/api/v1/agents/" + ledgerAgent + "/ledger?limit=999", 400, "invalid_limit"},
		{"bad cursor", &fakeLedger{}, "/api/v1/agents/" + ledgerAgent + "/ledger?before=yesterday", 400, "invalid_cursor"},
		{"bad cursor leg", &fakeLedger{}, "/api/v1/agents/" + ledgerAgent + "/ledger?before=1796527040.000000000%2Fx", 400, "invalid_cursor"},
		{"store down", &fakeLedger{err: errors.New("db down")}, "/api/v1/agents/" + ledgerAgent + "/ledger", 500, "internal_error"},
		{"store down summary", &fakeLedger{err: errors.New("db down")}, "/api/v1/agents/" + ledgerAgent + "/ledger/summary", 500, "internal_error"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			rec := get(t, ledgerRouter(c.reader), c.path)
			if rec.Code != c.status || !strings.Contains(rec.Body.String(), `"code":"`+c.code+`"`) {
				t.Fatalf("got %d %s, want %d %s", rec.Code, rec.Body, c.status, c.code)
			}
			if strings.Contains(rec.Body.String(), "db down") {
				t.Fatal("internal errors must not leak to clients")
			}
		})
	}
}
