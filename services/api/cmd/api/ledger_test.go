package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"sort"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
	"github.com/Yawok-Labs/Gangstapp/services/api/internal/postgres"
)

func TestRunFailsWhenTheDatabaseIsUnreachable(t *testing.T) {
	t.Parallel()
	env := map[string]string{
		"API_PORT":              strconv.Itoa(freePort(t)),
		"LOG_LEVEL":             "error",
		"DATABASE_URL":          fmt.Sprintf("postgres://u:p@127.0.0.1:%d/none?connect_timeout=1", freePort(t)),
		"LEDGER_AGENT_ACCOUNTS": "0.0.11750901",
	}
	lookup := func(key string) (string, bool) { v, ok := env[key]; return v, ok }
	if err := run(context.Background(), lookup); err == nil || !strings.Contains(err.Error(), "postgres") {
		t.Fatalf("run() = %v, want a postgres error", err)
	}
}

// fixtureMirror serves the agent's real testnet transactions (newest first, one page).
func fixtureMirror(t *testing.T) *httptest.Server {
	t.Helper()
	raw, err := os.ReadFile("../../internal/ledger/testdata/mirror_transactions.json")
	if err != nil {
		t.Fatal(err)
	}
	var byName map[string]hedera.Transaction
	if err := json.Unmarshal(raw, &byName); err != nil {
		t.Fatal(err)
	}
	var txs []hedera.Transaction
	for _, tx := range byName {
		txs = append(txs, tx)
	}
	sort.Slice(txs, func(i, j int) bool {
		return hedera.CompareTimestamps(txs[i].ConsensusTimestamp, txs[j].ConsensusTimestamp) > 0
	})
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{"transactions": txs, "links": map[string]any{"next": nil}})
	}))
}

func TestRunSyncsTheLedgerAndServesTheSummary(t *testing.T) {
	t.Parallel()
	dbURL := os.Getenv("TEST_DATABASE_URL")
	if dbURL == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	admin, err := postgres.Open(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	schema := fmt.Sprintf("main_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_, _ = admin.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE")
		admin.Close()
	})
	sep := "?"
	if strings.Contains(dbURL, "?") {
		sep = "&"
	}

	mirror := fixtureMirror(t)
	defer mirror.Close()

	port := freePort(t)
	env := map[string]string{
		"API_PORT":               strconv.Itoa(port),
		"LOG_LEVEL":              "error",
		"DATABASE_URL":           dbURL + sep + "search_path=" + schema,
		"HEDERA_MIRROR_NODE_URL": mirror.URL,
		"LEDGER_AGENT_ACCOUNTS":  "0.0.11750901",
		"LEDGER_TEAM_ACCOUNTS":   "0.0.10486953",
		"LEDGER_SYNC_INTERVAL":   "1s",
	}
	lookup := func(key string) (string, bool) { v, ok := env[key]; return v, ok }
	runCtx, cancel := context.WithCancel(ctx)
	done := make(chan error, 1)
	go func() { done <- run(runCtx, lookup) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("run() on shutdown: %v", err)
		}
	}()

	url := fmt.Sprintf("http://127.0.0.1:%d/api/v1/agents/0.0.11750901/ledger/summary", port)
	client := &http.Client{Timeout: time.Second}
	deadline := time.Now().Add(10 * time.Second)
	for {
		var body struct {
			Revenue struct {
				Total struct{ Hbar string } `json:"total"`
				Team  struct{ Hbar string } `json:"team"`
			} `json:"revenue"`
			Sync *struct{} `json:"sync"`
		}
		resp, err := client.Get(url)
		if err == nil {
			_ = json.NewDecoder(resp.Body).Decode(&body)
			_ = resp.Body.Close()
			// Card (1 ℏ) + report (0.1 ℏ), both paid by the team's buyer.
			if body.Sync != nil && body.Revenue.Total.Hbar == "1.1" && body.Revenue.Team.Hbar == "1.1" {
				return
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("ledger never synced: err=%v body=%+v", err, body)
		}
		time.Sleep(50 * time.Millisecond)
	}
}
