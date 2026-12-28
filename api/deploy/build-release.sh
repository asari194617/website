#!/usr/bin/env bash
set -euo pipefail

revision=${1:?CI commit SHA required}
output=${2:?output directory required}
[[ "$revision" =~ ^[0-9a-f]{40}$ && $(git rev-parse HEAD) == "$revision" ]]
mkdir -p "$output"
output=$(cd "$output" && pwd -P)

export GOOS=linux GOARCH=amd64 CGO_ENABLED=0 GOTOOLCHAIN=local
go_version=$(go -C api env GOVERSION)
input_entries() {
  git ls-tree -r -z "$revision:api" |
    while IFS= read -r -d '' entry; do
      case "${entry#*$'\t'}" in
        deploy/* | README.md | *_test.go) continue ;;
      esac
      printf '%s\0' "$entry"
    done
}
inputs=$(input_entries | git hash-object --stdin)
build_id=$(printf '%s\n' "$inputs" "$go_version" | git hash-object --stdin)
binary="$output/asari-website-api-linux-amd64"
go -C api build -buildvcs=true -trimpath -o "$binary" .
grep -F "vcs.revision=$revision" <<<"$(go version -m "$binary")" >/dev/null

host_config=$(
  for name in deploy.sh nginx.conf asari-website-api.service asari-website-api-deploy.service asari-website-api-deploy.timer; do
    printf '%s\t%s\n' "$name" "$(git rev-parse "$revision:api/deploy/$name")"
  done | jq -Rn '[inputs | split("\t") | {key: .[0], value: .[1]}] | from_entries'
)
jq -n --arg revision "$revision" --arg go "$go_version" --arg inputs "$inputs" \
  --arg build_id "$build_id" --argjson config "$host_config" \
  '{revision: $revision, platform: "linux/amd64", goVersion: $go, inputs: $inputs, buildId: $build_id, hostConfig: $config}' \
  > "$output/asari-website-api-build.json"
