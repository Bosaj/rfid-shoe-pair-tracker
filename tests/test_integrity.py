"""
Automated Verification, Unit & Integration Test Suite for rfid-shoe-pair-tracker
Covers:
- #1 (v0.1): GS1 EPC SGTIN tag encoding scheme + simulated UHF reader
- #2 (v0.2): Pair-matching engine & shelf mismatch report
- #4 (v0.4): Multi-location stock reconciliation & CSV export
- #8 (v0.1 matching): 500ms dual-read pair correlation window (SKU + L/R + EU size)
- #9 (v0.2 UI): High-visibility glove-friendly packing station interface (Green/Red)
- #10 (v0.3 audio): Synthesized industrial buzzer WAV cue on mismatch
- #11 (v0.4 erp): Signed REST WMS webhook carton dispatcher
Author: @Bosaj
"""

import os
import sys
import unittest

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC_PATH = os.path.join(PROJECT_ROOT, "src")
if SRC_PATH not in sys.path:
    sys.path.insert(0, SRC_PATH)

from rfid_shoe_tracker import (  # noqa: E402
    EPCShoeTag,
    MismatchAudioAlert,
    MultiLocationInventoryService,
    PackingStationUIState,
    PairCorrelationEngine,
    RFIDReadEvent,
    SimulatedUHFReader,
    WMSWebhookDispatcher,
)


class TestRepositoryIntegrity(unittest.TestCase):
    def test_project_root_and_ui_present(self):
        self.assertTrue(os.path.isdir(PROJECT_ROOT))
        self.assertTrue(os.path.isfile(os.path.join(PROJECT_ROOT, "web", "index.html")))


class TestEPCTaggingAndCorrelation(unittest.TestCase):
    """Tests #1, #8, #9, #10: EPC encoding, 500ms dual-read matching, UI banner, and buzzer WAV."""

    def test_gs1_epc_roundtrip(self):
        tag = EPCShoeTag("0614141", "KIPRUN-KD900", 42, "R", serial=98765)
        epc = tag.encode_epc_hex()
        self.assertEqual(len(epc), 24)
        decoded = EPCShoeTag.decode_epc_metadata(epc, sku="KIPRUN-KD900")
        self.assertEqual(decoded.size_eu, 42)
        self.assertEqual(decoded.side, "R")
        self.assertEqual(decoded.serial, 98765)

    def test_500ms_correlation_match_vs_mismatch_and_audio_banner(self):
        engine = PairCorrelationEngine(window_ms=500)
        ok_reads = SimulatedUHFReader.generate_pair_stream("KALENJI-100", 43, 43, delta_ms=180)
        match = engine.verify_box_reads(ok_reads)
        self.assertEqual(match.status, "MATCH_GREEN")
        self.assertFalse(match.alarm_active)
        self.assertEqual(PackingStationUIState.render_banner(match)["background_hex"], "#15803d")

        bad_size = SimulatedUHFReader.generate_pair_stream("KALENJI-100", 43, 44, delta_ms=100)
        mismatch = engine.verify_box_reads(bad_size)
        self.assertEqual(mismatch.status, "MISMATCH_RED")
        self.assertTrue(mismatch.alarm_active)
        self.assertEqual(PackingStationUIState.render_banner(mismatch)["background_hex"], "#b91c1c")

        # Window expiration rejection (> 500ms)
        stale_reads = SimulatedUHFReader.generate_pair_stream("KALENJI-100", 43, 43, delta_ms=750)
        stale = engine.verify_box_reads(stale_reads)
        self.assertEqual(stale.status, "MISMATCH_RED")

        # Left + Left duplicate rejection
        t1 = EPCShoeTag("0614141", "KALENJI-100", 43, "L", 1)
        t2 = EPCShoeTag("0614141", "KALENJI-100", 43, "L", 2)
        dup_left = engine.verify_box_reads([RFIDReadEvent(t1, 100), RFIDReadEvent(t2, 150)])
        self.assertEqual(dup_left.status, "MISMATCH_RED")

        alarm_wav = MismatchAudioAlert.synthesize_alarm_wav(mismatch=True)
        self.assertTrue(alarm_wav.startswith(b"RIFF"))


class TestMultiLocationAndWMSWebhook(unittest.TestCase):
    """Tests #2, #4, #11: Orphan half inventory reconciliation, CSV export, and signed webhook."""

    def test_multi_location_inventory_csv_and_wms_webhook(self):
        tags = [
            EPCShoeTag("0614141", "RUN-500", 41, "L", 1, "oujda-aisle-1"),
            EPCShoeTag("0614141", "RUN-500", 41, "R", 2, "oujda-aisle-1"),
            EPCShoeTag("0614141", "RUN-500", 41, "L", 3, "oujda-aisle-1"),  # Orphan Left
            EPCShoeTag("0614141", "RUN-500", 42, "R", 4, "casablanca-shelf-3"),  # Orphan Right
        ]
        reports = MultiLocationInventoryService.reconcile_inventory(tags)
        self.assertEqual(len(reports), 2)
        self.assertEqual(reports[1].sellable_pairs, 1)
        self.assertEqual(reports[1].orphan_side, "L")
        self.assertEqual(reports[0].orphan_side, "R")

        csv_out = MultiLocationInventoryService.export_csv(reports)
        self.assertIn("oujda-aisle-1,RUN-500,41,2,1,1,L,1", csv_out)

        captured = {}

        def fake_post(url, body, headers):
            captured["url"] = url
            captured["headers"] = headers
            return 200

        engine = PairCorrelationEngine()
        verified = engine.verify_box_reads(
            SimulatedUHFReader.generate_pair_stream("RUN-500", 41, 41)
        )
        dispatcher = WMSWebhookDispatcher("https://wms.example.ma/api/cartons", transport=fake_post)
        res = dispatcher.dispatch("CARTON-009", [verified])
        self.assertEqual(res["status_code"], 200)
        self.assertIn("sha256=", captured["headers"]["X-WMS-Signature-256"])


if __name__ == "__main__":
    unittest.main()
