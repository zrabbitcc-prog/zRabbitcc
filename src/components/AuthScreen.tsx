import React, { useState } from 'react';
import {
  AlertCircle,
  Bus,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { playSuccessChime, triggerHaptic } from '../lib/feedback';

export interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthScreenProps {
  onEmailLogin: (email: string, password: string) => AuthResult;
  onEmailSignUp: (email: string, password: string, name: string) => AuthResult;
  onGoogleContinue: (email: string, name: string) => AuthResult;
  onOpenAndroidCode: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onEmailLogin,
  onEmailSignUp,
  onGoogleContinue,
  onOpenAndroidCode,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Google inline account prompt (no hardcoded auto-login)
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setError(null);
    setResetSentTo(null);
    triggerHaptic(8);
  };

  const handleForgotPassword = () => {
    setError(null);
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) {
      setError('Enter your email address above first so we can send a password reset link.');
      triggerHaptic(20);
      return;
    }
    setResetSentTo(trimmed);
    playSuccessChime();
    triggerHaptic(12);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSentTo(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      triggerHaptic(20);
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      triggerHaptic(20);
      return;
    }
    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        triggerHaptic(20);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter to confirm.');
        triggerHaptic(20);
        return;
      }
    }

    setSubmitting(true);
    window.setTimeout(() => {
      const res =
        mode === 'login'
          ? onEmailLogin(trimmedEmail, password)
          : onEmailSignUp(trimmedEmail, password, name.trim());
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Authentication failed. Please try again.');
        triggerHaptic(30);
      } else {
        playSuccessChime();
        triggerHaptic([12, 24]);
      }
    }, 260);
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const gEmail = googleEmail.trim().toLowerCase();
    const gName = googleName.trim();
    if (!EMAIL_RE.test(gEmail)) {
      setError('Enter a valid Google email address.');
      return;
    }
    if (!gName) {
      setError('Enter your display name to continue with Google.');
      return;
    }
    const res = onGoogleContinue(gEmail, gName);
    if (!res.ok) {
      setError(res.error || 'Could not complete Google Sign-In.');
    } else {
      setShowGoogleModal(false);
      playSuccessChime();
      triggerHaptic([12, 24]);
    }
  };

  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-8 oau-scroll animate-fade-in">
      {/* Subtle architectural navy backdrop band */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[38vh] opacity-90 dark:opacity-60"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, #16326E 0%, #0B1F4B 55%, transparent 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[440px]">
        {/* Centered brand mark */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5A623]/40 bg-[#0B1F4B] text-[#F5A623] shadow-lg shadow-black/25">
            <Bus className="h-7 w-7" strokeWidth={2.2} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-white">
            OAU Bus Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-200/85">
            Sign in to verify your campus account and track live shuttles
          </p>
        </div>

        {/* Frosted / elevated Auth card */}
        <div className="rounded-3xl border border-slate-200/90 bg-white/97 p-6 shadow-xl shadow-slate-900/10 backdrop-blur-md dark:border-slate-800 dark:bg-[#1E293B]/97 sm:p-7">
          {/* Animated segmented Login / Sign Up toggle */}
          <div
            className="relative grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-[#0F172A]"
            role="tablist"
            aria-label="Authentication mode"
          >
            <div
              aria-hidden="true"
              className="absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-xl bg-[#0B1F4B] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] dark:bg-[#F5A623]"
              style={{
                transform: mode === 'login' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))',
              }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`relative z-10 min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                mode === 'login'
                  ? 'text-white dark:text-[#0B1F4B]'
                  : 'text-slate-600 hover:text-[#0B1F4B] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`relative z-10 min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                mode === 'signup'
                  ? 'text-white dark:text-[#0B1F4B]'
                  : 'text-slate-600 hover:text-[#0B1F4B] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Slide-down error banner */}
          {error && (
            <div
              role="alert"
              className="animate-banner-in mt-4 flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs font-medium text-[#B91C1C] dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          )}

          {/* Password reset confirmation banner */}
          {resetSentTo && (
            <div
              role="status"
              className="animate-banner-in mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs font-medium text-emerald-800 dark:text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Password reset link sent to <strong>{resetSentTo}</strong>. Check your inbox and spam folder.
              </span>
            </div>
          )}

          {/* Continue with Google button */}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowGoogleModal(true);
              triggerHaptic(10);
            }}
            className="spring-press mt-5 flex min-h-[50px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0B1F4B] shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.01 24.01 0 0 0 0 21.56l7.98-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            <span>or use email</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>

          {/* Email / Password form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Full name
                </span>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm text-[#0B1F4B] outline-none transition-colors focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Email address
              </span>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@oauife.edu.ng"
                  autoComplete="email"
                  className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm text-[#0B1F4B] outline-none transition-colors focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
                />
              </div>
            </label>

            <label className="block">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Password
                </span>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-semibold text-[#0B1F4B] hover:underline dark:text-[#F5A623]"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-12 text-sm text-[#0B1F4B] outline-none transition-colors focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {mode === 'signup' && (
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Confirm password
                </span>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    className="min-h-[48px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-12 text-sm text-[#0B1F4B] outline-none transition-colors focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:focus:border-[#F5A623]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="spring-press mt-2 flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#0B1F4B] px-5 text-sm font-bold text-white shadow-md hover:bg-[#16326E] disabled:opacity-65 dark:bg-[#F5A623] dark:text-[#0B1F4B] dark:hover:bg-[#D98B0C]"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'login'
                ? 'Log In'
                : 'Create Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            New accounts start as pending until verified by a campus admin. Live map stays locked until approved.
          </p>
        </div>

        {/* Quiet utility link — no separate admin login screen */}
        <div className="mt-5 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={onOpenAndroidCode}
            className="hover:text-[#0B1F4B] dark:hover:text-[#F5A623]"
          >
            Android Kotlin files
          </button>
        </div>
      </div>

      {/* Inline Google Sign-In Dialog */}
      {showGoogleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Continue with Google"
        >
          <form
            onSubmit={handleGoogleSubmit}
            className="animate-sheet-in w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#1E293B]"
          >
            <h2 className="font-display text-lg font-extrabold text-[#0B1F4B] dark:text-white">
              Continue with Google
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Enter your Google account details to sign in or start verification.
            </p>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Google display name
                </span>
                <input
                  type="text"
                  required
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Your Google display name"
                  className="mt-1 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Google email
                </span>
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="mt-1 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1F4B] outline-none focus:border-[#0B1F4B] dark:border-slate-700 dark:bg-[#0F172A] dark:text-white"
                />
              </label>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="spring-press min-h-[46px] flex-1 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="spring-press min-h-[46px] flex-1 rounded-2xl bg-[#0B1F4B] text-sm font-bold text-white hover:bg-[#16326E] dark:bg-[#F5A623] dark:text-[#0B1F4B]"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
