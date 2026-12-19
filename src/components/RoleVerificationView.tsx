import React, { useState } from 'react';
import {
  Briefcase,
  Bus,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { OCCUPATIONS } from '../types';
import type { UploadedDoc, UserProfile, UserRole } from '../types';
import { playSuccessChime, triggerHaptic } from '../lib/feedback';

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  requirements: string;
  slots: string[];
  icon: React.FC<{ className?: string }>;
}> = [
  {
    role: 'student',
    title: 'Student',
    subtitle: 'OAU undergraduate or postgraduate',
    requirements: 'Admission letter or ePortal screenshot (must show photo, admission number, department).',
    slots: ['Admission Letter / ePortal Screenshot'],
    icon: GraduationCap,
  },
  {
    role: 'driver',
    title: 'Driver',
    subtitle: 'Campus shuttle operator',
    requirements: 'Upload photos of driver ID / vehicle papers plus a clear selfie.',
    slots: ['Driver ID / Vehicle Papers', 'Driver Selfie'],
    icon: Bus,
  },
  {
    role: 'other',
    title: 'Other',
    subtitle: 'Staff, lecturer, or visitor',
    requirements: 'Select occupation and upload a valid proof document.',
    slots: ['Proof Document'],
    icon: Briefcase,
  },
];

interface RoleVerificationViewProps {
  user: UserProfile;
  onSubmitForReview: (updated: UserProfile) => void;
  onSignOut: () => void;
}

/**
 * Mandatory Role Picker + Verification upload screen for newly signed-up users
 * (and rejected users re-submitting clearer proof).
 */
