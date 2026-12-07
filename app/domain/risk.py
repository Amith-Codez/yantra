"""Risk scoring, full machine assessment, and fleet priority sorting."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime

from app.domain.baseline import BaselineResult, compute_baseline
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
from app.domain.rules_engine import RuleSpec
from app.domain.trend import TrendResult, compute_trend
from app.domain.verdict import determine_verdict
from app.domain.zones import resolve_boundaries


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
    baseline: BaselineResult = field(default_factory=BaselineResult)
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


def _prepare_context(
    machine: Machine,
    readings: Sequence[Reading],
    class_spec: MachineClassSpec,
    now: datetime | None,
) -> tuple[Zone, Confidence, TrendResult, BaselineResult, Signals]:
    """Compute zone, confidence, trend, personal baseline, and normalized signals."""
    ordered = sorted(readings, key=lambda r: r.timestamp)
    latest = ordered[-1]
    boundaries = resolve_boundaries(machine, class_spec)
    zone, confidence = resolve_latest_zone(latest, boundaries)
    trend = compute_trend(ordered, boundaries, now=now)
    baseline = compute_baseline(ordered, machine, boundaries)
    signals = build_signals(latest, machine, zone, class_spec.service_interval_hours, baseline)
    return zone, confidence, trend, baseline, signals


def assess_machine(
    machine: Machine,
    readings: Sequence[Reading],
    class_spec: MachineClassSpec,
    fault_specs: Sequence[RuleSpec] | Mapping[str, RuleSpec] = (),
    now: datetime | None = None,
) -> Assessment:
    """Run the full deterministic assessment pipeline for a machine."""
    if not readings:
        raise InvalidInputError(f"Machine '{machine.name}' has no readings to assess.")
    zone, conf, trend, base, sig = _prepare_context(machine, readings, class_spec, now)
    rules = fault_specs.values() if isinstance(fault_specs, Mapping) else fault_specs
    faults = detect_faults(sig, rules)
    health = compute_health(sig, trend)
    dec = determine_verdict(sig, trend, faults, health, conf)
    risk = compute_risk(health, machine.criticality)
    return Assessment(
        machine, zone, conf, trend, sig, faults, health, dec.verdict, risk, base, dec.hint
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
