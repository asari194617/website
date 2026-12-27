#!/usr/bin/env bash
set -euo pipefail

test_root=$(mktemp -d)
trap 'rm -rf -- "$test_root"' EXIT
fixture=$(cd "$test_root" && pwd -P)
export fixture
export real_git
real_git=$(command -v git)
mkdir -p "$fixture"/{install,state,builder,systemd,bin}
export PATH="$fixture/bin:$PATH"

deploy_script="$(dirname "$0")/../deploy.sh"
sed -e "s|^install_dir=.*|install_dir=$fixture/install|" \
  -e "s|^state=.*|state=$fixture/state|" \
  -e "s|^builder_home=.*|builder_home=$fixture/builder|" \
  -e "s|^systemd_dir=.*|systemd_dir=$fixture/systemd|" \
  -e "s|^nginx_site=.*|nginx_site=$fixture/nginx.conf|" \
  "$deploy_script" > "$fixture/deploy.sh"
for name in asari-website-api.service asari-website-api-deploy.service asari-website-api-deploy.timer; do
  printf '%s\n' "$name" > "$fixture/systemd/$name"
done
printf 'active nginx\n' > "$fixture/nginx.conf"
printf 'active script\n' > "$fixture/install/deploy"

cat > "$fixture/bin/stub" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
case "${0##*/}" in
  curl)
    case "${!#}" in
      */commits/main) jq -n --arg sha "$test_revision" '{sha: $sha}' ;;
      */check-runs*) printf '%s\n' '{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"completed","conclusion":"success"}]}' ;;
      */healthz) [[ "$fail_health" == 0 || $(cat "$fixture/install/api") != "$test_go $test_revision" ]] ;;
      *) exit 1 ;;
    esac
    ;;
  git)
    if [[ "$1" != -C ]]; then
      exec "$real_git" "$@"
    fi
    shift 2
    case "$1" in
      cat-file) [[ -f "$fixture/old-commit-fetched" ]] ;;
      fetch) touch "$fixture/old-commit-fetched" ;;
      rev-parse)
        case "$2" in
          HEAD) printf '%s\n' "$test_revision" ;;
          HEAD:api/deploy/nginx.conf) printf '%s\n' "$test_config" | "$real_git" hash-object --stdin ;;
          HEAD:api/deploy/deploy.sh) "$real_git" hash-object --no-filters "$fixture/install/deploy" ;;
          HEAD:api/deploy/*) "$real_git" hash-object --no-filters "$fixture/systemd/${2##*/}" ;;
          "$old_revision:api") printf '%s\n' 'legacy-api-tree' ;;
          *) exit 1 ;;
        esac
        ;;
      ls-tree)
        local_ref=${!#}
        if [[ "$local_ref" == "$old_revision:api" ]]; then
          test_source=$old_source
        fi
        printf '100644 blob %s\tmain.go\000' "$test_source"
        printf '100644 blob %s\tdeploy/nginx.conf\000' "$test_config"
        printf '100644 blob %s\tdeploy/tests/build-inputs.sh\000' "$test_config"
        printf '100644 blob %s\tmain_test.go\000' "$test_config"
        ;;
      *) exit 1 ;;
    esac
    ;;
  runuser)
    shift 3
    if [[ "$1" == git && "$2" == -c ]]; then
      mkdir -p "${!#}/api"
    else
      exec "$@"
    fi
    ;;
  go)
    case "$1" in
      version)
        if [[ "$2" == -m ]]; then
          printf 'path\twebsite/api\n\tbuild\tvcs.revision=%s\n' "$old_revision"
        else
          read -r binary_version _ < "$2"
          printf '%s: %s\n' "$2" "$binary_version"
        fi
        ;;
      -C)
        [[ "$GOTOOLCHAIN" == local && "$CGO_ENABLED" == 0 ]]
        case "$3" in
          env) [[ "$4" == GOVERSION ]] && printf '%s\n' "$test_go" ;;
          build)
            printf '%s %s\n' "$test_go" "$test_revision" > "$6"
            printf '%s\n' "$test_revision" >> "$fixture/builds"
            ;;
          *) exit 1 ;;
        esac
        ;;
      *) exit 1 ;;
    esac
    ;;
  systemctl) printf '%s\n' "$*" >> "$fixture/service.log" ;;
  chown | sleep | flock) ;;
  *) exit 1 ;;
