package main

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestPublicationFreshnessLogsTransitions(t *testing.T) {
	lastSuccess := time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)
	recovered := lastSuccess.Add(3 * time.Hour)
	var logs bytes.Buffer
	freshness := publicationFreshness{logger: slog.New(slog.NewJSONHandler(&logs, nil))}

	for _, step := range []struct {
		name        string
		now         time.Time
		lastSuccess time.Time
		level       string
		message     string
		age         string
	}{
		{name: "hourly update", now: lastSuccess.Add(time.Hour), lastSuccess: lastSuccess},
		{name: "short failure", now: lastSuccess.Add(65 * time.Minute), lastSuccess: lastSuccess},
		{name: "within threshold", now: lastSuccess.Add(2*time.Hour - time.Second), lastSuccess: lastSuccess},
		{
			name: "stopped at threshold", now: lastSuccess.Add(2 * time.Hour), lastSuccess: lastSuccess,
			level: "WARN", message: "publication snapshot stale", age: "2h0m0s",
		},
		{name: "retry", now: lastSuccess.Add(125 * time.Minute), lastSuccess: lastSuccess},
		{
			name: "recovered", now: recovered.Add(time.Second), lastSuccess: recovered,
			level: "INFO", message: "publication snapshot recovered", age: "1s",
		},
		{name: "next update", now: recovered.Add(time.Hour), lastSuccess: recovered.Add(time.Hour)},
		{
			name: "stopped again", now: recovered.Add(3 * time.Hour), lastSuccess: recovered.Add(time.Hour),
			level: "WARN", message: "publication snapshot stale", age: "2h0m0s",
		},
	} {
		t.Run(step.name, func(t *testing.T) {
			logs.Reset()
			freshness.observe(step.now, step.lastSuccess)
			if step.level == "" {
				if logs.Len() != 0 {
					t.Fatalf("unexpected event: %s", logs.Bytes())
				}
				return
			}
			var event struct {
				Level       string    `json:"level"`
				Message     string    `json:"msg"`
				LastSuccess time.Time `json:"last_success"`
				Age         string    `json:"age"`
			}
			if err := json.Unmarshal(logs.Bytes(), &event); err != nil {
				t.Fatalf("expected one event: %v (%s)", err, logs.Bytes())
			}
			if event.Level != step.level || event.Message != step.message ||
				!event.LastSuccess.Equal(step.lastSuccess) || event.Age != step.age {
				t.Fatalf("unexpected event: %s", logs.Bytes())
			}
		})
	}
}

func TestOldPublicationSnapshotRemainsHealthyAndAvailable(t *testing.T) {
	lastSuccess := time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)
	api := &service{path: filepath.Join(t.TempDir(), "publications.json")}
	const saved = `{"updatedAt":"2026-12-26T12:00:00Z","items":[{"title":"An article","source":"Qiita","kind":"記事","date":"2025-01-01","url":"https://qiita.com/asari194617/items/example"}]}`
	if err := os.WriteFile(api.path, []byte(saved), 0600); err != nil {
		t.Fatal(err)
	}
	if err := api.load(); err != nil {
		t.Fatal(err)
	}
	var logs bytes.Buffer
	freshness := publicationFreshness{logger: slog.New(slog.NewTextHandler(&logs, nil))}
	freshness.observe(lastSuccess.Add(3*time.Hour), api.current.Load().UpdatedAt)
	if !freshness.stale {
		t.Fatal("expected the snapshot to be stale")
	}

	handler := api.handler()
	health := httptest.NewRecorder()
	handler.ServeHTTP(health, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if health.Code != http.StatusNoContent {
		t.Fatalf("health returned HTTP %d", health.Code)
	}
	publications := httptest.NewRecorder()
	handler.ServeHTTP(publications, httptest.NewRequest(http.MethodGet, "/v1/publications", nil))
	if publications.Code != http.StatusOK {
		t.Fatalf("publications returned HTTP %d", publications.Code)
	}
	var served snapshot
	if err := json.Unmarshal(publications.Body.Bytes(), &served); err != nil {
		t.Fatal(err)
	}
	if !served.UpdatedAt.Equal(lastSuccess) || len(served.Items) != 1 || served.Items[0].Title != "An article" {
		t.Fatalf("unexpected snapshot: %+v", served)
	}
}
