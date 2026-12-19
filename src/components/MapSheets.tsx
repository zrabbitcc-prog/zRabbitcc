import React from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  Hand,
  MapPin,
  Navigation,
  Radio,
  WifiOff,
  X,
} from 'lucide-react';
import {
  STALE_AFTER_MS,
  clampSpeed,
  distanceBusToStop,
  findApproachingBuses,
  findNearestStops,
  formatAge,
  formatDistance,
  formatEta,
  getBusStopEligibility,
  haversineMeters,
} from '../lib/geo';
import { OAU_STOPS } from '../data/oauStops';
import type {
  BoardingRequest,
  BusStop,
  DriverBus,
  LatLng,
  OnPathMatch,
} from '../types';

interface OnPathCardProps {
  match: OnPathMatch | null;
  nearestStop: { stop: BusStop; distanceMeters: number };
  activeRequest: BoardingRequest | null;
  onAskToStop: (bus: DriverBus) => void;
  onSelectBus: (busId: string) => void;
  onSelectStop: (stopId: BusStop['id']) => void;
}

export const OnPathCard: React.FC<OnPathCardProps> = ({
  match,
  nearestStop,
  activeRequest,
  onAskToStop,
  onSelectBus,
  onSelectStop,
}) => {
  const mapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${nearestStop.stop.lat},${nearestStop.stop.lng}&travelmode=walking`;

  if (match) {
    const reqForBus =
      activeRequest && activeRequest.driverId === match.bus.id ? activeRequest : null;

    return (
      <div className="animate-sheet-in rounded-3xl border border-emerald-500/35 bg-white/95 p-4 shadow-lg shadow-emerald-950/10 backdrop-blur-md dark:border-emerald-500/30 dark:bg-[#0F172A]/95">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Radio className="h-3.5 w-3.5 shrink-0" />
              <span>You&apos;re on a bus path</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectBus(match.bus.id)}
              className="mt-1 block text-left text-sm font-semibold text-[#0B1F4B] hover:underline dark:text-slate-100"
            >
              {match.bus.vehicleNo} is{' '}
              <span className="font-mono tabular-nums">
                {formatDistance(match.distanceToBusMeters)}
              </span>{' '}
              away
            </button>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Trail offset {match.distanceToTrailMeters} m · Nearest stop {nearestStop.stop.id} ({formatDistance(nearestStop.distanceMeters)})
            </p>
          </div>
        </div>

        <div className="mt-3">
          {reqForBus?.status === 'acked' ? (
            <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 text-sm font-semibold text-white">
              <Check className="h-4 w-4" />
              <span>Driver notified ✓</span>
            </div>
          ) : reqForBus?.status === 'pending' ? (
            <div className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#F5A623]/20 px-4 text-sm font-semibold text-[#0B1F4B] dark:text-[#F5A623]">
              <Clock className="h-4 w-4" />
              <span>Waiting for {match.bus.vehicleNo} to acknowledge…</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAskToStop(match.bus)}
              disabled={!match.eligibleToFlag}
              className="spring-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap"
            >
              <Hand className="h-4 w-4 shrink-0" />
              <span>Ask this bus to stop</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-sheet-in rounded-3xl border border-slate-200/90 bg-white/95 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Not on any bus&apos;s current path
          </p>
          <button
            type="button"
            onClick={() => onSelectStop(nearestStop.stop.id)}
            className="mt-1 block text-left text-sm font-semibold text-[#0B1F4B] hover:underline dark:text-slate-100"
          >
            Nearest stop: {nearestStop.stop.shortName} ({nearestStop.stop.id}) ·{' '}
            <span className="font-mono tabular-nums">
              {formatDistance(nearestStop.distanceMeters)}
            </span>{' '}
            away
          </button>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {nearestStop.stop.nearestLandmark}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <a
          href={mapsDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="spring-press flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#0B1F4B] px-4 text-sm font-semibold text-white hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B] dark:hover:bg-[#D98B0C] whitespace-nowrap"
        >
          <Navigation className="h-4 w-4 shrink-0" />
          <span>Show me the way</span>
          <ExternalLink className="h-3.5 w-3.5 opacity-75 shrink-0" />
        </a>
      </div>
    </div>
  );
};

interface StopSheetProps {
  stop: BusStop;
  buses: DriverBus[];
  userLocation: LatLng;
  nowMs: number;
  onClose: () => void;
  onSelectBus: (busId: string) => void;
}

export const StopSheet: React.FC<StopSheetProps> = ({
  stop,
  buses,
  userLocation,
  nowMs,
  onClose,
  onSelectBus,
}) => {
  const approaching = findApproachingBuses(buses, stop, nowMs);
  const next = approaching[0] || null;
  const userDistM = Math.round(haversineMeters(userLocation, stop));
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}&travelmode=walking`;

  return (
    <div className="animate-sheet-in rounded-3xl border border-slate-200 bg-white/97 p-5 shadow-xl shadow-slate-900/10 backdrop-blur-md dark:border-slate-800 dark:bg-[#1E293B]/97">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 md:hidden" />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F5A623] font-display text-lg font-extrabold text-[#0B1F4B]">
            {stop.id}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#0B1F4B] dark:text-white leading-snug">
              {stop.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {stop.nearestLandmark} ·{' '}
              <span className="font-mono tabular-nums">{formatDistance(userDistM)}</span> from you
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stop details"
          className="spring-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary ETA headline */}
      <div className="mt-4 rounded-2xl bg-[#F8FAFC] p-4 dark:bg-[#0F172A]/80">
        {next ? (
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Next bus
              </p>
              <p className="font-display text-3xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white tabular-nums">
                {formatEta(next.etaSeconds)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-sm font-semibold text-[#0B1F4B] dark:text-[#F5A623]">
                {next.bus.vehicleNo}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatDistance(next.distanceMeters)} · {next.confidence}
              </p>
            </div>
          </div>
        ) : (
          <div>
            <p className="font-display text-lg font-bold text-[#0B1F4B] dark:text-slate-200">
              No bus currently heading here
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Buses choose their own path — approaching shuttles appear once their heading aligns within 60°.
            </p>
          </div>
        )}
      </div>

      {/* Approaching buses list */}
      {approaching.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Approaching buses ({approaching.length})
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto oau-scroll">
            {approaching.map((item) => (
              <button
                key={item.bus.id}
                type="button"
                onClick={() => onSelectBus(item.bus.id)}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 -mx-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#0B1F4B] dark:text-white">
                      {item.bus.vehicleNo}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        item.confidence === 'approaching'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {item.confidence}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatDistance(item.distanceMeters)} · {item.bearingDeltaDeg}° off heading ·{' '}
                    {formatAge(item.bus.lastSeen, nowMs)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-display text-base font-bold text-[#0B1F4B] dark:text-[#F5A623] tabular-nums">
                    {formatEta(item.etaSeconds)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
          {stop.lat.toFixed(5)}, {stop.lng.toFixed(5)}
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="spring-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-[#0B1F4B] hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>Directions</span>
        </a>
      </div>
    </div>
  );
};

interface BusSheetProps {
  bus: DriverBus;
  userLocation: LatLng;
  nowMs: number;
  activeRequest: BoardingRequest | null;
  onClose: () => void;
  onAskToStop: (bus: DriverBus) => void;
  onSelectStop: (stopId: BusStop['id']) => void;
  onToggleSignalLost: (busId: string, lost: boolean) => void;
}

export const BusSheet: React.FC<BusSheetProps> = ({
  bus,
  userLocation,
  nowMs,
  activeRequest,
  onClose,
  onAskToStop,
  onSelectStop,
  onToggleSignalLost,
}) => {
  const isStale = nowMs - bus.lastSeen > STALE_AFTER_MS;
  const speedKmh = (bus.smoothedSpeed * 3.6).toFixed(1);
  const eligibility = getBusStopEligibility(userLocation, bus, nowMs);
  const nearestStops = findNearestStops({ lat: bus.lat, lng: bus.lng }, OAU_STOPS, 3).map(
    ({ stop }) => {
      const dist = Math.round(distanceBusToStop(bus, stop));
      const etaSec = Math.round(dist / clampSpeed(bus.smoothedSpeed));
      return { stop, dist, etaSec };
    }
  );
  const reqForBus =
    activeRequest && activeRequest.driverId === bus.id ? activeRequest : null;

  return (
    <div className="animate-sheet-in rounded-3xl border border-slate-200 bg-white/97 p-5 shadow-xl shadow-slate-900/10 backdrop-blur-md dark:border-slate-800 dark:bg-[#1E293B]/97">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 md:hidden" />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-extrabold text-[#0B1F4B] dark:text-white">
              {bus.vehicleNo}
            </h2>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {bus.plate}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {bus.driverName} ·{' '}
            <span
              className={`font-medium tabular-nums ${
                isStale
                  ? 'text-[#EF4444]'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {isStale
                ? `Signal lost (${formatAge(bus.lastSeen, nowMs)})`
                : `Live · ${formatAge(bus.lastSeen, nowMs)}`}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close bus details"
          className="spring-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Key metrics row (tabular numerals) */}
      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#F8FAFC] p-3.5 dark:bg-[#0F172A]/80">
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Speed
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1F4B] dark:text-white tabular-nums">
            {speedKmh} km/h
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Heading
          </p>
          <p className="mt-0.5 flex items-center gap-1 font-mono text-sm font-bold text-[#0B1F4B] dark:text-white tabular-nums">
            <Compass className="h-3.5 w-3.5 text-[#F5A623]" />
            {Math.round(bus.heading)}°
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Trail pts
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1F4B] dark:text-white tabular-nums">
            {bus.trail.length}/30
          </p>
        </div>
      </div>

      {/* Nearest stops ETA */}
      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          Estimated arrival to nearby stops
        </p>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {nearestStops.map(({ stop, dist, etaSec }) => (
            <button
              key={stop.id}
              type="button"
              onClick={() => onSelectStop(stop.id)}
              className="flex min-h-[48px] w-full items-center justify-between gap-2 py-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 -mx-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B1F4B]/10 font-display text-xs font-bold text-[#0B1F4B] dark:bg-[#F5A623]/20 dark:text-[#F5A623]">
                  {stop.id}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0B1F4B] dark:text-slate-100">
                    {stop.shortName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatDistance(dist)} away
                  </p>
                </div>
              </div>
              <span className="font-display text-sm font-bold text-[#0B1F4B] dark:text-[#F5A623] tabular-nums whitespace-nowrap shrink-0">
                {formatEta(etaSec)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Ask bus to stop CTA */}
      <div className="mt-4">
        {reqForBus?.status === 'acked' ? (
          <div className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 text-sm font-semibold text-white">
            <Check className="h-4 w-4" />
            <span>Driver notified ✓</span>
          </div>
        ) : reqForBus?.status === 'pending' ? (
          <div className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#F5A623]/20 px-4 text-sm font-semibold text-[#0B1F4B] dark:text-[#F5A623]">
            <Clock className="h-4 w-4" />
            <span>Waiting for driver acknowledgement…</span>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={!eligibility.eligible}
              onClick={() => onAskToStop(bus)}
              className="spring-press flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1F4B] px-4 text-sm font-semibold text-white hover:bg-[#16326E] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-[#F5A623] dark:text-[#0B1F4B] dark:hover:bg-[#D98B0C] dark:disabled:bg-slate-800 dark:disabled:text-slate-500 whitespace-nowrap"
            >
              <Hand className="h-4 w-4 shrink-0" />
              <span>Ask this bus to stop</span>
            </button>
            {!eligibility.eligible && eligibility.reason && (
              <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                {eligibility.reason}
              </p>
            )}
          </>
        )}
      </div>

      {/* Interactive signal-lost test control */}
      <div className="mt-3 flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Fare: ₦100/ticket, cashless on board
        </span>
        <button
          type="button"
          onClick={() => onToggleSignalLost(bus.id, !bus.signalLostSimulated)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <WifiOff className="h-3.5 w-3.5" />
          <span>{bus.signalLostSimulated ? 'Restore signal' : 'Simulate stale'}</span>
        </button>
      </div>
    </div>
  );
};
