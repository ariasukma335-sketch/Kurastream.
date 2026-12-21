import {useEffect, useState} from 'react';

interface LoadingScreenProps {
  ready: boolean;
  isMangaMode?: boolean;
  minDurationMs?: number;
  maxDurationMs?: number;
  onFinish?: () => void;
}

export function LoadingScreen({
  ready,
  isMangaMode = false,
  minDurationMs = 1150,
  maxDurationMs = 4500,
  onFinish,
}: LoadingScreenProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [forceReady, setForceReady] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), minDurationMs);
    const maxTimer = window.setTimeout(() => setForceReady(true), maxDurationMs);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [minDurationMs, maxDurationMs]);

  useEffect(() => {
    if (!mounted || exiting) return;
    if ((ready && minElapsed) || forceReady) {
      setExiting(true);
    }
  }, [ready, minElapsed, forceReady, mounted, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const hideTimer = window.setTimeout(() => {
      setMounted(false);
      onFinish?.();
    }, 460);
    return () => window.clearTimeout(hideTimer);
  }, [exiting, onFinish]);

  useEffect(() => {
    if (!mounted || exiting) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mounted, exiting]);

  if (!mounted) return null;

  const gradStart = isMangaMode ? '#7DD3FC' : '#FDBA74';
  const gradMid = isMangaMode ? '#38BDF8' : '#F97316';
  const gradEnd = isMangaMode ? '#6366F1' : '#EA580C';
  const glowColor = isMangaMode
    ? 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(99,102,241,0.10) 40%, transparent 72%)'
    : 'radial-gradient(circle, rgba(249,115,22,0.24) 0%, rgba(234,88,12,0.09) 40%, transparent 72%)';
  const gleamColor = isMangaMode ? '#E0F2FE' : '#FFF7ED';
  const barGradient = isMangaMode
    ? 'linear-gradient(90deg, transparent 0%, #38BDF8 45%, #E0F2FE 55%, #6366F1 75%, transparent 100%)'
    : 'linear-gradient(90deg, transparent 0%, #F97316 45%, #FFF7ED 55%, #FB923C 75%, transparent 100%)';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat KuraStream"
      className={`fixed inset-0 z-[200] flex h-dvh w-full flex-col items-center justify-center bg-[#07070B] transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'pointer-events-none scale-[1.06] opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Subtle ambient aura */}
      <div
        aria-hidden="true"
        className="k-splash-glow pointer-events-none absolute h-72 w-72 rounded-full"
        style={{background: glowColor}}
      />

      {/* Centered geometric K monogram */}
      <div className="relative flex flex-col items-center">
        <div className="k-splash-float relative flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
          <svg
            viewBox="0 0 120 120"
            className="h-full w-full overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="k-splash-grad" x1="28" y1="18" x2="92" y2="102" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={gradStart} />
                <stop offset="52%" stopColor={gradMid} />
                <stop offset="100%" stopColor={gradEnd} />
              </linearGradient>
              <linearGradient id="k-splash-gleam" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={gleamColor} stopOpacity="0.15" />
                <stop offset="50%" stopColor={gleamColor} stopOpacity="1" />
                <stop offset="100%" stopColor={gradStart} stopOpacity="0.2" />
              </linearGradient>
            </defs>

            {/* Subtle ghost track for immediate silhouette recognition */}
            <g
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M34 22 L34 98" />
              <path d="M84 24 L43 60" />
              <path d="M43 60 L86 96" />
            </g>

            {/* Main animated gradient K strokes */}
            <g
              stroke="url(#k-splash-grad)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d="M34 22 L34 98"
                pathLength={100}
                className="k-splash-stroke k-splash-stroke-1"
              />
              <path
                d="M84 24 L43 60"
                pathLength={100}
                className="k-splash-stroke k-splash-stroke-2"
              />
              <path
                d="M43 60 L86 96"
                pathLength={100}
                className="k-splash-stroke k-splash-stroke-3"
              />
            </g>

            {/* Crisp gliding gleam along the drawn K */}
            <g
              stroke="url(#k-splash-gleam)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                d="M34 22 L34 98"
                pathLength={100}
                className="k-splash-runner k-splash-runner-1"
              />
              <path
                d="M84 24 L43 60"
                pathLength={100}
                className="k-splash-runner k-splash-runner-2"
              />
              <path
                d="M43 60 L86 96"
                pathLength={100}
                className="k-splash-runner k-splash-runner-3"
              />
            </g>
          </svg>
        </div>

        {/* Minimal wordmark */}
        <p className="k-splash-wordmark mt-5 font-display text-sm font-bold tracking-[0.26em] text-zinc-200 uppercase">
          KuraStream
        </p>

        {/* Hairline sliding progress bar */}
        <div
          aria-hidden="true"
          className="relative mt-4 h-[2px] w-24 overflow-hidden rounded-full bg-white/10"
        >
          <span
            className="k-splash-bar block h-full w-14 rounded-full"
            style={{background: barGradient}}
          />
        </div>
      </div>
    </div>
  );
}
