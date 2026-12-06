// Package config loads and validates the API runtime configuration from
// environment variables. It is the only place that reads os env vars.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Environment names the deployment environment the API runs in.
type Environment string

// Supported environments.
const (
	EnvDevelopment Environment = "development"
	EnvTest        Environment = "test"
	EnvProduction  Environment = "production"
)

// Config holds every setting the API needs at startup.
type Config struct {
	Env             Environment
	Port            int
	LogLevel        slog.Level
	ReadTimeout     time.Duration
	WriteTimeout    time.Duration
	ShutdownTimeout time.Duration
	// Ledger is nil when DATABASE_URL is not set: the API runs without a database.
	Ledger *LedgerConfig
}

// LedgerConfig enables the agent ledger (Postgres + Mirror Node sync).
type LedgerConfig struct {
	DatabaseURL   string
	Network       string
	MirrorNodeURL string
	// Agents whose accounts are read and recorded.
	Agents []string
	// TeamAccounts are the builders' own accounts (funding, non-eligible revenue).
	TeamAccounts []string
	// Facilitators pay the fee of x402 settlements.
	Facilitators []string
	SyncInterval time.Duration
}

// Defaults applied when a variable is not set.
const (
	defaultPort            = 8080
	defaultReadTimeout     = 10 * time.Second
	defaultWriteTimeout    = 15 * time.Second
	defaultShutdownTimeout = 10 * time.Second
	defaultSyncInterval    = 30 * time.Second
	// Fee payers of x402 facilitators on Hedera testnet: x402.org (the agent's own
	// sales, docs/poc/x402-hedera) and Blocky402 (Rhizo, from whom the agent buys
	// inference; observed in Rhizo's 402 on 2026-12-06).
	defaultFacilitators = "0.0.9185802,0.0.7162784"
)

var entityID = regexp.MustCompile(`^0\.0\.\d+$`)

// Load builds a Config using lookup to read variables (typically os.LookupEnv).
// Injecting lookup keeps Load pure and easy to test.
func Load(lookup func(string) (string, bool)) (Config, error) {
	cfg := Config{
		Env:             EnvDevelopment,
		Port:            defaultPort,
		LogLevel:        slog.LevelInfo,
		ReadTimeout:     defaultReadTimeout,
		WriteTimeout:    defaultWriteTimeout,
		ShutdownTimeout: defaultShutdownTimeout,
	}

	var errs []error

	if v, ok := lookup("APP_ENV"); ok && v != "" {
		env, err := parseEnvironment(v)
		errs = append(errs, err)
		cfg.Env = env
	}

	if v, ok := lookup("API_PORT"); ok && v != "" {
		port, err := strconv.Atoi(v)
		switch {
		case err != nil:
			errs = append(errs, fmt.Errorf("API_PORT: %q is not a number", v))
		case port < 1 || port > 65535:
			errs = append(errs, fmt.Errorf("API_PORT: %d is out of range 1-65535", port))
		default:
			cfg.Port = port
		}
	}

	if v, ok := lookup("LOG_LEVEL"); ok && v != "" {
		if err := cfg.LogLevel.UnmarshalText([]byte(v)); err != nil {
			errs = append(errs, fmt.Errorf("LOG_LEVEL: %q is not one of debug, info, warn, error", v))
		}
	}

	durations := []struct {
		key string
		dst *time.Duration
	}{
		{"API_READ_TIMEOUT", &cfg.ReadTimeout},
		{"API_WRITE_TIMEOUT", &cfg.WriteTimeout},
		{"API_SHUTDOWN_TIMEOUT", &cfg.ShutdownTimeout},
	}
	for _, d := range durations {
		v, ok := lookup(d.key)
		if !ok || v == "" {
			continue
		}
		parsed, err := time.ParseDuration(v)
		if err != nil || parsed <= 0 {
			errs = append(errs, fmt.Errorf("%s: %q is not a positive duration (e.g. 10s)", d.key, v))
			continue
		}
		*d.dst = parsed
	}

	ledger, ledgerErrs := loadLedger(lookup)
	errs = append(errs, ledgerErrs...)
	cfg.Ledger = ledger

	if err := errors.Join(errs...); err != nil {
		return Config{}, fmt.Errorf("invalid configuration: %w", err)
	}
	return cfg, nil
}

