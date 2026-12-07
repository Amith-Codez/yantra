"""ISO 10816 / 20816 vibration zone classification."""

from app.domain.models import InvalidInputError, Zone, ZoneBoundaries

_ZONE_ORDER: dict[Zone, int] = {Zone.A: 0, Zone.B: 1, Zone.C: 2, Zone.D: 3}


def classify_vibration(vibration_rms: float, boundaries: ZoneBoundaries) -> Zone:
    """Classify RMS vibration (mm/s) into zone A/B/C/D.

    Each boundary value belongs to the higher zone.
    """
    if vibration_rms < 0:
        raise InvalidInputError(f"vibration_rms must be non-negative, got {vibration_rms}")
    if vibration_rms < boundaries.ab:
        return Zone.A
    if vibration_rms < boundaries.bc:
        return Zone.B
    if vibration_rms < boundaries.cd:
        return Zone.C
    return Zone.D


def next_zone_boundary(zone: Zone, boundaries: ZoneBoundaries) -> tuple[Zone | None, float | None]:
    """Return the next higher zone and its boundary threshold, or (None, None) for D."""
    mapping: dict[Zone, tuple[Zone | None, float | None]] = {
        Zone.A: (Zone.B, boundaries.ab),
        Zone.B: (Zone.C, boundaries.bc),
        Zone.C: (Zone.D, boundaries.cd),
        Zone.D: (None, None),
    }
    return mapping[zone]


def zone_rank(zone: Zone) -> int:
    """Return numeric severity rank (A=0 .. D=3) for zone comparisons."""
    return _ZONE_ORDER[zone]
