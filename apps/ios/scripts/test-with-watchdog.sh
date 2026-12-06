#!/bin/bash
# Runs a test command with a watchdog, for the review runner: a hang (the app's
# main thread stuck in a layout loop, a test waiting forever) gets sampled
# instead of eating the job's hour. At 60, 150 and 300 s every running app
# process (the tvseries.app binary: AppTests' host and the app UITests drive)
# is sampled for 5 s into the output folder, whatever the log is doing (a
# simulator's warnings keep it busy through a hang); past the limit the
# command and the app are killed and the step fails.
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
next=0
marks=(60 150 300)

sample_apps() {
  local round=$1
  local apps
  apps=$(pgrep -f '/tvseries.app/tvseries' || true)
  {
    echo "== $(date -u +%T) round $round"
    ps -axo pid,etime,%cpu,command | grep -i 'tvseries' | grep -v grep || true
  } >>"$out/$label-processes.txt"
  for app in $apps; do
    sudo sample "$app" 5 -file "$out/$label-sample-$round-$app.txt" >>"$out/$label-sample-errors.txt" 2>&1
    sudo chmod a+r "$out/$label-sample-$round-$app.txt" 2>/dev/null
  done
  echo "::notice::$label: sampled ${apps:-no app process} at ${round}"
}

while kill -0 "$pid" 2>/dev/null; do
  sleep 5
  elapsed=$(($(date +%s) - start))
  if [ "$next" -lt "${#marks[@]}" ] && [ "$elapsed" -ge "${marks[$next]}" ]; then
    sample_apps "${marks[$next]}s"
    next=$((next + 1))
  fi
  if [ "$elapsed" -ge $((minutes * 60)) ]; then
    sample_apps "limit"
    echo "::error::$label still running after $minutes min: killed (see the samples in the artifact)"
    kill "$pid" 2>/dev/null
    pkill -f '/tvseries.app/tvseries'
    sleep 5
    kill -9 "$pid" 2>/dev/null
    break
  fi
done

wait "$pid"
status=$?
grep -E "Test (Case|Suite)|error:|failed|passed|✘|✔|recorded an issue|Testing started" "$log" | tail -n 120
exit "$status"
