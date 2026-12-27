#!/usr/bin/env bash
set -euo pipefail

deploy_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
mkdir -p "$sandbox/bin" "$sandbox/install" "$sandbox/state" "$sandbox/builder"
printf 'existing API\n' > "$sandbox/install/api"
sed \
  -e "s|^install_dir=.*|install_dir=$sandbox/install|" \
  -e "s|^state=.*|state=$sandbox/state|" \
  -e "s|^builder_home=.*|builder_home=$sandbox/builder|" \
  "$deploy_dir/deploy.sh" > "$sandbox/deploy.sh"

cat > "$sandbox/bin/curl" <<'EOF'
#!/usr/bin/env bash
set -eu

for arg; do
  case "$arg" in
    */commits/main)
      printf '{"sha":"%s"}\n' "$TEST_REVISION"
      exit 0
      ;;
    */commits/"$TEST_REVISION"/check-runs\?check_name=Required%20CI)
      printf '%s\n' "$TEST_CHECKS"
      exit "$TEST_CURL_STATUS"
      ;;
  esac
done
echo 'Unexpected curl request' >&2
exit 99
EOF

# Reaching this command means the gate allowed the deploy to start.
cat > "$sandbox/bin/mktemp" <<'EOF'
#!/usr/bin/env bash
echo 'Reached build preparation' >&2
exit 42
EOF

# Keep process setup and service operations inside the test harness.
cat > "$sandbox/bin/flock" <<'EOF'
#!/usr/bin/env bash
test "$#" -eq 1 && test "$1" = 9
EOF
cat > "$sandbox/bin/runuser" <<'EOF'
#!/usr/bin/env bash
case "$*" in
  *' env GOVERSION') printf 'go1.27.5\n' ;;
  *) echo 'Unexpected runuser command' >&2; exit 99 ;;
esac
EOF
cat > "$sandbox/bin/systemctl" <<'EOF'
#!/usr/bin/env bash
echo 'Unexpected service operation' >&2
exit 99
EOF
chmod +x "$sandbox/bin/"*
export PATH="$sandbox/bin:$PATH"
export TEST_REVISION=0123456789abcdef0123456789abcdef01234567

expect_case() {
  local label=$1 payload=$2 command_status=$3 expected_status=$4 expected_message=$5
  local output status=0
  output=$(TEST_CHECKS=$payload TEST_CURL_STATUS=$command_status bash "$sandbox/deploy.sh" 2>&1) || status=$?
  if [[ $status != "$expected_status" || $output != *"$expected_message"* ]]; then
    printf '%s: expected exit %s and %q, got exit %s and output:\n%s\n' \
      "$label" "$expected_status" "$expected_message" "$status" "$output" >&2
    exit 1
  fi
  if [[ $expected_status != 42 && $output == *'Reached build preparation'* ]]; then
    printf '%s: deployment started despite the CI gate\n' "$label" >&2
    exit 1
  fi
  if [[ $(< "$sandbox/install/api") != 'existing API' || -e "$sandbox/state/revision" ]]; then
    printf '%s: deploy state changed during CI evaluation\n' "$label" >&2
    exit 1
  fi
}

success='{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"completed","conclusion":"success"}]}'
waiting="Waiting for Required CI on $TEST_REVISION"
invalid="Invalid Required CI response on $TEST_REVISION"

expect_case 'check not started' '{"check_runs":[]}' 0 0 "$waiting"
expect_case 'another GitHub app with the same check name' \
  '{"check_runs":[{"name":"Required CI","app":{"slug":"other"},"status":"completed","conclusion":"success"}]}' 0 0 "$waiting"
for pending in queued in_progress requested waiting pending; do
  expect_case "check $pending" \
    "{\"check_runs\":[{\"name\":\"Required CI\",\"app\":{\"slug\":\"github-actions\"},\"status\":\"$pending\",\"conclusion\":null}]}" 0 0 "$waiting"
done
expect_case 'CI failure' \
  '{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"completed","conclusion":"failure"}]}' \
  0 1 "Required CI failed (failure) on $TEST_REVISION"
expect_case 'curl fails despite a success response body' "$success" 22 1 "Could not fetch Required CI on $TEST_REVISION (curl exit 22)"
expect_case 'missing check_runs' '{}' 0 1 "$invalid"
expect_case 'incomplete run entry' '{"check_runs":[{}]}' 0 1 "$invalid"
expect_case 'completed with missing conclusion' \
  '{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"completed","conclusion":null}]}' 0 1 "$invalid"
expect_case 'inconsistent status and conclusion' \
  '{"check_runs":[{"name":"Required CI","app":{"slug":"github-actions"},"status":"queued","conclusion":"success"}]}' 0 1 "$invalid"
expect_case 'invalid JSON' 'error' 0 1 "$invalid"
expect_case 'empty response' '' 0 1 "$invalid"
expect_case 'retry after failed CI reaches deployment' "$success" 0 42 'Reached build preparation'
printf 'Required CI deployment gate tests passed\n'
