# Publications API

`GET /v1/publications` returns the public Qiita articles and Speaker Deck presentations for asari194617. The service refreshes both Atom feeds and paginates the Qiita API hourly. It keeps serving the last complete snapshot if an upstream request fails, then retries in five minutes. `GET /healthz` returns 204 when a snapshot is available.

Run `go run .` from this directory to serve the API on `127.0.0.1:18082`. Set `LISTEN_ADDR` or `PUBLICATIONS_FILE` to change the listener or snapshot file. Run `go test -race ./...` to exercise fetching, pagination, and snapshot recovery.

Production uses the nginx virtual host and systemd units in `deploy/`. The timer checks GitHub's protected `main` branch every five minutes. It builds under the unprivileged `asari-api-builder` account after the exact commit passes `Required CI`. It restarts the service when the `api/` tree changes and rolls back the executable if the health check fails. The initial host setup installs Go at `/opt/asari-website-api/go`, the deployment entry point at `/opt/asari-website-api/deploy`, and a Let's Encrypt certificate for `api.asari194617.com`. Service logs are available through `journalctl -u asari-website-api -u asari-website-api-deploy`.

## Publication freshness

The API checks the last successful refresh time (`updatedAt`) at startup when a saved snapshot exists and after each refresh attempt. With hourly refreshes and five-minute retries, a snapshot at least two hours old triggers a `publication snapshot stale` warning. The next successful refresh logs `publication snapshot recovered`. Each event includes the last successful refresh time in UTC and the age of the snapshot. Repeated failures in the same process do not produce more freshness warnings until the API recovers. A restart loads and checks the stored snapshot again.

```sh
journalctl -u asari-website-api -f --grep='publication snapshot (stale|recovered)'
```

Route the `stale` event to the system that collects service logs, and use `recovered` to resolve the alert. To investigate, inspect the latest `publication refresh:` error in the same journal and compare the response's `updatedAt` to the current time. The API continues to serve the last complete snapshot during the outage. `/healthz` continues to check whether a snapshot is available for serving.
