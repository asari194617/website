# Publications API deployment

Systemd runs the deployment script through `asari-website-api-deploy.timer`.
It checks the latest commit on `main` for a successful `Required CI` run and waits for its `api-<commit>` GitHub Release. The production host verifies the tag, release asset checksums, and build manifest before installing the Linux amd64 executable. The service keeps its publication snapshot across restarts.

## Update Go

Update `api/go.mod` so GitHub Actions tests and publishes with the desired Go version. The resulting toolchain version is recorded in the published build manifest.

For an immediate run, use `sudo systemctl start asari-website-api-deploy.service`. Check the following results.

- `sudo cat /var/lib/asari-website-api-deploy/release.json` shows the binary's source commit, Go version, and build inputs from the last healthy deployment. A failed deployment keeps the previous record.
- `sha256sum /opt/asari-website-api/api` matches the `assetDigest` recorded for the installed artifact.
- `curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18082/healthz` returns 204 when the API has a snapshot.
- `sudo journalctl -u asari-website-api -u asari-website-api-deploy` shows service and deployment results.

If a candidate fails its startup or health check, subsequent timer runs skip that combination of Go version and build inputs. The deployer verifies the previous executable after rollback. After resolving the cause, run `sudo /opt/asari-website-api/deploy --retry-failed` to retry the candidate on `main`. The same lock and CI check apply to manual and timer runs.

Before replacing the executable, the deployer saves the new manifest as `/var/lib/asari-website-api-deploy/release.pending`. Renaming this file to `release.json` commits the deployment. If an interrupted run leaves the pending file in place, the next run restores `api.previous`, restarts the service, and checks its health before contacting GitHub. An interrupted first installation has no previous executable, so recovery stops the service and removes the unconfirmed candidate.

When the first verified artifact matches the deployed API's build inputs and Go version, the deployer replaces the executable on disk while the running process continues to serve. Later configuration-only revisions reuse the installed artifact and refresh the host configuration report.

## Apply host configuration

The deployer reports file differences in `/var/lib/asari-website-api-deploy/host-config-review` and the systemd journal. A settings-only commit does not replace the API executable. The report compares files on disk with the last CI-verified commit and is refreshed on subsequent timer runs.

Use the files from the specific CI-verified commit. Back up the installed files before applying changes.

| Repository file                                                                                   | Production path                                   | Verification and application                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deploy.sh`                                                                                       | `/opt/asari-website-api/deploy`                   | Run `bash -n` on the candidate, then install it as root with mode 0755. Use the deployment service for an immediate run.                                                                                      |
| `nginx.conf`                                                                                      | `/etc/nginx/sites-enabled/asari-website-api.conf` | Install as root with mode 0644, run `sudo nginx -t`, then `sudo systemctl reload nginx` after validation succeeds.                                                                                            |
| `asari-website-api.service`, `asari-website-api-deploy.service`, `asari-website-api-deploy.timer` | `/etc/systemd/system/`                            | Run `systemd-analyze verify` on the candidates. Install as root with mode 0644, then run `sudo systemctl daemon-reload`. Restart the affected timer or service when its changed settings need to take effect. |

Use the certificate for `api.asari194617.com` when validating nginx on the host. Keep the API health check and a request to `https://api.asari194617.com/v1/publications` as post-deployment checks. If validation fails or an applied change causes a regression, restore the backup, run the relevant validation again, and reload or restart the affected service. Revert the corresponding settings in Git if the desired host configuration also needs to change.