esac
STUB
chmod +x "$fixture/bin/stub"
for command in curl git runuser go systemctl chown sleep; do
  ln -s "$fixture/bin/stub" "$fixture/bin/$command"
done
if ! command -v flock >/dev/null; then
  ln -s "$fixture/bin/stub" "$fixture/bin/flock"
fi
mkdir -p "$fixture/install/go/bin"
ln -s "$fixture/bin/stub" "$fixture/install/go/bin/go"

export old_revision=1111111111111111111111111111111111111111
export old_source=source-a test_source=source-a test_config='changed nginx'
export test_revision=2222222222222222222222222222222222222222
export test_go=go1.27.5 fail_health=0
printf '%s\n' "$old_revision" > "$fixture/state/revision"
printf 'legacy-api-tree\n' > "$fixture/state/source-tree"
printf '%s %s\n' "$test_go" "$old_revision" > "$fixture/install/api"
chmod +x "$fixture/install/api"

deploy() {
  if ! bash "$fixture/deploy.sh" > "$fixture/deploy.log" 2>&1; then
    cat "$fixture/deploy.log" >&2
    return 1
  fi
}
assert_release() {
  jq -e --arg sha "$1" --arg go "$2" '.revision == $sha and .goVersion == $go' \
    "$fixture/state/release.json" >/dev/null
}

# Migrate the legacy binary on a configuration-only revision. Its Git object
# is outside the shallow checkout and must be fetched before it can be adopted.
deploy
assert_release "$old_revision" "$test_go"
[[ -f "$fixture/old-commit-fetched" ]]
[[ ! -e "$fixture/builds" && ! -e "$fixture/service.log" ]]
[[ $(< "$fixture/state/host-config-review") == *"Manual configuration review required: api/deploy/nginx.conf"* ]]
printf '%s\n' "$test_config" > "$fixture/nginx.conf"
deploy
[[ $(< "$fixture/state/host-config-review") != *"Manual configuration review required:"* ]]

# Updating only Go rebuilds the same commit and records the actual version.
export test_go=go1.27.6
deploy
assert_release "$test_revision" "$test_go"
[[ $(wc -l < "$fixture/builds") -eq 1 && $(wc -l < "$fixture/service.log") -eq 1 ]]

# A later configuration-only change still leaves the newly deployed binary alone.
config_only_revision=3333333333333333333333333333333333333333
export test_revision=$config_only_revision test_config='another nginx change'
deploy
assert_release 2222222222222222222222222222222222222222 "$test_go"
[[ $(< "$fixture/state/revision") == "$config_only_revision" ]]
[[ $(wc -l < "$fixture/builds") -eq 1 && $(wc -l < "$fixture/service.log") -eq 1 ]]

# A source change paired with a manual setting change deploys only the binary.
export test_revision=4444444444444444444444444444444444444444
export test_source=source-b test_config='nginx plus source'
deploy
assert_release "$test_revision" "$test_go"
[[ $(wc -l < "$fixture/builds") -eq 2 && $(wc -l < "$fixture/service.log") -eq 2 ]]
[[ $(< "$fixture/state/host-config-review") == *"Manual configuration review required: api/deploy/nginx.conf"* ]]
[[ $(< "$fixture/nginx.conf") == 'changed nginx' ]]

# A failed Go-only rebuild must preserve the previous successful manifest.
previous_revision=$test_revision
export test_go=go1.27.7 fail_health=1
if deploy; then
  echo 'Expected a failed health check' >&2
  exit 1
fi
assert_release "$previous_revision" go1.27.6
[[ $(< "$fixture/install/api") == "go1.27.6 $previous_revision" ]]
echo 'Build input deployment cases passed'
