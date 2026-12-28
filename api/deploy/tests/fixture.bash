fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
export fixture
mkdir -p "$fixture"/{install,state,systemd,bin}
sed -e "s|^install_dir=.*|install_dir=$fixture/install|" \
  -e "s|^state=.*|state=$fixture/state|" \
  -e "s|^systemd_dir=.*|systemd_dir=$fixture/systemd|" \
  -e "s|^nginx_site=.*|nginx_site=$fixture/nginx.conf|" \
  "$(dirname "$0")/../deploy.sh" > "$fixture/deploy.sh"
printf 'live nginx\n' > "$fixture/nginx.conf"
export TEST_REVISION=1111111111111111111111111111111111111111
export TEST_INPUT=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
export TEST_GO=go1.27.5 TEST_BINARY=candidate TEST_CONFIG=live
export TEST_STATUS=200 TEST_TAG_MISMATCH=0 TEST_TAMPER=0
export TEST_BAD_BINARY='' TEST_BAD_PREVIOUS=''
cat > "$fixture/bin/stub" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
case "${0##*/}" in
  curl)
    url=${!#}
    case "$url" in
      */commits/main) jq -n --arg sha "$TEST_REVISION" '{sha: $sha}' ;;
      */check-runs*) echo '{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"completed","conclusion":"success"}]}' ;;
      */git/ref/tags/*)
        sha=$TEST_REVISION
        if [[ "$TEST_TAG_MISMATCH" == 1 ]]; then sha=$TEST_INPUT; fi
        jq -n --arg ref "refs/tags/api-$TEST_REVISION" --arg sha "$sha" '{ref: $ref, object: {sha: $sha, type: "commit"}}'
        ;;
      */releases/tags/*)
        while [[ "$1" != --output ]]; do shift; done
        destination=$2
        printf '%s\n' "$TEST_BINARY" > "$fixture/asset"
        binary_digest=$(sha256sum "$fixture/asset" | cut -d ' ' -f1)
        build_id=$(printf '%s\n' "$TEST_INPUT" "$TEST_GO" | git hash-object --stdin)
        blob=$(printf '%s nginx\n' "$TEST_CONFIG" | git hash-object --stdin)
        jq -n --arg sha "$TEST_REVISION" --arg go "$TEST_GO" --arg input "$TEST_INPUT" \
          --arg id "$build_id" --arg blob "$blob" '{
            revision: $sha, platform: "linux/amd64", goVersion: $go, inputs: $input, buildId: $id,
            hostConfig: {"deploy.sh": $blob, "nginx.conf": $blob, "asari-website-api.service": $blob,
              "asari-website-api-deploy.service": $blob, "asari-website-api-deploy.timer": $blob}
          }' > "$fixture/manifest"
        manifest_digest=$(sha256sum "$fixture/manifest" | cut -d ' ' -f1)
        jq -n --arg tag "api-$TEST_REVISION" --arg binary "sha256:$binary_digest" \
          --arg manifest "sha256:$manifest_digest" '{tag_name: $tag, draft: false, assets: [
            {name: "asari-website-api-linux-amd64", state: "uploaded", digest: $binary},
            {name: "asari-website-api-build.json", state: "uploaded", digest: $manifest}
          ]}' > "$destination"
        printf '%s' "$TEST_STATUS"
        ;;
      */asari-website-api-build.json)
        while [[ "$1" != --output ]]; do shift; done
        cp "$fixture/manifest" "$2"
        ;;
      */asari-website-api-linux-amd64)
        while [[ "$1" != --output ]]; do shift; done
        printf 'download %s\n' "$TEST_BINARY" >> "$fixture/events"
        if [[ "$TEST_TAMPER" == 1 ]]; then printf 'corrupt\n' > "$2"; else printf '%s\n' "$TEST_BINARY" > "$2"; fi
        ;;
      */healthz)
        active=$(< "$fixture/running")
        printf 'check %s\n' "$active" >> "$fixture/events"
        [[ "$active" != "$TEST_BAD_BINARY" && "$active" != "$TEST_BAD_PREVIOUS" ]]
        ;;
      *) echo "Unexpected URL: $url" >&2; exit 2 ;;
    esac
    ;;
  systemctl)
    [[ "$2" == asari-website-api.service ]]
    case "$1" in
      restart)
        cp "$fixture/install/api" "$fixture/running"
        printf 'restart %s\n' "$(< "$fixture/running")" >> "$fixture/events"
        ;;
      stop) printf 'stop\n' >> "$fixture/events" ;;
      *) exit 2 ;;
    esac
    ;;
  flock | sleep) ;;
  *) exit 2 ;;
esac
STUB
chmod +x "$fixture/bin/stub"
for name in curl systemctl flock sleep; do ln -s stub "$fixture/bin/$name"; done
export PATH="$fixture/bin:$PATH"
: > "$fixture/events"

deploy() {
  local expected=$1 status=0
  shift
  bash "$fixture/deploy.sh" "$@" > "$fixture/stdout" 2> "$fixture/stderr" || status=$?
  if [[ "$status" != "$expected" ]]; then
    cat "$fixture"/{stdout,stderr} >&2
    printf 'Expected deploy exit %s; got %s\n' "$expected" "$status" >&2
    exit 1
  fi
}

events() {
  diff -u <(printf '%s\n' "$@") <(grep -E '^(download |restart |stop$)' "$fixture/events")
}

seed_live() {
  printf '%s\n' "$1" > "$fixture/install/api"
  chmod +x "$fixture/install/api"
  cp "$fixture/install/api" "$fixture/running"
}
