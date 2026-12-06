// Package ledger keeps each agent's income and costs (CLAUDE.md §5).
//
// Hedera is the source of truth: every entry comes from a transaction of the
// agent's own account read on the Mirror Node, classified by deterministic
// rules (Classify). Nothing is entered by hand, so every line links to HashScan.
//
// Only x402 payments the agent received count as revenue. Funding, faucet
// HBAR and transfers between team accounts are capital, never income.
// Revenue from the team's own accounts is kept but marked as not eligible
// for the hackathon track (it must come from other teams).
package ledger

import "time"

// Kind is the accounting nature of an entry.
type Kind string

// Entry kinds. Amounts are always positive; the kind gives the direction.
const (
	KindRevenue    Kind = "revenue"    // x402 payment received for goods or work
	KindRefund     Kind = "refund"     // revenue returned to a buyer
	KindExpense    Kind = "expense"    // network fees and paid inputs
	KindFunding    Kind = "funding"    // capital in: team, faucet, unknown inflows
	KindWithdrawal Kind = "withdrawal" // capital out to a team account
)

// Category refines a Kind.
type Category string

// Entry categories.
const (
	CategoryX402Payment    Category = "x402_payment"    // revenue
	CategoryBuyerRefund    Category = "buyer_refund"    // refund
	CategoryFeeSetup       Category = "fee_setup"       // expense: token/account setup, one-off
	CategoryFeeDelivery    Category = "fee_delivery"    // expense: transferring a sold NFT
	CategoryFeeOperations  Category = "fee_operations"  // expense: any other fee the agent paid
	CategoryX402Input      Category = "x402_input"      // expense: the agent paid another x402 service
	CategoryTransferOut    Category = "transfer_out"    // expense: other HBAR sent out
	CategoryTeamFunding    Category = "team_funding"    // funding from a team account
	CategoryExternalInflow Category = "external_inflow" // funding from outside (faucet, unknown)
	CategoryTeamWithdrawal Category = "team_withdrawal" // withdrawal
)

// Leg separates the two parts of one transaction: the HBAR that moved
// (flow) and the network fee the agent paid (fee).
type Leg string

// Legs.
const (
	LegFlow Leg = "flow"
	LegFee  Leg = "fee"
)

// AssetHBAR is the only asset the ledger records today (HTS amounts are not summed).
const AssetHBAR = "HBAR"

// Entry is one line of an agent's ledger.
type Entry struct {
	Network            string
	Agent              string
	TransactionID      string
	ConsensusTimestamp string
	ConsensusAt        time.Time
	Leg                Leg
	Kind               Kind
	Category           Category
	Asset              string
	// Amount in tinybars, always > 0.
	Amount       int64
	Counterparty string
	// CounterpartyIsTeam marks the team's own accounts.
	CounterpartyIsTeam bool
	// EligibleRevenue: revenue paid by an account outside the team.
	EligibleRevenue bool
	// RoundTrip is derived when reading: eligible revenue from an account the
	// agent also paid. It is not stored, because a later payment can change it.
	RoundTrip bool
	TxName    string
	TxResult  string
	Memo      string
}

// Policy tells Classify which accounts are whose.
type Policy struct {
	Network string
	// TeamAccounts are the builders' own accounts: their payments are funding
	// or non-eligible revenue, never income from other teams.
	TeamAccounts map[string]bool
	// Facilitators pay the fee of x402 payment transactions. A transfer paid
	// by a facilitator is an x402 settlement.
	Facilitators map[string]bool
}
