# Working with AMS Sweep

- Check settings.json or the defaults in settings.mjs before a run. Confirm the engine, testbench, sweep axes, bounds and objective. Use this checkout's settings.
- Run `node run.mjs check DIR` and `node run.mjs plan DIR` first. Use only offline commands until authorized to simulate. The divider demo is analytical.
- Submit only trusted templates and scripts. Start optimization only on request. Wait for explicit approval before each new block. Never bypass an approval with a new loop.
- Do not silently change engines or resubmit an unknown job. Report job IDs, data sources and failed points. Exclude private models, credentials, design files and results from commits.
- Prefer measurements.json. Recompute from full CSV data when available. Inspect individual errors and PSF status in results.json. Never convert missing or partial data, out-of-range samples or absent crossings into zero. Use average over an explicit steady-state window for transient power.
