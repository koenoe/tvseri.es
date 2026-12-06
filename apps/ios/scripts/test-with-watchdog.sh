#!/bin/bash
# Runs a test command with a watchdog, for the review runner: a hang (the app's
# main thread stuck in a layout loop, say) gets sampled instead of eating the
# job's hour. When the log has been quiet for a minute, every running app
# process (`tvseries`, the host of AppTests and the app UITests drive) is
# sampled for 5 s into the output folder, three times at most; past the limit
# the command and the app are killed and the step fails.
#
# Usage: test-with-watchdog.sh <label> <minutes> <out-dir> -- <command...>
set -u
label=$1
minutes=$2
out=$3
shift 3
[ "${1:-}" = "--" ] && shift
mkdir -p "$out"
log="$out/$label.log"

"$@" >"$log" 2>&1 &
pid=$!
start=$(date +%s)
samples=0

while kill -0 "$pid" 2>/dev/null; do
  sleep 10
  now=$(date +%s)
  idle=$((now - $(stat -f %m "$log")))
  if [ "$idle" -ge 60 ] && [ "$samples" -lt 3 ]; then
    for app in $(pgrep -x tvseries); do
      sudo sample "$app" 5 -file "$out/$label-sample-$samples-$app.txt" >/dev/null 2>&1
    done
    echo "::warning::$label: the log has been quiet for ${idle} s, sampled the app ($samples)"
    samples=$((samples + 1))
  fi
  if [ $((now - start)) -ge $((minutes * 60)) ]; then
    echo "::error::$label still running after $minutes min: killed (see the samples in the artifact)"
    kill "$pid" 2>/dev/null
    pkill -x tvseries
    sleep 5
    kill -9 "$pid" 2>/dev/null
    break
  fi
done

wait "$pid"
status=$?
grep -E "Test (Case|Suite)|error:|failed|passed|✘|✔|recorded an issue" "$log" | tail -n 120
exit "$status"
