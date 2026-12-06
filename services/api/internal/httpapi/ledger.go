package httpapi

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
)

// LedgerReader is what the HTTP layer reads from the ledger store.
type LedgerReader interface {
	Entries(ctx context.Context, network, agent string, q ledger.Query) ([]ledger.Entry, error)
	Aggregates(ctx context.Context, network, agent string) ([]ledger.Aggregate, error)
	SyncedThrough(ctx context.Context, network, agent string) (*ledger.SyncState, error)
}

// LedgerDeps enables the ledger endpoints.
type LedgerDeps struct {
	Reader  LedgerReader
	Network string
	// Agents whose ledgers are public; other accounts answer 404.
	Agents map[string]bool
}

// Amount is an exact HBAR amount: strings, never floats.
type Amount struct {
	Tinybar string `json:"tinybar"`
	Hbar    string `json:"hbar"`
}

func amount(tinybar int64) Amount {
	return Amount{Tinybar: strconv.FormatInt(tinybar, 10), Hbar: hedera.HbarString(tinybar)}
}

// LedgerEntryResponse is one ledger line with its on-chain evidence.
type LedgerEntryResponse struct {
	TransactionID      string `json:"transactionId"`
	HashscanURL        string `json:"hashscanUrl"`
	ConsensusTimestamp string `json:"consensusTimestamp"`
	ConsensusAt        string `json:"consensusAt"`
	Leg                string `json:"leg"`
	Kind               string `json:"kind"`
	Category           string `json:"category"`
	Asset              string `json:"asset"`
	Amount             Amount `json:"amount"`
	Counterparty       string `json:"counterparty,omitempty"`
	CounterpartyIsTeam bool   `json:"counterpartyIsTeam"`
	EligibleRevenue    bool   `json:"eligibleRevenue"`
	// RoundTrip: revenue from an account the agent also paid (not counted as external).
	RoundTrip bool   `json:"roundTrip"`
	TxName    string `json:"txName"`
	TxResult  string `json:"txResult"`
	Memo      string `json:"memo,omitempty"`
}

// LedgerPageResponse is a page of entries, newest first.
type LedgerPageResponse struct {
	Agent   string                `json:"agent"`
	Network string                `json:"network"`
	Entries []LedgerEntryResponse `json:"entries"`
	// Next is the URL of the following page, null on the last page.
	Next *string `json:"next"`
}

// LedgerSummaryResponse is the agent's profit and loss.
type LedgerSummaryResponse struct {
	Agent   string `json:"agent"`
	Network string `json:"network"`
	Asset   string `json:"asset"`
	Revenue struct {
		Total     Amount `json:"total"`
		External  Amount `json:"external"`
		RoundTrip Amount `json:"roundTrip"`
		Team      Amount `json:"team"`
	} `json:"revenue"`
	Refunds  Amount `json:"refunds"`
	Expenses struct {
		Operating  Amount            `json:"operating"`
		Setup      Amount            `json:"setup"`
		ByCategory map[string]Amount `json:"byCategory"`
	} `json:"expenses"`
	Profit struct {
		Operating     Amount `json:"operating"`
		NetAfterSetup Amount `json:"netAfterSetup"`
	} `json:"profit"`
	Capital struct {
		Funding     Amount `json:"funding"`
		Withdrawals Amount `json:"withdrawals"`
	} `json:"capital"`
	Sales struct {
		Total     int64 `json:"total"`
		External  int64 `json:"external"`
		RoundTrip int64 `json:"roundTrip"`
	} `json:"sales"`
	// LedgerBalance should equal the account's on-chain HBAR balance.
	LedgerBalance Amount        `json:"ledgerBalance"`
	Sync          *SyncResponse `json:"sync"`
	Notes         []string      `json:"notes"`
}

// SyncResponse says how fresh the ledger is.
type SyncResponse struct {
	LastConsensusAt string `json:"lastConsensusAt"`
	SyncedAt        string `json:"syncedAt"`
}

var summaryNotes = []string{
	"Built only from on-chain transactions of the agent's account (Hedera Mirror Node); every entry links to HashScan.",
	"Revenue counts x402 payments received. 'external' is the part paid by accounts outside the team that the agent never paid: the revenue the hackathon track counts.",
	"'roundTrip' is revenue from accounts outside the team that the agent also paid (service swaps). It is shown apart and never counted as external.",
	"Funding (team transfers, faucet) is capital, never revenue. Setup fees (token creation and minting) are one-off and kept out of operating profit.",
	"Hosting and other costs the team pays off-chain are not included. HBAR only: HTS token amounts are not summed.",
	"ledgerBalance (funding + revenue − refunds − expenses − withdrawals) should equal the account's HBAR balance on HashScan once synced.",
	"Testnet HBAR has no real value.",
}

const (
	defaultLedgerPage = 50
	maxLedgerPage     = 200
)

func registerLedgerRoutes(mux *http.ServeMux, deps *LedgerDeps, logger *slog.Logger) {
	mux.HandleFunc("GET /api/v1/agents/{account}/ledger", publicRead(ledgerEntriesHandler(deps, logger)))
	mux.HandleFunc("GET /api/v1/agents/{account}/ledger/summary", publicRead(ledgerSummaryHandler(deps, logger)))
}

// publicRead marks a read-only endpoint as public on-chain data: any origin
// may read it and caches may keep it briefly.
func publicRead(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Cache-Control", "public, max-age=10")
		h(w, r)
	}
}

