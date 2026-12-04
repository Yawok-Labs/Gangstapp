// Package config loads and validates the API runtime configuration from
// environment variables. It is the only place that reads os env vars.
package config

import (
	"errors"
	"fmt"
	"log/slog"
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
}

// Defaults applied when a variable is not set.
const (
	defaultPort            = 8080
	defaultReadTimeout     = 10 * time.Second
	defaultWriteTimeout    = 15 * time.Second
	defaultShutdownTimeout = 10 * time.Second
)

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

	if err := errors.Join(errs...); err != nil {
		return Config{}, fmt.Errorf("invalid configuration: %w", err)
	}
	return cfg, nil
}

// Addr returns the listen address for the HTTP server.
func (c Config) Addr() string {
	return fmt.Sprintf(":%d", c.Port)
}

func parseEnvironment(v string) (Environment, error) {
	switch env := Environment(strings.ToLower(strings.TrimSpace(v))); env {
	case EnvDevelopment, EnvTest, EnvProduction:
		return env, nil
	default:
		return "", fmt.Errorf("APP_ENV: %q is not one of development, test, production", v)
	}
}
