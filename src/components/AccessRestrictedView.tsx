import React from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';

interface AccessRestrictedViewProps {
  attemptedRoute: string;
  userRoleLabel: string;
  onGoHome: () => void;
}

/** Hard route-guard fallback rendered if an unauthorized route is requested */
export const AccessRestrictedView: React.FC<AccessRestrictedViewProps> = ({
  attemptedRoute,
  userRoleLabel,
  onGoHome,
}) => {
  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col items-center justify-center px-4 pb-24 pt-6 animate-fade-in">
      <div className="w-full rounded-3xl border border-[#EF4444]/30 bg-white p-8 text-center shadow-sm dark:border-[#EF4444]/25 dark:bg-[#1E293B]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EF4444]/15 text-[#EF4444]">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-display text-xl font-extrabold text-[#0B1F4B] dark:text-white">
          Access restricted
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Your <span className="font-semibold capitalize">{userRoleLabel}</span> account does not have permission to open{' '}
          <span className="font-mono text-xs">{attemptedRoute}</span>.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="spring-press mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1F4B] px-5 text-sm font-bold text-white hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to my dashboard</span>
        </button>
      </div>
    </div>
  );
};
