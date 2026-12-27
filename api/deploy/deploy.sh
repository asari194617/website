#!/usr/bin/env bash
set -euo pipefail

repo=asari194617/website
install_dir=/opt/asari-website-api
state=/var/lib/asari-website-api-deploy
builder=asari-api-builder
builder_home=/var/lib/asari-api-builder
service=asari-website-api.service

systemd_dir=/etc/systemd/system
nginx_site=/etc/nginx/sites-enabled/asari-website-api.conf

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

builder_go() {
  runuser -u "$builder" -- env HOME="$builder_home" CGO_ENABLED=0 GOTOOLCHAIN=local \
    "$install_dir/go/bin/go" "$@"
}

builder_git() {
  runuser -u "$builder" -- git -C "$work/source" "$@"
}

build_inputs() {
  builder_git ls-tree -r -z "$1:api" |
    while IFS= read -r -d '' entry; do
      case "${entry#*$'\t'}" in
        deploy/* | README.md | *_test.go) continue ;;
      esac
      printf '%s\0' "$entry"
    done |
    git hash-object --stdin
}

go_version_in_binary() {
  "$install_dir/go/bin/go" version "$1" | awk '{ print $NF }'
}

record_release() {
  local deployed_revision=$1 release_file
  release_file=$(mktemp "$state/release.XXXXXXXX")
  jq -n --arg revision "$deployed_revision" --arg go "$go_version" \
    --arg inputs "$inputs" --arg build_id "$build_id" \
    '{revision: $revision, goVersion: $go, inputs: $inputs, buildId: $build_id}' > "$release_file"
  mv -f "$release_file" "$state/release.json"
}

record_host_config() {
  local expected file blob
  expected=$(mktemp "$state/host-config-expected.XXXXXXXX")
  printf '%s\n' "$revision" > "$expected"
  for file in deploy.sh nginx.conf asari-website-api.service asari-website-api-deploy.service asari-website-api-deploy.timer; do
    blob=$(builder_git rev-parse "HEAD:api/deploy/$file")
    printf '%s %s\n' "$file" "$blob" >> "$expected"
  done
  mv -f "$expected" "$state/host-config-expected"
}

check_host_config() {
  local report checked_revision file expected installed actual
  report=$(mktemp "$state/host-config.XXXXXXXX")
  {
    read -r checked_revision
    printf 'Configuration files expected by %s\n' "$checked_revision"
    while read -r file expected; do
      case "$file" in
        deploy.sh) installed="$install_dir/deploy" ;;
        nginx.conf) installed="$nginx_site" ;;
        *.service | *.timer) installed="$systemd_dir/$file" ;;
        *) continue ;;
      esac
      if ! actual=$(git hash-object --no-filters -- "$installed" 2>/dev/null) || [[ "$actual" != "$expected" ]]; then
        printf 'Manual configuration review required: api/deploy/%s -> %s\n' "$file" "$installed"
      fi
    done
  } < "$state/host-config-expected" > "$report"
  if ! cmp -s "$report" "$state/host-config-review"; then
    cat "$report"
  fi
  mv -f "$report" "$state/host-config-review"
}

legacy_revision() {
  [[ -s "$state/source-tree" && -x "$install_dir/api" ]] || return 1
  [[ $(go_version_in_binary "$install_dir/api") == "$go_version" ]] || return 1
  local old_revision old_tree
  old_revision=$("$install_dir/go/bin/go" version -m "$install_dir/api" |
    awk -F '\t' '$2 == "build" && $3 ~ /^vcs\.revision=/ { sub(/^vcs\.revision=/, "", $3); print $3 }')
  [[ "$old_revision" =~ ^[0-9a-f]{40}$ ]] || return 1
  if ! builder_git cat-file -e "$old_revision:api" 2>/dev/null; then
    builder_git fetch --quiet --depth=1 --no-tags origin "$old_revision" || return 1
  fi
  old_tree=$(builder_git rev-parse "$old_revision:api") || return 1
  [[ "$old_tree" == "$(< "$state/source-tree")" ]] || return 1
  [[ $(build_inputs "$old_revision") == "$inputs" ]] || return 1
  printf '%s\n' "$old_revision"
}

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
go_version=$(builder_go -C "$builder_home" env GOVERSION)
if [[ -z "$go_version" ]]; then
  echo "Unable to determine the Go build version" >&2
  exit 1
fi
if [[ -x "$install_dir/api" && -f "$state/revision" && $(< "$state/revision") == "$revision" &&
      -f "$state/release.json" && -f "$state/host-config-expected" ]] &&
    jq -e --arg go "$go_version" '.goVersion == $go' "$state/release.json" >/dev/null; then
  check_host_config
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
record_host_config
check_host_config
inputs=$(build_inputs HEAD)
build_id=$(printf '%s\n' "$inputs" "$go_version" | git hash-object --stdin)
if [[ -x "$install_dir/api" && -f "$state/release.json" ]] &&
    jq -e --arg id "$build_id" '.buildId == $id' "$state/release.json" >/dev/null; then
  printf '%s\n' "$revision" > "$state/revision"
  exit 0
fi
if [[ ! -e "$state/release.json" ]] && adopted_revision=$(legacy_revision); then
  record_release "$adopted_revision"
  printf '%s\n' "$revision" > "$state/revision"
  printf 'Recorded the existing API build from %s (%s)\n' "$adopted_revision" "$go_version"
  exit 0
fi
mkdir -p "$state/failed-builds"
failed_build="$state/failed-builds/$build_id"
if [[ -f "$failed_build" ]] && ! "$retry_failed"; then
  echo "Skipping $revision: API build $build_id ($go_version) failed deployment previously; use --retry-failed to retry"
  exit 0
fi

builder_go -C "$work/source/api" build -trimpath -o "$work/api" .
test -f "$work/api" && test ! -L "$work/api"
if [[ $(go_version_in_binary "$work/api") != "$go_version" ]]; then
  echo "Built API Go version differs from the planned version $go_version" >&2
  exit 1
fi
install -m 0755 "$work/api" "$install_dir/api.next"
has_previous=false
if [[ -f "$install_dir/api" ]]; then
  cp -p "$install_dir/api" "$install_dir/api.previous"
  has_previous=true
fi
mv -f "$install_dir/api.next" "$install_dir/api"

if systemctl restart "$service" && wait_for_health; then
  rm -f -- "$failed_build"
  record_release "$revision"
  printf '%s\n' "$revision" > "$state/revision"
  echo "Deployed API binary from $revision ($go_version)"
  exit 0
fi

echo "Startup or health check failed for $revision" >&2
if ! printf '%s\n' "$revision" > "$failed_build"; then
  echo "Could not record failed API build $build_id" >&2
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
