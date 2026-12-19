import { CAMPUS_NODES, ROAD_ADJ } from '../data/oauStops';
import {
  bearingDegrees,
  clampSpeed,
  computeSmoothedSpeed,
  computeTrailHeading,
  haversineMeters,
} from './geo';
import type { DriverBus, GpsPoint } from '../types';

export interface SimBusState {
  bus: DriverBus;
  fromNode: string;
  toNode: string;
  prevNode: string;
  progress: number; // 0..1 along edge
  targetSpeedMps: number;
  lastBroadcastMs: number;
  broadcastEveryMs: number;
}

const BUS_ROSTER: Array<{
  id: string;
  vehicleNo: string;
  plate: string;
  driverName: string;
  startFrom: string;
  startTo: string;
  startProgress: number;
  speedMps: number;
  simulateStale?: boolean;
}> = [
  { id: 'bus-01', vehicleNo: 'OAU-01', plate: 'OSN-412-AA', driverName: 'Mr. Adewale Ogunleye', startFrom: 'G', startTo: 'F', startProgress: 0.25, speedMps: 5.4 },
  { id: 'bus-02', vehicleNo: 'OAU-02', plate: 'OSN-208-AB', driverName: 'Mr. Ibrahim Yusuf', startFrom: 'D', startTo: 'j_sub_e', startProgress: 0.45, speedMps: 5.9 },
  { id: 'bus-03', vehicleNo: 'OAU-03', plate: 'OSN-517-AE', driverName: 'Mr. Kehinde Balogun', startFrom: 'C', startTo: 'j_sub_w', startProgress: 0.35, speedMps: 5.2 },
  { id: 'bus-04', vehicleNo: 'OAU-04', plate: 'OSN-119-AF', driverName: 'Mr. Samuel Adebayo', startFrom: 'I', startTo: 'j_gate_s', startProgress: 0.4, speedMps: 6.1 },
  { id: 'bus-05', vehicleNo: 'OAU-05', plate: 'OSN-334-AG', driverName: 'Mr. Tunde Ojo', startFrom: 'B', startTo: 'j_q_loop', startProgress: 0.55, speedMps: 5.6 },
  { id: 'bus-06', vehicleNo: 'OAU-06', plate: 'OSN-609-AK', driverName: 'Mr. Chinedu Okeke', startFrom: 'A', startTo: 'j_r7_w', startProgress: 0.3, speedMps: 5.8 },
  { id: 'bus-07', vehicleNo: 'OAU-07', plate: 'OSN-742-AL', driverName: 'Mr. Femi Alabi', startFrom: 'j_h_bend', startTo: 'G', startProgress: 0.4, speedMps: 4.9 },
  { id: 'bus-08', vehicleNo: 'OAU-08', plate: 'OSN-885-AM', driverName: 'Mr. Musa Danjuma', startFrom: 'E', startTo: 'F', startProgress: 0.35, speedMps: 4.5 },
  { id: 'bus-09', vehicleNo: 'OAU-09', plate: 'OSN-193-AN', driverName: 'Mr. Segun Adeyemi', startFrom: 'j_sub_e', startTo: 'B', startProgress: 0.6, speedMps: 5.7 },
  { id: 'bus-10', vehicleNo: 'OAU-10', plate: 'OSN-264-AP', driverName: 'Mr. Rasheed Lawal', startFrom: 'j_gate_s', startTo: 'H', startProgress: 0.5, speedMps: 6.2 },
  { id: 'bus-11', vehicleNo: 'OAU-11', plate: 'OSN-471-AR', driverName: 'Mr. Biodun Salami', startFrom: 'j_mkt_s', startTo: 'F', startProgress: 0.45, speedMps: 5.3 },
  { id: 'bus-12', vehicleNo: 'OAU-12', plate: 'OSN-558-AS', driverName: 'Mr. Emeka Nwosu', startFrom: 'j_r7_n', startTo: 'A', startProgress: 0.65, speedMps: 5.5 },
  { id: 'bus-13', vehicleNo: 'OAU-13', plate: 'OSN-690-AT', driverName: 'Mr. Lateef Akanbi', startFrom: 'j_south_link', startTo: 'H', startProgress: 0.35, speedMps: 6.0 },
  { id: 'bus-14', vehicleNo: 'OAU-14', plate: 'OSN-715-AU', driverName: 'Mr. Dare Olaniyi', startFrom: 'j_sub_w', startTo: 'E', startProgress: 0.55, speedMps: 5.1 },
  { id: 'bus-15', vehicleNo: 'OAU-15', plate: 'OSN-829-AV', driverName: 'Mr. Gbenga Fashola', startFrom: 'F', startTo: 'G', startProgress: 0.5, speedMps: 4.8 },
  { id: 'bus-16', vehicleNo: 'OAU-16', plate: 'OSN-902-AW', driverName: 'Mr. Yemi Olatunji', startFrom: 'j_q_loop', startTo: 'j_r7_n', startProgress: 0.3, speedMps: 5.4 },
  { id: 'bus-17', vehicleNo: 'OAU-17', plate: 'OSN-147-AX', driverName: 'Mr. Sunday Eze', startFrom: 'j_r7_w', startTo: 'j_south_link', startProgress: 0.4, speedMps: 5.2, simulateStale: true },
  { id: 'bus-18', vehicleNo: 'OAU-18', plate: 'OSN-381-AY', driverName: 'Mr. Wale Afolabi', startFrom: 'H', startTo: 'j_h_bend', startProgress: 0.25, speedMps: 5.7 },
];

