import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  Coins,
  Image as ImageIcon,
  Lock,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import {
  DUPLICATE_REFUND,
  GACHA_AVATARS,
  GACHA_BANNERS,
  OBITO_SHARINGAN_BANNER_ID,
  POINTS_PER_WATCH_BLOCK,
  RARITY_META,
  RARITY_ORDER,
  SPIN_COST,
  STARTER_AVATAR_ID,
  STARTER_BANNER_IDS,
  WATCH_SECONDS_PER_POINT_BLOCK,
  formatPointTimer,
  type GachaAvatarItem,
  type GachaBannerItem,
  type GachaRollResult,
} from '../lib/gacha';
import type {RarityTier} from '../types/anime';
import {SharinganObitoArt} from './SharinganObitoArt';
import type {LegendRevealPayload} from './LegendRevealOverlay';

interface GachaPanelProps {
  points: number;
  pointWatchSeconds: number;
  unlockedAvatars: string[];
  unlockedBanners: string[];
  activeAvatarId?: string;
  activeBannerId?: string;
  isEpisodeBannerActive: boolean;
  onSpin: () => GachaRollResult | null;
  onEquipAvatar: (item: GachaAvatarItem) => void;
  onEquipBanner: (item: GachaBannerItem) => void;
  onOpenPointStore?: () => void;
  onTriggerReveal?: (payload: LegendRevealPayload) => void;
}

