import React, { useEffect } from 'react';
import { Bell, Check, Clock, Hand } from 'lucide-react';
import { formatAge, formatDistance } from '../lib/geo';
import { playDriverAlertChime, playSuccessChime, triggerHaptic } from '../lib/feedback';
import type { BoardingRequest } from '../types';

interface BoardingRequestsViewProps {
  requests: BoardingRequest[];
  onAckRequest: (id: string) => void;
  onSimulatePing: () => void;
  nowMs: number;
}

export const BoardingRequestsView: React.FC<BoardingRequestsViewProps> = ({
  requests,
  onAckRequest,
  onSimulatePing,
  nowMs,
}) => {
  const pending = requests.filter((r) => r.status === 'pending');
  const history = requests.filter((r) => r.status !== 'pending');

  // Chime & haptic alert when unread pending count increases
  useEffect(() => {
    if (pending.length === 0) return;
    playDriverAlertChime();
    triggerHaptic([120, 60, 160]);
  }, [pending.length]);

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-6 md:px-8 md:pb-12 oau-scroll animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
            Boarding Requests
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            {pending.length} pending · {history.length} acknowledged
          </p>
        </div>

        <button
          type="button"
          onClick={onSimulatePing}
          className="spring-press inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F5A623]/20 px-4 text-xs font-bold text-[#0B1F4B] hover:bg-[#F5A623]/30 dark:text-[#F5A623] whitespace-nowrap"
        >
          <Bell className="h-4 w-4" />
          <span>Send test ping</span>
        </button>
      </div>

      {/* Unread pending pings */}
      {pending.length > 0 ? (
        <div className="flex flex-col gap-3">
          {pending.map((req) => (
            <div
              key={req.id}
              className="animate-banner-in rounded-3xl bg-[#F5A623] p-5 text-[#0B1F4B] shadow-lg shadow-[#F5A623]/20"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B1F4B] text-[#F5A623]">
                    <Hand className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-extrabold leading-tight">
                      {req.userName}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-[#0B1F4B]/80 tabular-nums">
                      Near Stop {req.nearestStopId} · {formatDistance(req.distanceMeters)} ahead ·{' '}
                      {formatAge(req.createdAt, nowMs)}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(35);
                  playSuccessChime();
                  onAckRequest(req.id);
                }}
                className="spring-press mt-4 flex h-[64px] w-full items-center justify-center gap-2.5 rounded-full bg-[#0B1F4B] text-lg font-extrabold tracking-wide text-white hover:bg-[#16326E]"
              >
                <Check className="h-6 w-6 stroke-[3]" />
                <span>ACK</span>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-9 text-center dark:border-slate-800 dark:bg-[#1E293B]">
          <Bell className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 font-display text-base font-bold text-[#0B1F4B] dark:text-white">
            No pending boarding pings
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Passengers within 80 m of your trail appear here with chime and vibration.
          </p>
        </div>
      )}

      {/* Acknowledged history */}
      {history.length > 0 && (
        <div>
          <p className="mb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Recent history
          </p>
          <div className="divide-y divide-slate-100 rounded-3xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#1E293B]">
            {history.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0B1F4B] dark:text-slate-100">
                    {req.userName} · Stop {req.nearestStopId}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {req.busVehicleNo} · {formatDistance(req.distanceMeters)} ·{' '}
                    {formatAge(req.createdAt, nowMs)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  {req.status === 'acked' ? <Check className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                  <span className="capitalize">{req.status}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
