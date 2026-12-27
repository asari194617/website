package main

import (
	"log/slog"
	"time"
)

const publicationStaleAfter = 2 * time.Hour

type publicationFreshness struct {
	logger *slog.Logger
	stale  bool
}

func (f *publicationFreshness) observe(now, lastSuccess time.Time) {
	age := now.Sub(lastSuccess)
	stale := age >= publicationStaleAfter
	if stale == f.stale {
		return
	}
	f.stale = stale

	if stale {
		f.logger.Warn("publication snapshot stale", "last_success", lastSuccess.UTC(), "age", age.Truncate(time.Second).String())
	} else {
		f.logger.Info("publication snapshot recovered", "last_success", lastSuccess.UTC(), "age", age.Truncate(time.Second).String())
	}
}
