#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/fixture.bash"

seed_live A
old_revision=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
printf '%s\n' "$old_revision" > "$fixture/state/revision"
export TEST_BINARY=B TEST_BAD_BINARY=B

deploy 1
events 'download B' 'restart B' 'restart A'
grep -q '^check A$' "$fixture/events"
grep -q 'previous API passed its health check' "$fixture/stderr"
[[ $(< "$fixture/state/revision") == "$old_revision" ]]

# Reject the same failed inputs on a later frontend-only commit.
export TEST_REVISION=2222222222222222222222222222222222222222
deploy 0
grep -q 'failed deployment previously' "$fixture/stdout"
events 'download B' 'restart B' 'restart A'

# An explicit retry downloads the verified artifact again.
export TEST_BAD_BINARY=''
: > "$fixture/events"
deploy 0 --retry-failed
events 'download B' 'restart B'
[[ $(< "$fixture/state/revision") == "$TEST_REVISION" && $(< "$fixture/running") == B ]]
[[ -z $(ls -A "$fixture/state/failed-builds") ]]

# On initial deployment, a stale rollback copy does not become the live service.
mv "$fixture/install/api" "$fixture/install/removed"
export TEST_REVISION=3333333333333333333333333333333333333333
export TEST_INPUT=cccccccccccccccccccccccccccccccccccccccc TEST_BINARY=C TEST_BAD_BINARY=C
: > "$fixture/events"
deploy 1
events 'download C' 'restart C' 'stop'
[[ ! -e "$fixture/install/api" ]]
grep -q 'no previous API executable was available' "$fixture/stderr"
echo 'API artifact rollback passed'
