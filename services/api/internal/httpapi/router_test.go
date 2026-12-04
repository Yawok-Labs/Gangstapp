package httpapi_test

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/Yawok-Labs/Gangstapp/services/api/internal/httpapi"
)

func newTestRouter(t *testing.T, logs io.Writer) http.Handler {
	t.Helper()
	if logs == nil {
		logs = io.Discard
	}
	return httpapi.NewRouter(httpapi.Deps{
		Logger:  slog.New(slog.NewJSONHandler(logs, nil)),
		Version: "test-version",
	})
}

func TestHealthEndpoints(t *testing.T) {
	t.Parallel()

	router := newTestRouter(t, nil)

	for _, path := range []string{"/healthz", "/api/v1/health"} {
		t.Run(path, func(t *testing.T) {
			t.Parallel()

			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))

			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
			}
			if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
				t.Errorf("Content-Type = %q, want application/json", ct)
			}

			var body httpapi.HealthResponse
			if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
				t.Fatalf("decode body: %v", err)
			}
			want := httpapi.HealthResponse{Status: "ok", Version: "test-version"}
			if body != want {
				t.Errorf("body = %+v, want %+v", body, want)
			}
		})
	}
}

func TestHealthRejectsWrongMethod(t *testing.T) {
	t.Parallel()

	rec := httptest.NewRecorder()
	newTestRouter(t, nil).ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/healthz", nil))

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusMethodNotAllowed)
	}
	if allow := rec.Header().Get("Allow"); !strings.Contains(allow, http.MethodGet) {
		t.Errorf("Allow = %q, should include GET", allow)
	}
	var body httpapi.ErrorResponse
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.Error.Code != "method_not_allowed" {
		t.Errorf("error code = %q, want method_not_allowed", body.Error.Code)
	}
}

func TestUnknownRouteReturnsJSONError(t *testing.T) {
	t.Parallel()

	rec := httptest.NewRecorder()
	newTestRouter(t, nil).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/nope", nil))

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
	}
	var body httpapi.ErrorResponse
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.Error.Code != "not_found" {
		t.Errorf("error code = %q, want %q", body.Error.Code, "not_found")
	}
}

func TestRequestIDIsGeneratedWhenMissing(t *testing.T) {
	t.Parallel()

	rec := httptest.NewRecorder()
	newTestRouter(t, nil).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))

	if id := rec.Header().Get(httpapi.RequestIDHeader); len(id) != 24 {
		t.Errorf("generated request ID = %q, want 24 hex chars", id)
	}
}

func TestRequestIDIsPropagatedWhenValid(t *testing.T) {
	t.Parallel()

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set(httpapi.RequestIDHeader, "client-abc_123")
	rec := httptest.NewRecorder()
	newTestRouter(t, nil).ServeHTTP(rec, req)

	if got := rec.Header().Get(httpapi.RequestIDHeader); got != "client-abc_123" {
		t.Errorf("request ID = %q, want %q", got, "client-abc_123")
	}
}

func TestRequestIDIsReplacedWhenUnsafe(t *testing.T) {
	t.Parallel()

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set(httpapi.RequestIDHeader, "bad id\nwith newline")
	rec := httptest.NewRecorder()
	newTestRouter(t, nil).ServeHTTP(rec, req)

	if got := rec.Header().Get(httpapi.RequestIDHeader); got == "bad id\nwith newline" || len(got) != 24 {
		t.Errorf("unsafe request ID should be replaced, got %q", got)
	}
}

func TestRequestsAreLogged(t *testing.T) {
	t.Parallel()

	var logs bytes.Buffer
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	req.Header.Set(httpapi.RequestIDHeader, "log-check")
	newTestRouter(t, &logs).ServeHTTP(httptest.NewRecorder(), req)

	var entry map[string]any
	if err := json.Unmarshal(logs.Bytes(), &entry); err != nil {
		t.Fatalf("log line is not JSON: %v (%q)", err, logs.String())
	}
	checks := map[string]any{
		"msg":        "http request",
		"request_id": "log-check",
		"method":     "GET",
		"path":       "/healthz",
		"status":     float64(http.StatusOK),
	}
	for key, want := range checks {
		if entry[key] != want {
			t.Errorf("log %q = %v, want %v", key, entry[key], want)
		}
	}
}
