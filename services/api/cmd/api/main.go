// Command api starts the Gangstapp HTTP API.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/config"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/httpapi"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/ledger"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/logging"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/postgres"
)

// version is overridden at build time: -ldflags "-X main.version=<git sha>".
var version = "dev"

func main() {
	if err := runWithSignals(); err != nil {
		fmt.Fprintf(os.Stderr, "api: %v\n", err)
		os.Exit(1)
	}
}

// runWithSignals cancels the server context on SIGINT/SIGTERM. It is separate
// from main so its deferred cleanup runs before any os.Exit.
func runWithSignals() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	return run(ctx, os.LookupEnv)
}

// run holds the whole lifecycle so it can return errors instead of exiting,
// which keeps main tiny and run testable.
func run(ctx context.Context, lookupEnv func(string) (string, bool)) error {
	cfg, err := config.Load(lookupEnv)
	if err != nil {
		return err
	}

	logger := logging.New(os.Stdout, cfg.LogLevel)

	deps := httpapi.Deps{Logger: logger, Version: version}
	if cfg.Ledger != nil {
		stopLedger, ledgerDeps, err := startLedger(ctx, cfg.Ledger, logger)
		if err != nil {
			return err
		}
		defer stopLedger()
		deps.Ledger = ledgerDeps
	}

	srv := &http.Server{
		Addr:              cfg.Addr(),
		Handler:           httpapi.NewRouter(deps),
		ReadTimeout:       cfg.ReadTimeout,
		ReadHeaderTimeout: cfg.ReadTimeout,
		WriteTimeout:      cfg.WriteTimeout,
		ErrorLog:          slog.NewLogLogger(logger.Handler(), slog.LevelError),
		BaseContext:       func(net.Listener) context.Context { return ctx },
	}

	serveErr := make(chan error, 1)
	go func() {
		logger.Info("api listening", slog.String("addr", srv.Addr), slog.String("env", string(cfg.Env)), slog.String("version", version))
		serveErr <- srv.ListenAndServe()
	}()

	select {
	case err := <-serveErr:
		return fmt.Errorf("server stopped: %w", err)
	case <-ctx.Done():
	}

	logger.Info("shutting down")
	// The parent ctx is already cancelled, so shutdown gets a fresh deadline.
	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), cfg.ShutdownTimeout)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("graceful shutdown: %w", err)
	}
	if err := <-serveErr; err != nil && !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("server stopped: %w", err)
	}
	logger.Info("shutdown complete")
	return nil
}

// startLedger connects to Postgres, applies migrations and starts the
// background sync of the agents' accounts. The returned stop function waits
// for the sync loop and closes the database.
func startLedger(ctx context.Context, cfg *config.LedgerConfig, logger *slog.Logger) (func(), *httpapi.LedgerDeps, error) {
	pool, err := postgres.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return nil, nil, err
	}
	applied, err := postgres.Migrate(ctx, pool)
	if err != nil {
		pool.Close()
		return nil, nil, err
	}
	if len(applied) > 0 {
		logger.Info("database migrated", slog.Any("applied", applied))
	}

	store := postgres.NewLedgerStore(pool)
	syncer := &ledger.Syncer{
		Store:  store,
		Source: hedera.NewMirrorClient(cfg.MirrorNodeURL, nil),
		Policy: ledger.Policy{
			Network:      cfg.Network,
			TeamAccounts: set(cfg.TeamAccounts),
			Facilitators: set(cfg.Facilitators),
		},
		Agents: cfg.Agents,
		Logger: logger,
	}

	syncCtx, cancel := context.WithCancel(ctx)
	done := make(chan struct{})
	go func() {
		defer close(done)
		syncer.Run(syncCtx, cfg.SyncInterval)
	}()
	logger.Info("ledger enabled", slog.Any("agents", cfg.Agents), slog.Duration("sync_interval", cfg.SyncInterval))

	stop := func() {
		cancel()
		<-done
		pool.Close()
	}
	return stop, &httpapi.LedgerDeps{Reader: store, Network: cfg.Network, Agents: set(cfg.Agents)}, nil
}

func set(ids []string) map[string]bool {
	m := make(map[string]bool, len(ids))
	for _, id := range ids {
		m[id] = true
	}
	return m
}
