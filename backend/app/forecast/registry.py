"""No dynamic model imports, pickle loads or downloaded weights."""

import json
from hashlib import sha256
from pathlib import Path
import numpy as np
from .features import SCHEMA
from .paths import TARGETS

MODEL = "p06.1"
DIGEST = "34f84982a4fa1377eb3775f813e174c0113b00749ca1b47402059ced51f4577f"
FILE = Path(__file__).with_name("release.json")
CHOICE = {"7": ["median", "joint", "joint"], "30": ["ridge", "median", "ridge"]}


def manifest(report):
    entries = {}
    for h, run in report["runs"].items():
        entries[h] = {}
        for target, name in zip(TARGETS, CHOICE[h]):
            t = run["targets"][target]
            scores = t["scores"][name]
            entries[h][target] = dict(
                name=name,
                n=scores["n"],
                coverage=scores["coverage80"],
                pinball=scores["pinball"],
                reference=t["scores"]["seasonal"]["pinball"],
                offset=t["offsets"].get(name, []),
                linear=t["timing"].get(name, {}).get("linear", []),
            )
    return dict(
        schema=report["schema"], dataset=report["dataset"], model=MODEL, entries=entries
    )


def load():
    data = FILE.read_bytes()
    if sha256(data).hexdigest() != DIGEST:
        raise ValueError("integrity")
    r = json.loads(data)
    if r["model"] != MODEL or r["schema"] != SCHEMA or r["dataset"] != "synthetic-v1":
        raise ValueError("version")
    for h, targets in CHOICE.items():
        for t, k in zip(TARGETS, targets):
            rec = r["entries"][h][t]
            if not (
                rec["name"] == k
                and rec["n"] >= 300
                and 0.75 <= rec["coverage"] <= 0.85
                and rec["pinball"] < rec["reference"]
                and np.isfinite(rec["linear"] + rec["offset"]).all()
            ):
                raise ValueError("gate")
    return r["entries"]
