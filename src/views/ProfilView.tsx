import {useState} from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Coins,
  Crown,
  Edit3,
  Settings,
  Shield,
  Sparkles,
} from 'lucide-react';
import {AnimePoster} from '../components/AnimePoster';
import {GachaPanel} from '../components/GachaPanel';
import {
  LegendRevealOverlay,
  type LegendRevealPayload,
} from '../components/LegendRevealOverlay';
import {
  ProfileBanner,
  type BannerUpdatePayload,
} from '../components/ProfileBanner';
import {
  SettingsOverlay,
  type SettingsSubPage,
} from '../components/SettingsOverlay';
import {VerifiedBadge} from '../components/VerifiedBadge';
import {useAppSettings} from '../hooks/useAppSettings';
import {resolveAvatarFilterClass, resolveAvatarSrc} from '../lib/avatars';
import {
  GACHA_AVATARS,
  POINTS_PER_WATCH_BLOCK,
  RARITY_META,
  SPIN_COST,
  STARTER_AVATAR_ID,
  STARTER_BANNER_ID,
  WATCH_SECONDS_PER_POINT_BLOCK,
  formatPointTimer,
  getAvatarItemById,
  getBannerItemById,
  isValidRarity,
  type GachaAvatarItem,
  type GachaBannerItem,
  type GachaRollResult,
} from '../lib/gacha';
import type {
  ActiveRoute,
  HomeAnimeItem,
  LevelProgress,
  RarityTier,
  SavedAnime,
  UserProfile,
  WatchHistoryItem,
} from '../types/anime';

interface ProfilViewProps {
  profile: UserProfile;
  localAvatarDataUrl: string;
  levelInfo: LevelProgress;
  myCommentCount: number;
  isAuthenticated: boolean;
  isAdmin?: boolean;
  bookmarks: SavedAnime[];
  history: WatchHistoryItem[];
  episodeChoices: HomeAnimeItem[];
  onUpdateName: (name: string) => void;
  onUpdateBanner: (update: BannerUpdatePayload) => void;
  onUpdateAvatar: (update: {
    avatarId?: string;
    avatarUrl?: string;
    avatarRarity?: RarityTier;
    localAvatarDataUrl?: string;
  }) => void;
  onSpinGacha: () => GachaRollResult | null;
  onOpenPremiumModal: () => void;
  onOpenPointStore: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenMinigame: () => void;
}

