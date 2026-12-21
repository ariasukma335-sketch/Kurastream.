import {useEffect} from 'react';
import {Crown, Sparkles, X} from 'lucide-react';
import {OBITO_SHARINGAN_BANNER_ID, RARITY_META} from '../lib/gacha';
import {SharinganObitoArt} from './SharinganObitoArt';

export interface LegendRevealPayload {
  kind: 'avatar' | 'banner';
  id: string;
  name: string;
  subtitle: string;
  imageSrc: string;
  filterClass?: string;
}

interface LegendRevealOverlayProps {
  payload: LegendRevealPayload | null;
  onClose: () => void;
}

const SPARKS = [
  {left: '14%', bottom: '18%', size: 8, delay: '0.05s', dur: '1.8s'},
  {left: '24%', bottom: '12%', size: 6, delay: '0.25s', dur: '2.1s'},
  {left: '36%', bottom: '20%', size: 10, delay: '0.1s', dur: '1.7s'},
  {left: '48%', bottom: '10%', size: 7, delay: '0.35s', dur: '2.0s'},
  {left: '62%', bottom: '16%', size: 9, delay: '0.15s', dur: '1.9s'},
  {left: '74%', bottom: '14%', size: 6, delay: '0.4s', dur: '2.2s'},
  {left: '84%', bottom: '22%', size: 8, delay: '0.2s', dur: '1.85s'},
  {left: '52%', bottom: '26%', size: 11, delay: '0.0s', dur: '1.65s'},
];

