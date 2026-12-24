# Contributing

Branch from main. Add reusable examples under examples/ with template.scs, sweep_config.json and the expected point count. Keep device names, process details and circuit-specific measurements out of the scheduler. Write documentation, source comments and tests in English. Provide both English and Simplified Chinese for dashboard labels. Keep protocol values and export fields stable across languages.

Run these offline checks before submitting a change.

```sh
node --test
python tests/worker.py
git diff --cached --check
```

Describe the change, reproduction steps and test coverage. Distinguish offline tests from licensed Spectre runs. Keep PDKs, internal netlists, host details, keys, licenses and real simulation results out of the repository. Update the [upstream revisions and license notices](THIRD_PARTY.md) when changing vendored code.