export function GachaPanel({
  points,
  pointWatchSeconds,
  unlockedAvatars,
  unlockedBanners,
  activeAvatarId,
  activeBannerId,
  isEpisodeBannerActive,
  onSpin,
  onEquipAvatar,
  onEquipBanner,
  onOpenPointStore,
  onTriggerReveal,
}: GachaPanelProps) {
  const [inventoryTab, setInventoryTab] = useState<'avatar' | 'banner'>('avatar');
  const [isSpinning, setIsSpinning] = useState(false);
  const [rouletteItem, setRouletteItem] = useState<{
    kind: 'avatar' | 'banner';
    item: GachaAvatarItem | GachaBannerItem;
  } | null>(null);
  const [revealResult, setRevealResult] = useState<GachaRollResult | null>(null);
  const [spinError, setSpinError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const finishRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (finishRef.current) window.clearTimeout(finishRef.current);
    };
  }, []);

  const ownedAvatarSet = useMemo(
    () => new Set([STARTER_AVATAR_ID, ...unlockedAvatars]),
    [unlockedAvatars],
  );
  const ownedBannerSet = useMemo(
    () => new Set([...STARTER_BANNER_IDS, ...unlockedBanners]),
    [unlockedBanners],
  );

  const allPool = useMemo(
    () => [
      ...GACHA_AVATARS.map((item) => ({kind: 'avatar' as const, item})),
      ...GACHA_BANNERS.map((item) => ({kind: 'banner' as const, item})),
    ],
    [],
  );

  const canSpin = points >= SPIN_COST && !isSpinning;
  const pct = Math.min(100, Math.round((pointWatchSeconds / WATCH_SECONDS_PER_POINT_BLOCK) * 100));

  const handleSpin = () => {
    if (isSpinning) return;
    if (points < SPIN_COST) {
      setSpinError(`Butuh ${SPIN_COST - points} poin lagi. Tonton anime 5 menit = +${POINTS_PER_WATCH_BLOCK} poin.`);
      return;
    }
    setSpinError(null);
    setRevealResult(null);

    const result = onSpin();
    if (!result) {
      setSpinError(`Poin belum cukup (butuh ${SPIN_COST} poin).`);
      return;
    }

    setIsSpinning(true);
    let idx = Math.floor(Math.random() * allPool.length);
    setRouletteItem(allPool[idx]);

    timerRef.current = window.setInterval(() => {
      idx = (idx + 1) % allPool.length;
      setRouletteItem(allPool[idx]);
    }, 95);

    finishRef.current = window.setTimeout(() => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsSpinning(false);
      setRouletteItem(null);
      setRevealResult(result);
      if (result.rarity === 'Legend') {
        onTriggerReveal?.({
          kind: result.kind,
          id: result.item.id,
          name: result.item.name,
          subtitle: result.item.subtitle,
          imageSrc: result.item.imageSrc,
          filterClass: result.item.filterClass,
        });
      }
    }, 1550);
  };

  const handleEquipRevealed = () => {
    if (!revealResult) return;
    if (revealResult.kind === 'avatar') {
      onEquipAvatar(revealResult.item as GachaAvatarItem);
    } else {
      onEquipBanner(revealResult.item as GachaBannerItem);
    }
    setRevealResult(null);
  };

  const totalOwned =
    GACHA_AVATARS.filter((a) => ownedAvatarSet.has(a.id)).length +
    GACHA_BANNERS.filter((b) => ownedBannerSet.has(b.id)).length;
  const totalCatalog = GACHA_AVATARS.length + GACHA_BANNERS.length;

  return (
    <div className="space-y-4">
      {/* Points & Spin Chamber */}
      <div className="liquid-glass overflow-hidden rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/45 bg-gradient-to-br from-amber-500/35 to-orange-600/30 text-amber-200">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-white">Gacha Avatar &amp; Banner</p>
              <p className="text-xs text-zinc-300 tabular-nums">
                Koleksi terbuka: <strong className="text-white">{totalOwned}/{totalCatalog}</strong> · 1x Spin ={' '}
                <strong className="text-amber-300">{SPIN_COST} Poin</strong>
              </p>
            </div>
          </div>

          {onOpenPointStore ? (
            <button
              type="button"
              onClick={onOpenPointStore}
              className="rounded-2xl border border-amber-300/45 bg-amber-500/15 px-3.5 py-2 text-right transition-colors hover:bg-amber-500/25 active:scale-95"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/85">
                Poin Kamu · Top Up +
              </p>
              <p className="mt-0.5 font-mono text-lg font-extrabold leading-none text-amber-200 tabular-nums">
                {points.toLocaleString('id-ID')}
              </p>
            </button>
          ) : (
            <div className="rounded-2xl border border-amber-300/40 bg-amber-500/15 px-3.5 py-2 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
                Poin Kamu
              </p>
              <p className="mt-0.5 font-mono text-lg font-extrabold leading-none text-amber-200 tabular-nums">
                {points.toLocaleString('id-ID')}
              </p>
            </div>
          )}
        </div>

        {/* Watch-time Point Progress Bar */}
        <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
          <div className="flex items-center justify-between text-[11px] text-zinc-300 tabular-nums">
            <span>Progres +{POINTS_PER_WATCH_BLOCK} Poin (nonton 5 menit)</span>
            <span className="font-mono font-bold text-amber-300">
              {formatPointTimer(pointWatchSeconds)} / 5:00
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 transition-all duration-500"
              style={{width: `${Math.max(2, pct)}%`}}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-zinc-400">
            Duplikat item otomatis dikembalikan menjadi +{DUPLICATE_REFUND} Poin.
          </p>
        </div>

        {/* Spin Stage / Result Card */}
        {(isSpinning && rouletteItem) && (
          <div
            className={`relative flex items-center gap-4 overflow-hidden rounded-2xl border p-4 transition-all ${
              RARITY_META[rouletteItem.item.rarity].cardBorderClass
            } bg-black/55`}
          >
            <div
              className={`relative h-16 w-16 shrink-0 overflow-hidden ${
                rouletteItem.kind === 'avatar' ? 'rounded-full' : 'aspect-video h-14 w-24 rounded-xl'
              } ${RARITY_META[rouletteItem.item.rarity].avatarRingClass}`}
            >
              {rouletteItem.item.id === OBITO_SHARINGAN_BANNER_ID ? (
                <SharinganObitoArt mode="thumb" />
              ) : (
                <img
                  src={rouletteItem.item.imageSrc}
                  alt={rouletteItem.item.name}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover ${rouletteItem.item.filterClass}`}
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Mengacak hadiah...
              </p>
              <p className="truncate font-display text-base font-extrabold text-white">
                {rouletteItem.item.name}
              </p>
              <span
                className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  RARITY_META[rouletteItem.item.rarity].badgeClass
                }`}
              >
                {RARITY_META[rouletteItem.item.rarity].label} ·{' '}
                {rouletteItem.kind === 'avatar' ? 'Avatar' : 'Banner'}
              </span>
            </div>
          </div>
        )}

        {!isSpinning && revealResult && (() => {
          const isLegendReveal = revealResult.rarity === 'Legend';
          const isLegendAvatar = isLegendReveal && revealResult.kind === 'avatar';
          const isSharinganReveal = revealResult.item.id === OBITO_SHARINGAN_BANNER_ID;
          return (
          <div
            key={`reveal-${revealResult.kind}-${revealResult.item.id}-${revealResult.isDuplicate ? 'dup' : 'new'}`}
            className={`relative overflow-hidden rounded-2xl border p-4 bg-gradient-to-br from-black/75 via-zinc-900/90 to-black/80 ${
              RARITY_META[revealResult.rarity].bannerBorderClass
            } ${isLegendReveal && !isSharinganReveal ? 'legend-gacha-reveal-aura' : ''}`}
          >
            {isLegendReveal && !isSharinganReveal && (
              <>
                <div
                  aria-hidden="true"
                  className="legend-banner-sheen pointer-events-none absolute inset-y-0 left-0 w-[44%]"
                />
                <div
                  aria-hidden="true"
                  className="legend-banner-flash pointer-events-none absolute inset-0"
                />
              </>
            )}
            <div className="relative z-10 flex flex-wrap items-center gap-4">
              {isLegendAvatar ? (
                <div className="legend-char-enter relative flex h-18 w-18 shrink-0 items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="legend-avatar-burst pointer-events-none absolute inset-0 rounded-full"
                  />
                  <div
                    aria-hidden="true"
                    className="legend-avatar-orbit pointer-events-none absolute -inset-1 rounded-full"
                  />
                  <div
                    className={`relative z-10 h-18 w-18 overflow-hidden rounded-full ${
                      RARITY_META[revealResult.rarity].avatarRingClass
                    }`}
                  >
                    <img
                      src={revealResult.item.imageSrc}
                      alt={revealResult.item.name}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover legend-char-idle ${revealResult.item.filterClass}`}
                    />
                  </div>
                </div>
              ) : (
                <div
                  className={`shrink-0 overflow-hidden ${
                    revealResult.kind === 'avatar'
                      ? 'h-18 w-18 rounded-full'
                      : 'aspect-video h-16 w-28 rounded-xl'
                  } ${RARITY_META[revealResult.rarity].avatarRingClass} ${
                    isLegendReveal ? 'legend-banner-enter' : ''
                  }`}
                >
                  {revealResult.item.id === OBITO_SHARINGAN_BANNER_ID ? (
                    <SharinganObitoArt mode="thumb" />
                  ) : (
                    <img
                      src={revealResult.item.imageSrc}
                      alt={revealResult.item.name}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${revealResult.item.filterClass}`}
                    />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      RARITY_META[revealResult.rarity].badgeClass
                    }`}
                  >
                    {RARITY_META[revealResult.rarity].label}
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-300">
                    {revealResult.kind === 'avatar' ? 'Foto Profil' : 'Banner Profil'}
                  </span>
                  {revealResult.isDuplicate && (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      Duplikat +{revealResult.refund} Poin
                    </span>
                  )}
                </div>
                <p className="mt-1 font-display text-lg font-extrabold text-white">
                  {revealResult.item.name}
                </p>
                <p className="text-xs text-zinc-300">{revealResult.item.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={handleEquipRevealed}
                className="liquid-glass-orange min-h-[40px] shrink-0 rounded-full px-4 text-xs font-bold text-white"
              >
                Pasang Sekarang
              </button>
            </div>
          </div>
          );
        })()}

        {/* Drop Rate Strip + Spin Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {RARITY_ORDER.map((tier) => (
              <span
                key={tier}
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${RARITY_META[tier].badgeClass}`}
              >
                {RARITY_META[tier].label} {RARITY_META[tier].weight}%
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning}
            className={`flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-extrabold text-white transition-transform active:scale-95 ${
              canSpin
                ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 shadow-[0_8px_28px_rgba(249,115,22,0.5)] hover:brightness-110'
                : 'liquid-glass-subtle opacity-75'
            }`}
          >
            <Sparkles className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`} />
            {isSpinning ? 'Memutar...' : `Spin Gacha (${SPIN_COST} Poin)`}
          </button>
        </div>

        {spinError && (
          <p className="text-xs font-medium text-amber-300">{spinError}</p>
        )}
      </div>

      {/* Collection Inventory Tabs: Avatar & Banner */}
      <div className="liquid-glass-subtle rounded-3xl p-4 space-y-4">
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setInventoryTab('avatar')}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors ${
              inventoryTab === 'avatar'
                ? 'liquid-glass-orange text-white'
                : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
            }`}
          >
            <UserCircle2 className="h-4 w-4" />
            Avatar ({GACHA_AVATARS.filter((a) => ownedAvatarSet.has(a.id)).length}/{GACHA_AVATARS.length})
          </button>
          <button
            type="button"
            onClick={() => setInventoryTab('banner')}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors ${
              inventoryTab === 'banner'
                ? 'liquid-glass-orange text-white'
                : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            Banner ({GACHA_BANNERS.filter((b) => ownedBannerSet.has(b.id)).length}/{GACHA_BANNERS.length})
          </button>
        </div>

        {inventoryTab === 'avatar' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {GACHA_AVATARS.map((item) => {
              const owned = ownedAvatarSet.has(item.id);
              const equipped = activeAvatarId === item.id;
              const meta = RARITY_META[item.rarity];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!owned}
                  onClick={() => owned && onEquipAvatar(item)}
                  className={`group relative flex flex-col items-center rounded-2xl border p-3 text-center transition-all ${
                    equipped
                      ? `${meta.cardBorderClass} bg-white/[0.1] ring-2 ring-orange-400/70`
                      : owned
                        ? `${meta.cardBorderClass} bg-white/[0.04] hover:bg-white/[0.08]`
                        : 'border-white/10 bg-black/30 opacity-65 cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`absolute right-2 top-2 rounded-full border px-2 py-0.5 text-[9px] font-bold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>

                  <div
                    className={`relative mt-3 h-16 w-16 overflow-hidden rounded-full ${
                      owned ? meta.avatarRingClass : 'ring-2 ring-white/10'
                    }`}
                  >
                    <img
                      src={item.imageSrc}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${item.filterClass} ${
                        owned
                          ? item.rarity === 'Legend'
                            ? 'legend-avatar-float'
                            : ''
                          : 'grayscale brightness-50'
                      }`}
                    />
                    {owned && item.rarity === 'Legend' && (
                      <span
                        aria-hidden="true"
                        className="legend-avatar-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2"
                      />
                    )}
                    {!owned && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                        <Lock className="h-4 w-4 text-zinc-200" />
                      </div>
                    )}
                  </div>

                  <p className="mt-2.5 text-xs font-bold text-white truncate max-w-full">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold">
                    {equipped ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Check className="h-3 w-3" /> Dipakai
                      </span>
                    ) : owned ? (
                      <span className={meta.textClass}>Pasang</span>
                    ) : (
                      <span className="text-zinc-500">Terkunci</span>
                    )}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {GACHA_BANNERS.map((item) => {
              const owned = ownedBannerSet.has(item.id);
              const equipped = !isEpisodeBannerActive && activeBannerId === item.id;
              const meta = RARITY_META[item.rarity];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!owned}
                  onClick={() => owned && onEquipBanner(item)}
                  className={`group relative overflow-hidden rounded-2xl border p-2 text-left transition-all ${
                    equipped
                      ? `${meta.cardBorderClass} bg-white/[0.1] ring-2 ring-orange-400/70`
                      : owned
                        ? `${meta.cardBorderClass} bg-white/[0.04] hover:bg-white/[0.08]`
                        : 'border-white/10 bg-black/30 opacity-65 cursor-not-allowed'
                  }`}
                >
                  <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl bg-zinc-900">
                    {item.id === OBITO_SHARINGAN_BANNER_ID ? (
                      <SharinganObitoArt mode="thumb" paused={!owned} />
                    ) : (
                      <img
                        src={item.imageSrc}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                          item.filterClass
                        } ${owned ? (item.rarity === 'Legend' ? 'legend-banner-kenburns' : '') : 'grayscale brightness-50'}`}
                      />
                    )}
                    {owned &&
                      item.rarity === 'Legend' &&
                      item.id !== OBITO_SHARINGAN_BANNER_ID && (
                        <div
                          aria-hidden="true"
                          className="legend-mini-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2"
                        />
                      )}
                    <span
                      className={`absolute right-2 top-2 rounded-full border px-2 py-0.5 text-[9px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    {!owned && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                        <Lock className="h-5 w-5 text-zinc-200" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 px-1">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{item.name}</p>
                      <p className="truncate text-[10px] text-zinc-400">{item.subtitle}</p>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold">
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Check className="h-3 w-3" /> Dipakai
                        </span>
                      ) : owned ? (
                        <span className={meta.textClass}>Pasang</span>
                      ) : (
                        <span className="text-zinc-500">Terkunci</span>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export type RarityCountMap = Record<RarityTier, number>;
