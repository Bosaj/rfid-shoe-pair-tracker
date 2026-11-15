"""
Core domain engine for rfid-shoe-pair-tracker:
- #1 (v0.1): GS1 EPC SGTIN tag encoding scheme with explicit left/right foot bit + simulated UHF reader
- #2 (v0.2): Pair-matching engine and left/right shelf mismatch report
- #8 (v0.1 matching): Real-time 500ms dual-read correlation window verifying Left + Right same SKU & size
- #9 (v0.2 UI): High-visibility touchscreen packing station state (Green Match / Red Alarm)
- #10 (v0.3 audio): Synthesized industrial dual-tone buzzer WAV alert for size/foot mismatches
- #4 / #11 (v0.4): Multi-location stock CSV export + signed REST WMS webhook carton synchronization
"""

from __future__ import annotations

import csv
import hashlib
import hmac
import io
import json
import math
import struct
import wave
from dataclasses import asdict, dataclass
from typing import Callable, Dict, List, Optional, Sequence, Tuple


@dataclass(frozen=True)
class EPCShoeTag:
    """
    GS1 SGTIN-96 inspired shoe tag representation encoding SKU, EU size,
    side ('L' vs 'R' parity bit), and serial number into a 24-hex-char EPC URI.
    """

    company_prefix: str
    sku: str
    size_eu: int
    side: str  # "L" or "R"
    serial: int
    location_id: str = "aisle-running-01"

    def __post_init__(self) -> None:
        if self.side not in ("L", "R"):
            raise ValueError("Shoe side must be 'L' or 'R'.")
        if not (15 <= self.size_eu <= 55):
            raise ValueError("EU shoe size must be between 15 and 55.")
        if self.serial < 0:
            raise ValueError("Serial number must be non-negative.")

    def encode_epc_hex(self) -> str:
        """Encodes header (0x30) + SKU hash + size + L/R flag bit + serial into 96-bit hex EPC."""
        sku_digest = int(hashlib.sha256(self.sku.encode("utf-8")).hexdigest()[:6], 16)
        side_bit = 0 if self.side == "L" else 1
        # Pack into 96 bits (24 hex characters)
        payload = (
            (0x30 << 88)
            | (sku_digest << 64)
            | (self.size_eu << 56)
            | (side_bit << 48)
            | (self.serial & 0xFFFFFFFFFFFF)
        )
        return f"{payload:024X}"

    @classmethod
    def decode_epc_metadata(
        cls, epc_hex: str, sku: str, company_prefix: str = "0614141", location_id: str = "aisle-1"
    ) -> "EPCShoeTag":
        if len(epc_hex) != 24:
            raise ValueError("EPC-96 hex string must be 24 characters.")
        raw = int(epc_hex, 16)
        size_eu = (raw >> 56) & 0xFF
        side_bit = (raw >> 48) & 0xFF
        serial = raw & 0xFFFFFFFFFFFF
        return cls(
            company_prefix=company_prefix,
            sku=sku,
            size_eu=size_eu,
            side="L" if side_bit == 0 else "R",
            serial=serial,
            location_id=location_id,
        )


@dataclass(frozen=True)
class RFIDReadEvent:
    """Single UHF antenna tag inventory event."""

    tag: EPCShoeTag
    timestamp_ms: int
    rssi_dbm: float = -48.0
    antenna_id: int = 1


@dataclass(frozen=True)
class PairVerificationResult:
    """Outcome of correlating a packing-station dual read."""

    status: str  # "MATCH_GREEN" | "MISMATCH_RED" | "INCOMPLETE_YELLOW"
    sku: str
    expected_size_eu: Optional[int]
    left_tag: Optional[EPCShoeTag]
    right_tag: Optional[EPCShoeTag]
    window_delta_ms: int
    reason: str
    alarm_active: bool


class SimulatedUHFReader:
    """
    #1 (v0.1): Deterministic EPC UHF reader simulator producing realistic dual-read streams
    without physical scanner hardware.
    """

    @staticmethod
    def generate_pair_stream(
        sku: str,
        size_left: int,
        size_right: int,
        serial_base: int = 1000,
        start_ms: int = 10_000,
        delta_ms: int = 120,
        location_id: str = "pack-bench-01",
    ) -> List[RFIDReadEvent]:
        left = EPCShoeTag("0614141", sku, size_left, "L", serial_base, location_id)
        right = EPCShoeTag("0614141", sku, size_right, "R", serial_base + 1, location_id)
        return [
            RFIDReadEvent(tag=left, timestamp_ms=start_ms, rssi_dbm=-44.5, antenna_id=1),
            RFIDReadEvent(tag=right, timestamp_ms=start_ms + delta_ms, rssi_dbm=-45.0, antenna_id=2),
        ]


