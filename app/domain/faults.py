"""Fault signature rules and signal extraction with explainable evidence."""

from dataclasses import dataclass

from app.domain.constants import (
    BEARING_TEMP_CRITICAL_C,
    CURRENT_RATIO_CRITICAL,
    CURRENT_RATIO_UNDERLOAD,
    CURRENT_RATIO_WARN,
    TEMP_RISE_CRITICAL_C,
    TEMP_RISE_WARN_C,
)
from app.domain.models import (
    HeatLevel,
    Machine,
    QuickCheckInput,
    Reading,
    ReadingMode,
    SeverityFlag,
    SoundLevel,
    Zone,
)


@dataclass(frozen=True)
class FaultEvidence:
    """Single rule trigger evidence item for the 'Why?' view."""

    field: str
    value: float | str | bool
    threshold: float | str | bool


@dataclass(frozen=True)
class FiredFault:
    """Fault id paired with the evidence that triggered it."""

    fault_id: str
    evidence: tuple[FaultEvidence, ...]


@dataclass(frozen=True)
class Signals:
    """Normalized signal flags derived from a reading and machine spec."""

    zone: Zone
    temp_rise: float | None = None
    bearing_temp_c: float | None = None
    temp_status: SeverityFlag = SeverityFlag.NORMAL
    current_ratio: float | None = None
    current_status: SeverityFlag = SeverityFlag.NORMAL
    underload: bool = False
    service_overdue: bool = False
    hours_since_service: float | None = None
    service_interval_hours: int = 0
    quick_check: QuickCheckInput | None = None
    breakdown: bool = False


def _eval_temp(bearing: float | None, ambient: float | None) -> tuple[float | None, SeverityFlag]:
    """Compute temperature rise and severity flag."""
    rise = (bearing - ambient) if (bearing is not None and ambient is not None) else None
    is_critical = (rise is not None and rise > TEMP_RISE_CRITICAL_C) or (
        bearing is not None and bearing >= BEARING_TEMP_CRITICAL_C
    )
    if is_critical:
        return rise, SeverityFlag.CRITICAL
    if rise is not None and rise > TEMP_RISE_WARN_C:
        return rise, SeverityFlag.WARN
    return rise, SeverityFlag.NORMAL


def _eval_current(
    current_a: float | None, rated_current_a: float, breakdown: bool
) -> tuple[float | None, SeverityFlag, bool]:
    """Compute motor current ratio, overload severity, and underload flag."""
    if current_a is None or rated_current_a <= 0:
        return None, SeverityFlag.NORMAL, False
    ratio = current_a / rated_current_a
    if ratio > CURRENT_RATIO_CRITICAL:
        return ratio, SeverityFlag.CRITICAL, False
    if ratio > CURRENT_RATIO_WARN:
        return ratio, SeverityFlag.WARN, False
    return ratio, SeverityFlag.NORMAL, (not breakdown) and (ratio < CURRENT_RATIO_UNDERLOAD)


def build_signals(
    reading: Reading, machine: Machine, zone: Zone, default_service_interval_hours: int
) -> Signals:
    """Build normalized Signals value object from the latest reading and machine."""
    temp_rise, temp_status = _eval_temp(reading.bearing_temp_c, reading.ambient_temp_c)
    breakdown = reading.breakdown or reading.mode == ReadingMode.BREAKDOWN
    current_ratio, current_status, underload = _eval_current(
        reading.current_a, machine.rated_current_a, breakdown
    )
    interval = (
        machine.service_interval_hours
        if machine.service_interval_hours is not None
        else default_service_interval_hours
    )
    hours = reading.hours_since_service
    return Signals(
        zone=zone,
        temp_rise=round(temp_rise, 2) if temp_rise is not None else None,
        bearing_temp_c=reading.bearing_temp_c,
        temp_status=temp_status,
        current_ratio=round(current_ratio, 3) if current_ratio is not None else None,
        current_status=current_status,
        underload=underload,
        service_overdue=hours is not None and hours >= interval,
        hours_since_service=hours,
        service_interval_hours=interval,
        quick_check=reading.quick_check,
        breakdown=breakdown,
    )


