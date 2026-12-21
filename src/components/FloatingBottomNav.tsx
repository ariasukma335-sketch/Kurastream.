import {useEffect, useRef, useState} from 'react';
import {Bookmark, Home, LayoutGrid, MessageCircle, Search, User} from 'lucide-react';
import type {ActiveRoute, PrimaryTab} from '../types/anime';
import type {ContentMode} from '../types/manga';

interface FloatingBottomNavProps {
  activeTab?: PrimaryTab;
  contentMode?: ContentMode;
  onNavigate: (route: ActiveRoute) => void;
}

const NAV_ITEMS: Array<{id: PrimaryTab; label: string; Icon: typeof Home}> = [
  {id: 'beranda', label: 'Beranda', Icon: Home},
  {id: 'katalog', label: 'Katalog', Icon: LayoutGrid},
  {id: 'chat', label: 'Chat', Icon: MessageCircle},
  {id: 'koleksi', label: 'Koleksi', Icon: Bookmark},
  {id: 'profil', label: 'Profil', Icon: User},
];

export function FloatingBottomNav({
  activeTab = 'beranda',
  contentMode = 'anime',
  onNavigate,
}: FloatingBottomNavProps) {
  const isManga = contentMode === 'manga';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeIdx = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  const [isDragging, setIsDragging] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [dragIndexFloat, setDragIndexFloat] = useState<number>(activeIdx);
  const [velocity, setVelocity] = useState(0);
  const [bubblePulse, setBubblePulse] = useState(false);
  const pointerStartX = useRef(0);
  const lastX = useRef(0);
  const lastTime = useRef(0);
  const didDrag = useRef(false);
  const velocityResetTimer = useRef<number | null>(null);
  const pulseTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!isDragging) {
      setDragIndexFloat(activeIdx);
    }
  }, [activeIdx, isDragging]);

  // Smooth scroll-collapse with direction hysteresis (zero jitter)
  useEffect(() => {
    let lastY = window.scrollY;
    let accumDelta = 0;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY;
        lastY = y;

        if (y < 40) {
          accumDelta = 0;
          setIsCompact(false);
        } else if (delta !== 0) {
          // Reset accumulator when scroll direction flips
          if ((delta > 0 && accumDelta < 0) || (delta < 0 && accumDelta > 0)) {
            accumDelta = 0;
          }
          accumDelta += delta;
          if (accumDelta > 28 && y > 64) {
            setIsCompact(true);
            accumDelta = 0;
          } else if (accumDelta < -22) {
            setIsCompact(false);
            accumDelta = 0;
          }
        }
        ticking = false;
      });
    };

    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (velocityResetTimer.current) window.clearTimeout(velocityResetTimer.current);
      if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
    };
  }, []);

  const computeFloatIndex = (clientX: number): number => {
    const el = containerRef.current;
    if (!el) return activeIdx;
    const rect = el.getBoundingClientRect();
    const pad = (4 / Math.max(1, el.offsetWidth)) * rect.width;
    const innerWidth = Math.max(1, rect.width - pad * 2);
    const relX = Math.max(0, Math.min(innerWidth, clientX - rect.left - pad));
    const slotWidth = innerWidth / NAV_ITEMS.length;
    const raw = relX / slotWidth - 0.5;
    return Math.max(0, Math.min(NAV_ITEMS.length - 1, raw));
  };

  const triggerBubblePop = () => {
    setBubblePulse(true);
    if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setBubblePulse(false), 360);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStartX.current = e.clientX;
    lastX.current = e.clientX;
    lastTime.current = performance.now();
    didDrag.current = false;
    setVelocity(0);
    setIsDragging(true);
    setDragIndexFloat(computeFloatIndex(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastTime.current);
    const dx = e.clientX - lastX.current;
    const instantVel = Math.max(-1.6, Math.min(1.6, (dx / dt) * 1.4));
    lastX.current = e.clientX;
    lastTime.current = now;
    setVelocity(instantVel);

    if (velocityResetTimer.current) window.clearTimeout(velocityResetTimer.current);
    velocityResetTimer.current = window.setTimeout(() => setVelocity(0), 90);

    if (Math.abs(e.clientX - pointerStartX.current) > 6) {
      didDrag.current = true;
    }
    setDragIndexFloat(computeFloatIndex(e.clientX));
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const finalFloat = computeFloatIndex(e.clientX);
    const targetIdx = Math.max(0, Math.min(NAV_ITEMS.length - 1, Math.round(finalFloat)));
    setIsDragging(false);
    setVelocity(0);
    setDragIndexFloat(targetIdx);
    triggerBubblePop();
    const targetTab = NAV_ITEMS[targetIdx];
    if (targetTab && targetTab.id !== activeTab) {
      onNavigate({name: 'tabs', tab: targetTab.id});
    }
  };

  const previewIdx = Math.round(dragIndexFloat);
  const speed = Math.min(1, Math.abs(velocity));
  const dir = velocity >= 0 ? 1 : -1;
  const bubbleScaleX = isDragging ? 1.14 + speed * 0.22 : bubblePulse ? 1.08 : 1;
  const bubbleScaleY = isDragging ? 1.24 - speed * 0.14 : bubblePulse ? 0.94 : 1;
  const bubbleSkewX = isDragging ? -velocity * 7 : 0;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center justify-center px-4 pt-2"
      style={{paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))'}}
    >
      {/* Pure GPU transform scaling: zero max-width/padding/height reflows on scroll */}
      <div
        style={{
          transformOrigin: 'center bottom',
          transform: isCompact
            ? 'translate3d(0, 6px, 0) scale(0.84)'
            : 'translate3d(0, 0, 0) scale(1)',
          transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
        className="pointer-events-auto flex w-full max-w-md items-center gap-2"
      >
        {/* Draggable Liquid Glass Capsule (fixed box dimensions) */}
        <nav
          ref={containerRef}
          aria-label="Navigasi Utama"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="liquid-glass-pill relative grid flex-1 cursor-grab touch-none select-none grid-cols-5 items-center rounded-full p-1 active:cursor-grabbing"
        >
          {/* Trailing micro-bubbles when sliding fast */}
          {isDragging && (
            <>
              <span
                aria-hidden="true"
                style={{
                  width: '13px',
                  height: '13px',
                  left: `calc(${((dragIndexFloat + 0.5) / NAV_ITEMS.length) * 100}% - ${dir * (22 + speed * 12)}px)`,
                  top: '50%',
                  opacity: Math.max(0.2, speed * 0.85),
                  transform: `translate(-50%, -50%) scale(${0.65 + speed * 0.5})`,
                }}
                className="pointer-events-none absolute z-[1] rounded-full border border-white/60 bg-[radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.85),rgba(255,255,255,0.16)_65%,rgba(249,115,22,0.22))] shadow-[0_3px_10px_rgba(255,255,255,0.2)]"
              />
              <span
                aria-hidden="true"
                style={{
                  width: '8px',
                  height: '8px',
                  left: `calc(${((dragIndexFloat + 0.5) / NAV_ITEMS.length) * 100}% - ${dir * (35 + speed * 16)}px)`,
                  top: '36%',
                  opacity: Math.max(0.12, speed * 0.65),
                  transform: `translate(-50%, -50%) scale(${0.5 + speed * 0.4})`,
                }}
                className="pointer-events-none absolute z-[1] rounded-full border border-white/50 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.85),rgba(56,189,248,0.22)_75%)]"
              />
            </>
          )}

          {/* Elastic Liquid Glass Bubble / Droplet Lens (fixed geometry, GPU transform only) */}
          <div
            aria-hidden="true"
            style={{
              width: 'calc((100% - 8px) / 5)',
              transform: `translate3d(${dragIndexFloat * 100}%, 0, 0) scale(${bubbleScaleX}, ${bubbleScaleY}) skewX(${bubbleSkewX}deg)`,
              transition: isDragging
                ? 'transform 55ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1)',
              willChange: 'transform',
            }}
            className={`pointer-events-none absolute bottom-1 left-1 top-1 z-[2] rounded-full ${
              isDragging
                ? isManga
                  ? 'border border-white/75 bg-[radial-gradient(120%_90%_at_30%_15%,rgba(255,255,255,0.5)_0%,rgba(255,255,255,0.14)_45%,rgba(56,189,248,0.22)_78%,rgba(14,165,233,0.24)_100%)] shadow-[0_8px_22px_rgba(0,0,0,0.55),0_0_20px_rgba(56,189,248,0.42),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-2px_5px_rgba(56,189,248,0.28)]'
                  : 'border border-white/75 bg-[radial-gradient(120%_90%_at_30%_15%,rgba(255,255,255,0.5)_0%,rgba(255,255,255,0.14)_45%,rgba(249,115,22,0.18)_78%,rgba(56,189,248,0.22)_100%)] shadow-[0_8px_22px_rgba(0,0,0,0.55),0_0_20px_rgba(251,146,60,0.4),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-2px_5px_rgba(249,115,22,0.28)]'
                : isManga
                  ? 'border border-white/45 bg-[radial-gradient(120%_95%_at_30%_16%,rgba(255,255,255,0.32)_0%,rgba(255,255,255,0.08)_52%,rgba(56,189,248,0.2)_100%)] shadow-[0_4px_14px_rgba(56,189,248,0.24),inset_0_1.5px_2px_rgba(255,255,255,0.7)]'
                  : 'border border-white/45 bg-[radial-gradient(120%_95%_at_30%_16%,rgba(255,255,255,0.32)_0%,rgba(255,255,255,0.08)_52%,rgba(249,115,22,0.16)_100%)] shadow-[0_4px_14px_rgba(249,115,22,0.22),inset_0_1.5px_2px_rgba(255,255,255,0.7)]'
            }`}
          >
            <span
              className={`absolute left-[18%] right-[18%] top-[10%] h-[28%] rounded-full bg-gradient-to-b from-white/75 to-transparent ${
                isDragging ? 'opacity-100' : 'opacity-60'
              }`}
            />
          </div>

          {NAV_ITEMS.map(({id, label, Icon}, idx) => {
            const isHighlighted = isDragging ? previewIdx === idx : activeTab === id;
            const iconScale = isHighlighted ? (isDragging ? 1.24 : 1.1) : 1;
            const iconY = isCompact ? 0 : -6;
            const iconDragOffset = isHighlighted && isDragging ? -2 : 0;
            const compactBoost = isCompact ? 1.16 : 1;
            return (
              <button
                key={id}
                type="button"
                aria-label={label}
                onClick={() => {
                  if (!didDrag.current) {
                    triggerBubblePop();
                    onNavigate({name: 'tabs', tab: id});
                  }
                }}
                className={`relative z-10 flex h-[48px] items-center justify-center rounded-full transition-colors duration-200 ease-out ${
                  isHighlighted
                    ? isManga
                      ? 'text-sky-400'
                      : 'text-orange-400'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Icon
                  style={{
                    transform: `translate3d(0, ${iconY + iconDragOffset}px, 0) scale(${iconScale * compactBoost})`,
                    transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                    willChange: 'transform',
                  }}
                  className={`h-[19px] w-[19px] ${
                    isHighlighted
                      ? isDragging
                        ? 'stroke-[2.4]'
                        : 'stroke-[2.3]'
                      : 'stroke-[1.8]'
                  }`}
                />
                <span
                  aria-hidden={isCompact}
                  style={{
                    opacity: isCompact ? 0 : 1,
                    transform: isCompact
                      ? 'translate3d(0, 4px, 0) scale(0.75)'
                      : 'translate3d(0, 0, 0) scale(1)',
                    transition:
                      'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1), transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                    willChange: 'transform, opacity',
                  }}
                  className="pointer-events-none absolute bottom-[5px] left-0 right-0 text-center text-[10px] font-semibold tracking-tight whitespace-nowrap"
                >
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Floating Liquid Glass Search Orb (fixed box size, scales seamlessly with wrapper) */}
        <button
          type="button"
          onClick={() => onNavigate({name: isManga ? 'manga-search' : 'search'})}
          aria-label={isManga ? 'Cari Manga' : 'Cari Anime'}
          className="liquid-glass-pill flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full text-zinc-100 transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
        >
          <Search className={`h-5 w-5 ${isManga ? 'text-sky-400' : 'text-orange-400'}`} />
        </button>
      </div>
    </div>
  );
}
