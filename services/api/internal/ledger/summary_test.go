package ledger_test

import (
	"testing"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
)

func TestBuildSummary(t *testing.T) {
	t.Parallel()
	synced := time.Unix(1796527054, 0).UTC()
	s := ledger.BuildSummary(agent, hedera.Testnet, []ledger.Aggregate{
		{Kind: ledger.KindRevenue, Category: ledger.CategoryX402Payment, EligibleRevenue: true, Amount: 300_000_000, Count: 3},
		{Kind: ledger.KindRevenue, Category: ledger.CategoryX402Payment, Amount: 110_000_000, Count: 2},
		{Kind: ledger.KindRevenue, Category: ledger.CategoryX402Payment, EligibleRevenue: true, RoundTrip: true, Amount: 20_000_000, Count: 2},
		{Kind: ledger.KindRefund, Category: ledger.CategoryBuyerRefund, Amount: 100_000_000, Count: 1},
		{Kind: ledger.KindExpense, Category: ledger.CategoryFeeDelivery, Amount: 6_000_000, Count: 3},
		{Kind: ledger.KindExpense, Category: ledger.CategoryX402Input, Amount: 4_000_000, Count: 1},
		{Kind: ledger.KindExpense, Category: ledger.CategoryFeeSetup, Amount: 50_000_000, Count: 5},
		{Kind: ledger.KindFunding, Category: ledger.CategoryTeamFunding, Amount: 10_000_000_000, Count: 1},
		{Kind: ledger.KindWithdrawal, Category: ledger.CategoryTeamWithdrawal, Amount: 1_000_000_000, Count: 1},
	}, &synced)

	checks := map[string][2]int64{
		"revenue":          {s.Revenue, 430_000_000},
		"round-trip rev":   {s.RevenueRoundTrip, 20_000_000},
		"round-trip sales": {s.SalesRoundTrip, 2},
		"external revenue": {s.RevenueExternal, 300_000_000},
		"team revenue":     {s.RevenueTeam, 110_000_000},
		"refunds":          {s.Refunds, 100_000_000},
		"opex":             {s.OperatingExpenses, 10_000_000},
		"setup":            {s.SetupCosts, 50_000_000},
		"operating profit": {s.OperatingProfit, 320_000_000},
		"net after setup":  {s.NetAfterSetup, 270_000_000},
		"funding":          {s.Funding, 10_000_000_000},
		"withdrawals":      {s.Withdrawals, 1_000_000_000},
		"sales":            {s.Sales, 7},
		"external sales":   {s.SalesExternal, 3},
		"input expense":    {s.ExpensesByCategory[ledger.CategoryX402Input], 4_000_000},
		"ledger balance":   {s.LedgerBalance, 10_000_000_000 + 270_000_000 - 1_000_000_000},
	}
	for name, c := range checks {
		if c[0] != c[1] {
			t.Errorf("%s = %d, want %d", name, c[0], c[1])
		}
	}
	if s.SyncedThrough == nil || !s.SyncedThrough.Equal(synced) || s.Asset != ledger.AssetHBAR {
		t.Errorf("metadata = %+v", s)
	}
}
