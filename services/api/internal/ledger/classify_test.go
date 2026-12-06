package ledger_test

import (
	"encoding/json"
	"os"
	"testing"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
)

const (
	agent       = "0.0.11750901"
	teamBuyer   = "0.0.10486953"
	facilitator = "0.0.9185802"
	outsider    = "0.0.5555555"
)

var policy = ledger.Policy{
	Network:      hedera.Testnet,
	TeamAccounts: map[string]bool{teamBuyer: true},
	Facilitators: map[string]bool{facilitator: true},
}

// Real transactions of the agent account on testnet (public Mirror Node data).
func fixtures(t *testing.T) map[string]hedera.Transaction {
	t.Helper()
	raw, err := os.ReadFile("testdata/mirror_transactions.json")
	if err != nil {
		t.Fatal(err)
	}
	var txs map[string]hedera.Transaction
	if err := json.Unmarshal(raw, &txs); err != nil {
		t.Fatal(err)
	}
	return txs
}

type want struct {
	leg      ledger.Leg
	kind     ledger.Kind
	category ledger.Category
	amount   int64
	party    string
	eligible bool
}

func check(t *testing.T, got []ledger.Entry, wants ...want) {
	t.Helper()
	if len(got) != len(wants) {
		t.Fatalf("got %d entries %+v, want %d", len(got), got, len(wants))
	}
	for i, w := range wants {
		g := got[i]
		if g.Leg != w.leg || g.Kind != w.kind || g.Category != w.category || g.Amount != w.amount ||
			g.Counterparty != w.party || g.EligibleRevenue != w.eligible {
			t.Errorf("entry %d = {%s %s %s %d %q eligible=%v}, want %+v",
				i, g.Leg, g.Kind, g.Category, g.Amount, g.Counterparty, g.EligibleRevenue, w)
		}
		if g.Network != hedera.Testnet || g.Agent != agent || g.Asset != ledger.AssetHBAR || g.ConsensusAt.IsZero() {
			t.Errorf("entry %d metadata = %+v", i, g)
		}
	}
}

func TestClassifyRealAgentTransactions(t *testing.T) {
	t.Parallel()
	txs := fixtures(t)

	cases := map[string][]want{
		// The team created and funded the agent's account: capital, not income.
		"account_created_by_team": {{ledger.LegFlow, ledger.KindFunding, ledger.CategoryTeamFunding, 10_000_000_000, teamBuyer, false}},
		// A failed transaction still charges its fee.
		"token_creation_failed": {{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeSetup, 215_512, "", false}},
		"token_mint":            {{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeSetup, 129_307_557, "", false}}, // mint of the last 3 cards
		// x402 sale paid by the team's buyer: revenue, but not eligible for the track.
		"x402_card_payment_from_team_buyer":   {{ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 100_000_000, teamBuyer, false}},
		"x402_report_payment_from_team_buyer": {{ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 10_000_000, teamBuyer, false}},
		"card_delivery":                       {{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeDelivery, 1_948_316, "", false}},
		// The first delivery paid the buyer's automatic association.
		"card_delivery_with_auto_association": {{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeDelivery, 111_317_251, "", false}},
	}
	for name, wants := range cases {
		tx, ok := txs[name]
		if !ok {
			t.Fatalf("fixture %q missing", name)
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			check(t, ledger.Classify(agent, tx, policy), wants...)
		})
	}
}

func transfer(id string, payer string, transfers ...hedera.Transfer) hedera.Transaction {
	return hedera.Transaction{
		TransactionID:      payer + "-1796527038-000000001",
		ConsensusTimestamp: "1796527038.000000001",
		Name:               "CRYPTOTRANSFER",
		Result:             "SUCCESS",
		ChargedTxFee:       400_000,
		MemoBase64:         id,
		Transfers:          transfers,
	}
}

