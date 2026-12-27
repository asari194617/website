#!/usr/bin/env bash
set -euo pipefail

repo=asari194617/website
install_dir=/opt/asari-website-api
state=/var/lib/asari-website-api-deploy
builder=asari-api-builder
builder_home=/var/lib/asari-api-builder
service=asari-website-api.service

retry_failed=false
if [[ ${1:-} == --retry-failed && $# -eq 1 ]]; then
  retry_failed=true
elif (( $# > 0 )); then
  echo 'Usage: deploy [--retry-failed]' >&2
  exit 2
fi

# The timer and manual invocations share the same executable and state.
exec 9>"$state/deploy.lock"
flock 9

github() {
  curl --fail --silent --show-error --retry 2 --max-time 15 \
    -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/${repo}/$1"
}

wait_for_health() {
  local attempt
  for ((attempt = 0; attempt < 60; attempt++)); do
    if curl --fail --silent --max-time 1 http://127.0.0.1:18082/healthz >/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}

revision=$(github 'commits/main' | jq -er '.sha | select(test("^[0-9a-f]{40}$"))')
if [[ -f "$state/revision" && $(< "$state/revision") == "$revision" ]]; then
  exit 0
fi
checks=$(github "commits/${revision}/check-runs?check_name=Required%20CI") || {
  status=$?
  printf 'Could not fetch Required CI on %s (curl exit %s)\n' "$revision" "$status" >&2
  exit 1
}
if ! ci_result=$(jq -ers '
  if length != 1 or (.[0].check_runs | type) != "array" then
    error("expected a check_runs array")
  else .[0].check_runs end
  | map(
      if (.name | type) != "string" then error("missing check run name") else . end
      | select(.name == "Required CI" and .app.slug == "github-actions")
      | if .status == "completed" and (.conclusion | type == "string" and test("^[a-z_]+\\z")) then .
        elif (.status | IN("queued", "in_progress", "requested", "waiting", "pending")) and .conclusion == null then .
        else error("unexpected check run status or conclusion")
        end
    )
  | if any(.status == "completed" and .conclusion == "success") then "success"
    elif length == 0 or any(.status != "completed") then "waiting"
    else "failed (" + (map(.conclusion) | unique | join(", ")) + ")"
    end
' <<< "$checks"); then
  printf 'Invalid Required CI response on %s\n' "$revision" >&2
  exit 1
fi
case "$ci_result" in
  success) ;;
  waiting)
    printf 'Waiting for Required CI on %s\n' "$revision"
    exit 0
    ;;
  *)
    printf 'Required CI %s on %s\n' "$ci_result" "$revision" >&2
    exit 1
    ;;
esac

work=$(mktemp -d "$builder_home/build.XXXXXXXX")
trap 'rm -rf -- "$work"; rm -f -- "$install_dir/api.next"' EXIT
chown "$builder" "$work"
runuser -u "$builder" -- git -c core.hooksPath=/dev/null clone --quiet --depth=1 --branch main \
  "https://github.com/${repo}.git" "$work/source"
actual=$(runuser -u "$builder" -- git -C "$work/source" rev-parse HEAD)
if [[ "$actual" != "$revision" ]]; then
  echo 'main advanced while checking CI; will retry'
  exit 0
fi
source_tree=$(runuser -u "$builder" -- git -C "$work/source" rev-parse HEAD:api)
if [[ -f "$state/source-tree" && $(< "$state/source-tree") == "$source_tree" ]]; then
  printf '%s\n' "$revision" > "$state/revision"
  exit 0
fi

mkdir -p "$state/failed-builds"
failed_build="$state/failed-builds/$source_tree"
if [[ -f "$failed_build" ]] && ! "$retry_failed"; then
  echo "Skipping $revision: API tree $source_tree failed deployment previously; use --retry-failed to retry"
  exit 0
fi

runuser -u "$builder" -- env HOME="$builder_home" CGO_ENABLED=0 \
  "$install_dir/go/bin/go" -C "$work/source/api" build -trimpath -o "$work/api" .
test -f "$work/api" && test ! -L "$work/api"
install -m 0755 "$work/api" "$install_dir/api.next"
has_previous=false
if [[ -f "$install_dir/api" ]]; then
  cp -p "$install_dir/api" "$install_dir/api.previous"
  has_previous=true
fi
mv -f "$install_dir/api.next" "$install_dir/api"

if systemctl restart "$service" && wait_for_health; then
  rm -f -- "$failed_build"
  printf '%s\n' "$source_tree" > "$state/source-tree"
  printf '%s\n' "$revision" > "$state/revision"
  echo "Deployed $revision"
  exit 0
fi

echo "Startup or health check failed for $revision" >&2
if ! printf '%s\n' "$revision" > "$failed_build"; then
  echo "Could not record failed API tree $source_tree" >&2
fi
if "$has_previous"; then
  if mv -f "$install_dir/api.previous" "$install_dir/api" &&
    systemctl restart "$service" && wait_for_health; then
    echo "Rolled back $revision; previous API passed its health check" >&2
  else
    echo "Rollback of $revision failed; previous API could not be restored and verified" >&2
  fi
elif systemctl stop "$service"; then
  rm -f -- "$install_dir/api"
  echo "Stopped $revision; no previous API executable was available" >&2
else
  echo "Could not stop $revision; no previous API executable was available" >&2
fi
exit 1