export function LegendRevealOverlay({payload, onClose}: LegendRevealOverlayProps) {
  useEffect(() => {
    if (!payload) return;
    const timer = window.setTimeout(onClose, 2900);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [payload, onClose]);

  if (!payload) return null;

  const isAvatar = payload.kind === 'avatar';
  const isSharingan = !isAvatar && payload.id === OBITO_SHARINGAN_BANNER_ID;
  const meta = RARITY_META.Legend;

  return (
    <div
      data-user-replay="true"
      role="dialog"
      aria-modal="true"
      aria-label={`Animasi Legendary ${payload.name}`}
      onClick={onClose}
      className="legend-cutin-backdrop fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#05040a]/92 px-5 text-center select-none"
    >
      {/* Close button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Tutup animasi"
        className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/45 bg-black/75 text-amber-100 transition-transform active:scale-95"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Rotating golden starburst rays (omitted for Sharingan Obito so it stays pure crimson) */}
      {!isSharingan && (
        <div
          aria-hidden="true"
          className="legend-cutin-rays pointer-events-none absolute h-[640px] w-[640px] sm:h-[820px] sm:w-[820px] rounded-full opacity-55"
        />
      )}

      {/* Ambient radial energy core */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute h-80 w-80 sm:h-[460px] sm:w-[460px] rounded-full ${
          isSharingan
            ? 'bg-[radial-gradient(circle,rgba(239,68,68,0.34)_0%,rgba(127,29,29,0.16)_48%,rgba(0,0,0,0)_74%)]'
            : 'bg-[radial-gradient(circle,rgba(251,191,36,0.42)_0%,rgba(249,115,22,0.18)_45%,rgba(0,0,0,0)_74%)]'
        }`}
      />

      {/* Diagonal golden slash flash across screen */}
      {!isSharingan && (
        <div
          aria-hidden="true"
          className="legend-cutin-slash pointer-events-none absolute -left-1/3 top-1/2 h-24 w-[170%] -translate-y-1/2"
        />
      )}

      {/* Rising golden star sparks */}
      {!isSharingan && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {SPARKS.map((s, idx) => (
            <span
              key={idx}
              className="legend-cutin-spark absolute rounded-full"
              style={{
                left: s.left,
                bottom: s.bottom,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: s.delay,
                animationDuration: s.dur,
              }}
            />
          ))}
        </div>
      )}

      {/* Center Summon Stage */}
      <div className="relative z-20 flex flex-col items-center">
        {/* Top Legendary Crest */}
        <div
          className={`legend-cutin-title mb-5 inline-flex items-center gap-1.5 rounded-full border px-4 py-1 text-xs font-extrabold tracking-widest text-white ${
            isSharingan
              ? 'border-red-400/75 bg-gradient-to-r from-red-700/90 via-red-600/90 to-rose-800/90 shadow-[0_0_24px_rgba(239,68,68,0.6)]'
              : 'border-amber-300/80 bg-gradient-to-r from-amber-500/90 via-orange-500/90 to-rose-500/90 shadow-[0_0_28px_rgba(251,191,36,0.75)]'
          }`}
        >
          <Crown className="h-3.5 w-3.5" />
          <span>LEGENDARY · {isAvatar ? 'KARAKTER' : 'BANNER'}</span>
          <Sparkles className="h-3.5 w-3.5" />
        </div>

        {isAvatar ? (
          <div className="relative flex h-56 w-56 sm:h-64 sm:w-64 items-center justify-center">
            {/* Outer expanding shockwave rings */}
            <span
              aria-hidden="true"
              className="legend-shockwave-loop pointer-events-none absolute inset-0 rounded-full"
            />
            <span
              aria-hidden="true"
              className="legend-shockwave-loop pointer-events-none absolute inset-0 rounded-full"
              style={{animationDelay: '0.85s'}}
            />
            {/* Counter-rotating dashed summoning circle */}
            <span
              aria-hidden="true"
              className="legend-cutin-ring-b pointer-events-none absolute -inset-4 rounded-full border-2 border-dashed border-amber-300/85"
            />
            {/* Thick fast-spinning golden/crimson conic halo */}
            <span
              aria-hidden="true"
              className="legend-cutin-ring-a pointer-events-none absolute inset-1 rounded-full p-[6px]"
            />
            {/* Character Portrait rising dramatically upward */}
            <div
              className={`legend-cutin-char relative z-10 h-44 w-44 sm:h-52 sm:w-52 overflow-hidden rounded-full border-[3px] border-amber-200 bg-zinc-950 ${meta.avatarRingClass}`}
            >
              <img
                src={payload.imageSrc}
                alt={payload.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover legend-avatar-float ${payload.filterClass || ''}`}
              />
              <div
                aria-hidden="true"
                className="legend-avatar-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2"
              />
            </div>
          </div>
        ) : isSharingan ? (
          <div className="legend-cutin-banner relative w-[min(92vw,540px)] overflow-hidden rounded-3xl border border-red-500/60 bg-zinc-950 shadow-[0_0_48px_rgba(220,38,38,0.55)]">
            <div className="relative h-52 sm:h-60 w-full overflow-hidden">
              <SharinganObitoArt mode="banner" />
            </div>
          </div>
        ) : (
          <div className="legend-cutin-banner relative w-[min(92vw,540px)] overflow-hidden rounded-3xl p-[3px] legend-banner-rim-spin shadow-[0_0_52px_rgba(251,191,36,0.75)]">
            <div className="relative aspect-[16/8] w-full overflow-hidden rounded-[21px] bg-zinc-950">
              <img
                src={payload.imageSrc}
                alt={payload.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover legend-banner-kenburns ${payload.filterClass || ''}`}
              />
              <div
                aria-hidden="true"
                className="legend-banner-sheen-bold pointer-events-none absolute inset-y-0 left-0 w-[45%]"
              />
              <div
                aria-hidden="true"
                className="legend-banner-flash pointer-events-none absolute inset-0"
              />
            </div>
          </div>
        )}

        {/* Character / Banner Name Reveal */}
        <div className="legend-cutin-title mt-6 space-y-1">
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-100 via-yellow-300 to-orange-400 drop-shadow-[0_4px_24px_rgba(251,191,36,0.55)]">
            {payload.name}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-amber-100/85">{payload.subtitle}</p>
        </div>

        <p className="mt-5 text-[11px] font-medium text-zinc-400">Ketuk di mana saja untuk menutup</p>
      </div>
    </div>
  );
}
