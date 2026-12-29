#!/usr/bin/env bash
set -euo pipefail

repo=asari194617/website
install_dir=/opt/asari-website-api
state=/var/lib/asari-website-api-deploy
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

record_host_config() {
  local expected file blob
  expected=$(mktemp "$state/host-config-expected.XXXXXXXX")
  printf '%s\n' "$revision" > "$expected"
  for file in deploy.sh nginx.conf asari-website-api.service asari-website-api-deploy.service asari-website-api-deploy.timer; do
    blob=$(jq -er --arg file "$file" '.hostConfig[$file]' "$work/build.json")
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

github() {
  curl --fail --silent --show-error --retry 2 --max-time 15 \
    -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/${repo}/$1"
}

asset_digest() {
  local name=$1
  jq -er --arg name "$name" '
    [.assets[] | select(.name == $name and .state == "uploaded")] |
    select(length == 1) | .[0].digest | select(test("^sha256:[0-9a-f]{64}$"))
  ' "$work/release.json"
}

download_asset() {
  local name=$1 digest=$2 destination=$3 actual
  curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
    --retry 2 --max-time 90 --output "$destination" \
    "https://github.com/$repo/releases/download/$tag/$name"
  actual=$(sha256sum "$destination")
  if [[ "${actual%% *}" != "${digest#sha256:}" ]]; then
    printf 'API release asset checksum mismatch: %s\n' "$name" >&2
    return 1
  fi
}

artifact_installed() {
  jq -e '.assetDigest | type == "string" and test("^sha256:[0-9a-f]{64}$")' "$state/release.json" >/dev/null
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

install_candidate() {
  local release_file
  download_asset asari-website-api-linux-amd64 "$binary_digest" "$work/api"
  install -m 0755 "$work/api" "$install_dir/api.next"
  if [[ -f "$install_dir/api" ]]; then
    cp -p "$install_dir/api" "$install_dir/api.previous"
  else
    rm -f -- "$install_dir/api.previous"
  fi

  # The pending manifest protects api.previous until we atomically commit
  # this deployment by renaming the manifest to release.json.
  release_file=$(mktemp "$work/release.XXXXXXXX")
  jq --arg digest "$binary_digest" 'del(.hostConfig) + {assetDigest: $digest}' "$work/build.json" > "$release_file"
  mv -f "$release_file" "$state/release.pending"
  mv -f "$install_dir/api.next" "$install_dir/api"
}

rollback() {
  if [[ -f "$install_dir/api.previous" ]]; then
    # Keep the backup in case recovery itself is interrupted.
    cp -p "$install_dir/api.previous" "$install_dir/api.next"
    mv -f "$install_dir/api.next" "$install_dir/api"
    if ! systemctl restart "$service" || ! wait_for_health; then
      # The old executable is back on disk. Report the failure without
      # forcing another restart on every timer tick.
      rm -f -- "$state/release.pending"
      echo "Rollback of $1 failed; previous API failed startup or its health check" >&2
      return 1
    fi
    echo "Rolled back $1; previous API passed its health check" >&2
  else
    systemctl stop "$service"
    rm -f -- "$install_dir/api"
    echo "Stopped $1; no previous API executable was available" >&2
  fi
  rm -f -- "$state/release.pending"
}

# Recovery takes priority over GitHub availability and all skip conditions.
if [[ -f "$state/release.pending" ]]; then
  interrupted=$(jq -er '.revision' "$state/release.pending")
  echo "Recovering interrupted deployment of $interrupted" >&2
  rollback "$interrupted"
fi

revision=$(github 'commits/main' | jq -er '.sha | select(test("^[0-9a-f]{40}$"))')
if [[ -x "$install_dir/api" && -f "$state/revision" && $(< "$state/revision") == "$revision" &&
      -f "$state/release.json" && -f "$state/host-config-expected" ]] && artifact_installed; then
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

work=$(mktemp -d "$state/download.XXXXXXXX")
trap 'rm -rf -- "$work"; rm -f -- "$install_dir/api.next"' EXIT
tag="api-$revision"
status=$(curl --silent --show-error --retry 2 --max-time 15 \
  -H 'Accept: application/vnd.github+json' --output "$work/release.json" --write-out '%{http_code}' \
  "https://api.github.com/repos/$repo/releases/tags/$tag")
case "$status" in
  200) ;;
  404) printf 'Waiting for API artifact for %s\n' "$revision"; exit 0 ;;
  *) printf 'Could not fetch API release %s (HTTP %s)\n' "$tag" "$status" >&2; exit 1 ;;
esac
jq -e --arg tag "$tag" '.tag_name == $tag and .draft == false' "$work/release.json" >/dev/null
github "git/ref/tags/$tag" | jq -e --arg tag "$tag" --arg revision "$revision" \
  '.ref == ("refs/tags/" + $tag) and .object.type == "commit" and .object.sha == $revision' >/dev/null
manifest_digest=$(asset_digest asari-website-api-build.json)
binary_digest=$(asset_digest asari-website-api-linux-amd64)
download_asset asari-website-api-build.json "$manifest_digest" "$work/build.json"
jq -e --arg revision "$revision" '
  def sha: type == "string" and test("^[0-9a-f]{40}$");
  .revision == $revision and .platform == "linux/amd64" and
  (.goVersion | type == "string" and test("^go[0-9]+\\.[0-9]+\\.[0-9]+$")) and
  (.inputs | sha) and (.buildId | sha) and
  (.hostConfig["deploy.sh"] | sha) and (.hostConfig["nginx.conf"] | sha) and
  (.hostConfig["asari-website-api.service"] | sha) and
  (.hostConfig["asari-website-api-deploy.service"] | sha) and
  (.hostConfig["asari-website-api-deploy.timer"] | sha)
' "$work/build.json" >/dev/null
inputs=$(jq -er '.inputs' "$work/build.json")
go_version=$(jq -er '.goVersion' "$work/build.json")
build_id=$(printf '%s\n' "$inputs" "$go_version" | git hash-object --stdin)
jq -e --arg id "$build_id" '.buildId == $id' "$work/build.json" >/dev/null

record_host_config
check_host_config
if [[ -x "$install_dir/api" && -f "$state/release.json" ]] &&
    jq -e --arg id "$build_id" '.buildId == $id' "$state/release.json" >/dev/null; then
  # The first artifact-based install can keep serving the same code during the switch.
  if ! artifact_installed; then
    install_candidate
    mv -f "$state/release.pending" "$state/release.json"
    printf 'Installed verified GitHub Actions artifact for equivalent API build %s (%s)\n' "$revision" "$go_version"
  fi
  printf '%s\n' "$revision" > "$state/revision"
  exit 0
fi

mkdir -p "$state/failed-builds"
failed_build="$state/failed-builds/$build_id"
if [[ -f "$failed_build" ]] && ! "$retry_failed"; then
  echo "Skipping $revision: API build $build_id ($go_version) failed deployment previously; use --retry-failed to retry"
  exit 0
fi

install_candidate
if systemctl restart "$service" && wait_for_health; then
  rm -f -- "$failed_build"
  mv -f "$state/release.pending" "$state/release.json"
  printf '%s\n' "$revision" > "$state/revision"
  echo "Deployed verified GitHub Actions artifact for $revision ($go_version)"
  exit 0
fi

echo "Startup or health check failed for $revision" >&2
if ! printf '%s\n' "$revision" > "$failed_build"; then
  echo "Could not record failed API build $build_id" >&2
fi
rollback "$revision"
exit 1