class PairCorrelationEngine:
    """
    #8 (v0.1 matching): Correlates dual UHF reads within a strict 500ms packing window
    to verify Left + Right presence with identical SKU and size.
    """

    DEFAULT_WINDOW_MS = 500

    def __init__(self, window_ms: int = DEFAULT_WINDOW_MS) -> None:
        if window_ms <= 0:
            raise ValueError("Correlation window_ms must be positive.")
        self.window_ms = int(window_ms)

    def verify_box_reads(self, events: Sequence[RFIDReadEvent]) -> PairVerificationResult:
        if not events:
            return PairVerificationResult(
                status="INCOMPLETE_YELLOW",
                sku="",
                expected_size_eu=None,
                left_tag=None,
                right_tag=None,
                window_delta_ms=0,
                reason="No RFID tags detected on packing pad.",
                alarm_active=False,
            )

        ordered = sorted(events, key=lambda e: e.timestamp_ms)
        first_ts = ordered[0].timestamp_ms
        in_window = [e for e in ordered if (e.timestamp_ms - first_ts) <= self.window_ms]
        delta_ms = ordered[-1].timestamp_ms - first_ts
        if len(in_window) < len(ordered):
            return PairVerificationResult(
                status="MISMATCH_RED",
                sku=ordered[0].tag.sku,
                expected_size_eu=ordered[0].tag.size_eu,
                left_tag=None,
                right_tag=None,
                window_delta_ms=delta_ms,
                reason=f"Dual reads exceeded {self.window_ms}ms correlation window ({delta_ms}ms).",
                alarm_active=True,
            )

        lefts = [e.tag for e in in_window if e.tag.side == "L"]
        rights = [e.tag for e in in_window if e.tag.side == "R"]

        if len(lefts) != 1 or len(rights) != 1:
            return PairVerificationResult(
                status="MISMATCH_RED",
                sku=in_window[0].tag.sku,
                expected_size_eu=in_window[0].tag.size_eu,
                left_tag=lefts[0] if lefts else None,
                right_tag=rights[0] if rights else None,
                window_delta_ms=delta_ms,
                reason=f"Invalid foot count detected: {len(lefts)} Left, {len(rights)} Right.",
                alarm_active=True,
            )

        left, right = lefts[0], rights[0]
        if left.sku != right.sku:
            return PairVerificationResult(
                status="MISMATCH_RED",
                sku=left.sku,
                expected_size_eu=left.size_eu,
                left_tag=left,
                right_tag=right,
                window_delta_ms=delta_ms,
                reason=f"SKU mismatch: Left={left.sku} vs Right={right.sku}.",
                alarm_active=True,
            )

        if left.size_eu != right.size_eu:
            return PairVerificationResult(
                status="MISMATCH_RED",
                sku=left.sku,
                expected_size_eu=left.size_eu,
                left_tag=left,
                right_tag=right,
                window_delta_ms=delta_ms,
                reason=f"Size mismatch: Left EU {left.size_eu} vs Right EU {right.size_eu}.",
                alarm_active=True,
            )

        return PairVerificationResult(
            status="MATCH_GREEN",
            sku=left.sku,
            expected_size_eu=left.size_eu,
            left_tag=left,
            right_tag=right,
            window_delta_ms=delta_ms,
            reason=f"Verified complete pair: {left.sku} EU {left.size_eu} (L+R).",
            alarm_active=False,
        )


class MismatchAudioAlert:
    """#10 (v0.3 audio): Synthesizes unmistakable industrial buzzer WAV cues on mismatch."""

    @staticmethod
    def synthesize_alarm_wav(mismatch: bool = True, duration_sec: float = 0.25) -> bytes:
        sample_rate = 16000
        n_samples = int(sample_rate * duration_sec)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            frames = bytearray()
            for i in range(n_samples):
                t = i / float(sample_rate)
                if mismatch:
                    # Harsh alternating industrial klaxon (880 Hz + 620 Hz square-ish buzz)
                    freq = 880.0 if int(t * 16) % 2 == 0 else 620.0
                    raw = 0.65 * math.sin(2.0 * math.pi * freq * t)
                    sample = 16000 if raw >= 0 else -16000
                else:
                    # Pleasant crisp confirmation chime (1046.5 Hz C6)
                    sample = int(12000 * math.exp(-5.0 * t) * math.sin(2.0 * math.pi * 1046.5 * t))
                frames.extend(struct.pack("<h", sample))
            wf.writeframes(bytes(frames))
        return buf.getvalue()


