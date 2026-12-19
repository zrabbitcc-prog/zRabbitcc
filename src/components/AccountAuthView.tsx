import React from 'react';
import {
  Bus,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  ShieldCheck,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { resolveDashboardRole } from '../lib/roleRouting';
import type { UserProfile } from '../types';

interface AccountTabViewProps {
  user: UserProfile | null;
  savedStopsCount: number;
  driverVehicleNo?: string;
  driverOnShift?: boolean;
  ackedRequestsCount?: number;
  pendingApprovalsCount?: number;
  activeBusesCount?: number;
  onSignOut: () => void;
  onSignIn: () => void;
}

/**
 * Role-tailored Account Tab:
 * - Passenger: name, email, role badge, verification status pill, saved stops, Sign Out.
 * - Driver: name, email, role badge, vehicle number, shift history summary, Sign Out.
 * - Admin: profile details, ADMIN badge, queue/fleet summary, Sign Out.
 * Never exposes admin controls to non-admin users.
 */
export const AccountTabView: React.FC<AccountTabViewProps> = ({
  user,
  savedStopsCount,
  driverVehicleNo = 'OAU-01',
  driverOnShift = false,
  ackedRequestsCount = 0,
  pendingApprovalsCount = 0,
  activeBusesCount = 0,
  onSignOut,
  onSignIn,
}) => {
  if (!user) {
    return (
      <div className="mx-auto flex h-full w-full max-w-lg flex-col items-center justify-center px-4 pb-24 pt-6 animate-fade-in">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-[#1E293B]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0B1F4B]/10 text-[#0B1F4B] dark:bg-[#F5A623]/15 dark:text-[#F5A623]">
            <UserCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 font-display text-xl font-extrabold text-[#0B1F4B] dark:text-white">
            You&apos;re signed out
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Sign in with your verified OAU account to access your dashboard.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="spring-press mt-6 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1F4B] px-5 text-sm font-bold text-white hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B]"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In</span>
          </button>
        </div>
      </div>
    );
  }

  const dashRole = resolveDashboardRole(user);

  const statusMeta =
    user.status === 'approved'
      ? {
          label: 'Approved',
          icon: CheckCircle2,
          cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        }
      : user.status === 'rejected'
      ? {
          label: 'Rejected',
          icon: XCircle,
          cls: 'bg-[#EF4444]/15 text-[#B91C1C] dark:text-red-300',
        }
      : {
          label: 'Pending',
          icon: Clock,
          cls: 'bg-[#F5A623]/20 text-amber-800 dark:text-[#F5A623]',
        };

  const StatusIcon = statusMeta.icon;

  return (
    <div className="mx-auto flex h-full w-full max-w-2xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-6 md:px-8 md:pb-12 oau-scroll animate-fade-in">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
        Account
      </h1>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0B1F4B] font-display text-xl font-extrabold text-[#F5A623]">
              {dashRole === 'admin' ? (
                <ShieldCheck className="h-7 w-7" />
              ) : dashRole === 'driver' ? (
                <Bus className="h-7 w-7" />
              ) : (
                user.name.trim().charAt(0).toUpperCase() || 'U'
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-extrabold text-[#0B1F4B] dark:text-white">
                {user.name}
              </p>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                {user.email}
              </p>
            </div>
          </div>

          {dashRole === 'admin' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F4B] px-3.5 py-1.5 text-xs font-extrabold tracking-wide text-[#F5A623] dark:bg-[#F5A623] dark:text-[#0B1F4B]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>ADMIN</span>
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${statusMeta.cls}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              <span>{statusMeta.label}</span>
            </span>
          )}
        </div>

        {/* Role-specific summary grid */}
        {dashRole === 'passenger' && (
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Role</p>
              <p className="mt-1 inline-flex items-center rounded-full bg-[#0B1F4B]/10 px-3 py-1 text-xs font-bold capitalize text-[#0B1F4B] dark:bg-[#F5A623]/15 dark:text-[#F5A623]">
                {user.role}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Saved stops
              </p>
              <p className="mt-1 font-mono text-base font-bold text-[#0B1F4B] dark:text-white tabular-nums">
                {savedStopsCount} / 9
              </p>
            </div>
            {(user.department || user.occupation || user.admissionNumber) && (
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Campus profile
                </p>
                <p className="mt-1 text-sm font-semibold text-[#0B1F4B] dark:text-slate-200">
                  {user.admissionNumber ? `${user.admissionNumber} · ` : ''}
                  {user.department || user.occupation}
                </p>
              </div>
            )}
          </div>
        )}

        {dashRole === 'driver' && (
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Vehicle</p>
              <p className="mt-1 font-mono text-sm font-bold text-[#0B1F4B] dark:text-white">
                {driverVehicleNo}
              </p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {user.vehiclePlate || 'OSN-412-AA'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Shift status</p>
              <p
                className={`mt-1 text-sm font-bold ${
                  driverOnShift
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {driverOnShift ? 'Active on shift' : 'Off shift'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Shift summary
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-[#0B1F4B] dark:text-white tabular-nums">
                {ackedRequestsCount} ACK&apos;d today
              </p>
            </div>
          </div>
        )}

        {dashRole === 'admin' && (
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pending approvals
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0B1F4B] dark:text-[#F5A623] tabular-nums">
                {pendingApprovalsCount}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active buses broadcasting
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {activeBusesCount}
              </p>
            </div>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={onSignOut}
            className="spring-press flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 text-sm font-bold text-[#B91C1C] hover:bg-[#EF4444]/15 dark:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
