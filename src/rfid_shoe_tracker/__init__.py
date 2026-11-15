"""
rfid-shoe-pair-tracker: GS1 SGTIN-96 left/right shoe RFID encoding,
500ms dual-read pair correlation engine, mismatch buzzer WAV generator,
high-visibility packing station HUD, multi-location inventory, and WMS webhook.
"""

from .core import (
    EPCShoeTag,
    InventoryMismatchReport,
    MismatchAudioAlert,
    MultiLocationInventoryService,
    PackingStationUIState,
    PairCorrelationEngine,
    RFIDReadEvent,
    SimulatedUHFReader,
    WMSWebhookDispatcher,
)

__all__ = [
    "EPCShoeTag",
    "RFIDReadEvent",
    "InventoryMismatchReport",
    "SimulatedUHFReader",
    "PairCorrelationEngine",
    "MismatchAudioAlert",
    "PackingStationUIState",
    "MultiLocationInventoryService",
    "WMSWebhookDispatcher",
]

__version__ = "0.4.0"
