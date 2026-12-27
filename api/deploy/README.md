# Publications API deployment

Systemd runs the deployment script through `asari-website-api-deploy.timer`.
It checks the latest commit on `main` for a successful `Required CI` run and builds the API as `asari-api-builder`. The service keeps its publication snapshot across restarts.

## Update Go

The builder uses the local toolchain at `/opt/asari-website-api/go`. Install a compatible Go release there and check `/opt/asari-website-api/go/bin/go version`. The next run rebuilds and checks the binary even if the source revision is unchanged. The installed toolchain must meet the minimum in `api/go.mod`.

For an immediate run, use `sudo systemctl start asari-website-api-deploy.service`. Check the following results.

- `sudo cat /var/lib/asari-website-api-deploy/release.json` shows the binary's source commit, Go version, and build inputs from the last healthy deployment. A failed deployment keeps the previous record.
- `/opt/asari-website-api/go/bin/go version /opt/asari-website-api/api` shows the Go version embedded in the installed binary.
- `curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18082/healthz` returns 204 when the API has a snapshot.
- `sudo journalctl -u asari-website-api -u asari-website-api-deploy` shows service and deployment results.

If a candidate fails its startup or health check, subsequent timer runs skip that combination of Go version and build inputs. The deployer verifies the previous executable after rollback. After resolving the cause, run `sudo /opt/asari-website-api/deploy --retry-failed` to retry the candidate on `main`. The same lock and CI check apply to manual and timer runs.

The first run after upgrading the deployer can adopt a legacy binary if its Go version and build inputs match the current candidate. If its source inputs cannot be verified, the deployer builds and checks a fresh binary.

## Apply host configuration

The deployer reports file differences in `/var/lib/asari-website-api-deploy/host-config-review` and the systemd journal. A settings-only commit does not replace the API executable. The report compares files on disk with the last CI-verified commit and is refreshed on subsequent timer runs.

Use the files from the specific CI-verified commit. Back up the installed files before applying changes.

| Repository file                                                                                   | Production path                                   | Verification and application                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deploy.sh`                                                                                       | `/opt/asari-website-api/deploy`                   | Run `bash -n` on the candidate, then install it as root with mode 0755. Use the deployment service for an immediate run.                                                                                      |
| `nginx.conf`                                                                                      | `/etc/nginx/sites-enabled/asari-website-api.conf` | Install as root with mode 0644, run `sudo nginx -t`, then `sudo systemctl reload nginx` after validation succeeds.                                                                                            |
| `asari-website-api.service`, `asari-website-api-deploy.service`, `asari-website-api-deploy.timer` | `/etc/systemd/system/`                            | Run `systemd-analyze verify` on the candidates. Install as root with mode 0644, then run `sudo systemctl daemon-reload`. Restart the affected timer or service when its changed settings need to take effect. |

Use the certificate for `api.asari194617.com` when validating nginx on the host. Keep the API health check and a request to `https://api.asari194617.com/v1/publications` as post-deployment checks. If validation fails or an applied change causes a regression, restore the backup, run the relevant validation again, and reload or restart the affected service. Revert the corresponding settings in Git if the desired host configuration also needs to change.