// trackedAgent validates the account path value; it writes the error response when it returns false.
func trackedAgent(w http.ResponseWriter, r *http.Request, deps *LedgerDeps) (string, bool) {
	if deps == nil || deps.Reader == nil {
		writeError(w, http.StatusServiceUnavailable, "ledger_disabled", "the ledger is not enabled on this server")
		return "", false
	}
	account := r.PathValue("account")
	if !hedera.IsEntityID(account) {
		writeError(w, http.StatusBadRequest, "invalid_account", "account must be a Hedera account id like 0.0.12345")
		return "", false
	}
	if !deps.Agents[account] {
		writeError(w, http.StatusNotFound, "agent_not_tracked", "this account is not a Gangstapp agent")
		return "", false
	}
	return account, true
}

func ledgerEntriesHandler(deps *LedgerDeps, logger *slog.Logger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		agent, ok := trackedAgent(w, r, deps)
		if !ok {
			return
		}
		limit := defaultLedgerPage
		if v := r.URL.Query().Get("limit"); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n < 1 || n > maxLedgerPage {
				writeError(w, http.StatusBadRequest, "invalid_limit", "limit must be between 1 and 200")
				return
			}
			limit = n
		}
		before := r.URL.Query().Get("before")
		if before != "" && !validCursor(before) {
			writeError(w, http.StatusBadRequest, "invalid_cursor", "before must be a cursor from a previous page")
			return
		}

		entries, err := deps.Reader.Entries(r.Context(), deps.Network, agent, ledger.Query{Limit: limit, Before: before})
		if err != nil {
			internalError(w, r, logger, "ledger entries", err)
			return
		}
		page := LedgerPageResponse{Agent: agent, Network: deps.Network, Entries: make([]LedgerEntryResponse, 0, len(entries))}
		for _, e := range entries {
			page.Entries = append(page.Entries, entryResponse(e))
		}
		if len(entries) == limit {
			q := url.Values{}
			q.Set("limit", strconv.Itoa(limit))
			q.Set("before", entries[len(entries)-1].Cursor())
			next := "/api/v1/agents/" + agent + "/ledger?" + q.Encode()
			page.Next = &next
		}
		writeJSON(w, http.StatusOK, page)
	}
}

func validCursor(c string) bool {
	ts, leg, _ := strings.Cut(c, "/")
	if _, err := hedera.ParseTimestamp(ts); err != nil {
		return false
	}
	return leg == "" || leg == string(ledger.LegFlow) || leg == string(ledger.LegFee)
}

func entryResponse(e ledger.Entry) LedgerEntryResponse {
	return LedgerEntryResponse{
		TransactionID:      e.TransactionID,
		HashscanURL:        hedera.HashscanTransactionURL(e.TransactionID),
		ConsensusTimestamp: e.ConsensusTimestamp,
		ConsensusAt:        e.ConsensusAt.UTC().Format(time.RFC3339Nano),
		Leg:                string(e.Leg),
		Kind:               string(e.Kind),
		Category:           string(e.Category),
		Asset:              e.Asset,
		Amount:             amount(e.Amount),
		Counterparty:       e.Counterparty,
		CounterpartyIsTeam: e.CounterpartyIsTeam,
		EligibleRevenue:    e.EligibleRevenue && !e.RoundTrip,
		RoundTrip:          e.RoundTrip,
		TxName:             e.TxName,
		TxResult:           e.TxResult,
		Memo:               e.Memo,
	}
}

func ledgerSummaryHandler(deps *LedgerDeps, logger *slog.Logger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		agent, ok := trackedAgent(w, r, deps)
		if !ok {
			return
		}
		aggs, err := deps.Reader.Aggregates(r.Context(), deps.Network, agent)
		if err != nil {
			internalError(w, r, logger, "ledger aggregates", err)
			return
		}
		state, err := deps.Reader.SyncedThrough(r.Context(), deps.Network, agent)
		if err != nil {
			internalError(w, r, logger, "ledger sync state", err)
			return
		}
		var through *time.Time
		if state != nil {
			through = &state.LastConsensusAt
		}
		s := ledger.BuildSummary(agent, deps.Network, aggs, through)

		var resp LedgerSummaryResponse
		resp.Agent, resp.Network, resp.Asset = s.Agent, s.Network, s.Asset
		resp.Revenue.Total, resp.Revenue.External, resp.Revenue.Team = amount(s.Revenue), amount(s.RevenueExternal), amount(s.RevenueTeam)
		resp.Revenue.RoundTrip = amount(s.RevenueRoundTrip)
		resp.Refunds = amount(s.Refunds)
		resp.Expenses.Operating, resp.Expenses.Setup = amount(s.OperatingExpenses), amount(s.SetupCosts)
		resp.Expenses.ByCategory = map[string]Amount{}
		for c, v := range s.ExpensesByCategory {
			resp.Expenses.ByCategory[string(c)] = amount(v)
		}
		resp.Profit.Operating, resp.Profit.NetAfterSetup = amount(s.OperatingProfit), amount(s.NetAfterSetup)
		resp.Capital.Funding, resp.Capital.Withdrawals = amount(s.Funding), amount(s.Withdrawals)
		resp.Sales.Total, resp.Sales.External, resp.Sales.RoundTrip = s.Sales, s.SalesExternal, s.SalesRoundTrip
		resp.LedgerBalance = amount(s.LedgerBalance)
		if state != nil {
			resp.Sync = &SyncResponse{
				LastConsensusAt: state.LastConsensusAt.UTC().Format(time.RFC3339Nano),
				SyncedAt:        state.SyncedAt.UTC().Format(time.RFC3339),
			}
		}
		resp.Notes = summaryNotes
		writeJSON(w, http.StatusOK, resp)
	}
}

func internalError(w http.ResponseWriter, r *http.Request, logger *slog.Logger, what string, err error) {
	if errors.Is(err, context.Canceled) {
		return
	}
	logger.ErrorContext(r.Context(), what+" failed", slog.String("error", err.Error()))
	writeError(w, http.StatusInternalServerError, "internal_error", "could not read the ledger")
}
