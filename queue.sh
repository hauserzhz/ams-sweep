#!/bin/bash
set -eu
umask 077
exec 8>../queue.lock
flock 8
read -r cores memory swap parallel < <(python3 -c 'import json;s=json.load(open("settings.json"));print(s["cores"],int(s["memory"]*1024**3),int(s["swap"]*1024**3),min(s["parallel"],json.load(open("sweep_config.json"))["max_parallel"]))')
if [[ ${1:-} == */spectre_sweep_worker.py ]]; then

  set -- "$@" --max-parallel "$parallel"
fi
cpus=$(python3 -c 'import os,sys; print(",".join(map(str,sorted(os.sched_getaffinity(0))[:int(sys.argv[1])])))' "$cores")
systemd-run --user --scope --quiet -p CPUQuota="${cores}00%" -p MemoryMax="$memory" -p MemorySwapMax="$swap" taskset -c "$cpus" python3 "$@"
