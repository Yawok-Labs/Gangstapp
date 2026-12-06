package ledger

import (
	"strings"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
)

// refundMemoPrefix is set by the gateway on refunds (services/x402-gateway/src/sales/treasury.ts).
const refundMemoPrefix = "Gangstapp refund"

// setupTransactions are one-off costs of setting the agent up, kept apart
// from operating costs so the margin per sale stays readable.
var setupTransactions = map[string]bool{
	"TOKENCREATION":        true,
	"TOKENMINT":            true,
	"TOKENDELETION":        true,
	"TOKENUPDATE":          true,
	"TOKENASSOCIATE":       true,
	"TOKENDISSOCIATE":      true,
	"CRYPTOUPDATEACCOUNT":  true,
	"CONSENSUSCREATETOPIC": true,
}

// Classify turns one Mirror Node transaction of the agent's account into
// ledger entries: at most one fee leg (when the agent paid the fee) and one
// flow leg (HBAR that moved in or out, fee excluded). Pure and deterministic.
func Classify(agent string, tx hedera.Transaction, p Policy) []Entry {
	at, err := hedera.ParseTimestamp(tx.ConsensusTimestamp)
	if err != nil {
		return nil
	}
	base := Entry{
		Network:            p.Network,
		Agent:              agent,
		TransactionID:      tx.TransactionID,
		ConsensusTimestamp: tx.ConsensusTimestamp,
		ConsensusAt:        at,
		Asset:              AssetHBAR,
		TxName:             tx.Name,
		TxResult:           tx.Result,
		Memo:               tx.Memo(),
	}

	var entries []Entry
	payer := hedera.PayerOf(tx.TransactionID)
	fee := int64(0)
	if payer == agent && tx.ChargedTxFee > 0 {
		fee = tx.ChargedTxFee
		e := base
		e.Leg, e.Kind, e.Category, e.Amount = LegFee, KindExpense, feeCategory(agent, tx, base.Memo), fee
		entries = append(entries, e)
	}

	// A failed transaction only charges its fee.
	if tx.Result != "SUCCESS" {
		return entries
	}

	net := int64(0)
	for _, t := range tx.Transfers {
		if t.Account == agent {
			net += t.Amount
		}
	}
	flow := net + fee // the agent's own transfer line includes the fee it paid
	if flow == 0 {
		return entries
	}

	e := base
	e.Leg = LegFlow
	x402 := p.Facilitators[payer] && tx.Name == "CRYPTOTRANSFER"
	if flow > 0 {
		e.Amount = flow
		e.Counterparty = counterparty(agent, tx, p, true)
		e.CounterpartyIsTeam = p.TeamAccounts[e.Counterparty]
		switch {
		case x402:
			e.Kind, e.Category = KindRevenue, CategoryX402Payment
			e.EligibleRevenue = e.Counterparty != "" && !e.CounterpartyIsTeam
		case e.CounterpartyIsTeam:
			e.Kind, e.Category = KindFunding, CategoryTeamFunding
		default:
			e.Kind, e.Category = KindFunding, CategoryExternalInflow
		}
	} else {
		e.Amount = -flow
		e.Counterparty = counterparty(agent, tx, p, false)
		e.CounterpartyIsTeam = p.TeamAccounts[e.Counterparty]
		switch {
		case x402:
			e.Kind, e.Category = KindExpense, CategoryX402Input
		case strings.HasPrefix(base.Memo, refundMemoPrefix):
			e.Kind, e.Category = KindRefund, CategoryBuyerRefund
		case e.CounterpartyIsTeam:
			e.Kind, e.Category = KindWithdrawal, CategoryTeamWithdrawal
		default:
			e.Kind, e.Category = KindExpense, CategoryTransferOut
		}
	}
	return append(entries, e)
}

func feeCategory(agent string, tx hedera.Transaction, memo string) Category {
	if setupTransactions[tx.Name] {
		return CategoryFeeSetup
	}
	if strings.HasPrefix(memo, refundMemoPrefix) {
		return CategoryFeeOperations
	}
	for _, n := range tx.NFTTransfers {
		if n.SenderAccountID != nil && *n.SenderAccountID == agent {
			return CategoryFeeDelivery
		}
	}
	return CategoryFeeOperations
}

// counterparty is the largest non-system account moving HBAR the other way.
// Facilitators only count when nobody else did (they pay fees, not prices).
func counterparty(agent string, tx hedera.Transaction, p Policy, inflow bool) string {
	best, bestAbs := "", int64(0)
	fallback, fallbackAbs := "", int64(0)
	for _, t := range tx.Transfers {
		if t.Account == agent || hedera.IsSystemAccount(t.Account) {
			continue
		}
		if inflow != (t.Amount < 0) {
			continue
		}
		abs := t.Amount
		if abs < 0 {
			abs = -abs
		}
		if p.Facilitators[t.Account] {
			if abs > fallbackAbs {
				fallback, fallbackAbs = t.Account, abs
			}
			continue
		}
		if abs > bestAbs {
			best, bestAbs = t.Account, abs
		}
	}
	if best == "" {
		return fallback
	}
	return best
}
