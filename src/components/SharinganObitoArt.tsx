import {useId} from 'react';

interface SharinganObitoArtProps {
  mode?: 'banner' | 'thumb' | 'comment';
  paused?: boolean;
  className?: string;
}

const OBITO_MANGEKYOU_REF =
  '/assets/aistudio/a6c8dac58cbdb4b3e3df8f9d3b6aaeaa_f943aa0a.jpg';

/**
 * Obito Sharingan awakening animation:
 * Classic 3-Tomoe Sharingan → accelerating spin + crimson Kamui flash →
 * Exact Obito Mangekyou Sharingan matching the reference image → smooth loop.
 */
export function SharinganObitoArt({
  mode = 'banner',
  paused = false,
  className = '',
}: SharinganObitoArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const arcGradId = `kamui-arc-${uid}`;
  const irisGradId = `obito-iris-${uid}`;
  const pausedClass = paused ? 'anime-banner-paused' : '';
  const eyeSizeClass =
    mode === 'banner'
      ? 'h-40 w-40 sm:h-48 sm:w-48'
      : mode === 'comment'
        ? 'h-24 w-24 opacity-70'
        : 'h-16 w-16 sm:h-20 sm:w-20';

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[radial-gradient(circle_at_50%_46%,#5a0508_0%,#1c0204_52%,#050204_100%)] ${className}`}
    >
      {/* Pulsing crimson chakra aura behind the eye (peaks during transformation) */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
          mode === 'banner' ? 'pb-4' : ''
        } ${mode === 'comment' ? 'justify-end pr-5' : ''}`}
      >
        <div
          className={`rounded-full bg-[radial-gradient(circle,rgba(255,28,28,0.62)_0%,rgba(185,28,28,0.28)_42%,rgba(0,0,0,0)_74%)] sharingan-glow-pulse ${pausedClass} ${
            mode === 'banner'
              ? 'h-72 w-72 sm:h-96 sm:w-96'
              : mode === 'comment'
                ? 'h-40 w-40'
                : 'h-32 w-32'
          }`}
        />
      </div>

      {/* Expanding crimson shockwave ring at the moment 3-Tomoe transforms into Mangekyou */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
          mode === 'banner' ? 'pb-4' : ''
        } ${mode === 'comment' ? 'justify-end pr-5' : ''}`}
      >
        <div
          className={`rounded-full border-2 border-red-400/95 shadow-[0_0_32px_rgba(248,113,113,0.95),inset_0_0_24px_rgba(239,68,68,0.6)] sharingan-flash-ring ${pausedClass} ${eyeSizeClass}`}
        />
      </div>

      {/* Kamui counter-rotating dimensional swirl rings */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
          mode === 'banner' ? 'pb-4' : ''
        } ${mode === 'comment' ? 'justify-end pr-5' : ''}`}
      >
        <svg
          viewBox="0 0 240 240"
          className={`kamui-vortex-spin ${pausedClass} ${
            mode === 'banner'
              ? 'h-64 w-64 sm:h-80 sm:w-80 opacity-45'
              : mode === 'comment'
                ? 'h-36 w-36 opacity-35'
                : 'h-28 w-28 opacity-40'
          }`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={arcGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff2222" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#7f1d1d" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle
            cx="120"
            cy="120"
            r="108"
            fill="none"
            stroke={`url(#${arcGradId})`}
            strokeWidth="2.5"
            strokeDasharray="90 55 45 60"
            strokeLinecap="round"
          />
          <circle
            cx="120"
            cy="120"
            r="92"
            fill="none"
            stroke="#ef4444"
            strokeOpacity="0.32"
            strokeWidth="1.8"
            strokeDasharray="65 80"
            strokeLinecap="round"
          />
          <circle
            cx="120"
            cy="120"
            r="76"
            fill="none"
            stroke="#991b1b"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            strokeDasharray="40 50 70 40"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Main Awakening Sharingan Eye (3-Tomoe -> Exact Obito Mangekyou Sharingan) */}
      <div
        className={`absolute inset-0 flex items-center justify-center ${
          mode === 'banner' ? 'pb-4' : ''
        } ${mode === 'comment' ? 'justify-end pr-5' : ''}`}
      >
        <div
          className={`relative overflow-hidden rounded-full border-[3.5px] border-black bg-[#ff0d0d] shadow-[0_0_40px_rgba(255,20,20,0.75),0_0_88px_rgba(127,29,29,0.58)] ${eyeSizeClass}`}
          aria-label="Animasi Sharingan 3-Tomoe berubah menjadi Mangekyou Sharingan Obito"
        >
          {/* Unified spinning container so both stages spin smoothly as one eye */}
          <div className={`relative h-full w-full sharingan-spin ${pausedClass}`}>
            {/* STAGE 1: Classic 3-Tomoe Sharingan (matching scarlet red tone) */}
            <div className={`absolute inset-0 sharingan-tomoe-layer ${pausedClass}`}>
              <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
                <defs>
                  <radialGradient id={irisGradId} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ff1f1f" />
                    <stop offset="72%" stopColor="#f20707" />
                    <stop offset="100%" stopColor="#c40000" />
                  </radialGradient>
                </defs>
                <circle cx="100" cy="100" r="100" fill={`url(#${irisGradId})`} />
                <circle
                  cx="100"
                  cy="100"
                  r="59"
                  fill="none"
                  stroke="#050507"
                  strokeWidth="4.6"
                />
                <circle cx="100" cy="100" r="20" fill="#050507" />
                {[0, 120, 240].map((angle) => (
                  <g key={`tomoe-${angle}`} transform={`rotate(${angle} 100 100)`}>
                    <circle cx="100" cy="41" r="12.5" fill="#050507" />
                    <path
                      fill="#050507"
                      d="M 100 28.5 C 117 28.5, 127 39, 124 54 C 122 45, 114 41, 106 43 Z"
                    />
                  </g>
                ))}
              </svg>
            </div>

            {/* STAGE 2: Exact Obito Mangekyou Sharingan (cropped pixel-precisely to dead-center 511/736 iris) */}
            <div
              className={`absolute inset-0 flex items-center justify-center overflow-hidden rounded-full sharingan-ms-layer ${pausedClass}`}
            >
              <img
                src={OBITO_MANGEKYOU_REF}
                alt="Mangekyou Sharingan Obito"
                draggable={false}
                className="h-full w-full select-none object-cover scale-[1.46]"
              />
            </div>
          </div>

          {/* Subtle inner iris depth shadow & glossy eye reflection (fixed, does not spin) */}
          <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,transparent_58%,rgba(0,0,0,0.42)_100%)]" />
          <div className="pointer-events-none absolute left-[20%] top-[16%] h-[11%] w-[19%] -rotate-25 rounded-full bg-white/32 blur-[1.5px]" />
          <div className="pointer-events-none absolute right-[22%] bottom-[20%] h-[5.5%] w-[9%] rounded-full bg-rose-200/20 blur-[1px]" />
        </div>
      </div>

      {/* Subtle corner vignette for depth & legibility */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_36%,rgba(5,2,4,0.72)_100%)]" />
    </div>
  );
}
