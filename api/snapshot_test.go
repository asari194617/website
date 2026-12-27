package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

type publicationRoundTripper func(*http.Request) (*http.Response, error)

func (rt publicationRoundTripper) RoundTrip(r *http.Request) (*http.Response, error) {
	return rt(r)
}

func TestConcurrentPublicationResponsesDuringRefresh(t *testing.T) {
	path := filepath.Join(t.TempDir(), "publications.json")
	previous := []byte(`{"items":[{"title":"A saved article","source":"Qiita","kind":"記事","date":"2025-01-03","url":"https://qiita.com/asari194617/items/1"}],"updatedAt":"2025-01-03T00:00:00Z"}` + "\n")
	if err := os.WriteFile(path, previous, 0600); err != nil {
		t.Fatal(err)
	}

	updating := make(chan struct{})
	startRefresh := sync.OnceFunc(func() { close(updating) })
	save := make(chan struct{})
	release := sync.OnceFunc(func() { close(save) })
	defer release()
	const emptyFeed = `<feed xmlns="http://www.w3.org/2005/Atom"></feed>`
	client := &http.Client{Transport: publicationRoundTripper(func(r *http.Request) (*http.Response, error) {
		body := emptyFeed
		headers := make(http.Header)
		switch r.URL.Path {
		case "/archive":
			headers.Set("Total-Count", "1")
			body = `[{"title":"A fresh article","created_at":"2025-01-03T00:00:00Z","url":"https://qiita.com/asari194617/items/2"}]`
		case "/speaker":
			startRefresh()
			<-save
		}
		return &http.Response{StatusCode: 200, Header: headers, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	api := &service{path: path, sources: sources{
		client: client, qiita: "http://local.test/qiita", archive: "http://local.test/archive", speaker: "http://local.test/speaker",
	}}
	if err := api.load(); err != nil {
		t.Fatal(err)
	}
	handler := api.handler()
	read := func() *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodGet, "/v1/publications", nil)
		request.Header.Set("Origin", siteOrigin)
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		return response
	}
	refresh := make(chan error, 1)
	go func() { refresh <- api.refresh(t.Context()) }()
	select {
	case <-updating:
	case err := <-refresh:
		t.Fatalf("refresh exited before fetching all sources: %v", err)
	}
	before := read()
	if before.Code != 200 || !bytes.Equal(before.Body.Bytes(), previous) {
		t.Fatalf("loaded snapshot response: %d %s", before.Code, before.Body)
	}

	const readers = 16
	results := make(chan *httptest.ResponseRecorder, readers)
	start := make(chan struct{})
	for range readers {
		go func() {
			<-start
			results <- read()
		}()
	}
	close(start)
	release()
	if err := <-refresh; err != nil {
		t.Fatal(err)
	}
	latest := read()
	var decoded snapshot
	if err := json.Unmarshal(latest.Body.Bytes(), &decoded); err != nil {
		t.Fatal(err)
	}
	if latest.Code != 200 || len(decoded.Items) != 1 || decoded.Items[0].Title != "A fresh article" ||
		!decoded.UpdatedAt.After(time.Date(2025, 1, 3, 0, 0, 0, 0, time.UTC)) {
		t.Fatalf("updated snapshot response: %d %s", latest.Code, latest.Body)
	}
	saved, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(saved, latest.Body.Bytes()) {
		t.Fatal("saved snapshot differs from the response")
	}
	for range readers {
		response := <-results
		body := response.Body.Bytes()
		if response.Code != http.StatusOK || (!bytes.Equal(body, previous) && !bytes.Equal(body, saved)) {
			t.Errorf("inconsistent response during refresh: %d %s", response.Code, response.Body)
		}
	}
	// A directory blocks the atomic rename after the new body has been encoded.
	api.path = t.TempDir()
	if err := api.refresh(t.Context()); err == nil {
		t.Fatal("refresh succeeded with a directory as the snapshot path")
	}
	if response := read(); response.Code != 200 || !bytes.Equal(response.Body.Bytes(), saved) {
		t.Fatalf("persistence failure changed the response: %d %s", response.Code, response.Body)
	}
}

func BenchmarkSnapshotResponseBody(b *testing.B) {
	for _, count := range []int{16, 1000} {
		b.Run(fmt.Sprint(count), func(b *testing.B) {
			data := snapshot{
				Items:     make([]publication, count),
				UpdatedAt: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
			}
			for i := range data.Items {
				data.Items[i] = publication{
					Title: fmt.Sprintf("Article %d", i+1), Source: "Qiita", Kind: "記事", Date: "2025-01-03",
					URL: fmt.Sprintf("https://qiita.com/asari194617/items/%d", i+1),
				}
			}
			b.Run("encode-each-request", func(b *testing.B) {
				var response bytes.Buffer
				encoder := json.NewEncoder(&response)
				b.ReportAllocs()
				for b.Loop() {
					response.Reset()
					if err := encoder.Encode(&data); err != nil {
						b.Fatal(err)
					}
				}
				if response.Len() == 0 {
					b.Fatal("expected JSON output")
				}
				b.ReportMetric(0, "cached-B/snapshot")
			})
			b.Run("write-preencoded", func(b *testing.B) {
				if err := data.encode(); err != nil {
					b.Fatal(err)
				}
				var response bytes.Buffer
				b.ReportAllocs()
				for b.Loop() {
					response.Reset()
					_, _ = response.Write(data.body)
				}
				if !bytes.Equal(response.Bytes(), data.body) {
					b.Fatal("response differs from the cached body")
				}
				b.ReportMetric(float64(cap(data.body)), "cached-B/snapshot")
			})
		})
	}
}
