#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/fixture.bash"

seed_live existing
id=$(printf '%s\n' "$TEST_INPUT" "$TEST_GO" | git hash-object --stdin)
jq -n --arg id "$id" '{revision: "legacy", buildId: $id}' > "$fixture/state/release.json"

# A missing release and a mismatched tag must leave the existing executable alone.
export TEST_STATUS=404
deploy 0
[[ $(< "$fixture/install/api") == existing && ! -s "$fixture/events" ]]
export TEST_STATUS=200 TEST_TAG_MISMATCH=1
deploy 1
[[ $(< "$fixture/install/api") == existing && ! -s "$fixture/events" ]]

# The first equivalent artifact is verified and installed without a restart.
export TEST_TAG_MISMATCH=0
deploy 0
events 'download candidate'
[[ $(< "$fixture/install/api") == candidate && $(< "$fixture/running") == existing ]]
jq -e --arg revision "$TEST_REVISION" '.revision == $revision and (.assetDigest | startswith("sha256:"))' \
  "$fixture/state/release.json" >/dev/null

# Configuration-only updates refresh the host review without a binary download.
export TEST_REVISION=2222222222222222222222222222222222222222 TEST_CONFIG=next
deploy 0
events 'download candidate'
grep -q 'Manual configuration review required: api/deploy/nginx.conf' "$fixture/state/host-config-review"
printf 'next nginx\n' > "$fixture/nginx.conf"
deploy 0
! grep -q 'Manual configuration review required: api/deploy/nginx.conf' "$fixture/state/host-config-review"

# A different build with a corrupt asset may not replace the executable.
export TEST_REVISION=3333333333333333333333333333333333333333 TEST_GO=go1.27.6 TEST_TAMPER=1
deploy 1
[[ $(< "$fixture/install/api") == candidate ]]
[[ $(< "$fixture/state/revision") == 2222222222222222222222222222222222222222 ]]
echo 'API artifact verification and build identity passed'
