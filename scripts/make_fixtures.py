"""Write tests/fixtures/engine_cases.json from the Python engine.

The web simulator (web/engine.js) is tested against this file so both engines
give the same EPCs, verdicts, banners and inventory reports.
Run: PYTHONPATH=src python scripts/make_fixtures.py
"""

from __future__ import annotations

import json
import os
import sys
from dataclasses import asdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "src"))

from rfid_shoe_tracker import (  # noqa: E402
    EPCShoeTag,
    MultiLocationInventoryService,
    PackingStationUIState,
    PairCorrelationEngine,
    RFIDReadEvent,
)


def tag_dict(t):
    return None if t is None else {"sku": t.sku, "size_eu": t.size_eu, "side": t.side, "serial": t.serial,
                                   "location_id": t.location_id}


def build() -> dict:
    tags = [
        ("RUN-100", 42, "L", 1000), ("RUN-100", 42, "R", 1001), ("TRAIL-500", 38, "R", 98765),
        ("KIDS-SCRATCH", 15, "L", 0), ("WALK-ZÉRO", 55, "R", 281474976710655),
    ]
    epcs = []
    for sku, size, side, serial in tags:
        tag = EPCShoeTag("0614141", sku, size, side, serial)
        hexv = tag.encode_epc_hex()
        dec = EPCShoeTag.decode_epc_metadata(hexv, sku=sku)
        epcs.append({"sku": sku, "size_eu": size, "side": side, "serial": serial, "epc": hexv,
                     "decoded": {"size_eu": dec.size_eu, "side": dec.side, "serial": dec.serial}})

    def ev(sku, size, side, serial, ts):
        return {"sku": sku, "size_eu": size, "side": side, "serial": serial, "timestamp_ms": ts}

    scenarios = {
        "empty": [],
        "match": [ev("RUN-100", 42, "L", 1, 10000), ev("RUN-100", 42, "R", 2, 10180)],
        "size_mismatch": [ev("RUN-100", 42, "L", 1, 10000), ev("RUN-100", 43, "R", 2, 10100)],
        "sku_mismatch": [ev("RUN-100", 42, "L", 1, 10000), ev("TRAIL-500", 42, "R", 2, 10050)],
        "two_lefts": [ev("RUN-100", 42, "L", 1, 10000), ev("RUN-100", 42, "L", 2, 10050)],
        "one_shoe": [ev("RUN-100", 42, "R", 2, 10000)],
        "too_slow": [ev("RUN-100", 42, "L", 1, 10000), ev("RUN-100", 42, "R", 2, 10600)],
        "edge_500": [ev("RUN-100", 42, "R", 2, 10500), ev("RUN-100", 42, "L", 1, 10000)],
    }
    verdicts = {}
    engine = PairCorrelationEngine(500)
    for name, evs in scenarios.items():
        events = [RFIDReadEvent(EPCShoeTag("0614141", e["sku"], e["size_eu"], e["side"], e["serial"]),
                                e["timestamp_ms"]) for e in evs]
        r = engine.verify_box_reads(events)
        verdicts[name] = {
            "events": evs,
            "result": {"status": r.status, "sku": r.sku, "expected_size_eu": r.expected_size_eu,
                       "left_tag": tag_dict(r.left_tag), "right_tag": tag_dict(r.right_tag),
                       "window_delta_ms": r.window_delta_ms, "reason": r.reason, "alarm_active": r.alarm_active},
            "banner": PackingStationUIState.render_banner(r),
        }

    shelf = [("aisle-1", "RUN-100", 42, "L"), ("aisle-1", "RUN-100", 42, "L"), ("aisle-1", "RUN-100", 42, "R"),
             ("aisle-1", "RUN-100", 43, "R"), ("aisle-2", "TRAIL-500", 38, "L"), ("aisle-2", "TRAIL-500", 38, "R"),
             ("aisle-1", "KIDS-SCRATCH", 30, "L")]
    shelf_tags = [EPCShoeTag("0614141", s, z, side, i, loc) for i, (loc, s, z, side) in enumerate(shelf)]
    reports = MultiLocationInventoryService.reconcile_inventory(shelf_tags)
    inventory = {
        "tags": [{"location_id": loc, "sku": s, "size_eu": z, "side": side} for loc, s, z, side in shelf],
        "reports": [asdict(r) for r in reports],
        "csv": MultiLocationInventoryService.export_csv(reports),
    }

    return {"epcs": epcs, "verdicts": verdicts, "inventory": inventory}


def render() -> str:
    return json.dumps(build(), ensure_ascii=False, indent=2) + "\n"


FIXTURE = os.path.join(ROOT, "tests", "fixtures", "engine_cases.json")


def main() -> None:
    with open(FIXTURE, "w", encoding="utf-8") as fh:
        fh.write(render())
    print(f"wrote {FIXTURE}")


if __name__ == "__main__":
    main()