def _temp_evidence(signals: Signals, threshold: float) -> FaultEvidence:
    """Select bearing_temp_c or temp_rise evidence item."""
    if signals.bearing_temp_c is not None and signals.bearing_temp_c >= BEARING_TEMP_CRITICAL_C:
        return FaultEvidence("bearing_temp_c", signals.bearing_temp_c, BEARING_TEMP_CRITICAL_C)
    value = signals.temp_rise if signals.temp_rise is not None else 0.0
    return FaultEvidence("temp_rise", value, threshold)


def _detect_bearing_or_lube(signals: Signals) -> FiredFault | None:
    """Evaluate bearing failure or lubrication fault signatures."""
    qc = signals.quick_check
    qc_bearing = qc is not None and qc.sound == SoundLevel.GRINDING and qc.heat == HeatLevel.TOO_HOT
    if signals.zone == Zone.D and signals.temp_status == SeverityFlag.CRITICAL:
        ev = (
            FaultEvidence("zone", signals.zone.value, Zone.D.value),
            _temp_evidence(signals, TEMP_RISE_CRITICAL_C),
        )
        return FiredFault("bearing_failure", ev)
    if qc_bearing:
        ev_qc = (
            FaultEvidence(
                "quick_check.sound", SoundLevel.GRINDING.value, SoundLevel.GRINDING.value
            ),
            FaultEvidence("quick_check.heat", HeatLevel.TOO_HOT.value, HeatLevel.TOO_HOT.value),
        )
        return FiredFault("bearing_failure", ev_qc)
    if signals.zone in (Zone.C, Zone.D) and signals.temp_status != SeverityFlag.NORMAL:
        ev_lube = (
            FaultEvidence("zone", signals.zone.value, Zone.C.value),
            _temp_evidence(signals, TEMP_RISE_WARN_C),
        )
        return FiredFault("lubrication", ev_lube)
    return None


def _detect_zone_faults(signals: Signals) -> list[FiredFault]:
    """Evaluate zone- and temperature-driven fault signatures."""
    fired: list[FiredFault] = []
    if (primary := _detect_bearing_or_lube(signals)) is not None:
        fired.append(primary)
    qc_heat_ok = signals.quick_check is None or signals.quick_check.heat == HeatLevel.COOL
    is_bearing = primary is not None and primary.fault_id == "bearing_failure"
    if (
        not is_bearing
        and qc_heat_ok
        and signals.zone in (Zone.C, Zone.D)
        and signals.temp_status == SeverityFlag.NORMAL
        and signals.current_status == SeverityFlag.NORMAL
    ):
        ev_mech = (FaultEvidence("zone", signals.zone.value, Zone.C.value),)
        fired.append(FiredFault("mechanical_looseness_misalignment_imbalance", ev_mech))
    return fired


def detect_faults(signals: Signals) -> tuple[FiredFault, ...]:
    """Evaluate all fault-signature rules against normalized signals."""
    fired = _detect_zone_faults(signals)
    if signals.current_status != SeverityFlag.NORMAL and signals.current_ratio is not None:
        thresh = (
            CURRENT_RATIO_CRITICAL
            if signals.current_status == SeverityFlag.CRITICAL
            else CURRENT_RATIO_WARN
        )
        fired.append(
            FiredFault("overload", (FaultEvidence("current_ratio", signals.current_ratio, thresh),))
        )
    if signals.underload and signals.current_ratio is not None:
        ev_u = (FaultEvidence("current_ratio", signals.current_ratio, CURRENT_RATIO_UNDERLOAD),)
        fired.append(FiredFault("underload_belt_slip", ev_u))
    if signals.service_overdue and signals.hours_since_service is not None:
        ev_s = (
            FaultEvidence(
                "hours_since_service", signals.hours_since_service, signals.service_interval_hours
            ),
        )
        fired.append(FiredFault("service_due", ev_s))
    if signals.quick_check is not None and signals.quick_check.leak_or_smell:
        fired.append(
            FiredFault("leak_or_smell", (FaultEvidence("quick_check.leak_or_smell", True, True),))
        )
    if signals.breakdown:
        fired.append(FiredFault("breakdown", (FaultEvidence("breakdown", True, True),)))
    return tuple(fired)
