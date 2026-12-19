import React, { useMemo, useState } from 'react';
import { Bus, Wifi, WifiOff } from 'lucide-react';
import { STALE_AFTER_MS, formatAge } from '../lib/geo';
import type { DriverBus } from '../types';

interface AdminBusesViewProps {
  buses: DriverBus[];
  onToggleSignalLost: (busId: string, lost: boolean) => void;
  nowMs: number;
}

export const AdminBusesView: React.FC<AdminBusesViewProps> = ({
  buses,
  onToggleSignalLost,
  nowMs,
}) => {
  const [filter, setFilter] = useState<'all' | 'active' | 'stale' | 'off'>('all');

  const counts = useMemo(() => {
    let active = 0;
    let stale = 0;
    let off = 0;
    for (const b of buses) {
      if (!b.onShift) off++;
      else if (nowMs - b.lastSeen > STALE_AFTER_MS) stale++;
      else active++;
    }
    return { active, stale, off };
  }, [buses, nowMs]);

  const filtered = useMemo(() => {
    return buses.filter((b) => {
      const isStale = b.onShift && nowMs - b.lastSeen > STALE_AFTER_MS;
      if (filter === 'active') return b.onShift && !isStale;
      if (filter === 'stale') return isStale;
      if (filter === 'off') return !b.onShift;
      return true;
    });
  }, [buses, filter, nowMs]);

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-6 md:px-8 md:pb-12 oau-scroll animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
            Live Bus Roster
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {counts.active} on shift · {counts.stale} stale · {counts.off} off shift
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#1E293B]">
          {(['all', 'active', 'stale', 'off'] as const).map((key) => {
            const label =
              key === 'all'
                ? `All (${buses.length})`
                : key === 'active'
                ? `On Shift (${counts.active})`
                : key === 'stale'
                ? `Stale (${counts.stale})`
                : `Off (${counts.off})`;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === key
                    ? 'bg-[#0B1F4B] text-white dark:bg-[#F5A623] dark:text-[#0B1F4B]'
                    : 'text-slate-600 hover:text-[#0B1F4B] dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="overflow-x-auto oau-scroll">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3.5">Vehicle / Plate</th>
                <th className="px-4 py-3.5">Driver</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Speed</th>
                <th className="px-4 py-3.5">Last seen</th>
                <th className="px-5 py-3.5 text-right">Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((bus) => {
                const isStale = bus.onShift && nowMs - bus.lastSeen > STALE_AFTER_MS;
                const statusLabel = !bus.onShift
                  ? 'Off shift'
                  : isStale
                  ? 'Signal lost'
                  : 'On shift';
                const statusCls = !bus.onShift
                  ? 'text-slate-500 dark:text-slate-400'
                  : isStale
                  ? 'text-[#EF4444]'
                  : 'text-emerald-600 dark:text-emerald-400';

                return (
                  <tr
                    key={bus.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B1F4B]/10 text-[#0B1F4B] dark:bg-[#F5A623]/15 dark:text-[#F5A623]">
                          <Bus className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-mono text-xs font-bold text-[#0B1F4B] dark:text-white">
                            {bus.vehicleNo}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {bus.plate}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#0B1F4B] dark:text-slate-200">
                      {bus.driverName}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`text-xs font-semibold ${statusCls}`}>
                        {statusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {bus.onShift ? `${(bus.smoothedSpeed * 3.6).toFixed(1)} km/h` : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatAge(bus.lastSeen, nowMs)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleSignalLost(bus.id, !bus.signalLostSimulated)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                      >
                        {bus.signalLostSimulated ? (
                          <>
                            <Wifi className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Restore</span>
                          </>
                        ) : (
                          <>
                            <WifiOff className="h-3.5 w-3.5 text-slate-500" />
                            <span>Mark stale</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
