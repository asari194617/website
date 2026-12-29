package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strconv"
	"sync/atomic"
	"testing"
	"time"
)

const testInstant = "2025-01-02T17:00:00Z"

func atomEntry(title, date, link, dateTag string) string {
	return fmt.Sprintf("<entry><title>%s</title><%s>%s</%s><link rel=\"self\" href=\"https://invalid.example/feed\"/><link rel=\"alternate\" href=\"%s\"/></entry>",
		title, dateTag, date, dateTag, link)
}

func TestArchiveAndFeedsAreMergedAndCached(t *testing.T) {
	var fail atomic.Bool
	mux := http.NewServeMux()
	mux.HandleFunc("/qiita-feed", func(w http.ResponseWriter, _ *http.Request) {
		if fail.Load() {
			w.WriteHeader(http.StatusBadGateway)
			return
		}
		entry := atomEntry("Feed title", testInstant, "https://qiita.com/asari194617/items/1?utm_source=rss", "updated")
		entry += atomEntry("Article 2", testInstant, "https://qiita.com/asari194617/items/2?", "published")
		if _, err := fmt.Fprintf(w, `<feed xmlns="http://www.w3.org/2005/Atom">%s</feed>`, entry); err != nil {
			t.Error(err)
		}
	})
	mux.HandleFunc("/speaker-feed", func(w http.ResponseWriter, _ *http.Request) {
		entry := atomEntry("A talk", "2026-01-01T00:00:00+09:00", "https://speakerdeck.com/asari194617/talk", "published")
		if _, err := fmt.Fprintf(w, `<feed xmlns="http://www.w3.org/2005/Atom">%s</feed>`, entry); err != nil {
			t.Error(err)
		}
	})
	mux.HandleFunc("/archive", func(w http.ResponseWriter, r *http.Request) {
		page, err := strconv.Atoi(r.URL.Query().Get("page"))
		if err != nil || r.URL.Query().Get("per_page") != "100" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Total-Count", "101")
		articles := make([]map[string]string, 0, 100)
		for id := (page-1)*100 + 1; id <= min(page*100, 101); id++ {
			articles = append(articles, map[string]string{
				"title":      fmt.Sprintf("Article %d", id),
				"created_at": testInstant,
				"url":        fmt.Sprintf("https://qiita.com/asari194617/items/%d", id),
			})
		}
		if err := json.NewEncoder(w).Encode(articles); err != nil {
			t.Error(err)
		}
	})
	remote := httptest.NewServer(mux)
	defer remote.Close()
	api := &service{
		path:    filepath.Join(t.TempDir(), "publications.json"),
		sources: sources{remote.Client(), remote.URL + "/qiita-feed", remote.URL + "/archive", remote.URL + "/speaker-feed"},
	}
	request := func(method, route, origin string) *httptest.ResponseRecorder {
		response := httptest.NewRecorder()
		r := httptest.NewRequest(method, route, nil)
		r.Header.Set("Origin", origin)
		api.handler().ServeHTTP(response, r)
		return response
	}
	if got := request("GET", "/healthz", "").Code; got != 503 {
		t.Fatalf("health without snapshot: HTTP %d", got)
	}
	if got := request("GET", "/v1/publications", siteOrigin).Code; got != 503 {
		t.Fatalf("publications without snapshot: HTTP %d", got)
	}
	if err := api.refresh(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got := request("GET", "/healthz", "").Code; got != 204 {
		t.Fatalf("health with snapshot: HTTP %d", got)
	}
	response := request("GET", "/v1/publications", siteOrigin)
	if response.Code != 200 || response.Header().Get("Access-Control-Allow-Origin") != siteOrigin {
		t.Fatalf("unexpected allowed response: %d %v", response.Code, response.Header())
	}
	for key, want := range map[string]string{
		"Vary": "Origin", "Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff",
	} {
		if got := response.Header().Get(key); got != want {
			t.Errorf("%s: got %q, want %q", key, got, want)
		}
	}
	var result snapshot
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if len(result.Items) != 102 || result.Items[0].Title != "A talk" || result.Items[1].Title != "Article 1" ||
		result.Items[1].Date != "2025-01-03" {
		t.Fatalf("incorrect merged archive: %d items, first entries %v", len(result.Items), result.Items[:min(2, len(result.Items))])
	}
	if got := request("GET", "/v1/publications", "https://example.com").Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("CORS allowed another origin: %s", got)
	}
	if got := request("POST", "/v1/publications", siteOrigin).Code; got != 405 {
		t.Fatalf("publications accepted POST: HTTP %d", got)
	}
	fail.Store(true)
	if err := api.refresh(t.Context()); err == nil {
		t.Fatal("expected a refresh failure")
	}
	if !api.current.Load().UpdatedAt.Equal(result.UpdatedAt) {
		t.Fatal("refresh failure changed the live snapshot")
	}
	if got := request("GET", "/v1/publications", siteOrigin); !bytes.Equal(got.Body.Bytes(), response.Body.Bytes()) {
		t.Fatal("refresh failure changed the response body")
	}
	restarted := &service{path: api.path}
	if err := restarted.load(); err != nil {
		t.Fatal(err)
	}
	if len(restarted.current.Load().Items) != len(result.Items) {
		t.Fatal("restart lost the cached items")
	}
	quit, cancel := context.WithCancel(t.Context())
	cancel()
	restarted.sources = api.sources
	restarted.poll(quit, time.Nanosecond)
}

func TestInvalidSourceDataDoesNotBecomeLinks(t *testing.T) {
	for _, link := range []string{
		"javascript:alert(1)",
		"https://example.com/asari194617/items/1",
		"https://qiita.com/other/items/1",
	} {
		if _, err := newPublication("Title", "Qiita", "記事", testInstant, link, "qiita.com", "/asari194617/items/"); err == nil {
			t.Errorf("accepted unexpected URL %s", link)
		}
	}
	if _, err := newPublication("Title", "Qiita", "記事", "yesterday", "https://qiita.com/asari194617/items/1", "qiita.com", "/asari194617/items/"); err == nil {
		t.Fatal("accepted invalid date")
	}
}

func TestIncompleteArchiveIsRejected(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Total-Count", "2")
		if _, err := fmt.Fprint(w, "[]"); err != nil {
			t.Error(err)
		}
	}))
	defer server.Close()
	source := sources{client: server.Client(), archive: server.URL}
	if _, err := source.allQiita(t.Context()); err == nil {
		t.Fatal("accepted incomplete archive")
	}
}

func TestEnvironmentFallback(t *testing.T) {
	t.Setenv("PUBLICATIONS_TEST", "")
	if got := envOr("PUBLICATIONS_TEST", "fallback"); got != "fallback" {
		t.Fatal(got)
	}
	t.Setenv("PUBLICATIONS_TEST", "override")
	if got := envOr("PUBLICATIONS_TEST", "fallback"); got != "override" {
		t.Fatal(got)
	}
}
