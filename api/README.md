# Publications API

`GET /v1/publications` returns the public Qiita articles and Speaker Deck presentations for asari194617. The service refreshes both Atom feeds and paginates the Qiita API hourly. It keeps serving the last complete snapshot if an upstream request fails, then retries in five minutes. `GET /healthz` returns 204 when a snapshot is available.

Run `go run .` from this directory to serve the API on `127.0.0.1:18082`. Set `LISTEN_ADDR` or `PUBLICATIONS_FILE` to change the listener or snapshot file. Run `go test -race ./...` to exercise fetching, pagination, and snapshot recovery.

Production uses the nginx virtual host and systemd units in `deploy/`. The timer checks GitHub's protected `main` branch every five minutes. It builds under the unprivileged `asari-api-builder` account after the exact commit passes `Required CI`. It restarts the service when the `api/` tree changes and rolls back the executable if the health check fails. The initial host setup installs Go at `/opt/asari-website-api/go`, the deployment entry point at `/opt/asari-website-api/deploy`, and a Let's Encrypt certificate for `api.asari194617.com`. Service logs are available through `journalctl -u asari-website-api -u asari-website-api-deploy`.

If a candidate fails to start or pass its health check, the deployment logs whether the previous executable was restored and passed its own health check. Automatic runs skip previously failed API trees. After resolving the cause of a failure, an operator can explicitly retry the candidate currently on `main` with `sudo /opt/asari-website-api/deploy --retry-failed`. The command still requires a successful `Required CI`, and `flock` serializes it with timer runs.
