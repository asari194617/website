#!/usr/bin/env bash
set -euo pipefail

repo=asari194617/website
install_dir=/opt/asari-website-api
state=/var/lib/asari-website-api-deploy
builder=asari-api-builder
builder_home=/var/lib/asari-api-builder
service=asari-website-api.service

github() {
  curl --fail --silent --show-error --retry 2 --max-time 15 \
    -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/${repo}/$1"
}

revision=$(github 'commits/main' | jq -er '.sha | select(test("^[0-9a-f]{40}$"))')
if [[ -f "$state/revision" && $(< "$state/revision") == "$revision" ]]; then
  exit 0
fi
if ! github "commits/${revision}/check-runs?check_name=Required%20CI" |
  jq -e 'any(.check_runs[]; .name == "Required CI" and .app.slug == "github-actions" and .conclusion == "success")' >/dev/null; then
  echo "Waiting for Required CI on $revision"
  exit 0
fi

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
runuser -u "$builder" -- env HOME="$builder_home" CGO_ENABLED=0 \
  "$install_dir/go/bin/go" -C "$work/source/api" build -trimpath -o "$work/api" .
test -f "$work/api" && test ! -L "$work/api"
install -m 0755 "$work/api" "$install_dir/api.next"
if [[ -f "$install_dir/api" ]]; then
  cp -p "$install_dir/api" "$install_dir/api.previous"
fi
mv -f "$install_dir/api.next" "$install_dir/api"

if systemctl restart "$service"; then
  for ((attempt = 0; attempt < 60; attempt++)); do
    if curl --fail --silent --max-time 1 http://127.0.0.1:18082/healthz >/dev/null; then
      printf '%s\n' "$source_tree" > "$state/source-tree"
      printf '%s\n' "$revision" > "$state/revision"
      echo "Deployed $revision"
      exit 0
    fi
    sleep 2
  done
fi

echo "Health check failed for $revision" >&2
if [[ -f "$install_dir/api.previous" ]]; then
  mv -f "$install_dir/api.previous" "$install_dir/api"
  systemctl restart "$service"
else
  systemctl stop "$service"
  rm -f "$install_dir/api"
fi
exit 1
