# Third-party notices

The repository includes selected files from two MIT-licensed projects. Their original notices and license texts accompany the files.

| Component | Upstream revision | Included material |
| --- | --- | --- |
| [HarnessAMS](https://github.com/THUjry/HarnessAMS/tree/af99eb9aab03309f372beb2a41e0a72b5264bb54) | af99eb9 | Batch submission and dependencies in vendor/ha, [MIT](vendor/ha/LICENSE) |
| [SmartAnaSim](https://github.com/THUjry/dsh-harnessams-SmartAnaSim/tree/137d371a1b02eda4e60c12c599c0de85c622a2dd) | 137d371 | Precheck, worker, parser and helpers in vendor/sas, RC example derived from smart-spectre, [MIT](vendor/sas/LICENSE) |

## Optional integration

[Arcadia-1/virtuoso-bridge-lite](https://github.com/Arcadia-1/virtuoso-bridge-lite) provides the Python client used by [maestro-run.py](maestro-run.py). The local reference checkout was [84b1936](https://github.com/Arcadia-1/virtuoso-bridge-lite/tree/84b19365590caefb3c4c0b1d3d7a29d3b065bd87). The client is installed separately. No Bridge code is vendored. See its [license](https://github.com/Arcadia-1/virtuoso-bridge-lite/blob/84b19365590caefb3c4c0b1d3d7a29d3b065bd87/LICENSE).

## Distribution

The project owner has not selected a license for original AMS Sweep code. Obtain permission before redistributing that code. The upstream MIT grants remain in effect for their respective files.

Cadence software, foundry models, Virtuoso Bridge Lite and Codex CLI are separate dependencies. Supply your own authorized installations when using those features.
