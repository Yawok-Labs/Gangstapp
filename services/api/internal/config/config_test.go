package config_test

import (
	"log/slog"
	"strings"
	"testing"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/config"
)

func lookupFrom(env map[string]string) func(string) (string, bool) {
	return func(key string) (string, bool) {
		v, ok := env[key]
		return v, ok
	}
}

func TestLoadDefaults(t *testing.T) {
	t.Parallel()

	cfg, err := config.Load(lookupFrom(nil))
	if err != nil {
		t.Fatalf("Load() unexpected error: %v", err)
	}

	want := config.Config{
		Env:             config.EnvDevelopment,
		Port:            8080,
		LogLevel:        slog.LevelInfo,
		ReadTimeout:     10 * time.Second,
		WriteTimeout:    15 * time.Second,
		ShutdownTimeout: 10 * time.Second,
	}
	if cfg != want {
		t.Errorf("Load() = %+v, want %+v", cfg, want)
	}
	if got := cfg.Addr(); got != ":8080" {
		t.Errorf("Addr() = %q, want %q", got, ":8080")
	}
}

func TestLoadOverrides(t *testing.T) {
	t.Parallel()

	cfg, err := config.Load(lookupFrom(map[string]string{
		"APP_ENV":              "Production",
		"API_PORT":             "9090",
		"LOG_LEVEL":            "debug",
		"API_READ_TIMEOUT":     "3s",
		"API_WRITE_TIMEOUT":    "4s",
		"API_SHUTDOWN_TIMEOUT": "5s",
	}))
	if err != nil {
		t.Fatalf("Load() unexpected error: %v", err)
	}

	want := config.Config{
		Env:             config.EnvProduction,
		Port:            9090,
		LogLevel:        slog.LevelDebug,
		ReadTimeout:     3 * time.Second,
		WriteTimeout:    4 * time.Second,
		ShutdownTimeout: 5 * time.Second,
	}
	if cfg != want {
		t.Errorf("Load() = %+v, want %+v", cfg, want)
	}
}

func TestLoadEmptyValuesUseDefaults(t *testing.T) {
	t.Parallel()

	cfg, err := config.Load(lookupFrom(map[string]string{"API_PORT": "", "APP_ENV": ""}))
	if err != nil {
		t.Fatalf("Load() unexpected error: %v", err)
	}
	if cfg.Port != 8080 || cfg.Env != config.EnvDevelopment {
		t.Errorf("empty values should keep defaults, got %+v", cfg)
	}
}

func TestLoadInvalid(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		env     map[string]string
		wantErr string
	}{
		{"unknown env", map[string]string{"APP_ENV": "staging"}, "APP_ENV"},
		{"port not a number", map[string]string{"API_PORT": "abc"}, "API_PORT"},
		{"port too low", map[string]string{"API_PORT": "0"}, "out of range"},
		{"port too high", map[string]string{"API_PORT": "70000"}, "out of range"},
		{"bad log level", map[string]string{"LOG_LEVEL": "loud"}, "LOG_LEVEL"},
		{"bad duration", map[string]string{"API_READ_TIMEOUT": "soon"}, "API_READ_TIMEOUT"},
		{"negative duration", map[string]string{"API_SHUTDOWN_TIMEOUT": "-1s"}, "API_SHUTDOWN_TIMEOUT"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			_, err := config.Load(lookupFrom(tt.env))
			if err == nil {
				t.Fatal("Load() expected error, got nil")
			}
			if !strings.Contains(err.Error(), tt.wantErr) {
				t.Errorf("error %q should mention %q", err, tt.wantErr)
			}
		})
	}
}

func TestLoadReportsAllErrors(t *testing.T) {
	t.Parallel()

	_, err := config.Load(lookupFrom(map[string]string{"APP_ENV": "nope", "API_PORT": "nope"}))
	if err == nil {
		t.Fatal("Load() expected error, got nil")
	}
	for _, key := range []string{"APP_ENV", "API_PORT"} {
		if !strings.Contains(err.Error(), key) {
			t.Errorf("error %q should mention %q", err, key)
		}
	}
}

func TestLedgerDisabledWithoutDatabase(t *testing.T) {
	t.Parallel()
	cfg, err := config.Load(lookupFrom(map[string]string{"LEDGER_AGENT_ACCOUNTS": "0.0.1"}))
	if err != nil || cfg.Ledger != nil {
		t.Fatalf("Ledger = %+v, err = %v; want disabled", cfg.Ledger, err)
	}
}

func TestLedgerConfig(t *testing.T) {
	t.Parallel()
	cfg, err := config.Load(lookupFrom(map[string]string{
		"DATABASE_URL":          "postgres://u:p@db:5432/gangstapp",
		"LEDGER_AGENT_ACCOUNTS": "0.0.11750901",
		"LEDGER_TEAM_ACCOUNTS":  " 0.0.10486953 , 0.0.10486473 ",
		"LEDGER_SYNC_INTERVAL":  "10s",
	}))
	if err != nil {
		t.Fatal(err)
	}
	l := cfg.Ledger
	if l == nil || l.Network != "hedera:testnet" || l.MirrorNodeURL != "https://testnet.mirrornode.hedera.com" ||
		strings.Join(l.Agents, ",") != "0.0.11750901" ||
		strings.Join(l.TeamAccounts, ",") != "0.0.10486953,0.0.10486473" ||
		strings.Join(l.Facilitators, ",") != "0.0.9185802,0.0.7162784" || l.SyncInterval != 10*time.Second {
		t.Fatalf("Ledger = %+v", l)
	}
}

func TestLedgerConfigInvalid(t *testing.T) {
	t.Parallel()
	_, err := config.Load(lookupFrom(map[string]string{
		"DATABASE_URL":           "mysql://nope",
		"HEDERA_NETWORK":         "hedera:mainnet",
		"LEDGER_TEAM_ACCOUNTS":   "0.0.1,not-an-id",
		"LEDGER_SYNC_INTERVAL":   "10ms",
		"HEDERA_MIRROR_NODE_URL": "ftp://x",
	}))
	if err == nil {
		t.Fatal("expected errors")
	}
	for _, key := range []string{"DATABASE_URL", "HEDERA_NETWORK", "LEDGER_AGENT_ACCOUNTS", "LEDGER_TEAM_ACCOUNTS",
		"LEDGER_SYNC_INTERVAL", "HEDERA_MIRROR_NODE_URL"} {
		if !strings.Contains(err.Error(), key) {
			t.Errorf("error does not mention %s: %v", key, err)
		}
	}
}
