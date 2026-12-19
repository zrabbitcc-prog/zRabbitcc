import React, { useMemo, useState } from 'react';
import { Bookmark, ChevronRight, MapPin } from 'lucide-react';
import { OAU_STOPS } from '../data/oauStops';
import { findApproachingBuses, formatDistance, formatEta, haversineMeters } from '../lib/geo';
import { triggerHaptic } from '../lib/feedback';
import type { BusStop, DriverBus, LatLng } from '../types';

interface MyStopsViewProps {
  buses: DriverBus[];
  userLocation: LatLng;
  favoriteStopIds: BusStop['id'][];
  onToggleFavorite: (stopId: BusStop['id']) => void;
  onOpenStopOnMap: (stopId: BusStop['id']) => void;
  nowMs: number;
}

export const MyStopsView: React.FC<MyStopsViewProps> = ({
  buses,
  userLocation,
  favoriteStopIds,
  onToggleFavorite,
  onOpenStopOnMap,
  nowMs,
}) => {
  const [filter, setFilter] = useState<'all' | 'saved'>('all');

  const stopRows = useMemo(() => {
    const rows = OAU_STOPS.map((stop) => {
      const distanceMeters = Math.round(haversineMeters(userLocation, stop));
      const approaching = findApproachingBuses(buses, stop, nowMs);
      const next = approaching[0] || null;
      const isFavorite = favoriteStopIds.includes(stop.id);
      return { stop, distanceMeters, next, approachingCount: approaching.length, isFavorite };
    });

    const filtered = filter === 'saved' ? rows.filter((r) => r.isFavorite) : rows;
    return filtered.sort((a, b) => {
      if (filter === 'all' && a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.distanceMeters - b.distanceMeters;
    });
  }, [buses, userLocation, favoriteStopIds, filter, nowMs]);

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-6 md:px-8 md:pb-12 oau-scroll animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
            My Stops
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            All 9 fixed OAU campus stops sorted by proximity and saved favorites.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#1E293B]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'all'
                ? 'bg-[#0B1F4B] text-white dark:bg-[#F5A623] dark:text-[#0B1F4B]'
                : 'text-slate-600 hover:text-[#0B1F4B] dark:text-slate-300'
            }`}
          >
            Nearby (9)
          </button>
          <button
            type="button"
            onClick={() => setFilter('saved')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === 'saved'
                ? 'bg-[#0B1F4B] text-white dark:bg-[#F5A623] dark:text-[#0B1F4B]'
                : 'text-slate-600 hover:text-[#0B1F4B] dark:text-slate-300'
            }`}
          >
            Saved ({favoriteStopIds.length})
          </button>
        </div>
      </div>

      {stopRows.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#1E293B]">
          <MapPin className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 font-display text-base font-bold text-[#0B1F4B] dark:text-white">
            No saved stops yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Bookmark any stop from the Nearby list to pin it at the top.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {stopRows.map(({ stop, distanceMeters, next, approachingCount, isFavorite }) => (
            <div
              key={stop.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#F5A623]/70 dark:border-slate-800 dark:bg-[#1E293B]"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenStopOnMap(stop.id)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-display text-base font-extrabold ${
                      next
                        ? 'bg-[#F5A623] text-[#0B1F4B]'
                        : 'bg-[#0B1F4B]/10 text-[#0B1F4B] dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {stop.id}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-sm font-bold text-[#0B1F4B] dark:text-white">
                      {stop.shortName}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDistance(distanceMeters)} away · {stop.nearestLandmark}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onToggleFavorite(stop.id);
                  }}
                  aria-label={isFavorite ? `Remove ${stop.shortName} from saved` : `Save ${stop.shortName}`}
                  className={`spring-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    isFavorite
                      ? 'bg-[#F5A623]/20 text-[#D98B0C] dark:text-[#F5A623]'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-[#0B1F4B] dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenStopOnMap(stop.id)}
                className="mt-4 flex min-h-[44px] items-center justify-between gap-2 rounded-2xl bg-[#F8FAFC] px-3.5 py-2 text-left hover:bg-slate-100 dark:bg-[#0F172A]/80 dark:hover:bg-slate-800/80"
              >
                {next ? (
                  <>
                    <div className="min-w-0">
                      <span className="font-display text-base font-extrabold text-[#0B1F4B] dark:text-white tabular-nums">
                        {formatEta(next.etaSeconds)}
                      </span>
                      <span className="ml-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {next.bus.vehicleNo}
                      </span>
                      <span
                        className={`ml-2 text-xs font-medium ${
                          next.confidence === 'approaching'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {next.confidence}
                      </span>
                    </div>
                    <span className="flex items-center gap-0.5 text-xs font-medium text-slate-400 shrink-0 tabular-nums">
                      {approachingCount > 1 ? `+${approachingCount - 1}` : ''}
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      No bus currently heading here
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
