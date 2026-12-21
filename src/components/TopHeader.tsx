import {Bell, BookOpen, LogIn, Search, Tv} from 'lucide-react';
import {VerifiedBadge} from './VerifiedBadge';
import {resolveAvatarFilterClass, resolveAvatarSrc} from '../lib/avatars';
import {RARITY_META, getAvatarItemById, isValidRarity} from '../lib/gacha';
import type {ActiveRoute, LevelProgress, PrimaryTab, RarityTier, UserProfile} from '../types/anime';
import type {ContentMode} from '../types/manga';

interface TopHeaderProps {
  profile: UserProfile;
  localAvatarDataUrl?: string;
  levelInfo: LevelProgress;
  isAuthenticated: boolean;
  currentTab?: PrimaryTab;
  unreadCount: number;
  contentMode: ContentMode;
  onChangeMode: (mode: ContentMode) => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
}

export function TopHeader({
  profile,
  localAvatarDataUrl,
  levelInfo,
  isAuthenticated,
  currentTab,
  unreadCount,
  contentMode,
  onChangeMode,
  onNavigate,
  onOpenNotifications,
  onOpenAuth,
}: TopHeaderProps) {
  const isManga = contentMode === 'manga';
  const accentText = isManga ? 'text-sky-400' : 'text-orange-400';
  const accentActive = isManga ? 'text-sky-400 font-semibold' : 'text-orange-400 font-semibold';

  const initial = profile.name.trim().charAt(0).toUpperCase() || 'K';
  const avatarSrc = resolveAvatarSrc({
    avatarId: profile.avatarId,
    avatarUrl: profile.avatarUrl,
    localAvatarDataUrl,
  });
  const isCustomAvatar = Boolean(localAvatarDataUrl || profile.avatarUrl);
  const avatarFilterClass = !isCustomAvatar ? resolveAvatarFilterClass(profile.avatarId) : '';
  const avatarRarity: RarityTier = isValidRarity(profile.avatarRarity)
    ? profile.avatarRarity
    : getAvatarItemById(profile.avatarId)?.rarity || 'Normal';
  const avatarRingClass = RARITY_META[avatarRarity].avatarRingClass;

  return (
    <header
      className="sticky top-0 z-30 border-b border-white/[0.14] bg-[#0B0B10]/[0.97] shadow-[inset_0_-1px_0_rgba(255,255,255,0.08)]"
      style={{paddingTop: 'env(safe-area-inset-top, 0px)'}}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
        {/* Zone 1: Brand */}
        <button
          type="button"
          onClick={() => onNavigate({name: 'tabs', tab: 'beranda'})}
          className="flex min-h-[44px] items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-xl"
        >
          <span
            className={`flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-xs font-bold text-white ${avatarRingClass} ${
              profile.isPremium
                ? 'bg-gradient-to-br from-sky-400 via-purple-500 to-pink-500'
                : isManga
                  ? 'bg-gradient-to-br from-sky-400 to-blue-600'
                  : 'bg-gradient-to-br from-orange-400 to-orange-600'
            }`}
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${avatarFilterClass}`}
              />
            ) : (
              initial
            )}
          </span>
          <span className="font-display text-[15px] sm:text-base font-bold tracking-tight text-white">
            KuraStream
          </span>
          {isManga && (
            <span className="hidden sm:inline-flex items-center rounded-md border border-sky-400/40 bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-sky-300">
              MANGA
            </span>
          )}
          {profile.isPremium && <VerifiedBadge size="sm" />}
        </button>

        {/* Zone 2: Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'beranda'})}
            className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentTab === 'beranda' ? accentActive : ''
            }`}
          >
            {isManga ? 'Beranda Manga' : 'Beranda'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'katalog'})}
            className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentTab === 'katalog' ? accentActive : ''
            }`}
          >
            {isManga ? 'Katalog Manga' : 'Katalog Anime'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'chat'})}
            className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentTab === 'chat' ? accentActive : ''
            }`}
          >
            Chat Global
          </button>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'koleksi'})}
            className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentTab === 'koleksi' ? accentActive : ''
            }`}
          >
            Koleksi
          </button>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'profil'})}
            className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-white ${
              currentTab === 'profil' ? accentActive : ''
            }`}
          >
            <span>
              {levelInfo.rank} (Lv.{levelInfo.level})
            </span>
            {profile.isPremium && <VerifiedBadge size="sm" />}
          </button>
        </nav>

        {/* Zone 3: Search, Auth, Anime/Manga Switcher (right next to Bell!), Bell */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({name: isManga ? 'manga-search' : 'search'})}
            aria-label={isManga ? 'Cari Manga' : 'Cari Anime'}
            className="liquid-glass-subtle hidden lg:flex h-10 items-center gap-2 rounded-full px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.14] whitespace-nowrap shrink-0"
          >
            <Search className={`h-3.5 w-3.5 ${accentText}`} />
            <span>{isManga ? 'Cari Manga' : 'Cari Anime'}</span>
          </button>

          {!isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="liquid-glass-orange hidden sm:flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-white whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate({name: 'tabs', tab: 'profil'})}
              className="liquid-glass-subtle hidden xl:flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-zinc-100 whitespace-nowrap shrink-0"
            >
              <span className={profile.isPremium ? 'galaxy-name-text font-bold' : 'font-semibold text-white'}>
                {profile.name}
              </span>
              {profile.isPremium && <VerifiedBadge size="sm" />}
              <span className="font-mono text-zinc-400">#{profile.memberId}</span>
            </button>
          )}

          {/* Mode Switcher: Anime <-> Manga (placed right beside the Bell icon) */}
          <div
            role="group"
            aria-label="Ganti mode Anime atau Manga"
            className="liquid-glass-subtle inline-flex items-center rounded-full p-0.5 border border-white/15 shrink-0"
          >
            <button
              type="button"
              onClick={() => onChangeMode('anime')}
              aria-pressed={!isManga}
              aria-label="Mode Anime"
              className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                !isManga
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Anime</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('manga')}
              aria-pressed={isManga}
              aria-label="Mode Manga"
              className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                isManga
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Manga</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifikasi Rilis Terbaru"
            className="liquid-glass-subtle relative flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/[0.14] shrink-0"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span
                className={`absolute right-2 top-2 flex h-2 w-2 rounded-full ${
                  isManga ? 'bg-sky-400' : 'bg-orange-500'
                }`}
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
