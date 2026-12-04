# Gangstapp API — developer commands. Run `make help` to list them.

GOLANGCI_LINT_VERSION := v2.15.0
VERSION ?= $(shell git rev-parse --short HEAD 2>/dev/null || echo dev)
LDFLAGS := -s -w -X main.version=$(VERSION)

.DEFAULT_GOAL := help

.PHONY: help
help: ## List available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

.PHONY: run
run: ## Run the API locally (reads env vars, see ../../.env.example)
	go run ./cmd/api

.PHONY: build
build: ## Build the API binary into bin/api
	CGO_ENABLED=0 go build -trimpath -ldflags "$(LDFLAGS)" -o bin/api ./cmd/api

.PHONY: test
test: ## Run tests with the race detector and coverage
	go test -race -count=1 -coverprofile=coverage.out ./...

.PHONY: cover
cover: test ## Show per-function coverage
	go tool cover -func=coverage.out

.PHONY: fmt
fmt: ## Format code
	go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_LINT_VERSION) fmt

.PHONY: lint
lint: ## Run golangci-lint
	go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_LINT_VERSION) run

.PHONY: tidy
tidy: ## Tidy and verify go.mod
	go mod tidy
	go mod verify

.PHONY: check
check: lint test ## Everything CI runs for the API
