// Package httpapi wires the HTTP routes, handlers and middleware of the API.
package httpapi

import (
	"log/slog"
	"net/http"
)

// Deps groups what the HTTP layer needs. New domain services are added here
// as fields, keeping handlers free of global state.
type Deps struct {
	Logger  *slog.Logger
	Version string
}

// NewRouter returns the root handler with all routes and middleware applied.
func NewRouter(deps Deps) http.Handler {
	mux := http.NewServeMux()

	// Liveness probe for containers and load balancers.
	mux.HandleFunc("GET /healthz", healthHandler(deps.Version))

	// Versioned public API.
	mux.HandleFunc("GET /api/v1/health", healthHandler(deps.Version))

	// Order matters: request ID first so every later layer can log it.
	return requestID(recoverer(deps.Logger)(requestLogger(deps.Logger)(jsonUnmatched(mux))))
}
