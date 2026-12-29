package main

import (
	"bytes"
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"log"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"slices"
	"sync/atomic"
	"syscall"
	"time"
)

const siteOrigin = "https://asari194617.com"

type snapshot struct {
	Items     []publication `json:"items"`
	UpdatedAt time.Time     `json:"updatedAt"`
	body      []byte
}

// encode prepares the response before the snapshot is persisted or published.
// A snapshot and its response bytes are immutable after publication.
func (s *snapshot) encode() error {
	var body bytes.Buffer
	if err := json.NewEncoder(&body).Encode(s); err != nil {
		return err
	}
	s.body = body.Bytes()
	return nil
}

type service struct {
	current atomic.Pointer[snapshot]
	path    string
	sources sources
}

func (s *service) load() error {
	data, err := os.ReadFile(s.path)
	if err != nil {
		return err
	}
	var current snapshot
	if err := json.Unmarshal(data, &current); err != nil {
		return err
	}
	if current.UpdatedAt.IsZero() || len(current.Items) == 0 {
		return errors.New("publication snapshot is empty")
	}
	if err := current.encode(); err != nil {
		return err
	}
	s.current.Store(&current)
	return nil
}

func (s *service) refresh(ctx context.Context) error {
	items, err := s.sources.fetch(ctx)
	if err != nil {
		return err
	}
	if len(items) == 0 {
		return errors.New("upstream publication list is empty")
	}
	index := make(map[string]publication, len(items))
	for _, item := range items {
		index[item.URL] = item
	}
	current := snapshot{
		Items:     make([]publication, 0, len(index)),
		UpdatedAt: time.Now().UTC(),
	}
	for _, item := range index {
		current.Items = append(current.Items, item)
	}
	slices.SortFunc(current.Items, func(first, second publication) int {
		return cmp.Or(second.publishedAt.Compare(first.publishedAt), cmp.Compare(first.URL, second.URL))
	})
	if err := current.encode(); err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(s.path), ".publications-*")
	if err != nil {
		return err
	}
	defer func() { _ = os.Remove(file.Name()) }()
	_, writeErr := file.Write(current.body)
	if err := errors.Join(writeErr, file.Close()); err != nil {
		return err
	}
	if err := os.Rename(file.Name(), s.path); err != nil {
		return err
	}
	s.current.Store(&current)
	return nil
}

func (s *service) poll(ctx context.Context, interval time.Duration) {
	freshness := publicationFreshness{logger: slog.Default()}
	checkFreshness := func() {
		if current := s.current.Load(); current != nil {
			freshness.observe(time.Now(), current.UpdatedAt)
		}
	}
	checkFreshness()
	for {
		fetchCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
		err := s.refresh(fetchCtx)
		cancel()
		delay := interval
		if err != nil {
			log.Printf("publication refresh: %v", err)
			delay = min(interval, 5*time.Minute)
		}
		checkFreshness()
		timer := time.NewTimer(delay)
		select {
		case <-timer.C:
		case <-ctx.Done():
			timer.Stop()
			return
		}
	}
}

func (s *service) handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		if s.current.Load() == nil {
			http.Error(w, "Waiting for publications", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("GET /v1/publications", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Vary", "Origin")
		if r.Header.Get("Origin") == siteOrigin {
			w.Header().Set("Access-Control-Allow-Origin", siteOrigin)
		}
		current := s.current.Load()
		if current == nil {
			http.Error(w, "Waiting for publications", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "public, max-age=300")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if _, err := w.Write(current.body); err != nil {
			log.Printf("publication response: %v", err)
		}
	})
	return mux
}

func envOr(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	api := &service{
		path: envOr("PUBLICATIONS_FILE", "publications.json"),
		sources: sources{
			client:  &http.Client{Timeout: 15 * time.Second},
			qiita:   qiitaFeed,
			archive: qiitaArchive,
			speaker: speakerFeed,
		},
	}
	if err := api.load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		log.Printf("publication snapshot: %v", err)
	}
	go api.poll(ctx, time.Hour)
	server := &http.Server{
		Addr:              envOr("LISTEN_ADDR", "127.0.0.1:18082"),
		Handler:           api.handler(),
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       30 * time.Second,
	}
	go func() {
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatal(err)
		}
	}()
	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil {
		log.Print(err)
	}
}