function chooseNextNode(current: string, previous: string): string {
  const options = ROAD_ADJ[current] || [];
  if (options.length === 0) return current;
  if (options.length === 1) return options[0];
  const nonBacktrack = options.filter((n) => n !== previous);
  const pool = nonBacktrack.length > 0 ? nonBacktrack : options;
  return pool[Math.floor(Math.random() * pool.length)];
}

function advanceEdgePosition(
  fromNode: string,
  toNode: string,
  prevNode: string,
  progress: number,
  stepMeters: number
): {
  fromNode: string;
  toNode: string;
  prevNode: string;
  progress: number;
  lat: number;
  lng: number;
  heading: number;
} {
  let f = fromNode;
  let t = toNode;
  let p = prevNode;
  let prog = progress;
  let remaining = stepMeters;

  for (let guard = 0; guard < 5 && remaining > 0; guard++) {
    const a = CAMPUS_NODES[f];
    const b = CAMPUS_NODES[t];
    const edgeLen = Math.max(10, haversineMeters(a, b));
    const leftOnEdge = (1 - prog) * edgeLen;

    if (remaining < leftOnEdge) {
      prog += remaining / edgeLen;
      remaining = 0;
    } else {
      remaining -= leftOnEdge;
      const next = chooseNextNode(t, f);
      p = f;
      f = t;
      t = next;
      prog = 0;
    }
  }

  const a = CAMPUS_NODES[f];
  const b = CAMPUS_NODES[t];
  const lat = a.lat + (b.lat - a.lat) * prog;
  const lng = a.lng + (b.lng - a.lng) * prog;
  const heading = bearingDegrees(a, b);
  return { fromNode: f, toNode: t, prevNode: p, progress: prog, lat, lng, heading };
}