export function ProfilView({
  profile,
  localAvatarDataUrl,
  levelInfo,
  myCommentCount,
  isAuthenticated,
  isAdmin = false,
  bookmarks,
  history,
  episodeChoices,
  onUpdateName,
  onUpdateBanner,
  onUpdateAvatar,
  onSpinGacha,
  onOpenPremiumModal,
  onOpenPointStore,
  onOpenAuth,
  onSignOut,
  onNavigate,
  onOpenMinigame,
}: ProfilViewProps) {
  const {settings, updateSetting, toggleSetting} = useAppSettings();
  const [activeSubTab, setActiveSubTab] = useState<'gacha' | 'koleksi'>('gacha');
  const [koleksiFilter, setKoleksiFilter] = useState<'favorit' | 'riwayat'>('favorit');
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [revealPayload, setRevealPayload] = useState<LegendRevealPayload | null>(null);
  const [avatarReplayKey, setAvatarReplayKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialPage, setSettingsInitialPage] = useState<SettingsSubPage>('main');

  const openSettingsPage = (page: SettingsSubPage = 'main') => {
    setSettingsInitialPage(page);
    setSettingsOpen(true);
  };

  const ownedAvatars = new Set([STARTER_AVATAR_ID, ...(profile.unlockedAvatars || [])]);
  const ownedBanners = profile.unlockedBanners || [STARTER_BANNER_ID];
  const points = Math.max(0, Math.floor(profile.points || 0));
  const pointWatchSeconds = Math.max(0, Math.floor(profile.pointWatchSeconds || 0));
  const pointPct = Math.min(
    100,
    Math.round((pointWatchSeconds / WATCH_SECONDS_PER_POINT_BLOCK) * 100),
  );
  const totalMinutes = Math.floor(profile.watchSeconds / 60);

  const activeAvatarItem = getAvatarItemById(profile.avatarId);
  const isCustomAvatar = Boolean(localAvatarDataUrl || profile.avatarUrl);
  const avatarRarity: RarityTier = !isCustomAvatar && activeAvatarItem
    ? activeAvatarItem.rarity
    : isValidRarity(profile.avatarRarity)
      ? profile.avatarRarity
      : 'Normal';
  const avatarRarityMeta = RARITY_META[avatarRarity];
  const avatarFilterClass = !isCustomAvatar ? resolveAvatarFilterClass(profile.avatarId) : '';

  const activeBannerItem = getBannerItemById(profile.bannerId);
  const isEpisodeBannerActive = Boolean(profile.isPremium && profile.bannerEpisodeSlug);
  const activeBannerRarity: RarityTier = isEpisodeBannerActive
    ? profile.bannerRarity || 'Legend'
    : activeBannerItem.rarity || profile.bannerRarity || 'Normal';

  const avatarSrc = !avatarBroken
    ? resolveAvatarSrc({
        avatarId: profile.avatarId,
        avatarUrl: profile.avatarUrl,
        localAvatarDataUrl,
      })
    : undefined;

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (nameInput.trim()) onUpdateName(nameInput);
    setEditing(false);
  };

  const triggerLegendAvatarReveal = (item: GachaAvatarItem) => {
    setAvatarReplayKey((k) => k + 1);
    setRevealPayload({
      kind: 'avatar',
      id: item.id,
      name: item.name,
      subtitle: item.subtitle,
      imageSrc: item.imageSrc,
      filterClass: item.filterClass,
    });
  };

  const triggerLegendBannerReveal = (item: GachaBannerItem) => {
    setRevealPayload({
      kind: 'banner',
      id: item.id,
      name: item.name,
      subtitle: item.subtitle,
      imageSrc: item.imageSrc,
      filterClass: item.filterClass,
    });
  };

  const handleEquipGachaAvatar = (item: GachaAvatarItem) => {
    setAvatarBroken(false);
    onUpdateAvatar({
      avatarId: item.id,
      avatarRarity: item.rarity,
      avatarUrl: '',
      localAvatarDataUrl: '',
    });
    if (item.rarity === 'Legend') {
      triggerLegendAvatarReveal(item);
    }
  };

  const handleEquipGachaBanner = (item: GachaBannerItem) => {
    onUpdateBanner({
      bannerId: item.id,
      bannerRarity: item.rarity,
      customBannerUrl: undefined,
      bannerEpisodeSlug: undefined,
      bannerEpisodeTitle: undefined,
      bannerPoster: undefined,
    });
    if (item.rarity === 'Legend') {
      triggerLegendBannerReveal(item);
    }
  };

  const handleEquipPresetAvatarById = (itemId: string) => {
    const found = GACHA_AVATARS.find((a) => a.id === itemId);
    if (found) handleEquipGachaAvatar(found);
  };

  const showLegendAvatarFx = avatarRarity === 'Legend' && settings.legendEffects;

  return (
    <div className="space-y-4 pb-28 pt-3">
      {/* Banner Header with Top-Right Rarity Pill & Settings Gear Button */}
      <ProfileBanner
        bannerId={profile.bannerId}
        bannerRarity={profile.bannerRarity}
        customBannerUrl={profile.customBannerUrl}
        bannerEpisodeSlug={profile.bannerEpisodeSlug}
        bannerEpisodeTitle={profile.bannerEpisodeTitle}
        bannerPoster={profile.bannerPoster}
        isPremium={profile.isPremium}
        animationEnabled={settings.bannerAnimation}
        legendEffectsEnabled={settings.legendEffects}
        soundEnabledPref={settings.soundEffects}
        rightTopSlot={
          <button
            type="button"
            onClick={() => openSettingsPage('main')}
            aria-label="Pengaturan"
            className="liquid-glass-pill group flex h-8 w-8 items-center justify-center rounded-full text-zinc-100 transition-transform duration-200 hover:bg-white/[0.18] active:scale-90"
          >
            <Settings className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
          </button>
        }
        onReplayLegend={() => {
          if (isEpisodeBannerActive && profile.bannerPoster) {
            setRevealPayload({
              kind: 'banner',
              id: profile.bannerEpisodeSlug || activeBannerItem.id,
              name: profile.bannerEpisodeTitle || 'Banner Episode',
              subtitle: 'Klip Episode Anime Legendaris',
              imageSrc: profile.bannerPoster,
            });
          } else {
            triggerLegendBannerReveal(activeBannerItem);
          }
        }}
      />

      {/* Overlapping Circular Avatar with Rarity Frame + Centered Identity */}
      <div className="-mt-14 relative z-10 flex flex-col items-center text-center">
        <div
          key={
            showLegendAvatarFx
              ? `legend-av-${profile.avatarId || ''}-${avatarSrc || ''}-${avatarReplayKey}`
              : 'std-av'
          }
          className={`relative flex items-center justify-center ${
            showLegendAvatarFx ? 'legend-char-enter' : ''
          }`}
        >
          {showLegendAvatarFx && (
            <>
              <span
                aria-hidden="true"
                className="legend-avatar-burst pointer-events-none absolute -inset-2 rounded-full"
              />
              <span
                aria-hidden="true"
                className="legend-shockwave-loop pointer-events-none absolute -inset-1 rounded-full"
              />
              <span
                aria-hidden="true"
                className="legend-shockwave-loop pointer-events-none absolute -inset-1 rounded-full"
                style={{animationDelay: '1.3s'}}
              />
              <span
                aria-hidden="true"
                className="legend-avatar-orbit-outer pointer-events-none absolute -inset-[13px] rounded-full border-2 border-dashed border-amber-300/85"
              />
              <span
                aria-hidden="true"
                className="legend-avatar-orbit pointer-events-none absolute -inset-[7px] rounded-full shadow-[0_0_24px_rgba(251,191,36,0.75)]"
              />
              <span
                aria-hidden="true"
                className="legend-spark pointer-events-none absolute -left-3.5 top-4 h-2.5 w-2.5 rounded-full"
                style={{animationDelay: '0s'}}
              />
              <span
                aria-hidden="true"
                className="legend-spark pointer-events-none absolute -right-3.5 top-6 h-3 w-3 rounded-full"
                style={{animationDelay: '0.45s'}}
              />
              <span
                aria-hidden="true"
                className="legend-spark pointer-events-none absolute left-2 -top-3 h-2 w-2 rounded-full"
                style={{animationDelay: '0.9s'}}
              />
              <span
                aria-hidden="true"
                className="legend-spark pointer-events-none absolute right-2 -top-2.5 h-2.5 w-2.5 rounded-full"
                style={{animationDelay: '1.35s'}}
              />
              <span
                aria-hidden="true"
                className="legend-spark pointer-events-none absolute -left-2 bottom-4 h-2 w-2 rounded-full"
                style={{animationDelay: '1.7s'}}
              />
              <span
                aria-hidden="true"
                className="legend-spark pointer-events-none absolute -right-2 bottom-3 h-2 w-2 rounded-full"
                style={{animationDelay: '0.25s'}}
              />
            </>
          )}

          <button
            type="button"
            onClick={() => {
              if (avatarRarity === 'Legend' && activeAvatarItem) {
                triggerLegendAvatarReveal(activeAvatarItem);
              } else {
                openSettingsPage('avatar');
              }
            }}
            aria-label={
              avatarRarity === 'Legend'
                ? 'Putar Animasi Karakter Legend'
                : 'Ganti Foto Profil di Pengaturan'
            }
            className={`relative z-10 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full font-display text-3xl font-extrabold text-white transition-transform hover:scale-105 active:scale-95 ${
              avatarRarity === 'Legend'
                ? 'border-2 border-amber-200'
                : 'border-4 border-[#07070B]'
            } ${avatarRarityMeta.avatarRingClass} ${
              profile.isPremium
                ? 'bg-gradient-to-br from-sky-400 via-purple-500 to-pink-500'
                : 'bg-gradient-to-br from-orange-400 to-orange-600'
            }`}
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={profile.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className={`h-full w-full object-cover ${avatarFilterClass} ${
                  showLegendAvatarFx ? 'legend-avatar-float' : ''
                }`}
              />
            ) : (
              profile.name.trim().charAt(0).toUpperCase() || 'A'
            )}
            {showLegendAvatarFx && (
              <span
                aria-hidden="true"
                className="legend-avatar-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2"
              />
            )}
          </button>

          {/* Compact Rarity Tag beneath avatar */}
          <span
            className={`absolute -bottom-2.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[9px] font-extrabold ${avatarRarityMeta.badgeClass}`}
          >
            {avatarRarity === 'Legend' ? '✦ ' : ''}
            {avatarRarityMeta.label}
          </span>

          <button
            type="button"
            onClick={() => openSettingsPage('avatar')}
            aria-label="Ubah Foto Profil di Pengaturan"
            className="liquid-glass-pill absolute bottom-0 -right-1 z-20 flex h-7 w-7 items-center justify-center rounded-full text-white"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Name + Verified Badge + #ID */}
        {editing ? (
          <form onSubmit={saveName} className="mt-6 flex items-center gap-2">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="liquid-glass-subtle rounded-xl px-3 py-1.5 text-center text-sm font-semibold text-white focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              aria-label="Simpan Nama"
              className="liquid-glass-orange flex h-9 w-9 items-center justify-center rounded-xl text-white"
            >
              <Check className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
            <h1
              className={`font-display text-xl sm:text-2xl font-extrabold tracking-tight ${
                profile.isPremium ? 'galaxy-name-text' : 'text-white'
              }`}
            >
              {profile.name}
            </h1>
            {profile.isPremium && <VerifiedBadge size="lg" />}
            <span className="font-mono text-xs font-bold text-zinc-400">
              #{profile.memberId}
            </span>
            <button
              type="button"
              onClick={() => {
                setNameInput(profile.name);
                setEditing(true);
              }}
              aria-label="Ubah Nama Profil"
              className="liquid-glass-subtle flex h-6 w-6 items-center justify-center rounded-full text-zinc-300 hover:text-white"
            >
              <Edit3 className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Glowing Level & Rank Badge */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-extrabold shadow-md ${levelInfo.rankTier.badgeClass}`}
          >
            <Shield className="h-3.5 w-3.5" />
            Lvl {levelInfo.level} · {levelInfo.rank}
          </span>
          {profile.username && (
            <span className="font-mono text-[11px] text-zinc-400">@{profile.username}</span>
          )}
        </div>

        {/* Quick Action Buttons */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {(avatarRarity === 'Legend' || activeBannerRarity === 'Legend') && (
            <button
              type="button"
              onClick={() => {
                if (avatarRarity === 'Legend' && activeAvatarItem) {
                  triggerLegendAvatarReveal(activeAvatarItem);
                } else {
                  triggerLegendBannerReveal(activeBannerItem);
                }
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-300/65 bg-gradient-to-r from-amber-500/30 via-orange-500/25 to-rose-500/25 px-3.5 text-xs font-extrabold text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.35)] transition-transform active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Animasi Legend
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPointStore}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-500/20 px-3.5 text-xs font-extrabold text-amber-100 transition-colors hover:bg-amber-500/30 active:scale-95"
          >
            <Coins className="h-3.5 w-3.5 text-amber-300" />
            {points.toLocaleString('id-ID')} Poin +
          </button>

          <button
            type="button"
            onClick={onOpenPremiumModal}
            className={
              profile.isPremium
                ? 'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-300/45 bg-amber-400/20 px-4 text-xs font-bold text-amber-100'
                : 'inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-amber-400 px-4 text-xs font-extrabold text-zinc-950 transition-colors hover:bg-amber-300'
            }
          >
            <Crown className="h-3.5 w-3.5" />
            {profile.isPremium ? 'VIP Aktif' : 'Premium · Rp 5rb/mgg'}
          </button>
        </div>
      </div>

      {/* 4-Column Stats Row */}
      <div className="liquid-glass-subtle grid grid-cols-4 gap-2 rounded-2xl px-2 py-3.5 text-center tabular-nums">
        <div>
          <div className="font-display text-lg font-extrabold text-white">{myCommentCount}</div>
          <div className="text-[11px] text-zinc-400">komentar</div>
        </div>
        <div>
          <div className="font-display text-lg font-extrabold text-white">{bookmarks.length}</div>
          <div className="text-[11px] text-zinc-400">favorit</div>
        </div>
        <div>
          <div className="font-display text-lg font-extrabold text-white">{history.length}</div>
          <div className="text-[11px] text-zinc-400">riwayat</div>
        </div>
        <div>
          <div className="font-display text-lg font-extrabold text-white">{totalMinutes}</div>
          <div className="text-[11px] text-zinc-400">menit</div>
        </div>
      </div>

      {/* Poin & Quick Spin CTA Strip */}
      <div className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
        <div className="min-w-[190px] flex-1">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-200">
              <Coins className="h-4 w-4" />
              {points} Poin Gacha
            </span>
            <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
              {formatPointTimer(pointWatchSeconds)} / 5:00 (+{POINTS_PER_WATCH_BLOCK})
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 transition-all duration-500"
              style={{width: `${Math.max(2, pointPct)}%`}}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveSubTab('gacha')}
          className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-4 text-xs font-extrabold text-white shadow-[0_6px_20px_rgba(249,115,22,0.45)] transition-transform active:scale-95"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Spin ({SPIN_COST})
        </button>
      </div>

      {/* Clean 2-Tab Underlined Sub-Tabs: Gacha & Favorit */}
      <div className="flex items-center border-b border-white/[0.1]">
        {[
          {id: 'gacha' as const, label: 'Gacha', Icon: Sparkles},
          {id: 'koleksi' as const, label: 'Favorit', Icon: Bookmark},
        ].map(({id, label, Icon}) => {
          const active = activeSubTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveSubTab(id)}
              className={`relative flex flex-1 items-center justify-center gap-1.5 py-3 text-xs sm:text-sm font-bold transition-colors ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
              {active && (
                <span className="absolute bottom-0 left-1/4 right-1/4 h-0.5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Gacha & Inventory */}
      {activeSubTab === 'gacha' && (
        <GachaPanel
          points={points}
          pointWatchSeconds={pointWatchSeconds}
          unlockedAvatars={profile.unlockedAvatars || [STARTER_AVATAR_ID]}
          unlockedBanners={ownedBanners}
          activeAvatarId={profile.avatarId}
          activeBannerId={profile.bannerId}
          isEpisodeBannerActive={isEpisodeBannerActive}
          onSpin={onSpinGacha}
          onEquipAvatar={handleEquipGachaAvatar}
          onEquipBanner={handleEquipGachaBanner}
          onOpenPointStore={onOpenPointStore}
          onTriggerReveal={setRevealPayload}
        />
      )}

      {/* Tab 2: Favorit & Riwayat */}
      {activeSubTab === 'koleksi' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setKoleksiFilter('favorit')}
              className={`min-h-[36px] rounded-full px-4 text-xs font-bold ${
                koleksiFilter === 'favorit'
                  ? 'liquid-glass-orange text-white'
                  : 'liquid-glass-subtle text-zinc-300'
              }`}
            >
              Favorit ({bookmarks.length})
            </button>
            <button
              type="button"
              onClick={() => setKoleksiFilter('riwayat')}
              className={`min-h-[36px] rounded-full px-4 text-xs font-bold ${
                koleksiFilter === 'riwayat'
                  ? 'liquid-glass-orange text-white'
                  : 'liquid-glass-subtle text-zinc-300'
              }`}
            >
              Riwayat ({history.length})
            </button>
          </div>

          {koleksiFilter === 'favorit' ? (
            bookmarks.length === 0 ? (
              <p className="liquid-glass-subtle rounded-2xl py-8 text-center text-xs text-zinc-400">
                Belum ada anime favorit. Simpan anime saat menjelajahi katalog.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {bookmarks.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() =>
                      onNavigate({
                        name: 'detail',
                        slug: item.slug,
                        hintPoster: item.poster,
                        hintTitle: item.title,
                      })
                    }
                    className="group text-left"
                  >
                    <div className="aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
                      <AnimePoster
                        src={item.poster}
                        alt={item.title}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11px] font-semibold text-zinc-200 group-hover:text-orange-400">
                      {item.title}
                    </p>
                  </button>
                ))}
              </div>
            )
          ) : history.length === 0 ? (
            <p className="liquid-glass-subtle rounded-2xl py-8 text-center text-xs text-zinc-400">
              Belum ada riwayat tontonan. Tonton anime 5 menit untuk mendapat +50 Poin!
            </p>
          ) : (
            <div className="space-y-2">
              {history.slice(0, 20).map((item) => (
                <button
                  key={item.episodeSlug}
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'watch',
                      episodeSlug: item.episodeSlug,
                      animeSlug: item.animeSlug,
                      hintPoster: item.poster,
                    })
                  }
                  className="liquid-glass-subtle flex w-full items-center gap-3 rounded-2xl p-2.5 text-left hover:border-orange-400/40"
                >
                  <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                    <AnimePoster src={item.poster} alt={item.animeTitle} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-white">{item.animeTitle}</p>
                    <p className="truncate text-[11px] text-orange-300">
                      Episode {item.episodeNumber}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Full-screen Settings Screen opened from top-right gear button */}
      <SettingsOverlay
        open={settingsOpen}
        initialPage={settingsInitialPage}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        localAvatarDataUrl={localAvatarDataUrl}
        levelInfo={levelInfo}
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        episodeChoices={episodeChoices}
        ownedAvatars={ownedAvatars}
        ownedBanners={ownedBanners}
        settings={settings}
        onToggleSetting={toggleSetting}
        onUpdateSetting={updateSetting}
        onUpdateName={onUpdateName}
        onUpdateBanner={onUpdateBanner}
        onUpdateAvatar={(update) => {
          setAvatarBroken(false);
          onUpdateAvatar(update);
        }}
        onOpenPremiumModal={onOpenPremiumModal}
        onOpenAuth={onOpenAuth}
        onSignOut={onSignOut}
        onOpenGachaTab={() => setActiveSubTab('gacha')}
        onNavigate={onNavigate}
        onOpenMinigame={onOpenMinigame}
        onEquipPresetAvatar={handleEquipPresetAvatarById}
      />

      {/* Full-screen anime summoning cut-in overlay for Legend avatars & banners */}
      <LegendRevealOverlay payload={revealPayload} onClose={() => setRevealPayload(null)} />
    </div>
  );
}
