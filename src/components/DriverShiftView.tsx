import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  MapPin,
  Navigation,
  Power,
  Radio,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { formatAge, formatDistance } from '../lib/geo';
import { playDriverAlertChime, playSuccessChime, triggerHaptic } from '../lib/feedback';
import type { BoardingRequest, DriverBus } from '../types';

interface DriverShiftViewProps {
  driverBus: DriverBus | null;
  onShift: boolean;
  onToggleShift: () => void;
  incomingRequest: BoardingRequest | null;
  onAckRequest: (requestId: string) => void;
  onSimulateIncomingRequest: () => void;
  nowMs: number;
  lastBroadcastAt: number | null;
}

export const DriverShiftView: React.FC<DriverShiftViewProps> = ({
  driverBus,
  onShift,
  onToggleShift,
  incomingRequest,
  onAckRequest,
  onSimulateIncomingRequest,
  nowMs,
  lastBroadcastAt,
}) => {
  const [locationOffWarning, setLocationOffWarning] = useState(false);
  const [backgroundWarning, setBackgroundWarning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const pendingReq = incomingRequest?.status === 'pending' ? incomingRequest : null;

  // Fire chime + vibration when a new pending boarding request arrives
  useEffect(() => {
    if (!pendingReq) return;
    if (soundEnabled) playDriverAlertChime();
    triggerHaptic([120, 60, 180]);
  }, [pendingReq?.id, soundEnabled]);

  const ageLabel =
    onShift && lastBroadcastAt ? formatAge(lastBroadcastAt, nowMs) : 'Paused';

  const nextFixIn =
    onShift && lastBroadcastAt
      ? Math.max(0, 10 - Math.floor((nowMs - lastBroadcastAt) / 1000))
      : 0;

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-5 md:px-8 md:pb-10 oau-scroll">
      {/* Incoming high-contrast boarding request slide-down banner */}
      {pendingReq && (
        <div className="animate-banner-in rounded-3xl bg-[#F5A623] p-5 text-[#0B1F4B] shadow-2xl shadow-[#F5A623]/25">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B1F4B] text-[#F5A623]">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-lg font-extrabold leading-tight">
                  Boarding request ahead
                </p>
                <p className="text-sm font-medium text-[#0B1F4B]/80 tabular-nums">
                  {pendingReq.userName} · Near Stop {pendingReq.nearestStopId} ·{' '}
                  {formatDistance(pendingReq.distanceMeters)} away
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(35);
              playSuccessChime();
              onAckRequest(pendingReq.id);
            }}
            className="spring-press mt-4 flex h-[72px] w-full items-center justify-center gap-2.5 rounded-full bg-[#0B1F4B] text-xl font-extrabold tracking-wide text-white shadow-lg hover:bg-[#16326E]"
          >
            <Check className="h-6 w-6 stroke-[3]" />
            <span>ACK</span>
          </button>
        </div>
      )}

      {/* Acknowledged confirmation strip */}
      {incomingRequest?.status === 'acked' && (
        <div className="animate-banner-in flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            Passenger {incomingRequest.userName} notified ✓
          </span>
          <span className="font-mono text-xs tabular-nums opacity-75">
            Stop {incomingRequest.nearestStopId}
          </span>
        </div>
      )}

      {/* Header & Live Broadcasting Status Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
            Driver Shift
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {driverBus ? `${driverBus.vehicleNo} · ${driverBus.plate}` : 'OAU-01 · OSN-412-AA'} · No fixed route
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-sm font-semibold ${
            onShift && !locationOffWarning
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          {onShift && !locationOffWarning ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="live-halo absolute inline-flex h-full w-full rounded-full bg-emerald-500" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
          ) : (
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
          )}
          <span className="tabular-nums">
            {onShift && !locationOffWarning
              ? `Broadcasting — ${ageLabel}`
              : onShift
              ? 'Location paused'
              : 'Off shift'}
          </span>
        </div>
      </div>

      {/* Warning banners for real-device safety */}
      {locationOffWarning && (
        <div className="animate-banner-in flex items-start gap-3 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#B91C1C] dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
          <div className="flex-1">
            <p className="font-semibold">Location is turned off</p>
            <p className="mt-0.5 text-xs opacity-90">
              Enable &ldquo;Allow all the time&rdquo; GPS permission so students can see your bus with the screen off.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLocationOffWarning(false)}
            className="spring-press rounded-xl bg-[#EF4444] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            Re-enable
          </button>
        </div>
      )}

      {backgroundWarning && (
        <div className="animate-banner-in flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F5A623]" />
          <div className="flex-1">
            <p className="font-semibold">Keep OAU Bus Tracker running</p>
            <p className="mt-0.5 text-xs opacity-90">
              Do not swipe-kill the app during your shift. Background foreground service keeps sending GPS every 10s.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBackgroundWarning(false)}
            className="spring-press rounded-xl bg-[#0B1F4B] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            Got it
          </button>
        </div>
      )}

      {/* Primary cockpit card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Speed
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0B1F4B] dark:text-white tabular-nums">
              {driverBus && onShift
                ? `${(driverBus.smoothedSpeed * 3.6).toFixed(0)}`
                : '0'}{' '}
              <span className="text-xs font-medium text-slate-400">km/h</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Heading
            </p>
            <p className="mt-1 flex items-center gap-1 font-mono text-2xl font-bold text-[#0B1F4B] dark:text-white tabular-nums">
              <Navigation className="h-4 w-4 text-[#F5A623]" />
              {driverBus ? `${Math.round(driverBus.heading)}°` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rolling trail
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0B1F4B] dark:text-white tabular-nums">
              {driverBus ? `${driverBus.trail.length}` : '0'}
              <span className="text-xs font-medium text-slate-400"> / 30</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Next fix
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0B1F4B] dark:text-white tabular-nums">
              {onShift && !locationOffWarning ? `${nextFixIn}s` : '—'}
            </p>
          </div>
        </div>

        {/* Giant 72px Start / Stop Shift button */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic(onShift ? [40] : [20, 40, 20]);
            playSuccessChime();
            onToggleShift();
          }}
          className={`spring-press mt-7 flex h-[72px] w-full items-center justify-center gap-3 rounded-full text-lg font-extrabold tracking-tight shadow-lg transition-colors ${
            onShift
              ? 'bg-[#EF4444] text-white shadow-red-500/20 hover:bg-red-600'
              : 'bg-[#0B1F4B] text-white shadow-[#0B1F4B]/20 hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B] dark:hover:bg-[#D98B0C]'
          }`}
        >
          <Power className="h-6 w-6 stroke-[2.5]" />
          <span>{onShift ? 'Stop Shift' : 'Start Shift'}</span>
        </button>

        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          {onShift
            ? 'Foreground location active · Sends lat, lng, heading, speed every 10 seconds'
            : 'Requests "Allow all the time" GPS permission and keeps last 30 fixes'}
        </p>
      </div>

      {/* Zero-clutter telemetry readout + safe simulation triggers */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <MapPin className="h-4 w-4 text-[#F5A623]" />
            <span>Last GPS payload</span>
          </div>
          <p className="mt-2 font-mono text-xs text-[#0B1F4B] dark:text-slate-200 tabular-nums leading-relaxed">
            {driverBus
              ? `lat: ${driverBus.lat.toFixed(6)}\nlng: ${driverBus.lng.toFixed(6)}\nhdg: ${driverBus.heading.toFixed(1)}° · spd: ${driverBus.smoothedSpeed.toFixed(2)} m/s`
              : 'Awaiting first fix'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Radio className="h-4 w-4 text-emerald-500" />
              <span>Driver safety tests</span>
            </span>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
                soundEnabled
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
              }`}
            >
              <Volume2 className="h-3 w-3" />
              <span>{soundEnabled ? 'Chime on' : 'Muted'}</span>
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onSimulateIncomingRequest}
              className="spring-press min-h-[40px] rounded-xl bg-[#F5A623]/20 px-3 text-xs font-semibold text-[#0B1F4B] hover:bg-[#F5A623]/30 dark:text-[#F5A623] whitespace-nowrap"
            >
              Trigger boarding alert
            </button>
            <button
              type="button"
              onClick={() => setLocationOffWarning((v) => !v)}
              className="spring-press min-h-[40px] rounded-xl bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap"
            >
              GPS off warning
            </button>
            <button
              type="button"
              onClick={() => setBackgroundWarning((v) => !v)}
              className="spring-press min-h-[40px] rounded-xl bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap"
            >
              Background tip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
