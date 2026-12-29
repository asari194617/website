package main

import (
	"context"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const (
	qiitaFeed    = "https://qiita.com/asari194617/feed"
	qiitaArchive = "https://qiita.com/api/v2/users/asari194617/items"
	speakerFeed  = "https://speakerdeck.com/asari194617.atom"
)

var japan = time.FixedZone("JST", 9*60*60)

type publication struct {
	Title  string `json:"title"`
	Source string `json:"source"`
	Kind   string `json:"kind"`
	Date   string `json:"date"`
	URL    string `json:"url"`

	// Only needed during refresh. Snapshots preserve the sorted order.
	publishedAt time.Time
}

type sources struct {
	client  *http.Client
	qiita   string
	archive string
	speaker string
}

func (s sources) read(ctx context.Context, endpoint string, decode func(io.Reader, http.Header) error) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "asari194617.com publications")
	resp, err := s.client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("%s returned HTTP %d", req.URL.Host, resp.StatusCode)
	}
	const maxSize = 32 << 20
	body := &io.LimitedReader{R: resp.Body, N: maxSize + 1}
	err = decode(body, resp.Header)
	if body.N == 0 {
		return errors.New("publication source response exceeded its size limit")
	}
	return err
}

func newPublication(title, source, kind, date, rawURL, host, pathPrefix string) (publication, error) {
	link, err := url.Parse(rawURL)
	if err != nil || link.Scheme != "https" || link.Host != host || link.User != nil ||
		!strings.HasPrefix(link.Path, pathPrefix) || link.Path == pathPrefix {
		return publication{}, errors.New("unexpected publication URL")
	}
	instant, err := time.Parse(time.RFC3339, date)
	title = strings.TrimSpace(title)
	if err != nil || title == "" {
		return publication{}, errors.New("publication title or date is missing or invalid")
	}
	link.RawQuery, link.ForceQuery, link.Fragment = "", false, ""
	return publication{
		Title: title, Source: source, Kind: kind,
		Date: instant.In(japan).Format(time.DateOnly), URL: link.String(),
		publishedAt: instant,
	}, nil
}

type atomFeed struct {
	XMLName xml.Name `xml:"http://www.w3.org/2005/Atom feed"`
	Entries []struct {
		Title     string `xml:"title"`
		Published string `xml:"published"`
		Updated   string `xml:"updated"`
		Links     []struct {
			Rel  string `xml:"rel,attr"`
			Href string `xml:"href,attr"`
		} `xml:"link"`
	} `xml:"entry"`
}

func (s sources) atom(ctx context.Context, endpoint, source, kind, host, prefix string) ([]publication, error) {
	var feed atomFeed
	err := s.read(ctx, endpoint, func(body io.Reader, _ http.Header) error {
		return xml.NewDecoder(body).Decode(&feed)
	})
	if err != nil {
		return nil, err
	}
	items := make([]publication, 0, len(feed.Entries))
	for _, entry := range feed.Entries {
		date := entry.Published
		if date == "" {
			date = entry.Updated
		}
		var href string
		for _, link := range entry.Links {
			if link.Rel == "" || link.Rel == "alternate" {
				href = link.Href
				break
			}
		}
		item, err := newPublication(entry.Title, source, kind, date, href, host, prefix)
		if err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, nil
}

func (s sources) allQiita(ctx context.Context) ([]publication, error) {
	type article struct {
		Title     string `json:"title"`
		CreatedAt string `json:"created_at"`
		URL       string `json:"url"`
	}
	const pageSize = 100
	items := []publication{}
	seen := make(map[string]struct{})
	var total *int
	for page := 1; page <= 100; page++ {
		var articles []article
		endpoint := fmt.Sprintf("%s?page=%d&per_page=%d", s.archive, page, pageSize)
		err := s.read(ctx, endpoint, func(body io.Reader, headers http.Header) error {
			if value := headers.Get("Total-Count"); value != "" {
				count, err := strconv.Atoi(value)
				if err != nil || count < 0 {
					return errors.New("invalid Qiita total count")
				}
				if total != nil && count != *total {
					return fmt.Errorf("total count reported by Qiita changed from %d to %d on page %d", *total, count, page)
				}
				total = &count
			}
			return json.NewDecoder(body).Decode(&articles)
		})
		if err != nil {
			return nil, err
		}
		for _, article := range articles {
			item, err := newPublication(article.Title, "Qiita", "記事", article.CreatedAt, article.URL, "qiita.com", "/asari194617/items/")
			if err != nil {
				return nil, err
			}
			if _, duplicate := seen[item.URL]; duplicate {
				return nil, fmt.Errorf("duplicate Qiita archive article %s on page %d", item.URL, page)
			}
			seen[item.URL] = struct{}{}
			items = append(items, item)
		}
		if total != nil {
			switch {
			case len(items) > *total:
				return nil, errors.New("article count exceeded the total reported by Qiita")
			case len(items) == *total:
				return items, nil
			}
		}
		if len(articles) < pageSize {
			if total != nil {
				return nil, errors.New("article count was smaller than the total reported by Qiita")
			}
			return items, nil
		}
	}
	return nil, errors.New("pagination limit exceeded for the Qiita archive")
}

func (s sources) fetch(ctx context.Context) ([]publication, error) {
	recent, err := s.atom(ctx, s.qiita, "Qiita", "記事", "qiita.com", "/asari194617/items/")
	if err != nil {
		return nil, fmt.Errorf("read Qiita feed: %w", err)
	}
	archive, err := s.allQiita(ctx)
	if err != nil {
		return nil, fmt.Errorf("read Qiita archive: %w", err)
	}
	talks, err := s.atom(ctx, s.speaker, "Speaker Deck", "登壇", "speakerdeck.com", "/asari194617/")
	if err != nil {
		return nil, fmt.Errorf("read Speaker Deck feed: %w", err)
	}
	return append(append(recent, archive...), talks...), nil
}
