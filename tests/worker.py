"""Exercise the bundled upstream worker without a simulator or license."""
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "vendor/sas/scripts"))
from common.common_sweep_engine import generate_combinations, build_netlist
from spectre import spectre_sweep_worker, spectre_psf_parse

for module, count in (("rc", 6), ("divider", 6), ("rc-paired", 3)):
    folder = root / "examples" / module
    cfg = json.loads((folder / "sweep_config.json").read_text())
    _, points = generate_combinations(cfg)
    assert len(points) == count
    for p in points:
        text, missing, _ = build_netlist((folder / "template.scs").read_text(), p)
        assert not missing and "@@" not in text
    print(module, count, "netlists OK")
