#!/usr/bin/env bash
set -euo pipefail

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
export DEPLOY_FIXTURE="$fixture"
mkdir -p "$fixture"/{install,state,builder,bin}

sed -e "s|^install_dir=.*|install_dir=$fixture/install|" \
  -e "s|^state=.*|state=$fixture/state|" \
  -e "s|^builder_home=.*|builder_home=$fixture/builder|" \
  -e "s|^systemd_dir=.*|systemd_dir=$fixture/systemd|" \
  -e "s|^nginx_site=.*|nginx_site=$fixture/nginx.conf|" \
  "$script_dir/../deploy.sh" > "$fixture/deploy.sh"

cat > "$fixture/bin/deploy-stub" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
cd "$DEPLOY_FIXTURE"
case "${0##*/}" in
  curl)
    url=${!#}
    case "$url" in
      https://api.github.com/repos/asari194617/website/commits/main)
        printf '{"sha":"%s"}\n' "$DEPLOY_REVISION"
        ;;
      https://api.github.com/repos/asari194617/website/commits/*/check-runs*)
        echo '{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"completed","conclusion":"success"}]}'
        ;;
      http://127.0.0.1:18082/healthz)
        current=$(<running)
        printf 'check %s\n' "$current" >> events
        [[ "$current" != "$DEPLOY_BAD_BINARY" && "$current" != "$DEPLOY_BAD_PREVIOUS" ]]
        ;;
      *) echo "Unexpected curl URL: $url" >&2; exit 2 ;;
    esac
    ;;
  runuser)
    shift 3
    case "$1 ${!#}" in
      'git HEAD') printf '%s\n' "$DEPLOY_REVISION" ;;
      'git HEAD:api') printf '100644 blob %s\tmain.go\000' "$DEPLOY_TREE" ;;
      'git HEAD:api/deploy/'*) printf '%040d\n' 0 ;;
      'env GOVERSION') printf 'go1.27.5\n' ;;
      'git '*) [[ "$*" == *' clone '* ]] ;;
      'env .')
        while [[ "$1" != -o ]]; do shift; done
        printf '%s\n' "$DEPLOY_BINARY" > "$2"
        printf 'build %s\n' "$DEPLOY_BINARY" >> events
        ;;
      *) echo "Unexpected runuser args: $*" >&2; exit 2 ;;
    esac
    ;;
  systemctl)
    [[ "${2:-}" == asari-website-api.service ]]
    case "$1" in
      restart)
        cat install/api > running
        printf 'restart %s\n' "$(<running)" >> events
        ;;
      stop) printf 'stop\n' >> events ;;
      *) echo "Unexpected systemctl action: $1" >&2; exit 2 ;;
    esac
    ;;
  go) printf '%s: go1.27.5\n' "$2" ;;
  chown|sleep|flock) ;;
  *) exit 2 ;;
esac
EOF
chmod +x "$fixture/bin/deploy-stub"
for name in curl runuser systemctl chown sleep; do
  ln -s deploy-stub "$fixture/bin/$name"
done
# macOS does not ship flock. In CI the real lock is acquired on a temporary file.
if ! command -v flock >/dev/null; then
  ln -s deploy-stub "$fixture/bin/flock"
fi
mkdir -p "$fixture/install/go/bin"
ln -s "$fixture/bin/deploy-stub" "$fixture/install/go/bin/go"
export PATH="$fixture/bin:$PATH"

revision_a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
revision_b=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
revision_frontend=dddddddddddddddddddddddddddddddddddddddd
revision_c=cccccccccccccccccccccccccccccccccccccccc
revision_e=eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee

expect_deploy() {
  local wanted_status=$1 status=0
  shift
  bash "$fixture/deploy.sh" "$@" > "$fixture/stdout" 2> "$fixture/stderr" || status=$?
  if [[ "$status" != "$wanted_status" ]]; then
    cat "$fixture"/{stdout,stderr} >&2
    echo "Expected deploy exit $wanted_status, got $status" >&2
    exit 1
  fi
}

expect_events() {
  diff -u <(printf '%s\n' "$@") <(sed -n '/^build /p; /^restart /p; /^stop$/p' "$fixture/events")
}

printf 'A\n' > "$fixture/install/api"
printf '%s\n' "$revision_a" > "$fixture/state/revision"
printf 'tree-a\n' > "$fixture/state/source-tree"
export DEPLOY_BINARY=B DEPLOY_REVISION="$revision_b" DEPLOY_TREE=tree-b
export DEPLOY_BAD_BINARY=B DEPLOY_BAD_PREVIOUS=

# B is tried once. The rollback is health checked before it can be reported as successful.
expect_deploy 1
expect_events 'build B' 'restart B' 'restart A'
grep -q '^check A$' "$fixture/events"
grep -q 'previous API passed its health check' "$fixture/stderr"
[[ $(<"$fixture/state/revision") == "$revision_a" ]]
input_b=$(printf '100644 blob tree-b\tmain.go\000' | git hash-object --stdin)
build_b=$(printf '%s\n' "$input_b" go1.27.5 | git hash-object --stdin)
[[ $(<"$fixture/state/failed-builds/$build_b") == "$revision_b" ]]

# Both main at B and a later frontend-only commit omit the rejected API tree.
expect_deploy 0
grep -q 'failed deployment previously' "$fixture/stdout"
export DEPLOY_REVISION="$revision_frontend"
expect_deploy 0
expect_events 'build B' 'restart B' 'restart A'

# An explicit retry is possible. Verify the failure message if the old binary
# also becomes unhealthy.
export DEPLOY_BAD_PREVIOUS=A
expect_deploy 1 --retry-failed
expect_events 'build B' 'restart B' 'restart A' 'build B' 'restart B' 'restart A'
grep -q 'previous API could not be restored and verified' "$fixture/stderr"

# C remains eligible and is recorded only after its health check passes.
export DEPLOY_BINARY=C DEPLOY_REVISION="$revision_c" DEPLOY_TREE=tree-c
expect_deploy 0
expect_events 'build B' 'restart B' 'restart A' 'build B' 'restart B' 'restart A' 'build C' 'restart C'
[[ $(<"$fixture/state/revision") == "$revision_c" ]]
[[ $(<"$fixture/running") == C ]]

# Initial deployment has no rollback target, even if a stale backup is present.
mv "$fixture/install/api" "$fixture/install/removed"
export DEPLOY_BINARY=E DEPLOY_REVISION="$revision_e" DEPLOY_TREE=tree-e DEPLOY_BAD_BINARY=E
: > "$fixture/events"
expect_deploy 1
expect_events 'build E' 'restart E' 'stop'
[[ ! -e "$fixture/install/api" ]]
grep -q 'no previous API executable was available' "$fixture/stderr"

# A deliberate retry can succeed after resolving the underlying failure.
export DEPLOY_BINARY=B DEPLOY_REVISION="$revision_frontend" DEPLOY_TREE=tree-b DEPLOY_BAD_BINARY=
: > "$fixture/events"
expect_deploy 0 --retry-failed
expect_events 'build B' 'restart B'
[[ $(<"$fixture/state/revision") == "$revision_frontend" ]]
[[ ! -e "$fixture/state/failed-builds/$build_b" ]]
echo 'API deployment rollback tests passed'
