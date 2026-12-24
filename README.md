# AMS Sweep

Run parameter sweeps on a remote Cadence Spectre server, compare waveforms in a local dashboard and optimize a circuit against a measured target. Bring a standalone testbench for any module, from a filter or amplifier to a power converter.

[Quick start](#quick-start) | [Your own testbench](#your-own-testbench) | [Remote setup](#remote-setup) | [Measurements](#measurements) | [Optimization](#optimization) | [Upstream projects](#upstream-projects)

![AMS Sweep dashboard showing six divider points, measurement formulas and waveforms](docs/dashboard.png)

Choose **English** or **中文** in the top-right corner of the [dashboard](http://127.0.0.1:18766/). The first visit follows the browser language and defaults to English for non-Chinese locales. This browser remembers your selection when local storage is available. Switching languages preserves unsaved settings, expressions, selected waveforms and preview results. Signal names, formulas, diagnostics from external tools and exported data retain their original text.

[Preview the Chinese dashboard](docs/dashboard-zh.png)

## Quick start

Use Node.js 24 from the repository root. The offline demo requires no npm install, SSH connection, PDK or Spectre license.

```sh
node run.mjs check examples/divider
node run.mjs plan examples/divider
node run.mjs demo examples/divider
node panel.mjs
```

Open [the dashboard](http://127.0.0.1:18766/). Select the latest divider batch and expand **Edit Calculator expressions**. Add `Double = 2 * Vavg` on a new line and click **Recalculate**. Point 00 has a 1 V supply and two 1 kOhm resistors. Expect 0.5 V for Vavg and 1 V for Double. Stop the dashboard with Ctrl+C.

The demo uses the divider equation to generate synthetic data. Only the divider supports demo mode. You can check and plan all three examples offline.

| Testbench | Sweep | Points |
| --- | --- | ---: |
| [Divider](examples/divider) | Supply and top resistance | 6 |
| [RC low-pass](examples/rc) | Every R and C combination | 6 |
| [Paired RC](examples/rc-paired) | Matched R and C entries | 3 |

## Upstream projects

AMS Sweep builds on these projects. See [third-party notices](THIRD_PARTY.md) for exact revisions, included files and licenses.

| Project | Role in AMS Sweep |
| --- | --- |
| [Virtuoso Bridge Lite](https://github.com/Arcadia-1/virtuoso-bridge-lite) by Arcadia-1 | Optional Python client for controlling a saved Virtuoso Maestro session. Install separately using the [Bridge guide](https://virtuoso-bridge.tokenzhang.com/guide/?lang=en#install). |
| [HarnessAMS](https://github.com/THUjry/HarnessAMS) by THUjry | Selected batch utilities for SSH launch, job metadata and status polling. |
| [SmartAnaSim](https://github.com/THUjry/dsh-harnessams-SmartAnaSim) by THUjry | Netlist prechecks, sweep expansion, Spectre worker and PSF ASCII parsing. |

AMS Sweep provides the local CLI, resource controls, measurement engine, dashboard and optimization loop. This is an independent integration. The stand-alone runner and the optional Maestro adapter use separate execution paths.

## Your own testbench

Create a directory under `private/`, which Git ignores. The two required files are template.scs and sweep_config.json. Add measurements.json for named metrics and objective.json for optimization.

### Netlist template

```spectre
// RC low-pass
simulator lang=spectre
parameters r_val=@@r_val@@ c_val=@@c_val@@
V1 (vin 0) vsource dc=0 mag=1
R1 (vin vout) resistor r=r_val
C1 (vout 0) capacitor c=c_val
save vout
ac ac start=1k stop=100M dec=50
```

Replace the values you want to scan with `@@name@@`. Supply the stimulus, analysis and save statements yourself. For a transistor-level design, start with an exported copy of the testbench. All included files must be accessible on the server. Prefer absolute server paths. Submission uploads only the template, configuration, resource settings and queue script.

### Parameter grid

```json
{
  "parameters": {
    "r_val": ["1k", "2k", "5k"],
    "c_val": ["1n", "2n"]
  },
  "sweep_mode": "cross_product"
}
```

- `cross_product` enumerates the grid with the last variable changing fastest. Use one-element arrays for constants.
- `zip` pairs values by index and requires equal lengths.
- Names are case sensitive. Match every placeholder to a parameter. Use numbers or numeric strings with engineering suffixes. String model names, file paths and corner names are outside this substitution syntax.
- SmartAnaSim can flag netlist notation, device multipliers or component ranges. Inspect the warnings. A successful precheck cannot establish device reliability or process compliance.

```sh
node run.mjs check private/my-filter
node run.mjs plan private/my-filter
```

### Call from other programs

Use the JavaScript API to validate the template and iterate over points. Use the CLI check command for the full SmartAnaSim precheck.

```js
import { prepare, combinations } from './sweep.mjs'
import { load } from './settings.mjs'

const limits = load()
const { config, count } = await prepare('examples/rc', limits)
console.log(count)
for (const point of combinations(config.parameters, config.sweep_mode, limits.points)) {
  console.log(point)
}
```

Any language that can invoke a process and read JSON can use the CLI.

```python
import json, subprocess
plan = json.loads(subprocess.check_output(
    ["node", "run.mjs", "plan", "examples/rc"], text=True
))
print(plan["points"][0])
```

## Remote setup

The client needs OpenSSH (ssh and scp). The Linux host needs Bash, Python 3.8 or newer, flock, taskset, a systemd user session and licensed Cadence Spectre. NumPy is recommended. Verify the SSH host fingerprint, configure key authentication and confirm spectre is on the noninteractive SSH PATH. Run only trusted netlists and scripts.

Replace the SSH alias and writable server path below. Use a dedicated absolute path without spaces or a trailing slash. Set the variables in every terminal used for submission, monitoring or live telemetry.

**PowerShell**

```powershell
$env:AMS_HOST = "eda-lab"
$env:AMS_ROOT = "/home/researcher/ams-sweep-v1"
```

**Linux or macOS**

```sh
export AMS_HOST=eda-lab
export AMS_ROOT=/home/researcher/ams-sweep-v1
```

Select **AMS Runner** in dashboard settings and save. Deploy once per server directory. The final command below starts a real simulation and can consume licenses.

```sh
node run.mjs deploy
node run.mjs doctor
node run.mjs submit examples/rc
```

Deployment refuses to overwrite existing scripts or assets. Use a fresh directory for upgrades. Keep the original host and directory for older jobs. The doctor command checks executables and systemd availability. License availability must be checked separately.

### Resource limits

The default batch allows 256 combinations, two simultaneous simulations and one thread per point. The worker supports at most 2,000 points per batch. The batch shares four logical CPUs, 8 GiB of memory and 1 GiB of swap by default. Jobs under one remote root run sequentially through a shared lock. Server quotas can further restrict resources. Exceeding the memory limit may terminate a simulation. Limits cover the worker and its children. Parsing, Maestro and unrelated users run separately.

The dashboard saves settings for future submissions. Active jobs retain their original settings. Keep local settings.json out of version control.

### Monitoring and recovery

Submit prints a batch ID and launches a local background monitor. Replace ID with the 13-digit identifier.

| Command | Purpose |
| --- | --- |
| `node run.mjs status ID` | Query progress. |
| `node run.mjs wait ID` | Wait for scheduler completion. Downloads may still be running. |
| `node run.mjs fetch ID` | Retrieve a successful batch manually when no monitor is fetching it. |
| `node monitor.mjs build` | Rebuild waveform previews from local CSV files. |
| `node monitor.mjs recover` | Restart unfinished monitors with no update for four minutes. |
| `node monitor.mjs launch ID` | Restart one monitor after confirming there is no duplicate. |
| `node monitor.mjs pending` | List notifications for an agent. |
| `node monitor.mjs ack ID` | Mark a notification as handled. |

Local jobs/ID contains status.json, csv/psf_index.json and per-point files such as csv/00_psf.csv. The dashboard compares the first nine points or shows one point at a time. It may downsample previews. Progress metadata shows up to 500 points.

The server keeps generated netlists, logs and raw results in `$AMS_ROOT/ID/`. For failed or partial runs, inspect ssh_worker.log, errlog.txt and the point's spectre.out. After a disconnection, check the original ID before resubmitting.

## Measurements

Add measurements.json beside template.scs. This example assumes a 1 V AC source and a low-pass response with unity passband gain.

```json
{
  "measurements": {
    "Gain_1k_dB": "value(dB20(VF(\"/vout\")) 1k)",
    "BW_Hz": "cross(dB20(VF(\"/vout\")) -3 1 \"falling\" nil nil)",
    "Phase_deg": "value(phaseDegUnwrapped(VF(\"/vout\")) BW_Hz)"
  }
}
```

The CLI checks syntax and argument counts before submission. Signal availability, ranges and crossings are checked against the data. After a successful fetch, the runner processes full-resolution SmartAnaSim CSV data. Each batch retains its configuration snapshot, measurements.csv and results.json. The report includes parameters, values, PSF status and individual errors.

Dashboard previews stay in memory. Sort by a column, select a row to inspect its waveform or export a CSV. Download the updated measurements.json to the testbench directory to use it in future scans. Browser previews have a 120-second timeout.

Recompute locally with either the saved specification or another file. Both commands replace the report and preserve the original data and configuration snapshot. Refresh the page afterward. Failed measurements and partial points produce a nonzero exit status while retaining valid results.

```sh
node run.mjs measure ID
node run.mjs measure ID examples/rc/measurements.json
```

See the [Calculator reference](docs/calculator.md) for transient power, timing, AC response and supported syntax. The expression engine implements a subset of Virtuoso Calculator. It cannot execute SKILL or import Maestro Outputs.

## Optimization

Use submit to evaluate a grid. Use loop.mjs to evaluate one candidate per round until a target, convergence condition or approval boundary is reached. For example, put this objective.json in the divider testbench to target an average output of at least 0.85 V.

```json
{"signal":"Vavg","reduce":"measurement","direction":"max","target":0.85,"gain":0.001}
```

Choose min or max. A measurement uses a named formula frozen at loop startup. Missing targets and incomplete waveforms pause the loop. Raw signal reducers include first, last, min, max and mean. The mean reducer averages samples equally. Use average in a measurement for time weighting. For other calculations, see [custom metrics](docs/custom-metric.md).

```sh
node loop.mjs start examples/divider
node loop.mjs status ID
node loop.mjs stop ID
node loop.mjs approve ID 10
```

The start command submits real jobs. The other commands are alternatives. Use approve only at the displayed approval boundary. Defaults allow ten rounds per approval, five consecutive rounds with improvement below gain and two hours per block. Stopping prevents further submissions. An already submitted job may continue. Candidate exhaustion ends the loop.

The default search follows the parameter list. Set `AMS_CODEX=1` to let an authenticated Codex CLI choose a remaining candidate on later rounds. This sends objectives, candidates and history to the model and can consume usage credits. Enable it only for data you may share.

## Virtuoso Bridge Lite

For an existing saved Maestro test, select **Virtuoso Bridge Lite** in settings. Install and configure the [upstream client](https://github.com/Arcadia-1/virtuoso-bridge-lite) separately. Set AMS_BRIDGE_PYTHON to its Python interpreter (default python) and optionally AMS_BRIDGE_CLI for dashboard connection checks.

```sh
node run.mjs maestro SESSION LIBRARY CELL
```

Replace all three arguments. The adapter checks the session, cell, view and unsaved state, runs the test and returns its history and status. Inspect results in Maestro. Maestro controls resources and concurrency on this path. Automatic waveform downloads and local measurements apply to AMS Runner only. Saving a selection launches no jobs.

## Development

```sh
node --test
python tests/worker.py
```

The [offline CI workflow](.github/workflows/ci.yml) requires no commercial software. See [contributing](CONTRIBUTING.md) and [license notices](THIRD_PARTY.md). This repository excludes Cadence software, PDKs, license files, private configurations and real design data.
