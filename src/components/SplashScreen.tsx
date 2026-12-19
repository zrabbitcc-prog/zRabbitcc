import React, { useEffect, useRef, useState } from 'react';
import { Bus } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

/**
 * Guaranteed 2-second max splash screen.
 * Uses a ref for onComplete and an empty dependency array so parent re-renders
 * (such as the live bus timer or theme changes) can NEVER reset or cancel the timer.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1650);

    const doneTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, 2000);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #16326E 0%, #0B1F4B 44%, #060D1D 100%)',
      }}
      role="status"
      aria-label="Loading OAU Bus Tracker"
    >
      {/* Subtle orbital rings run purely on CSS compositor animations */}
      <div className="pointer-events-none relative flex items-center justify-center">
        <div className="orbit-slow absolute h-[320px] w-[320px] rounded-full border border-white/10">
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#F5A623] shadow-[0_0_16px_rgba(245,166,35,0.75)]" />
        </div>
        <div className="orbit-reverse absolute h-[220px] w-[220px] rounded-full border border-dashed border-[#F5A623]/25">
          <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.7)]" />
        </div>
        <div className="absolute h-[142px] w-[142px] rounded-full border border-white/15 bg-white/5 backdrop-blur-sm" />

        {/* Centered emblem */}
        <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-[#0B1F4B] border border-[#F5A623]/40 shadow-2xl shadow-black/50">
          <Bus className="h-11 w-11 text-[#F5A623]" strokeWidth={2.2} />
        </div>
      </div>

      {/* Wordmark & subtitle */}
      <div className="relative mt-16 text-center px-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">
          OAU Bus Tracker
        </h1>
        <p className="mt-2 text-sm font-medium text-slate-300/85">
          Obafemi Awolowo University · Live Campus Transit
        </p>

        {/* Calm indeterminate progress bar */}
        <div className="mx-auto mt-8 h-1 w-40 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full shimmer rounded-full bg-[#F5A623]/70" />
        </div>
      </div>
    </div>
  );
};
