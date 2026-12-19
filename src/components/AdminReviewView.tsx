import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Maximize2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatAge } from '../lib/geo';
import { playSuccessChime, triggerHaptic } from '../lib/feedback';
import type { UploadedDoc, UserProfile } from '../types';

type ReviewTab = 'pending' | 'approved' | 'rejected';

interface PreviewState {
  docs: UploadedDoc[];
  index: number;
  userName: string;
}

interface AdminReviewViewProps {
  queue: UserProfile[];
  onApprove: (uid: string) => void;
  onReject: (uid: string, reason: string) => void;
  onBack?: () => void;
  nowMs: number;
}

export const AdminReviewView: React.FC<AdminReviewViewProps> = ({
  queue,
  onApprove,
  onReject,
  onBack,
  nowMs,
}) => {
  const [activeTab, setActiveTab] = useState<ReviewTab>('pending');
  const [expandedUid, setExpandedUid] = useState<string | null>(
    queue.find((u) => !u.isAdmin && u.status === 'pending')?.uid || null
  );
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Track pushed history entry so Android/browser Back closes only the preview overlay
  const historyPushedRef = useRef(false);
  const swipeStartXRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const savedScrollTopRef = useRef<number>(0);

  // Exclude admin records from the user verification review list
  const reviewableUsers = useMemo(
    () => queue.filter((u) => !u.isAdmin && u.role !== 'admin'),
    [queue]
  );

  const counts = useMemo(() => {
    return {
      pending: reviewableUsers.filter((u) => u.status === 'pending').length,
      approved: reviewableUsers.filter((u) => u.status === 'approved').length,
      rejected: reviewableUsers.filter((u) => u.status === 'rejected').length,
    };
  }, [reviewableUsers]);

  const visibleUsers = useMemo(
    () => reviewableUsers.filter((u) => u.status === activeTab),
    [reviewableUsers, activeTab]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const openPreview = useCallback((docs: UploadedDoc[], index: number, userName: string) => {
    if (scrollContainerRef.current) {
      savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    setPreview({ docs, index, userName });
    try {
      window.history.pushState({ oauDocPreview: true }, '');
      historyPushedRef.current = true;
    } catch {
      // Ignore restricted history environments
    }
    triggerHaptic(8);
  }, []);

  const closePreview = useCallback(() => {
    setPreview(null);
    if (historyPushedRef.current) {
      historyPushedRef.current = false;
      try {
        if (window.history.state?.oauDocPreview) {
          window.history.back();
        }
      } catch {
        // Ignore restricted history environments
      }
    }
    // Restore exact scroll position on next frame
    window.requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = savedScrollTopRef.current;
      }
    });
    triggerHaptic(6);
  }, []);

  const goPrevDoc = useCallback(() => {
    setPreview((prev) => {
      if (!prev || prev.docs.length <= 1) return prev;
      return {
        ...prev,
        index: (prev.index - 1 + prev.docs.length) % prev.docs.length,
      };
    });
    triggerHaptic(6);
  }, []);

  const goNextDoc = useCallback(() => {
    setPreview((prev) => {
      if (!prev || prev.docs.length <= 1) return prev;
      return {
        ...prev,
        index: (prev.index + 1) % prev.docs.length,
      };
    });
    triggerHaptic(6);
  }, []);

  // Support Android/browser system Back button + Escape & Left/Right keyboard arrows
  useEffect(() => {
    if (!preview) return;

    const handlePopState = () => {
      historyPushedRef.current = false;
      setPreview(null);
      window.requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = savedScrollTopRef.current;
        }
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePreview();
      } else if (e.key === 'ArrowLeft') {
        goPrevDoc();
      } else if (e.key === 'ArrowRight') {
        goNextDoc();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [preview, closePreview, goPrevDoc, goNextDoc]);

  const handleTouchStart = (e: React.TouchEvent) => {
    swipeStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartXRef.current === null || !preview || preview.docs.length <= 1) return;
    const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (dx > 48) goPrevDoc();
    else if (dx < -48) goNextDoc();
  };

  const currentDoc = preview ? preview.docs[preview.index] : null;
  const hasMultiple = Boolean(preview && preview.docs.length > 1);

  return (
    <div
      ref={scrollContainerRef}
      className="mx-auto flex h-full w-full max-w-4xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-5 md:px-8 md:pb-12 oau-scroll animate-fade-in"
    >
      {toast && (
        <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2 animate-banner-in">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#0B1F4B] px-4 py-2 text-xs font-semibold text-white shadow-xl dark:bg-[#F5A623] dark:text-[#0B1F4B]">
            <CheckCircle2 className="h-4 w-4 text-[#10B981] dark:text-[#0B1F4B]" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="spring-press flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0B1F4B] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1E293B] dark:text-slate-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
              Admin Approvals
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              {counts.pending} pending · {counts.approved} approved · {counts.rejected} rejected
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#0B1F4B]/5 px-3.5 py-1.5 text-xs font-semibold text-[#0B1F4B] dark:bg-[#F5A623]/15 dark:text-[#F5A623]">
          <ShieldCheck className="h-4 w-4" />
          <span>Admin Only</span>
        </div>
      </div>

      {/* Pending / Approved / Rejected filter tabs */}
      <div
        role="tablist"
        aria-label="Filter user approvals"
        className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1 dark:bg-[#1E293B]"
      >
        {(['pending', 'approved', 'rejected'] as const).map((tab) => {
          const active = activeTab === tab;
          const label =
            tab === 'pending' ? 'Pending' : tab === 'approved' ? 'Approved' : 'Rejected';
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab);
                const first = reviewableUsers.find((u) => u.status === tab);
                setExpandedUid(first?.uid || null);
                triggerHaptic(6);
              }}
              className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors tabular-nums ${
                active
                  ? tab === 'approved'
                    ? 'bg-[#10B981] text-white'
                    : tab === 'rejected'
                    ? 'bg-[#EF4444] text-white'
                    : 'bg-[#0B1F4B] text-white dark:bg-[#F5A623] dark:text-[#0B1F4B]'
                  : 'text-slate-600 hover:text-[#0B1F4B] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label} ({counts[tab]})
            </button>
          );
        })}
      </div>

      {visibleUsers.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#1E293B]">
          <p className="font-display text-lg font-bold text-[#0B1F4B] dark:text-white">
            No {activeTab} users.
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real sign-ups with status &ldquo;{activeTab}&rdquo; will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visibleUsers.map((user) => {
            const isOpen = expandedUid === user.uid;
            const statusColor =
              user.status === 'approved'
                ? 'text-emerald-600 dark:text-emerald-400'
                : user.status === 'rejected'
                ? 'text-[#EF4444]'
                : 'text-amber-600 dark:text-amber-400';

            return (
              <div
                key={user.uid}
                className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#1E293B]"
              >
                <button
                  type="button"
                  onClick={() => setExpandedUid(isOpen ? null : user.uid)}
                  className="flex min-h-[72px] w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-[#0B1F4B] dark:text-white">
                        {user.name}
                      </span>
                      <span className="text-xs font-medium capitalize text-slate-500 dark:text-slate-400">
                        · {user.role}
                      </span>
                      {user.role === 'other' && user.occupation && (
                        <span className="text-xs font-medium text-[#0B1F4B] dark:text-[#F5A623]">
                          · {user.occupation}
                        </span>
                      )}
                      <span className={`text-xs font-semibold capitalize ${statusColor}`}>
                        · {user.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                      {user.admissionNumber ? ` · ${user.admissionNumber}` : ''}
                      {user.department ? ` · ${user.department}` : ''}
                      {user.vehiclePlate ? ` · ${user.vehiclePlate}` : ''} ·{' '}
                      <span className="tabular-nums">{formatAge(user.createdAt, nowMs)}</span>
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-slate-100 px-5 pb-5 pt-4 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Verification docs from{' '}
                      <span className="font-mono">verification-docs/{user.uid}/</span> (
                      {user.docs.length})
                    </p>
                    <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                      {user.docs.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No documents uploaded yet.
                        </p>
                      ) : (
                        user.docs.map((doc, idx) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => openPreview(user.docs, idx, user.name)}
                            className="group relative rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-left transition-colors hover:border-[#F5A623] dark:border-slate-700 dark:bg-[#0F172A]"
                          >
                            <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-[#0B1F4B] opacity-80 shadow-sm group-hover:opacity-100 dark:bg-slate-800 dark:text-[#F5A623]">
                              <Maximize2 className="h-3.5 w-3.5" />
                            </span>
                            {doc.dataUrl ? (
                              <img
                                src={doc.dataUrl}
                                alt={doc.label}
                                referrerPolicy="no-referrer"
                                className="mb-2.5 h-32 w-full rounded-xl object-cover"
                              />
                            ) : (
                              <div className="mb-2.5 flex h-24 items-center justify-center rounded-xl bg-[#0B1F4B]/5 dark:bg-slate-800">
                                <FileText className="h-7 w-7 text-[#0B1F4B] dark:text-[#F5A623]" />
                              </div>
                            )}
                            <p className="text-xs font-semibold text-[#0B1F4B] dark:text-slate-100">
                              {doc.label}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                              {doc.fileName} · {doc.sizeKb} KB
                            </p>
                          </button>
                        ))
                      )}
                    </div>

                    {user.status === 'rejected' && user.rejectionReason && (
                      <p className="mt-3 rounded-xl bg-[#EF4444]/10 px-3.5 py-2 text-xs text-[#B91C1C] dark:text-red-300">
                        Rejection reason: {user.rejectionReason}
                      </p>
                    )}

                    <div className="mt-4 flex flex-col gap-3">
                      {user.status !== 'rejected' && (
                        <input
                          type="text"
                          value={reasons[user.uid] || ''}
                          onChange={(e) =>
                            setReasons((prev) => ({ ...prev, [user.uid]: e.target.value }))
                          }
                          placeholder="Optional rejection reason (e.g., blurry ID photo)"
                          className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 text-xs text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white"
                        />
                      )}
                      <div className="flex flex-wrap gap-2.5">
                        {user.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic([15, 30]);
                              playSuccessChime();
                              onApprove(user.uid);
                              showToast(`Approved ${user.name}`);
                            }}
                            className="spring-press flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 text-sm font-bold text-white hover:bg-emerald-600 whitespace-nowrap"
                          >
                            <Check className="h-4 w-4 stroke-[2.5]" />
                            <span>Approve</span>
                          </button>
                        )}
                        {user.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic(30);
                              onReject(user.uid, reasons[user.uid] || '');
                              showToast(`Rejected ${user.name}`);
                            }}
                            className="spring-press flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#EF4444] px-4 text-sm font-bold text-white hover:bg-red-600 whitespace-nowrap"
                          >
                            <X className="h-4 w-4 stroke-[2.5]" />
                            <span>Reject</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Full-screen document preview anchored BELOW the h-14 app header with 24px top padding */}
      {preview && currentDoc && (
        <div
          className="fixed inset-x-0 top-14 bottom-0 z-[45] flex flex-col border-t border-slate-800 bg-slate-950/95 px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] backdrop-blur-md animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${currentDoc.fileName}`}
          onClick={closePreview}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Dedicated preview top row clearly below the OAU Bus Tracker header */}
          <div className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between gap-3 pb-4 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closePreview();
                }}
                aria-label="Back to admin list"
                className="spring-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5A623] text-[#0B1F4B] shadow-md hover:bg-[#D98B0C]"
              >
                <ArrowLeft className="h-5 w-5 stroke-[2.5]" />
              </button>
              <div className="min-w-0">
                <p className="font-mono text-sm font-bold text-white truncate">
                  {currentDoc.fileName}
                </p>
                <p className="text-xs text-slate-300 truncate">
                  {preview.userName} · {currentDoc.label}
                </p>
              </div>
            </div>

            {hasMultiple && (
              <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white tabular-nums shrink-0">
                {preview.index + 1} / {preview.docs.length}
              </span>
            )}
          </div>

          {/* Center preview surface — clicks on scrim outside the image close the modal */}
          <div className="mx-auto mt-3 flex min-h-0 w-full max-w-4xl flex-1 items-center justify-center gap-3">
            {hasMultiple && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrevDoc();
                }}
                aria-label="Previous document"
                className="spring-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            <div
              className="flex max-h-full min-h-[260px] flex-1 items-center justify-center rounded-3xl border border-white/10 bg-[#0F172A] p-5"
              onClick={(e) => e.stopPropagation()}
            >
              {currentDoc.dataUrl ? (
                <img
                  src={currentDoc.dataUrl}
                  alt={currentDoc.label}
                  referrerPolicy="no-referrer"
                  className="max-h-[72vh] max-w-full rounded-2xl object-contain"
                />
              ) : (
                <div className="text-center py-6">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[#F5A623]/15 text-[#F5A623]">
                    <FileText className="h-10 w-10" />
                  </div>
                  <p className="mt-4 font-display text-lg font-bold text-white">
                    {currentDoc.fileName}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {currentDoc.storagePath || `verification-docs/${currentDoc.fileName}`} ·{' '}
                    {currentDoc.sizeKb} KB
                  </p>
                  <p className="mt-3 text-xs text-slate-400">
                    Image files load directly here. Use arrows or swipe to view all uploaded documents.
                  </p>
                </div>
              )}
            </div>

            {hasMultiple && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNextDoc();
                }}
                aria-label="Next document"
                className="spring-press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
