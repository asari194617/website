#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/fixture.bash"

# Return an error *after* a successful rename to simulate the deployer exiting
# between the rename and the next command. Only the fixture uses this wrapper.
REAL_MV=$(command -v mv)
export REAL_MV
cat > "$fixture/bin/mv" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
"$REAL_MV" "$@"
destination=${!#}
if [[ $destination == "${INTERRUPT_AFTER:-}" && ( -z ${INTERRUPT_CONTENT:-} || $(< "$destination") == "$INTERRUPT_CONTENT" ) ]]; then
  exit 88
fi
STUB
chmod +x "$fixture/bin/mv"

export TEST_BINARY=A
deploy 0
good_revision=$TEST_REVISION
export TEST_REVISION=2222222222222222222222222222222222222222
export TEST_INPUT=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb TEST_BINARY=B TEST_BAD_BINARY=B
: > "$fixture/events"
INTERRUPT_AFTER="$fixture/install/api" deploy 88
[[ $(< "$fixture/install/api") == B && $(< "$fixture/install/api.previous") == A ]]
[[ $(< "$fixture/running") == A ]]

# If the retry also fails its health check, A must still be available.
deploy 1
events 'download B' 'restart A' 'download B' 'restart B' 'restart A'
[[ $(< "$fixture/install/api") == A && $(< "$fixture/running") == A ]]
[[ $(< "$fixture/state/revision") == "$good_revision" ]]
grep -q 'previous API passed its health check' "$fixture/stderr"

# The health check has passed and release.json is committed. The next
# run should update the revision without rolling back or restarting.
: > "$fixture/events"
export TEST_BAD_BINARY=''
INTERRUPT_AFTER="$fixture/state/release.json" deploy 88 --retry-failed
[[ $(< "$fixture/running") == B && $(< "$fixture/state/revision") == "$good_revision" ]]
deploy 0
events 'download B' 'restart B'
[[ $(< "$fixture/state/revision") == "$TEST_REVISION" && $(< "$fixture/install/api") == B ]]

# Interrupt rollback after copying the backup back into place. Even though C
# was marked failed, the next timer still needs to restart and verify B.
export TEST_REVISION=3333333333333333333333333333333333333333
export TEST_INPUT=cccccccccccccccccccccccccccccccccccccccc TEST_BINARY=C TEST_BAD_BINARY=C
: > "$fixture/events"
INTERRUPT_AFTER="$fixture/install/api" INTERRUPT_CONTENT=B deploy 88
[[ $(< "$fixture/running") == C && $(< "$fixture/install/api") == B ]]
deploy 0
deploy 0
events 'download C' 'restart C' 'restart B'
grep -q '^check B$' "$fixture/events"
[[ $(< "$fixture/install/api") == B && $(< "$fixture/running") == B ]]

# A completed but unhealthy rollback must not restart the API on each timer run.
export TEST_REVISION=4444444444444444444444444444444444444444
export TEST_INPUT=dddddddddddddddddddddddddddddddddddddddd TEST_BINARY=D TEST_BAD_BINARY=D TEST_BAD_PREVIOUS=B
: > "$fixture/events"
deploy 1
grep -q 'Rollback of .* failed' "$fixture/stderr"
deploy 0
events 'download D' 'restart D' 'restart B'
[[ $(< "$fixture/install/api") == B ]]
export TEST_BAD_PREVIOUS=''

# A missing executable makes this a first install even with a stale copy
# and the same build ID in the release record.
mv "$fixture/install/api" "$fixture/removed"
export TEST_REVISION=2222222222222222222222222222222222222222
export TEST_INPUT=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb TEST_BINARY=B TEST_BAD_BINARY=B
: > "$fixture/events"
INTERRUPT_AFTER="$fixture/install/api" deploy 88
deploy 1
events 'download B' 'stop' 'download B' 'restart B' 'stop'
[[ ! -e "$fixture/install/api" ]]

# The first equivalent artifact shares the legacy build ID. Until the new
# manifest is committed, recovery must still restore the legacy executable.
export TEST_REVISION=5555555555555555555555555555555555555555
export TEST_INPUT=eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee TEST_BINARY=E TEST_BAD_BINARY=''
seed_live legacy
id=$(printf '%s\n' "$TEST_INPUT" "$TEST_GO" | git hash-object --stdin)
jq -n --arg id "$id" '{revision: "legacy", buildId: $id}' > "$fixture/state/release.json"
: > "$fixture/events"
INTERRUPT_AFTER="$fixture/install/api" deploy 88
deploy 0
events 'download E' 'restart legacy' 'download E'
[[ $(< "$fixture/install/api") == E && $(< "$fixture/running") == legacy ]]

echo 'Interrupted API artifact deployment recovery passed'