/** Seed 18 free-roaming OAU campus shuttle buses with warm 30-point trails */
export function createInitialFleet(nowMs: number): SimBusState[] {
  return BUS_ROSTER.map((spec, idx) => {
    let f = spec.startFrom;
    let t = spec.startTo;
    let p = spec.startFrom;
    let prog = spec.startProgress;

    const trail: GpsPoint[] = [];
    const pointCount = 16;
    const stepMs = 10_000;
    // Start a bit earlier and walk forward so trails lie cleanly along real roads
    for (let i = 0; i < pointCount; i++) {
      const moved = advanceEdgePosition(
        f,
        t,
        p,
        prog,
        spec.speedMps * (stepMs / 1000)
      );
      f = moved.fromNode;
      t = moved.toNode;
      p = moved.prevNode;
      prog = moved.progress;

      const ts = nowMs - (pointCount - 1 - i) * stepMs - (spec.simulateStale ? 48_000 : (idx % 6) * 1200);
      trail.push({
        lat: moved.lat,
        lng: moved.lng,
        heading: moved.heading,
        speed: spec.speedMps,
        ts,
      });
    }

    const latest = trail[trail.length - 1];
    const smoothedSpeed = computeSmoothedSpeed(trail);
    const heading = computeTrailHeading(trail, latest.heading);

    return {
      bus: {
        id: spec.id,
        vehicleNo: spec.vehicleNo,
        plate: spec.plate,
        driverName: spec.driverName,
        onShift: true,
        lastSeen: latest.ts,
        smoothedSpeed,
        heading,
        trail,
        lat: latest.lat,
        lng: latest.lng,
        signalLostSimulated: spec.simulateStale,
      },
      fromNode: f,
      toNode: t,
      prevNode: p,
      progress: prog,
      targetSpeedMps: spec.speedMps,
      lastBroadcastMs: latest.ts,
      broadcastEveryMs: 8500 + (idx % 4) * 500, // ~10s rolling cadence
    };
  });
}

/** Advance simulation smoothly by dtSeconds (updates visual position every frame + rolling trail every ~10s) */
export function stepFleet(
  fleet: SimBusState[],
  dtSeconds: number,
  nowMs: number,
  /** When the current user acts as driver OAU-01, we let their shift screen control bus-01 */
  pausedBusId?: string | null
): SimBusState[] {
  return fleet.map((item) => {
    if (item.bus.signalLostSimulated) {
      // Keep stale bus frozen so users visibly see >30s grey-out state
      return item;
    }
    if (pausedBusId && item.bus.id === pausedBusId) {
      return {
        ...item,
        bus: {
          ...item.bus,
          onShift: false,
        },
      };
    }

    const gentleWave = Math.sin(nowMs / 18000 + item.bus.vehicleNo.charCodeAt(4)) * 0.45;
    const speed = clampSpeed(item.targetSpeedMps + gentleWave);
    const moved = advanceEdgePosition(
      item.fromNode,
      item.toNode,
      item.prevNode,
      item.progress,
      speed * dtSeconds
    );

    let trail = item.bus.trail;
    let lastBroadcastMs = item.lastBroadcastMs;
    let lastSeen = item.bus.lastSeen;
    let smoothedSpeed = item.bus.smoothedSpeed;
    let heading = moved.heading;

    if (nowMs - lastBroadcastMs >= item.broadcastEveryMs) {
      const nextPt: GpsPoint = {
        lat: moved.lat,
        lng: moved.lng,
        heading: moved.heading,
        speed,
        ts: nowMs,
      };
      trail = [...trail, nextPt].slice(-30);
      lastBroadcastMs = nowMs;
      lastSeen = nowMs;
      smoothedSpeed = computeSmoothedSpeed(trail);
      heading = computeTrailHeading(trail, moved.heading);
    }

    return {
      ...item,
      fromNode: moved.fromNode,
      toNode: moved.toNode,
      prevNode: moved.prevNode,
      progress: moved.progress,
      lastBroadcastMs,
      bus: {
        ...item.bus,
        onShift: true,
        lat: moved.lat,
        lng: moved.lng,
        heading,
        smoothedSpeed,
        lastSeen,
        trail,
      },
    };
  });
}

/** Toggle simulated signal-lost state for a specific bus to test graceful grey-out */
export function setBusSignalLost(fleet: SimBusState[], busId: string, lost: boolean, nowMs: number): SimBusState[] {
  return fleet.map((item) => {
    if (item.bus.id !== busId) return item;
    return {
      ...item,
      lastBroadcastMs: lost ? nowMs - 45_000 : nowMs,
      bus: {
        ...item.bus,
        signalLostSimulated: lost,
        lastSeen: lost ? nowMs - 45_000 : nowMs,
      },
    };
  });
}
