package ledger

import "time"

// Aggregate is the sum of entries sharing kind, category and eligibility.
type Aggregate struct {
	Kind            Kind
	Category        Category
	EligibleRevenue bool
	// RoundTrip: eligible revenue from an account the agent also paid.
	RoundTrip bool
	Amount    int64
	Count     int64
}

// Summary is an agent's profit and loss, derived only from ledger entries.
type Summary struct {
	Agent   string
	Network string
	Asset   string
	// Revenue = x402 payments received. RevenueExternal is the part paid by
	// accounts outside the team that the agent never paid (what the hackathon
	// track counts); RevenueRoundTrip comes from accounts outside the team that
	// the agent also paid ("I buy yours, you buy mine"), shown apart.
	Revenue          int64
	RevenueExternal  int64
	RevenueRoundTrip int64
	RevenueTeam      int64
	Refunds          int64
	// OperatingExpenses excludes one-off setup fees (SetupCosts).
	OperatingExpenses  int64
	SetupCosts         int64
	ExpensesByCategory map[Category]int64
	// OperatingProfit = Revenue − Refunds − OperatingExpenses.
	OperatingProfit int64
	// NetAfterSetup = OperatingProfit − SetupCosts.
	NetAfterSetup int64
	Funding       int64
	Withdrawals   int64
	// LedgerBalance = Funding + Revenue − Refunds − all expenses − Withdrawals.
	// When every transaction has been read it equals the on-chain HBAR balance:
	// anyone can check the ledger against HashScan.
	LedgerBalance  int64
	Sales          int64
	SalesExternal  int64
	SalesRoundTrip int64
	// SyncedThrough is the consensus time of the newest transaction read.
	SyncedThrough *time.Time
}

// BuildSummary computes the profit and loss from per-category aggregates.
func BuildSummary(agent, network string, rows []Aggregate, syncedThrough *time.Time) Summary {
	s := Summary{
		Agent:              agent,
		Network:            network,
		Asset:              AssetHBAR,
		ExpensesByCategory: map[Category]int64{},
		SyncedThrough:      syncedThrough,
	}
	for _, r := range rows {
		switch r.Kind {
		case KindRevenue:
			s.Revenue += r.Amount
			s.Sales += r.Count
			switch {
			case r.EligibleRevenue && r.RoundTrip:
				s.RevenueRoundTrip += r.Amount
				s.SalesRoundTrip += r.Count
			case r.EligibleRevenue:
				s.RevenueExternal += r.Amount
				s.SalesExternal += r.Count
			default:
				s.RevenueTeam += r.Amount
			}
		case KindRefund:
			s.Refunds += r.Amount
		case KindExpense:
			s.ExpensesByCategory[r.Category] += r.Amount
			if r.Category == CategoryFeeSetup {
				s.SetupCosts += r.Amount
			} else {
				s.OperatingExpenses += r.Amount
			}
		case KindFunding:
			s.Funding += r.Amount
		case KindWithdrawal:
			s.Withdrawals += r.Amount
		}
	}
	s.OperatingProfit = s.Revenue - s.Refunds - s.OperatingExpenses
	s.NetAfterSetup = s.OperatingProfit - s.SetupCosts
	s.LedgerBalance = s.Funding + s.NetAfterSetup - s.Withdrawals
	return s
}