export const RoleVerificationView: React.FC<RoleVerificationViewProps> = ({
  user,
  onSubmitForReview,
  onSignOut,
}) => {
  const [role, setRole] = useState<UserRole>(user.role || 'student');
  const [department, setDepartment] = useState(user.department || '');
  const [admissionNumber, setAdmissionNumber] = useState(user.admissionNumber || '');
  const [vehiclePlate, setVehiclePlate] = useState(user.vehiclePlate || '');
  const [occupation, setOccupation] = useState<string>(
    user.occupation && OCCUPATIONS.includes(user.occupation as (typeof OCCUPATIONS)[number])
      ? user.occupation
      : OCCUPATIONS[0]
  );
  const [customOccupation, setCustomOccupation] = useState(
    user.occupation && !OCCUPATIONS.includes(user.occupation as (typeof OCCUPATIONS)[number])
      ? user.occupation
      : ''
  );
  const [docs, setDocs] = useState<UploadedDoc[]>(user.docs || []);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  const activeRoleMeta = ROLE_CARDS.find((r) => r.role === role) || ROLE_CARDS[0];

  const handleFilePick = (label: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `verification-docs/${user.uid}/${safeName}`;

    // Smooth upload progress simulation mimicking Firebase Storage putFile progress
    setUploadProgress((prev) => ({ ...prev, [label]: 15 }));
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl =
        typeof reader.result === 'string' && file.type.startsWith('image/')
          ? reader.result
          : undefined;
      let pct = 30;
      const timer = window.setInterval(() => {
        pct = Math.min(100, pct + 28);
        setUploadProgress((prev) => ({ ...prev, [label]: pct }));
        if (pct >= 100) {
          window.clearInterval(timer);
          const nextDoc: UploadedDoc = {
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label,
            fileName: file.name,
            storagePath,
            dataUrl,
            sizeKb: Math.max(12, Math.round(file.size / 1024)),
          };
          setDocs((prev) => [...prev.filter((d) => d.label !== label), nextDoc]);
          triggerHaptic(12);
          window.setTimeout(() => {
            setUploadProgress((prev) => {
              const copy = { ...prev };
              delete copy[label];
              return copy;
            });
          }, 300);
        }
      }, 90);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveDoc = (label: string) => {
    setDocs((prev) => prev.filter((d) => d.label !== label));
    triggerHaptic(8);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const resolvedOccupation =
      role === 'other'
        ? occupation === 'Other'
          ? customOccupation.trim()
          : occupation
        : undefined;

    if (role === 'student' && (!admissionNumber.trim() || !department.trim())) {
      setError('Enter your admission/matric number and department.');
      triggerHaptic(20);
      return;
    }
    if (role === 'driver' && !vehiclePlate.trim()) {
      setError('Enter your shuttle vehicle plate number.');
      triggerHaptic(20);
      return;
    }
    if (role === 'other' && !resolvedOccupation) {
      setError('Specify your occupation before submitting.');
      triggerHaptic(20);
      return;
    }
    if (docs.length === 0) {
      setError('Upload at least one verification document before submitting.');
      triggerHaptic(20);
      return;
    }

    const updated: UserProfile = {
      ...user,
      role,
      status: 'pending',
      onboardingComplete: true,
      department: role === 'student' ? department.trim() : undefined,
      admissionNumber: role === 'student' ? admissionNumber.trim().toUpperCase() : undefined,
      vehiclePlate: role === 'driver' ? vehiclePlate.trim().toUpperCase() : undefined,
      occupation: resolvedOccupation,
      rejectionReason: undefined,
      docs,
      createdAt: Date.now(),
    };

    playSuccessChime();
    triggerHaptic([15, 28, 15]);
    onSubmitForReview(updated);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-6 md:px-8 md:pb-12 oau-scroll animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
            Select your role &amp; verify
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Signed in as <span className="font-medium text-[#0B1F4B] dark:text-slate-200">{user.email}</span>. Documents upload to{' '}
            <span className="font-mono text-xs">verification-docs/{user.uid}/</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="spring-press inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1E293B] dark:text-slate-200 whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#1E293B]"
      >
        {/* Role cards with animated gold active border & check icon */}
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Campus role
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            const active = role === card.role;
            return (
              <button
                key={card.role}
                type="button"
                onClick={() => {
                  setRole(card.role);
                  setError(null);
                  triggerHaptic(10);
                }}
                className={`spring-press relative flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                  active
                    ? 'border-[#F5A623] bg-[#F5A623]/10 ring-1 ring-[#F5A623]'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                }`}
              >
                {active && (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#F5A623] text-[#0B1F4B]">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                )}
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-[#0B1F4B] text-[#F5A623]'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span className="mt-3 font-display text-sm font-bold text-[#0B1F4B] dark:text-white">
                  {card.title}
                </span>
                <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {card.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Role-specific fields */}
        {role === 'student' && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Admission / matric number
              </span>
              <input
                type="text"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g., CSC/2023/041"
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 font-mono text-sm uppercase text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Department
              </span>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Electronic & Electrical Eng."
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
              />
            </label>
          </div>
        )}

        {role === 'driver' && (
          <label className="mt-5 block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Shuttle plate number
            </span>
            <input
              type="text"
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value)}
              placeholder="e.g., OSN-412-AA"
              className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 font-mono text-sm uppercase text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
            />
          </label>
        )}

        {role === 'other' && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Occupation
              </span>
              <select
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
              >
                {OCCUPATIONS.map((occ) => (
                  <option key={occ} value={occ}>
                    {occ}
                  </option>
                ))}
              </select>
            </label>
            {occupation === 'Other' && (
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Specify occupation
                </span>
                <input
                  type="text"
                  value={customOccupation}
                  onChange={(e) => setCustomOccupation(e.target.value)}
                  placeholder="Enter your occupation"
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
                />
              </label>
            )}
          </div>
        )}

        {/* Document upload slots with thumbnail preview, remove/replace, and progress bar */}
        <div className="mt-6">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Upload verification proof
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {activeRoleMeta.requirements}
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {activeRoleMeta.slots.map((label) => {
              const uploaded = docs.find((d) => d.label === label);
              const pct = uploadProgress[label];

              return (
                <div
                  key={label}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-700 dark:bg-[#0F172A]"
                >
                  {uploaded ? (
                    <div className="flex items-start gap-3">
                      {uploaded.dataUrl ? (
                        <img
                          src={uploaded.dataUrl}
                          alt={uploaded.label}
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 shrink-0 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0B1F4B]/10 text-[#0B1F4B] dark:bg-[#F5A623]/15 dark:text-[#F5A623]">
                          <FileText className="h-6 w-6" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#0B1F4B] dark:text-white">
                          {label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {uploaded.fileName} · {uploaded.sizeKb} KB
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <label className="cursor-pointer text-[11px] font-semibold text-[#0B1F4B] hover:underline dark:text-[#F5A623]">
                            Replace
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleFilePick(label, e)}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveDoc(label)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EF4444] hover:underline"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label className="flex min-h-[72px] cursor-pointer items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#0B1F4B] shadow-sm dark:bg-slate-800 dark:text-[#F5A623]">
                        <Upload className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#0B1F4B] dark:text-white">
                          {label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          JPG, PNG, or PDF
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => handleFilePick(label, e)}
                        className="sr-only"
                      />
                    </label>
                  )}

                  {typeof pct === 'number' && (
                    <div className="mt-3">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-[#10B981] transition-all duration-150"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400 tabular-nums">
                        Uploading {pct}%…
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="animate-banner-in mt-4 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-3 text-xs font-medium text-[#B91C1C] dark:text-red-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="spring-press mt-6 flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#0B1F4B] px-5 text-sm font-bold text-white shadow-md hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B] dark:hover:bg-[#D98B0C]"
        >
          Submit for verification
        </button>
      </form>
    </div>
  );
};

interface PendingReviewScreenProps {
  user: UserProfile;
  onRefreshStatus: () => void;
  onResubmitDocs: () => void;
  onSignOut: () => void;
  refreshNote?: string | null;
}

/**
 * Gated Pending / Rejected Review screen — ZERO access to Live Map while status != 'approved'.
 */
export const PendingReviewScreen: React.FC<PendingReviewScreenProps> = ({
  user,
  onRefreshStatus,
  onResubmitDocs,
  onSignOut,
  refreshNote,
}) => {
  const isRejected = user.status === 'rejected';

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col items-center justify-center px-4 pb-20 pt-6 animate-fade-in">
      <div className="w-full animate-sheet-in rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-lg shadow-slate-900/5 dark:border-slate-800 dark:bg-[#1E293B]">
        <div
          className={`relative mx-auto flex h-20 w-20 items-center justify-center rounded-full ${
            isRejected ? 'bg-[#EF4444]/15' : 'bg-[#F5A623]/15'
          }`}
        >
          {!isRejected && (
            <span className="live-halo absolute inset-0 rounded-full bg-[#F5A623]/25" />
          )}
          {isRejected ? (
            <XCircle className="relative h-9 w-9 text-[#EF4444]" />
          ) : (
            <Clock className="relative h-9 w-9 text-[#F5A623]" />
          )}
        </div>

        <h1 className="mt-5 font-display text-2xl font-extrabold text-[#0B1F4B] dark:text-white">
          {isRejected ? 'Verification rejected' : 'Pending review'}
        </h1>

        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {isRejected ? (
            <>
              {user.rejectionReason ||
                'Your uploaded proof could not be verified. Please upload clearer documents.'}
            </>
          ) : (
            <>
              Your <span className="capitalize font-semibold">{user.role}</span> account is awaiting manual campus verification. The Live Map stays locked until approved.
            </>
          )}
        </p>

        {/* Verification checklist */}
        <div className="mt-6 rounded-2xl bg-[#F8FAFC] p-4 text-left dark:bg-[#0F172A]/85">
          <div className="flex items-center justify-between border-b border-slate-200/70 pb-2.5 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Verification checklist
            </span>
            <span className="text-xs font-semibold capitalize text-[#0B1F4B] dark:text-[#F5A623]">
              {user.role} · {user.status}
            </span>
          </div>
          <ul className="mt-2.5 space-y-2 text-xs">
            <li className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Account authenticated ({user.email})</span>
            </li>
            <li className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{user.docs.length} verification document{user.docs.length === 1 ? '' : 's'} submitted</span>
            </li>
            <li
              className={`flex items-center gap-2 font-medium ${
                isRejected
                  ? 'text-[#EF4444]'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {isRejected ? (
                <XCircle className="h-4 w-4 shrink-0" />
              ) : (
                <Clock className="h-4 w-4 shrink-0" />
              )}
              <span>
                {isRejected
                  ? 'Action required — re-submit documents'
                  : 'Admin review in progress'}
              </span>
            </li>
          </ul>
        </div>

        {refreshNote && (
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 animate-fade-in">
            {refreshNote}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isRejected ? (
            <button
              type="button"
              onClick={onResubmitDocs}
              className="spring-press flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#0B1F4B] px-4 text-sm font-bold text-white hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B]"
            >
              Re-upload verification documents
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefreshStatus}
              className="spring-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1F4B] px-4 text-sm font-bold text-white hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh status</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="spring-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
