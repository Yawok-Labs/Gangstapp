package hedera_test

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/hedera"
)

func tx(ts string) string {
	return fmt.Sprintf(`{"transaction_id":"0.0.5-%s","consensus_timestamp":%q,"name":"CRYPTOTRANSFER","result":"SUCCESS","charged_tx_fee":1,"memo_base64":"","transfers":[]}`,
		strings.Replace(ts, ".", "-", 1), ts)
}

// Two pages, newest first, like the Mirror Node with order=desc.
func pagedMirror(t *testing.T) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("account.id") != "0.0.42" {
			http.Error(w, "unexpected account", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if r.URL.Query().Get("page") == "2" {
			fmt.Fprintf(w, `{"transactions":[%s,%s],"links":{"next":null}}`, tx("1700000002.000000000"), tx("1700000001.000000000"))
			return
		}
		fmt.Fprintf(w, `{"transactions":[%s,%s],"links":{"next":"/api/v1/transactions?account.id=0.0.42&page=2"}}`,
			tx("1700000004.000000000"), tx("1700000003.000000000"))
	}))
}

func TestTransactionsAfterReturnsOldestFirstAcrossPages(t *testing.T) {
	t.Parallel()
	srv := pagedMirror(t)
	defer srv.Close()

	got, err := hedera.NewMirrorClient(srv.URL, srv.Client()).TransactionsAfter(context.Background(), "0.0.42", "", 100)
	if err != nil {
		t.Fatal(err)
	}
	var stamps []string
	for _, tx := range got {
		stamps = append(stamps, tx.ConsensusTimestamp)
	}
	want := "1700000001.000000000 1700000002.000000000 1700000003.000000000 1700000004.000000000"
	if strings.Join(stamps, " ") != want {
		t.Fatalf("order = %v", stamps)
	}
}

func TestTransactionsAfterStopsAtTheCursor(t *testing.T) {
	t.Parallel()
	srv := pagedMirror(t)
	defer srv.Close()

	got, err := hedera.NewMirrorClient(srv.URL, srv.Client()).
		TransactionsAfter(context.Background(), "0.0.42", "1700000002.000000000", 100)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].ConsensusTimestamp != "1700000003.000000000" {
		t.Fatalf("got %+v", got)
	}
}

func TestTransactionsAfterLimitsOneSync(t *testing.T) {
	t.Parallel()
	srv := pagedMirror(t)
	defer srv.Close()

	_, err := hedera.NewMirrorClient(srv.URL, srv.Client()).TransactionsAfter(context.Background(), "0.0.42", "", 1)
	if !errors.Is(err, hedera.ErrTooManyTransactions) {
		t.Fatalf("err = %v, want ErrTooManyTransactions", err)
	}
}

func TestMirrorClientRefusesForeignNextLinks(t *testing.T) {
	t.Parallel()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprint(w, `{"transactions":[],"links":{"next":"https://evil.example/api/v1/x"}}`)
	}))
	defer srv.Close()

	_, err := hedera.NewMirrorClient(srv.URL, srv.Client()).TransactionsAfter(context.Background(), "0.0.42", "", 10)
	if err == nil || !strings.Contains(err.Error(), "refusing") {
		t.Fatalf("err = %v, want refusal", err)
	}
}

func TestMirrorClientReportsHTTPErrors(t *testing.T) {
	t.Parallel()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, "down", http.StatusServiceUnavailable)
	}))
	defer srv.Close()

	_, err := hedera.NewMirrorClient(srv.URL, srv.Client()).TransactionsAfter(context.Background(), "0.0.42", "", 10)
	if err == nil || !strings.Contains(err.Error(), "503") {
		t.Fatalf("err = %v", err)
	}
	if _, err := hedera.NewMirrorClient(srv.URL, nil).TransactionsAfter(context.Background(), "bad", "", 10); err == nil {
		t.Fatal("invalid account must fail")
	}
}

func TestMemo(t *testing.T) {
	t.Parallel()
	if got := (hedera.Transaction{MemoBase64: "R2FuZ3N0YXBw"}).Memo(); got != "Gangstapp" {
		t.Fatalf("Memo = %q", got)
	}
	if got := (hedera.Transaction{MemoBase64: "%%%"}).Memo(); got != "" {
		t.Fatalf("bad memo = %q", got)
	}
}
