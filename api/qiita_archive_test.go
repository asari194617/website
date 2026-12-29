package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

type qiitaArchiveTransport http.HandlerFunc

func (transport qiitaArchiveTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	response := httptest.NewRecorder()
	transport(response, request)
	return response.Result(), nil
}

func TestSameDayPublicationsKeepNewestFirstAfterRestart(t *testing.T) {
	const feed = `<feed xmlns="http://www.w3.org/2005/Atom">%s</feed>`
	client := &http.Client{Transport: qiitaArchiveTransport(func(w http.ResponseWriter, r *http.Request) {
		var body string
		switch r.URL.Path {
		case "/qiita":
			body = fmt.Sprintf(feed, "")
		case "/archive":
			body = `[
				{"title":"News18","created_at":"2026-12-28T18:00:00+09:00","url":"https://qiita.com/asari194617/items/18"},
				{"title":"News15","created_at":"2026-12-28T15:00:00+09:00","url":"https://qiita.com/asari194617/items/15"},
				{"title":"News12","created_at":"2026-12-28T12:00:00+09:00","url":"https://qiita.com/asari194617/items/12"},
				{"title":"News09","created_at":"2026-12-28T09:00:00+09:00","url":"https://qiita.com/asari194617/items/09"}
			]`
		case "/speaker":
			// Same instant as News12, with the URL breaking the tie.
			body = fmt.Sprintf(feed, atomEntry("Talk12", "2026-12-28T03:00:00Z", "https://speakerdeck.com/asari194617/talk", "published"))
		default:
			t.Fatalf("unexpected request: %s", r.URL)
		}
		if _, err := fmt.Fprint(w, body); err != nil {
			t.Fatal(err)
		}
	})}
	api := &service{
		path:    filepath.Join(t.TempDir(), "publications.json"),
		sources: sources{client, "http://test.example/qiita", "http://test.example/archive", "http://test.example/speaker"},
	}
	if err := api.refresh(t.Context()); err != nil {
		t.Fatal(err)
	}
	restarted := &service{path: api.path}
	if err := restarted.load(); err != nil {
		t.Fatal(err)
	}
	saved := restarted.current.Load()
	if !bytes.Equal(api.current.Load().body, saved.body) {
		t.Fatal("restart changed the publications response")
	}
	want := []string{"News18", "News15", "News12", "Talk12", "News09"}
	if len(saved.Items) != len(want) {
		t.Fatalf("got %d publications, want %d", len(saved.Items), len(want))
	}
	for i, item := range saved.Items {
		if item.Title != want[i] || item.Date != "2026-12-28" {
			t.Errorf("item %d = %s on %s, want %s on 2026-12-28", i, item.Title, item.Date, want[i])
		}
	}
}

func TestArchivePageConsistency(t *testing.T) {
	const articleURL = "https://qiita.com/asari194617/items/"
	const feed = `<feed xmlns="http://www.w3.org/2005/Atom">%s</feed>`
	cases := []struct {
		name      string
		total     string
		lastURL   string
		wantError string
	}{
		{"duplicate URL across pages", "101", articleURL + "100?utm_source=archive#section", "duplicate Qiita archive article"},
		{"last page missing count and article", "", "", "article count was smaller"},
		{"valid last page with count", "101", articleURL + "101", ""},
		{"valid last page without count", "", articleURL + "101", ""},
		{"last page missing article", "101", "", "article count was smaller"},
		{"last page reports contradictory count", "100", "", "total count reported by Qiita changed"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			refreshing := false
			writeJSON := func(w http.ResponseWriter, items []map[string]string) {
				t.Helper()
				if err := json.NewEncoder(w).Encode(items); err != nil {
					t.Fatal(err)
				}
			}
			newArticle := func(title, url string) map[string]string {
				return map[string]string{"title": title, "created_at": testInstant, "url": url}
			}
			writeFeed := func(w http.ResponseWriter, title, url string) {
				t.Helper()
				if _, err := fmt.Fprintf(w, feed, atomEntry(title, testInstant, url, "updated")); err != nil {
					t.Fatal(err)
				}
			}
			client := &http.Client{Transport: qiitaArchiveTransport(func(w http.ResponseWriter, r *http.Request) {
				switch r.URL.Path {
				case "/qiita":
					writeFeed(w, "Feed title", articleURL+"1?utm_source=rss")
				case "/speaker":
					writeFeed(w, "A talk", "https://speakerdeck.com/asari194617/talk")
				case "/archive":
					switch r.URL.Query().Get("page") {
					case "1":
						w.Header().Set("Total-Count", "101")
						articles := make([]map[string]string, 0, 100)
						for id := 1; id <= 100; id++ {
							articles = append(articles, newArticle(fmt.Sprintf("Article %d", id), articleURL+strconv.Itoa(id)))
						}
						writeJSON(w, articles)
					case "2":
						total, url, title := "101", articleURL+"101", "Original article 101"
						if refreshing {
							total, url, title = tc.total, tc.lastURL, "Updated article 101"
						}
						if total != "" {
							w.Header().Set("Total-Count", total)
						}
						if url == "" {
							writeJSON(w, []map[string]string{})
						} else {
							writeJSON(w, []map[string]string{newArticle(title, url)})
						}
					default:
						t.Fatalf("unexpected archive page: %s", r.URL)
					}
				default:
					t.Fatalf("unexpected request: %s", r.URL)
				}
			})}
			api := &service{
				path:    filepath.Join(t.TempDir(), "publications.json"),
				sources: sources{client, "http://test.example/qiita", "http://test.example/archive", "http://test.example/speaker"},
			}
			if err := api.refresh(t.Context()); err != nil {
				t.Fatalf("seed complete snapshot: %v", err)
			}
			before := api.current.Load()
			if len(before.Items) != 102 {
				t.Fatalf("expected 101 articles and one talk, got %d items", len(before.Items))
			}
			saved, err := os.ReadFile(api.path)
			if err != nil {
				t.Fatal(err)
			}

			refreshing = true
			err = api.refresh(t.Context())
			after := api.current.Load()
			persisted, readErr := os.ReadFile(api.path)
			if readErr != nil {
				t.Fatal(readErr)
			}
			if tc.wantError != "" {
				if err == nil || !strings.Contains(err.Error(), tc.wantError) {
					t.Errorf("refresh error = %v, want %q", err, tc.wantError)
				}
				if before != after || !bytes.Equal(saved, persisted) {
					t.Fatal("incomplete archive changed the live or stored snapshot")
				}
				return
			}

			if err != nil {
				t.Fatal(err)
			}
			if len(after.Items) != 102 || !bytes.Contains(persisted, []byte("Updated article 101")) {
				t.Fatalf("expected an updated archive of 102 items, got %d items", len(after.Items))
			}
		})
	}
}
