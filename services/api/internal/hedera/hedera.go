// Package hedera holds Hedera identifiers and a read-only Mirror Node client.
// It never signs or submits transactions.
package hedera

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Testnet is the only network the API accepts (CLAUDE.md §9: no mainnet by default).
const Testnet = "hedera:testnet"

// TestnetMirrorNodeURL is the public testnet Mirror Node.
const TestnetMirrorNodeURL = "https://testnet.mirrornode.hedera.com"

// systemAccountMax: accounts up to 0.0.1000 are nodes and system accounts (fees, rewards).
const systemAccountMax = 1000

var (
	entityIDPattern  = regexp.MustCompile(`^0\.0\.(\d+)$`)
	payerPattern     = regexp.MustCompile(`^(0\.0\.\d+)[-@]`)
	timestampPattern = regexp.MustCompile(`^(\d+)\.(\d{9})$`)
)

// IsEntityID reports whether s is a shard-0 realm-0 entity id such as 0.0.12345.
func IsEntityID(s string) bool {
	return entityIDPattern.MatchString(s)
}

// IsSystemAccount reports whether id is a node or system account (0.0.1–0.0.1000).
func IsSystemAccount(id string) bool {
	m := entityIDPattern.FindStringSubmatch(id)
	if m == nil {
		return false
	}
	n, err := strconv.ParseUint(m[1], 10, 64)
	return err == nil && n <= systemAccountMax
}

// PayerOf returns the account that paid a transaction's fee: the prefix of its
// transaction id ("0.0.9185802-1796527038-295825671" or "0.0.9185802@1796527038.295825671").
func PayerOf(transactionID string) string {
	m := payerPattern.FindStringSubmatch(transactionID)
	if m == nil {
		return ""
	}
	return m[1]
}

// HashscanTransactionURL links a testnet transaction on HashScan.
func HashscanTransactionURL(transactionID string) string {
	return "https://hashscan.io/testnet/transaction/" + transactionID
}

// ParseTimestamp converts a consensus timestamp ("seconds.nanoseconds") to UTC time.
func ParseTimestamp(ts string) (time.Time, error) {
	m := timestampPattern.FindStringSubmatch(ts)
	if m == nil {
		return time.Time{}, fmt.Errorf("invalid consensus timestamp %q", ts)
	}
	sec, err := strconv.ParseInt(m[1], 10, 64)
	if err != nil {
		return time.Time{}, fmt.Errorf("invalid consensus timestamp %q: %w", ts, err)
	}
	nsec, err := strconv.ParseInt(m[2], 10, 64)
	if err != nil {
		return time.Time{}, fmt.Errorf("invalid consensus timestamp %q: %w", ts, err)
	}
	return time.Unix(sec, nsec).UTC(), nil
}

// TimestampNanos converts a consensus timestamp to exact nanoseconds since the epoch.
func TimestampNanos(ts string) (int64, error) {
	t, err := ParseTimestamp(ts)
	if err != nil {
		return 0, err
	}
	return t.UnixNano(), nil
}

// CompareTimestamps orders two consensus timestamps: -1, 0 or +1.
// Invalid values sort first, so they never pass for "newer".
func CompareTimestamps(a, b string) int {
	ta, errA := ParseTimestamp(a)
	tb, errB := ParseTimestamp(b)
	switch {
	case errA != nil && errB != nil:
		return strings.Compare(a, b)
	case errA != nil:
		return -1
	case errB != nil:
		return 1
	}
	return ta.Compare(tb)
}

// HbarString formats tinybars as an exact HBAR decimal ("1", "0.01948316", "-2.5").
func HbarString(tinybar int64) string {
	// Divide before negating: |MinInt64| does not fit in an int64, but its
	// quotient and remainder by 10^8 do.
	whole, fraction := tinybar/100_000_000, tinybar%100_000_000
	sign := ""
	if tinybar < 0 {
		sign, whole, fraction = "-", -whole, -fraction
	}
	out := sign + strconv.FormatInt(whole, 10)
	if digits := strings.TrimRight(fmt.Sprintf("%08d", fraction), "0"); digits != "" {
		out += "." + digits
	}
	return out
}
