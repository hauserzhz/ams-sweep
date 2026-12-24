# AMS Sweep quick start

Use Node.js 24 from the repository root. No npm packages are required.

```sh
node run.mjs check examples/divider
node run.mjs plan examples/divider
node run.mjs demo examples/divider
node panel.mjs
```

Open http://127.0.0.1:18766. The six-point divider demo uses a formula. Its first result should be 0.5 V. It does not invoke Spectre.

## Sweep your own circuit

Copy examples/rc into private/my-test. Replace template.scs with a standalone Spectre testbench, including your analysis, save statements and server-side model paths. Use @@name@@ for each numeric variable and supply the corresponding arrays in sweep_config.json. Choose cross_product for all combinations or zip for equal-length lists paired by index. Run check and plan on private/my-test before submission. The worker accepts at most 2,000 points per batch. Local settings may impose a lower limit.

## Run on Linux

Configure a verified SSH alias, key authentication and a dedicated writable remote directory. The server needs Bash, Python 3, flock, taskset, a systemd user session and licensed Spectre on the SSH PATH. These commands deploy files and submit real simulation jobs.

```sh
export AMS_HOST=eda-lab
export AMS_ROOT=/home/researcher/ams-sweep-v1
node run.mjs deploy
node run.mjs doctor
node run.mjs submit private/my-test
```

Use the returned ID with `node run.mjs status ID`. Look under jobs/ID/csv for downloaded results. Keep the SSH environment set when launching the dashboard. See the [full guide](../README.md) for automation and Bridge integration, and [third-party notices](../THIRD_PARTY.md) before distribution.

## Measurements

Place an optional measurements.json next to template.scs. See the [divider](../examples/divider/measurements.json) and [AC filter](../examples/rc/measurements.json). Use `node run.mjs measure ID [config-file]` to recompute from full local CSV data. Find measurements.csv and results.json in jobs/ID. Dashboard previews leave the stored results untouched. Set objective.json to `{"reduce":"measurement","signal":"Vavg","direction":"max","target":0.85,"gain":0.001}` to optimize the divider's time-weighted output. The [expression reference](calculator.md) describes the Calculator subset and its limits.