func TestClassifyRules(t *testing.T) {
	t.Parallel()

	t.Run("x402 payment from another team is eligible revenue", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", facilitator,
			hedera.Transfer{Account: facilitator, Amount: -400_000},
			hedera.Transfer{Account: "0.0.98", Amount: 400_000},
			hedera.Transfer{Account: outsider, Amount: -100_000_000},
			hedera.Transfer{Account: agent, Amount: 100_000_000})
		check(t, ledger.Classify(agent, tx, policy),
			want{ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 100_000_000, outsider, true})
	})

	t.Run("a tiny x402 payment is still attributed to the buyer, not the facilitator", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", facilitator,
			hedera.Transfer{Account: facilitator, Amount: -400_000},
			hedera.Transfer{Account: outsider, Amount: -1_000},
			hedera.Transfer{Account: agent, Amount: 1_000})
		check(t, ledger.Classify(agent, tx, policy),
			want{ledger.LegFlow, ledger.KindRevenue, ledger.CategoryX402Payment, 1_000, outsider, true})
	})

	t.Run("the agent paying another x402 service is an input expense", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", facilitator,
			hedera.Transfer{Account: facilitator, Amount: -400_000},
			hedera.Transfer{Account: agent, Amount: -5_000_000},
			hedera.Transfer{Account: outsider, Amount: 5_000_000})
		check(t, ledger.Classify(agent, tx, policy),
			want{ledger.LegFlow, ledger.KindExpense, ledger.CategoryX402Input, 5_000_000, outsider, false})
	})

	t.Run("a refund is separated from its fee", func(t *testing.T) {
		t.Parallel()
		tx := transfer("R2FuZ3N0YXBwIHJlZnVuZDogY2FyZCBjb3VsZCBub3QgYmUgZGVsaXZlcmVk", agent, // "Gangstapp refund: …"
			hedera.Transfer{Account: agent, Amount: -100_400_000},
			hedera.Transfer{Account: outsider, Amount: 100_000_000},
			hedera.Transfer{Account: "0.0.98", Amount: 400_000})
		check(t, ledger.Classify(agent, tx, policy),
			want{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeOperations, 400_000, "", false},
			want{ledger.LegFlow, ledger.KindRefund, ledger.CategoryBuyerRefund, 100_000_000, outsider, false})
	})

	t.Run("HBAR sent back to the team is a withdrawal", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", agent,
			hedera.Transfer{Account: agent, Amount: -50_400_000},
			hedera.Transfer{Account: teamBuyer, Amount: 50_000_000},
			hedera.Transfer{Account: "0.0.98", Amount: 400_000})
		got := ledger.Classify(agent, tx, policy)
		check(t, got,
			want{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeOperations, 400_000, "", false},
			want{ledger.LegFlow, ledger.KindWithdrawal, ledger.CategoryTeamWithdrawal, 50_000_000, teamBuyer, false})
		if !got[1].CounterpartyIsTeam {
			t.Error("withdrawal counterparty must be marked as team")
		}
	})

	t.Run("HBAR from an unknown account (faucet) is funding, never revenue", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", outsider,
			hedera.Transfer{Account: outsider, Amount: -1_000_400_000},
			hedera.Transfer{Account: agent, Amount: 1_000_000_000})
		check(t, ledger.Classify(agent, tx, policy),
			want{ledger.LegFlow, ledger.KindFunding, ledger.CategoryExternalInflow, 1_000_000_000, outsider, false})
	})

	t.Run("other HBAR sent out is an expense", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", agent,
			hedera.Transfer{Account: agent, Amount: -2_400_000},
			hedera.Transfer{Account: outsider, Amount: 2_000_000})
		check(t, ledger.Classify(agent, tx, policy),
			want{ledger.LegFee, ledger.KindExpense, ledger.CategoryFeeOperations, 400_000, "", false},
			want{ledger.LegFlow, ledger.KindExpense, ledger.CategoryTransferOut, 2_000_000, outsider, false})
	})

	t.Run("an invalid timestamp yields nothing", func(t *testing.T) {
		t.Parallel()
		tx := transfer("", agent, hedera.Transfer{Account: agent, Amount: -1})
		tx.ConsensusTimestamp = "bad"
		if got := ledger.Classify(agent, tx, policy); got != nil {
			t.Fatalf("got %+v", got)
		}
	})
}
