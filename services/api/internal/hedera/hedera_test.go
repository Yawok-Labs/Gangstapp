package hedera_test

import (
	"math"
	"testing"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
)

func TestEntityIDs(t *testing.T) {
	t.Parallel()
	if !hedera.IsEntityID("0.0.11750901") || hedera.IsEntityID("0.0.x") || hedera.IsEntityID("1.0.5") {
		t.Fatal("IsEntityID")
	}
	for id, want := range map[string]bool{"0.0.98": true, "0.0.1000": true, "0.0.1001": false, "bad": false} {
		if got := hedera.IsSystemAccount(id); got != want {
			t.Errorf("IsSystemAccount(%q) = %v, want %v", id, got, want)
		}
	}
}

func TestPayerOf(t *testing.T) {
	t.Parallel()
	for id, want := range map[string]string{
		"0.0.9185802-1796527038-295825671": "0.0.9185802",
		"0.0.9185802@1796527038.295825671": "0.0.9185802",
		"garbage":                          "",
	} {
		if got := hedera.PayerOf(id); got != want {
			t.Errorf("PayerOf(%q) = %q, want %q", id, got, want)
		}
	}
}

func TestTimestamps(t *testing.T) {
	t.Parallel()
	got, err := hedera.ParseTimestamp("1796527038.295825671")
	if err != nil {
		t.Fatal(err)
	}
	if want := time.Unix(1796527038, 295825671).UTC(); !got.Equal(want) {
		t.Fatalf("ParseTimestamp = %v, want %v", got, want)
	}
	if _, err := hedera.ParseTimestamp("1796527038.29"); err == nil {
		t.Fatal("short nanoseconds must be rejected")
	}
	if hedera.CompareTimestamps("1796527038.000000001", "999999999.999999999") != 1 {
		t.Fatal("numeric comparison expected, not lexical")
	}
	if hedera.CompareTimestamps("bad", "1.000000000") != -1 {
		t.Fatal("invalid timestamps sort first")
	}
}

func TestHbarString(t *testing.T) {
	t.Parallel()
	for tinybar, want := range map[int64]string{
		0:             "0",
		100_000_000:   "1",
		1_948_316:     "0.01948316",
		-250_000_000:  "-2.5",
		math.MinInt64: "-92233720368.54775808",
	} {
		if got := hedera.HbarString(tinybar); got != want {
			t.Errorf("HbarString(%d) = %q, want %q", tinybar, got, want)
		}
	}
}
