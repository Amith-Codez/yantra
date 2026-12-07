"""Tool-free Quick Check sensory mapping and latest-reading zone resolution."""

from dataclasses import dataclass

from app.domain.constants import (
    QC_SEVERITY_A,
    QC_SEVERITY_B,
    QC_SEVERITY_C,
    QC_SEVERITY_D,
)
from app.domain.models import (
    Confidence,
    HeatLevel,
    InvalidInputError,
    QuickCheckInput,
    Reading,
    ReadingMode,
    ShakingLevel,
    SoundLevel,
    Zone,
    ZoneBoundaries,
)
from app.domain.zones import classify_vibration


@dataclass(frozen=True)
class QuickCheckResult:
    """Mapped severity and low-confidence zone equivalent from a Quick Check."""

    severity: int
    zone: Zone
    confidence: Confidence = Confidence.LOW


def assess_quick_check(qc: QuickCheckInput) -> QuickCheckResult:
    """Map sensory Quick Check answers to severity 0-3 and zone A-D."""
    is_d = (qc.sound == SoundLevel.GRINDING and qc.heat == HeatLevel.TOO_HOT) or (
        qc.shaking == ShakingLevel.SEVERE
    )
    if is_d:
        return QuickCheckResult(severity=QC_SEVERITY_D, zone=Zone.D)

    is_c = (
        qc.sound == SoundLevel.GRINDING
        or qc.heat == HeatLevel.TOO_HOT
        or qc.shaking == ShakingLevel.MORE
        or qc.leak_or_smell
    )
    if is_c:
        return QuickCheckResult(severity=QC_SEVERITY_C, zone=Zone.C)

    is_b = qc.sound == SoundLevel.UNUSUAL or qc.heat == HeatLevel.WARM
    if is_b:
        return QuickCheckResult(severity=QC_SEVERITY_B, zone=Zone.B)

    return QuickCheckResult(severity=QC_SEVERITY_A, zone=Zone.A)


def resolve_latest_zone(latest: Reading, boundaries: ZoneBoundaries) -> tuple[Zone, Confidence]:
    """Determine current zone and confidence from the latest reading."""
    if latest.breakdown or latest.mode == ReadingMode.BREAKDOWN:
        confidence = Confidence.LOW if latest.mode == ReadingMode.QUICK_CHECK else Confidence.HIGH
        return Zone.D, confidence
    if latest.mode == ReadingMode.METER:
        if latest.vibration_rms is None:
            raise InvalidInputError("Meter reading requires vibration_rms.")
        return classify_vibration(latest.vibration_rms, boundaries), Confidence.HIGH
    if latest.quick_check is None:
        raise InvalidInputError("Quick Check reading requires quick_check inputs.")
    result = assess_quick_check(latest.quick_check)
    return result.zone, result.confidence
