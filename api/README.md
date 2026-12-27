# Publications API

`GET /v1/publications` returns the public Qiita articles and Speaker Deck presentations for asari194617. The service refreshes both Atom feeds and paginates the Qiita API hourly. It keeps serving the last complete snapshot if an upstream request fails, then retries in five minutes. `GET /healthz` returns 204 when a snapshot is available.

Run `go run .` from this directory to serve the API on `127.0.0.1:18082`. Set `LISTEN_ADDR` or `PUBLICATIONS_FILE` to change the listener or snapshot file. Run `go test -race ./...` to exercise fetching, pagination, and snapshot recovery.

Production uses the nginx virtual host and systemd units in `deploy/`. The timer checks GitHub's protected `main` branch every five minutes. After the exact commit passes `Required CI`, it rebuilds under the unprivileged `asari-api-builder` account when the Go build inputs or the installed Go toolchain change. The deployer rolls back the executable if its health check fails. See [the deployment runbook](deploy/README.md) for build records and host configuration updates.
