"""Risk scoring, full machine assessment, and fleet priority sorting."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from app.domain.constants import (
    CONSEQUENCE_BASE,
    CONSEQUENCE_BOTTLENECK,
    CONSEQUENCE_HIGH_COST,
    CONSEQUENCE_MAX,
    CONSEQUENCE_MIN,
    CONSEQUENCE_NO_STANDBY,
    HEALTH_BASE,
    HIGH_COST_PER_HOUR,
    PERCENT_SCALE,
)
from app.domain.faults import FiredFault, Signals, build_signals, detect_faults
from app.domain.health import compute_health
from app.domain.models import (
    Confidence,
    Criticality,
    InvalidInputError,
    Machine,
    MachineClassSpec,
    Reading,
    Verdict,
    Zone,
)
from app.domain.quick_check import resolve_latest_zone
from app.domain.trend import TrendResult, compute_trend
from app.domain.verdict import determine_verdict


@dataclass(frozen=True)
class RiskScore:
    """Likelihood, consequence, and priority score for a machine."""

    likelihood: float
    consequence: int
    priority: float


@dataclass(frozen=True)
class Assessment:
    """Complete deterministic assessment output for a single machine."""

    machine: Machine
    zone: Zone
    confidence: Confidence
    trend: TrendResult
    signals: Signals
    faults: tuple[FiredFault, ...]
    health: int
    verdict: Verdict
    risk: RiskScore
    hint: str | None = None


def compute_risk(health: int, criticality: Criticality) -> RiskScore:
    """Compute likelihood, consequence (1-5), and priority = likelihood * consequence."""
    likelihood = (HEALTH_BASE - health) / PERCENT_SCALE
    raw_consequence = (
        CONSEQUENCE_BASE
        + (CONSEQUENCE_BOTTLENECK if criticality.bottleneck else 0)
        + (CONSEQUENCE_NO_STANDBY if not criticality.has_standby else 0)
        + (CONSEQUENCE_HIGH_COST if criticality.downtime_cost_per_hour >= HIGH_COST_PER_HOUR else 0)
    )
    consequence = max(CONSEQUENCE_MIN, min(CONSEQUENCE_MAX, raw_consequence))
    priority = round(likelihood * consequence, 4)
    return RiskScore(likelihood=round(likelihood, 4), consequence=consequence, priority=priority)


def assess_machine(
    machine: Machine,
    readings: Sequence[Reading],
    class_spec: MachineClassSpec,
    now: datetime | None = None,
) -> Assessment:
    """Run the full deterministic assessment pipeline for a machine."""
    if not readings:
        raise InvalidInputError(f"Machine '{machine.name}' has no readings to assess.")
    ordered = sorted(readings, key=lambda r: r.timestamp)
    latest = ordered[-1]
    zone, confidence = resolve_latest_zone(latest, class_spec.boundaries)
    trend = compute_trend(ordered, class_spec.boundaries, now=now)
    signals = build_signals(latest, machine, zone, class_spec.service_interval_hours)
    faults = detect_faults(signals)
    health = compute_health(signals, trend)
    decision = determine_verdict(signals, trend, faults, health, confidence)
    risk = compute_risk(health, machine.criticality)
    return Assessment(
        machine=machine,
        zone=zone,
        confidence=confidence,
        trend=trend,
        signals=signals,
        faults=faults,
        health=health,
        verdict=decision.verdict,
        risk=risk,
        hint=decision.hint,
    )


def sort_assessments(assessments: Sequence[Assessment]) -> tuple[Assessment, ...]:
    """Sort assessments by priority desc, days_to_next asc (None last), then name."""
    return tuple(
        sorted(
            assessments,
            key=lambda a: (
                -a.risk.priority,
                a.trend.days_to_next_zone is None,
                a.trend.days_to_next_zone if a.trend.days_to_next_zone is not None else 0,
                a.machine.name.lower(),
            ),
        )
    )