// Addr returns the listen address for the HTTP server.
func (c Config) Addr() string {
	return fmt.Sprintf(":%d", c.Port)
}

func loadLedger(lookup func(string) (string, bool)) (*LedgerConfig, []error) {
	get := func(key, fallback string) string {
		if v, ok := lookup(key); ok && strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
		return fallback
	}
	dbURL := get("DATABASE_URL", "")
	if dbURL == "" {
		return nil, nil
	}
	var errs []error
	if !strings.HasPrefix(dbURL, "postgres://") && !strings.HasPrefix(dbURL, "postgresql://") {
		errs = append(errs, errors.New("DATABASE_URL: must be a postgres:// URL"))
	}
	lc := &LedgerConfig{
		DatabaseURL:   dbURL,
		Network:       get("HEDERA_NETWORK", "hedera:testnet"),
		MirrorNodeURL: get("HEDERA_MIRROR_NODE_URL", "https://testnet.mirrornode.hedera.com"),
		SyncInterval:  defaultSyncInterval,
	}
	if lc.Network != "hedera:testnet" {
		errs = append(errs, fmt.Errorf("HEDERA_NETWORK: %q is not allowed, only hedera:testnet (no mainnet by default)", lc.Network))
	}
	if !strings.HasPrefix(lc.MirrorNodeURL, "https://") && !strings.HasPrefix(lc.MirrorNodeURL, "http://") {
		errs = append(errs, fmt.Errorf("HEDERA_MIRROR_NODE_URL: %q is not an http(s) URL", lc.MirrorNodeURL))
	}
	lists := []struct {
		key      string
		fallback string
		dst      *[]string
		required bool
	}{
		{"LEDGER_AGENT_ACCOUNTS", "", &lc.Agents, true},
		{"LEDGER_TEAM_ACCOUNTS", "", &lc.TeamAccounts, false},
		{"X402_FACILITATOR_ACCOUNTS", defaultFacilitators, &lc.Facilitators, false},
	}
	for _, l := range lists {
		ids, err := parseAccounts(l.key, get(l.key, l.fallback))
		if err != nil {
			errs = append(errs, err)
			continue
		}
		if l.required && len(ids) == 0 {
			errs = append(errs, fmt.Errorf("%s: required when DATABASE_URL is set (comma-separated 0.0.x ids)", l.key))
		}
		*l.dst = ids
	}
	if v := get("LEDGER_SYNC_INTERVAL", ""); v != "" {
		d, err := time.ParseDuration(v)
		if err != nil || d < time.Second {
			errs = append(errs, fmt.Errorf("LEDGER_SYNC_INTERVAL: %q is not a duration of at least 1s", v))
		} else {
			lc.SyncInterval = d
		}
	}
	return lc, errs
}

func parseAccounts(key, value string) ([]string, error) {
	var ids []string
	for _, part := range strings.Split(value, ",") {
		id := strings.TrimSpace(part)
		if id == "" {
			continue
		}
		if !entityID.MatchString(id) {
			return nil, fmt.Errorf("%s: %q is not an account id like 0.0.12345", key, id)
		}
		ids = append(ids, id)
	}
	return ids, nil
}

func parseEnvironment(v string) (Environment, error) {
	switch env := Environment(strings.ToLower(strings.TrimSpace(v))); env {
	case EnvDevelopment, EnvTest, EnvProduction:
		return env, nil
	default:
		return "", fmt.Errorf("APP_ENV: %q is not one of development, test, production", v)
	}
}