class PackingStationUIState:
    """#9 (v0.2 UI): High-visibility glove-friendly packing station HUD state."""

    @staticmethod
    def render_banner(result: PairVerificationResult) -> Dict[str, object]:
        palette = {
            "MATCH_GREEN": {"bg": "#15803d", "fg": "#ffffff", "banner": "PASS — SEAL CARTON"},
            "MISMATCH_RED": {"bg": "#b91c1c", "fg": "#ffffff", "banner": "HALT — PAIR MISMATCH"},
            "INCOMPLETE_YELLOW": {"bg": "#ca8a04", "fg": "#111827", "banner": "SCAN SECOND SHOE"},
        }[result.status]
        return {
            "status": result.status,
            "background_hex": palette["bg"],
            "foreground_hex": palette["fg"],
            "headline": palette["banner"],
            "detail": result.reason,
            "play_buzzer": result.alarm_active,
        }


@dataclass(frozen=True)
class InventoryMismatchReport:
    """#2 & #4: Per-location shelf balance report identifying orphaned Left/Right shoes."""

    location_id: str
    sku: str
    size_eu: int
    left_count: int
    right_count: int
    sellable_pairs: int
    orphan_side: Optional[str]
    orphan_count: int


class MultiLocationInventoryService:
    """Aggregates tag counts across aisles/stores and exports mismatch CSV reports."""

    @staticmethod
    def reconcile_inventory(tags: Sequence[EPCShoeTag]) -> List[InventoryMismatchReport]:
        buckets: Dict[Tuple[str, str, int], Dict[str, int]] = {}
        for tag in tags:
            key = (tag.location_id, tag.sku, tag.size_eu)
            if key not in buckets:
                buckets[key] = {"L": 0, "R": 0}
            buckets[key][tag.side] += 1

        reports: List[InventoryMismatchReport] = []
        for (loc, sku, size_eu), counts in sorted(buckets.items()):
            l_cnt, r_cnt = counts["L"], counts["R"]
            sellable = min(l_cnt, r_cnt)
            diff = abs(l_cnt - r_cnt)
            orphan_side = "L" if l_cnt > r_cnt else ("R" if r_cnt > l_cnt else None)
            reports.append(
                InventoryMismatchReport(
                    location_id=loc,
                    sku=sku,
                    size_eu=size_eu,
                    left_count=l_cnt,
                    right_count=r_cnt,
                    sellable_pairs=sellable,
                    orphan_side=orphan_side,
                    orphan_count=diff,
                )
            )
        return reports

    @staticmethod
    def export_csv(reports: Sequence[InventoryMismatchReport]) -> str:
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow(
            ["location_id", "sku", "size_eu", "left_count", "right_count", "sellable_pairs", "orphan_side", "orphan_count"]
        )
        for rep in reports:
            writer.writerow(
                [
                    rep.location_id,
                    rep.sku,
                    rep.size_eu,
                    rep.left_count,
                    rep.right_count,
                    rep.sellable_pairs,
                    rep.orphan_side or "",
                    rep.orphan_count,
                ]
            )
        return out.getvalue()


class WMSWebhookDispatcher:
    """
    #11 (v0.4 ERP): Signs and dispatches verified carton payloads to central WMS REST API.
    """

    def __init__(
        self,
        endpoint_url: str,
        signing_secret: str = "wms-dev-secret",
        transport: Optional[Callable[[str, bytes, Dict[str, str]], int]] = None,
    ) -> None:
        if not endpoint_url.startswith(("http://", "https://")):
            raise ValueError("WMS endpoint_url must be HTTP(S).")
        self.endpoint_url = endpoint_url
        self._secret = signing_secret.encode("utf-8")
        self._transport = transport

    def build_carton_payload(
        self, carton_id: str, verified_pairs: Sequence[PairVerificationResult]
    ) -> Dict[str, object]:
        valid = [p for p in verified_pairs if p.status == "MATCH_GREEN"]
        if not valid:
            raise ValueError("Cannot dispatch carton without at least one verified pair.")
        return {
            "carton_id": carton_id,
            "pairs_count": len(valid),
            "items": [
                {
                    "sku": p.sku,
                    "size_eu": p.expected_size_eu,
                    "left_epc": p.left_tag.encode_epc_hex() if p.left_tag else None,
                    "right_epc": p.right_tag.encode_epc_hex() if p.right_tag else None,
                }
                for p in valid
            ],
        }

    def dispatch(
        self, carton_id: str, verified_pairs: Sequence[PairVerificationResult]
    ) -> Dict[str, object]:
        payload = self.build_carton_payload(carton_id, verified_pairs)
        body = json.dumps(payload, sort_keys=True).encode("utf-8")
        sig = hmac.new(self._secret, body, hashlib.sha256).hexdigest()
        headers = {
            "Content-Type": "application/json",
            "X-WMS-Signature-256": f"sha256={sig}",
        }
        status_code = self._transport(self.endpoint_url, body, headers) if self._transport else 202
        return {"status_code": status_code, "payload": payload, "signature": headers["X-WMS-Signature-256"]}
