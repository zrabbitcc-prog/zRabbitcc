import type { ApproachingBus, BusStop, DriverBus, GpsPoint, LatLng, OnPathMatch } from '../types';

const EARTH_RADIUS_M = 6371000;

export const BASE_SPEED_MPS = 5.56; // 20 km/h
export const MIN_SPEED_MPS = 3.0;
export const MAX_SPEED_MPS = 7.0;
export const MAX_JUMP_METERS_10S = 40.0;
export const ON_PATH_THRESHOLD_M = 80.0;
export const STALE_AFTER_MS = 30_000;
export const REMOVE_AFTER_MS = 120_000;
export const APPROACHING_MAX_ANGLE_DEG = 60.0;
export const EMA_ALPHA = 0.35;

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Haversine distance between two coordinates in meters */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Compass bearing from a to b in degrees [0, 360) */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest angular difference between two bearings [0, 180] */
export function angleDiffDegrees(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

/** Shortest-angle interpolation between two bearings in degrees */
export function lerpAngle(from: number, to: number, t: number): number {
  const delta = ((to - from + 540) % 360) - 180;
  return (from + delta * t + 360) % 360;
}

export function clampSpeed(mps: number): number {
  return Math.max(MIN_SPEED_MPS, Math.min(MAX_SPEED_MPS, mps));
}

/** Compute EMA-smoothed speed with >40m/10s jump filter */
export function computeSmoothedSpeed(trail: GpsPoint[]): number {
  if (trail.length < 2) return BASE_SPEED_MPS;
  let ema = BASE_SPEED_MPS;
  let hasSample = false;

  for (let i = 1; i < trail.length; i++) {
    const prev = trail[i - 1];
    const curr = trail[i];
    const dtSec = Math.max(1, (curr.ts - prev.ts) / 1000);
    const dist = haversineMeters(prev, curr);

    // Drop GPS spikes > 40m per 10s (4 m/s jump limit scaled to actual dt)
    const scaledJumpLimit = MAX_JUMP_METERS_10S * (dtSec / 10);
    if (dist > Math.max(MAX_JUMP_METERS_10S, scaledJumpLimit * 1.4)) {
      continue;
    }

    const rawSpeed = dist / dtSec;
    if (rawSpeed < 0.2) continue;

    if (!hasSample) {
      ema = clampSpeed(rawSpeed);
      hasSample = true;
    } else {
      ema = clampSpeed(EMA_ALPHA * rawSpeed + (1 - EMA_ALPHA) * ema);
    }
  }
  return clampSpeed(ema);
}

/** Heading derived from pos[-3] to pos[now] */
export function computeTrailHeading(trail: GpsPoint[], fallback = 0): number {
  if (trail.length < 2) return fallback;
  const nowPt = trail[trail.length - 1];
  const refIdx = Math.max(0, trail.length - 4);
  const refPt = trail[refIdx];
  const dist = haversineMeters(refPt, nowPt);
  if (dist < 2) return fallback;
  return bearingDegrees(refPt, nowPt);
}

/** Trail straightness ratio [0..1] over the last 8 points */
export function computeTrailStraightness(trail: GpsPoint[]): number {
  const slice = trail.slice(-8);
  if (slice.length < 3) return 0.7;
  let pathLen = 0;
  for (let i = 1; i < slice.length; i++) {
    pathLen += haversineMeters(slice[i - 1], slice[i]);
  }
  if (pathLen < 10) return 0.5;
  const direct = haversineMeters(slice[0], slice[slice.length - 1]);
  return Math.max(0, Math.min(1, direct / pathLen));
}

/** Approximate trail-weighted distance from bus to target stop */
export function distanceBusToStop(bus: DriverBus, stop: BusStop): number {
  const straight = haversineMeters({ lat: bus.lat, lng: bus.lng }, stop);
  const straightness = computeTrailStraightness(bus.trail);
  // Subtle road-curvature factor based on recent trail straightness
  const factor = 1 + (1 - straightness) * 0.28;
  return straight * factor;
}

/** Find all active buses heading toward stop X (angle < 60°) */
export function findApproachingBuses(
  buses: DriverBus[],
  stop: BusStop,
  nowMs: number
): ApproachingBus[] {
  const results: ApproachingBus[] = [];

  for (const bus of buses) {
    if (!bus.onShift) continue;
    if (nowMs - bus.lastSeen > REMOVE_AFTER_MS) continue;
    // Exclude signal-lost buses from confident active ETAs
    if (nowMs - bus.lastSeen > STALE_AFTER_MS) continue;

    const busPos = { lat: bus.lat, lng: bus.lng };
    const distM = distanceBusToStop(bus, stop);
    if (distM < 15) {
      // Right at stop
      results.push({
        bus,
        distanceMeters: distM,
        etaSeconds: 0,
        etaMinutes: 0,
        bearingDeltaDeg: 0,
        straightness: computeTrailStraightness(bus.trail),
        confidence: 'approaching',
      });
      continue;
    }

    const toStopBearing = bearingDegrees(busPos, stop);
    const deltaDeg = angleDiffDegrees(bus.heading, toStopBearing);

    if (deltaDeg < APPROACHING_MAX_ANGLE_DEG) {
      const speed = clampSpeed(bus.smoothedSpeed || BASE_SPEED_MPS);
      const etaSeconds = Math.round(distM / speed);
      const straightness = computeTrailStraightness(bus.trail);
      const confidence: ApproachingBus['confidence'] =
        deltaDeg < 34 && straightness >= 0.62 ? 'approaching' : 'maybe approaching';

      results.push({
        bus,
        distanceMeters: Math.round(distM),
        etaSeconds,
        etaMinutes: Math.max(1, Math.round(etaSeconds / 60)),
        bearingDeltaDeg: Math.round(deltaDeg),
        straightness,
        confidence,
      });
    }
  }

  return results.sort((a, b) => a.etaSeconds - b.etaSeconds);
}

/** Find nearest bus stops from a bus or user coordinate */
export function findNearestStops(
  pos: LatLng,
  stops: BusStop[],
  limit = 3
): Array<{ stop: BusStop; distanceMeters: number }> {
  return stops
    .map((stop) => ({
      stop,
      distanceMeters: Math.round(haversineMeters(pos, stop)),
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

/** Shortest distance in meters from point P to segment AB using local equirectangular projection */
export function pointToSegmentDistanceMeters(p: LatLng, a: LatLng, b: LatLng): number {
  const cosLat = Math.cos(toRad(p.lat));
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * cosLat;

  const px = 0;
  const py = 0;
  const ax = (a.lng - p.lng) * mPerDegLng;
  const ay = (a.lat - p.lat) * mPerDegLat;
  const bx = (b.lng - p.lng) * mPerDegLng;
  const by = (b.lat - p.lat) * mPerDegLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(ax - px, ay - py);

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(projX - px, projY - py);
}

/** Distance from point P to a polyline trail (last 30 points) */
export function distanceToTrailMeters(p: LatLng, trail: GpsPoint[]): number {
  if (trail.length === 0) return Infinity;
  if (trail.length === 1) return haversineMeters(p, trail[0]);
  let minDist = Infinity;
  for (let i = 1; i < trail.length; i++) {
    const d = pointToSegmentDistanceMeters(p, trail[i - 1], trail[i]);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/** Check if passenger is within 80m of any active bus's recent trail */
export function checkOnPath(
  userPos: LatLng,
  buses: DriverBus[],
  nowMs: number
): OnPathMatch | null {
  let best: OnPathMatch | null = null;

  for (const bus of buses) {
    if (!bus.onShift) continue;
    if (nowMs - bus.lastSeen > STALE_AFTER_MS) continue;

    const trailDist = distanceToTrailMeters(userPos, bus.trail);
    if (trailDist <= ON_PATH_THRESHOLD_M) {
      const busDist = Math.round(haversineMeters(userPos, { lat: bus.lat, lng: bus.lng }));
      const isEligible = busDist <= 550 || bus.smoothedSpeed <= 6.2;

      if (!best || trailDist < best.distanceToTrailMeters) {
        best = {
          bus,
          distanceToTrailMeters: Math.round(trailDist),
          distanceToBusMeters: busDist,
          eligibleToFlag: isEligible,
          reasonIfIneligible: isEligible
            ? undefined
            : 'Bus is moving fast or still far away.',
        };
      }
    }
  }

  return best;
}

/** Format ETA nicely */
export function formatEta(seconds: number): string {
  if (seconds < 40) return 'Arriving';
  const mins = Math.max(1, Math.round(seconds / 60));
  return `~${mins} min`;
}

/** Format age ("12s ago", "2m ago") */
export function formatAge(ts: number, nowMs: number): string {
  const sec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  return `${min}m ago`;
}

/** Format meters cleanly */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/** Check if a bus is eligible to receive a boarding request from this user */
export function getBusStopEligibility(
  userPos: LatLng,
  bus: DriverBus,
  nowMs: number
): { eligible: boolean; trailDist: number; busDist: number; reason?: string } {
  if (!bus.onShift || nowMs - bus.lastSeen > STALE_AFTER_MS) {
    return {
      eligible: false,
      trailDist: Infinity,
      busDist: Infinity,
      reason: 'Signal lost — wait for live update',
    };
  }
  const trailDist = Math.round(distanceToTrailMeters(userPos, bus.trail));
  const busDist = Math.round(haversineMeters(userPos, { lat: bus.lat, lng: bus.lng }));
  if (trailDist > ON_PATH_THRESHOLD_M) {
    return {
      eligible: false,
      trailDist,
      busDist,
      reason: `Move within ${ON_PATH_THRESHOLD_M} m of this bus's trail (currently ${formatDistance(trailDist)})`,
    };
  }
  return { eligible: true, trailDist, busDist };
}
