import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, Smartphone } from 'lucide-react';
import { ANDROID_SOURCE_FILES } from '../data/androidSource';
import { triggerHaptic } from '../lib/feedback';

export const AndroidSourceView: React.FC = () => {
  const [activePath, setActivePath] = useState(ANDROID_SOURCE_FILES[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const active =
    ANDROID_SOURCE_FILES.find((f) => f.path === activePath) || ANDROID_SOURCE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.content);
      setCopiedPath(active.path);
      triggerHaptic(15);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    const blob = new Blob([active.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = active.label;
    a.click();
    URL.revokeObjectURL(url);
    triggerHaptic(12);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-5 overflow-y-auto px-4 pb-24 pt-5 md:px-8 md:pb-10 oau-scroll">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1F4B] dark:text-white">
            Android Kotlin Source Pack
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Production starter files for Android Studio (Jetpack Compose, Material 3, Firebase, Maps SDK).
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#0B1F4B]/5 px-3.5 py-1.5 text-xs font-semibold text-[#0B1F4B] dark:bg-[#F5A623]/15 dark:text-[#F5A623]">
          <Smartphone className="h-4 w-4" />
          <span>Test GPS on physical Android device via ADB</span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[280px_1fr]">
        {/* File selector list */}
        <div className="flex flex-col gap-2">
          {ANDROID_SOURCE_FILES.map((file) => {
            const selected = file.path === active.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setActivePath(file.path)}
                className={`spring-press flex flex-col items-start rounded-2xl border p-3.5 text-left ${
                  selected
                    ? 'border-[#0B1F4B] bg-[#0B1F4B] text-white dark:border-[#F5A623] dark:bg-[#F5A623] dark:text-[#0B1F4B]'
                    : 'border-slate-200 bg-white text-[#0B1F4B] hover:border-slate-300 dark:border-slate-800 dark:bg-[#1E293B] dark:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2 font-mono text-xs font-bold">
                  <FileCode2 className="h-4 w-4 shrink-0" />
                  <span className="truncate">{file.label}</span>
                </span>
                <span
                  className={`mt-1 text-[11px] leading-snug ${
                    selected
                      ? 'text-white/80 dark:text-[#0B1F4B]/80'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {file.description}
                </span>
              </button>
            );
          })}
        </div>

        {/* Code viewer */}
        <div className="flex min-h-[420px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#0B1220] text-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
            <span className="truncate font-mono text-xs text-slate-400">
              {active.path}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="spring-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-xs font-semibold text-white hover:bg-slate-700 whitespace-nowrap"
              >
                {copiedPath === active.path ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="spring-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#F5A623] px-3 text-xs font-bold text-[#0B1F4B] hover:bg-[#D98B0C] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
          <pre className="flex-1 overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200 oau-scroll">
            <code>{active.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
