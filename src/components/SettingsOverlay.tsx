import {useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Crown,
  Edit3,
  Film,
  Gamepad2,
  Image as ImageIcon,
  Info,
  Languages,
  ListFilter,
  Lock,
  LogIn,
  LogOut,
  MonitorPlay,
  Palette,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  UserCog,
  Volume2,
} from 'lucide-react';
import {RANK_TIERS, formatWatchDuration} from '../hooks/useAppStore';
import {
  clearNonEssentialCache,
  formatCacheSize,
  getLocalCacheBytes,
  type AppSettings,
  type LanguagePref,
  type VideoQualityPref,
} from '../hooks/useAppSettings';
import {
  GACHA_AVATARS,
  RARITY_META,
  getBannerItemById,
} from '../lib/gacha';
import {DANA_NUMBER, formatShortDate} from '../lib/paymentConfig';
import type {
  ActiveRoute,
  HomeAnimeItem,
  LevelProgress,
  RarityTier,
  UserProfile,
} from '../types/anime';
import {AdminPaymentPanel} from './AdminPaymentPanel';
import {AnimatedSwitch} from './AnimatedSwitch';
import {PWAInstallButton} from './PWAInstallButton';
import {BannerSettingsPanel, type BannerUpdatePayload} from './ProfileBanner';
import {VerifiedBadge} from './VerifiedBadge';

export type SettingsSubPage =
  | 'main'
  | 'display'
  | 'banner'
  | 'avatar'
  | 'name'
  | 'language'
  | 'notifications'
  | 'player'
  | 'storage'
  | 'about'
  | 'account'
  | 'rank'
  | 'admin';

interface SettingsOverlayProps {
  open: boolean;
  initialPage?: SettingsSubPage;
  onClose: () => void;
  profile: UserProfile;
  localAvatarDataUrl: string;
  levelInfo: LevelProgress;
  isAuthenticated: boolean;
  isAdmin: boolean;
  episodeChoices: HomeAnimeItem[];
  ownedAvatars: Set<string>;
  ownedBanners: string[];
  settings: AppSettings;
  onToggleSetting: (
    key:
      | 'bannerAnimation'
      | 'legendEffects'
      | 'soundEffects'
      | 'releaseNotifications'
      | 'autoPlayNext',
  ) => void;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onUpdateName: (name: string) => void;
  onUpdateBanner: (update: BannerUpdatePayload) => void;
  onUpdateAvatar: (update: {
    avatarId?: string;
    avatarUrl?: string;
    avatarRarity?: RarityTier;
    localAvatarDataUrl?: string;
  }) => void;
  onOpenPremiumModal: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenGachaTab: () => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenMinigame: () => void;
  onEquipPresetAvatar: (itemId: string) => void;
}

const PAGE_TITLES: Record<SettingsSubPage, string> = {
  main: 'Pengaturan',
  display: 'Pengaturan Tampilan',
  banner: 'Ganti Banner Profil',
  avatar: 'Ganti Foto Profil',
  name: 'Ubah Nama Profil',
  language: 'Bahasa',
  notifications: 'Atur Notifikasi',
  player: 'Pengaturan Pemutar',
  storage: 'Penyimpanan & Aplikasi',
  about: 'Tentang KuraStream',
  account: 'Kelola Akun',
  rank: 'Rank & Level',
  admin: 'Panel Admin',
};

const QUALITY_OPTIONS: Array<{value: VideoQualityPref; label: string; desc: string}> = [
  {value: 'auto', label: 'Otomatis', desc: 'Sesuaikan kualitas dengan koneksi internet'},
  {value: '1080p', label: '1080p Full HD', desc: 'Gambar paling tajam (butuh kuota lebih besar)'},
  {value: '720p', label: '720p HD', desc: 'Seimbang antara tajam dan hemat kuota'},
  {value: '480p', label: '480p SD', desc: 'Hemat kuota & cepat di jaringan lambat'},
];

const LANGUAGE_OPTIONS: Array<{value: LanguagePref; label: string; desc: string}> = [
  {value: 'id', label: 'Bahasa Indonesia', desc: 'Antarmuka utama Bahasa Indonesia'},
  {value: 'en', label: 'English', desc: 'Label preferensi Bahasa Inggris'},
];

interface SettingsRowProps {
  icon: ReactNode;
  iconBgClass: string;
  title: string;
  subtitle?: string;
  onClick?: () => void;
  right?: ReactNode;
  showChevron?: boolean;
}

function SettingsRow({
  icon,
  iconBgClass,
  title,
  subtitle,
  onClick,
  right,
  showChevron = true,
}: SettingsRowProps) {
  const inner = (
    <>
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBgClass}`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px] font-semibold text-zinc-100">{title}</span>
        {subtitle && (
          <span className="mt-0.5 block truncate text-[12px] text-zinc-400">{subtitle}</span>
        )}
      </span>
      {right ? (
        <span className="shrink-0">{right}</span>
      ) : (
        showChevron && <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-500" />
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[58px] w-full items-center gap-3.5 px-4 py-3 transition-colors hover:bg-white/[0.04] active:bg-white/[0.07]"
      >
        {inner}
      </button>
    );
  }

  return (
    <div className="flex min-h-[58px] w-full items-center gap-3.5 px-4 py-3">{inner}</div>
  );
}

function SettingsGroup({label, children}: {label: string; children: ReactNode}) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">
        {label}
      </h2>
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14141B]">
        {children}
      </div>
    </section>
  );
}

export function SettingsOverlay({
  open,
  initialPage = 'main',
  onClose,
  profile,
  localAvatarDataUrl,
  levelInfo,
  isAuthenticated,
  isAdmin,
  episodeChoices,
  ownedAvatars,
  ownedBanners,
  settings,
  onToggleSetting,
  onUpdateSetting,
  onUpdateName,
  onUpdateBanner,
  onUpdateAvatar,
  onOpenPremiumModal,
  onOpenAuth,
  onSignOut,
  onOpenGachaTab,
  onNavigate,
  onOpenMinigame,
  onEquipPresetAvatar,
}: SettingsOverlayProps) {
  const [pageStack, setPageStack] = useState<SettingsSubPage[]>([initialPage]);
  const [nameInput, setNameInput] = useState(profile.name);
  const [nameSaved, setNameSaved] = useState(false);
  const [avatarUrlInput, setAvatarUrlInput] = useState(profile.avatarUrl || '');
  const [cacheBytes, setCacheBytes] = useState(0);
  const [cacheCleared, setCacheCleared] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const currentPage = pageStack[pageStack.length - 1];

  useEffect(() => {
    if (open) {
      setPageStack([initialPage]);
      setNameInput(profile.name);
      setAvatarUrlInput(profile.avatarUrl || '');
      setNameSaved(false);
      setCacheCleared(false);
      setCacheBytes(getLocalCacheBytes());
    }
  }, [open, initialPage, profile.name, profile.avatarUrl]);

  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({top: 0});
  }, [currentPage]);

  if (!open) return null;

  const pushPage = (next: SettingsSubPage) => {
    setPageStack((prev) => [...prev, next]);
  };

  const handleBack = () => {
    if (pageStack.length > 1) {
      setPageStack((prev) => prev.slice(0, -1));
    } else {
      onClose();
    }
  };

  const activeBannerItem = getBannerItemById(profile.bannerId);
  const bannerSubtitle =
    profile.isPremium && profile.bannerEpisodeSlug
      ? profile.bannerEpisodeTitle || 'Banner Episode Anime'
      : activeBannerItem.name;

  const saveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    onUpdateName(nameInput.trim());
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 2000);
  };

  const handleAvatarUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = avatarUrlInput.trim();
    if (cleaned && !/^https?:\/\//i.test(cleaned)) return;
    onUpdateAvatar({
      avatarId: '',
      avatarUrl: cleaned,
      avatarRarity: 'Normal',
      localAvatarDataUrl: '',
    });
    handleBack();
  };

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        onUpdateAvatar({
          avatarId: '',
          avatarUrl: '',
          avatarRarity: 'Normal',
          localAvatarDataUrl: dataUrl,
        });
        handleBack();
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleClearCache = () => {
    const remaining = clearNonEssentialCache();
    setCacheBytes(remaining);
    setCacheCleared(true);
    window.setTimeout(() => setCacheCleared(false), 2200);
  };

  const shortcuts: Array<{label: string; Icon: typeof Bookmark; onClick: () => void}> = [
    {
      label: 'Koleksi',
      Icon: Bookmark,
      onClick: () => {
        onClose();
        onNavigate({name: 'tabs', tab: 'koleksi'});
      },
    },
    {
      label: 'Riwayat',
      Icon: Clock,
      onClick: () => {
        onClose();
        onNavigate({name: 'tabs', tab: 'koleksi'});
      },
    },
    {
      label: 'Katalog A-Z',
      Icon: Film,
      onClick: () => {
        onClose();
        onNavigate({name: 'tabs', tab: 'katalog'});
      },
    },
    {
      label: 'Genre Action',
      Icon: ListFilter,
      onClick: () => {
        onClose();
        onNavigate({name: 'catalog', initialGenre: 'Action'});
      },
    },
    {
      label: 'Genre Isekai',
      Icon: Sparkles,
      onClick: () => {
        onClose();
        onNavigate({name: 'catalog', initialGenre: 'Isekai'});
      },
    },
    {
      label: 'Pencarian',
      Icon: Search,
      onClick: () => {
        onClose();
        onNavigate({name: 'search'});
      },
    },
    {
      label: 'Jadwal',
      Icon: Calendar,
      onClick: () => {
        onClose();
        onNavigate({name: 'tabs', tab: 'beranda'});
      },
    },
    {
      label: 'Minigame',
      Icon: Gamepad2,
      onClick: () => {
        onClose();
        onOpenMinigame();
      },
    },
  ];

  const qualityLabel =
    QUALITY_OPTIONS.find((q) => q.value === settings.defaultQuality)?.label || 'Otomatis';
  const languageLabel = settings.language === 'en' ? 'English' : 'Bahasa Indonesia';

  return createPortal(
    <div
      className="settings-overlay-enter fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-[#0B0B10] text-zinc-100"
      role="dialog"
      aria-modal="true"
      aria-label={PAGE_TITLES[currentPage]}
    >
      {/* Sticky top header matching native dark settings screen */}
      <header
        className="relative z-20 flex min-h-14 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#0B0B10]/95 px-3 sm:px-6"
        style={{paddingTop: 'env(safe-area-inset-top, 0px)'}}
      >
        <button
          type="button"
          onClick={handleBack}
          aria-label="Kembali"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-100 transition-colors hover:bg-white/[0.08] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-display text-[17px] font-bold tracking-tight text-white">
          {PAGE_TITLES[currentPage]}
        </h1>
      </header>

      {/* Scrollable content body */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]"
      >
        <div className="mx-auto w-full max-w-2xl px-4 py-5 pb-28">
          <div key={currentPage} className="settings-subpage-enter space-y-6">
          {currentPage === 'main' && (
            <>
              <SettingsGroup label="TAMPILAN">
                <SettingsRow
                  icon={<Palette className="h-4.5 w-4.5 text-indigo-300" />}
                  iconBgClass="bg-indigo-500/20"
                  title="Pengaturan Tampilan"
                  subtitle={`Banner: ${bannerSubtitle} · Animasi ${settings.bannerAnimation ? 'Aktif' : 'Mati'}`}
                  onClick={() => pushPage('display')}
                />
                <SettingsRow
                  icon={<ImageIcon className="h-4.5 w-4.5 text-violet-300" />}
                  iconBgClass="bg-violet-500/20"
                  title="Ganti Banner Profil"
                  subtitle={bannerSubtitle}
                  onClick={() => pushPage('banner')}
                />
                <SettingsRow
                  icon={<Camera className="h-4.5 w-4.5 text-sky-300" />}
                  iconBgClass="bg-sky-500/20"
                  title="Ganti Foto Profil"
                  subtitle="Pilih dari gacha, galeri, atau link HTTPS"
                  onClick={() => pushPage('avatar')}
                />
                <SettingsRow
                  icon={<Languages className="h-4.5 w-4.5 text-emerald-300" />}
                  iconBgClass="bg-emerald-500/20"
                  title="Bahasa"
                  subtitle={languageLabel}
                  onClick={() => pushPage('language')}
                />
              </SettingsGroup>

              <SettingsGroup label="NOTIFIKASI">
                <SettingsRow
                  icon={<Bell className="h-4.5 w-4.5 text-orange-300" />}
                  iconBgClass="bg-orange-500/20"
                  title="Atur Notifikasi"
                  subtitle={
                    settings.releaseNotifications
                      ? 'Notifikasi rilis episode aktif'
                      : 'Notifikasi dimatikan'
                  }
                  right={
                    <AnimatedSwitch
                      checked={settings.releaseNotifications}
                      onChange={() => onToggleSetting('releaseNotifications')}
                      label="Notifikasi rilis episode"
                      accent="orange"
                    />
                  }
                />
              </SettingsGroup>

              <SettingsGroup label="PEMUTAR">
                <SettingsRow
                  icon={<MonitorPlay className="h-4.5 w-4.5 text-sky-300" />}
                  iconBgClass="bg-sky-500/20"
                  title="Pengaturan Pemutar"
                  subtitle={`Kualitas ${qualityLabel} · Autoplay ${settings.autoPlayNext ? 'Aktif' : 'Mati'}`}
                  onClick={() => pushPage('player')}
                />
              </SettingsGroup>

              <SettingsGroup label="PENYIMPANAN">
                <SettingsRow
                  icon={<Trash2 className="h-4.5 w-4.5 text-rose-300" />}
                  iconBgClass="bg-rose-500/20"
                  title="Cache"
                  subtitle={
                    cacheCleared
                      ? 'Cache lokal berhasil dibersihkan!'
                      : `${formatCacheSize(cacheBytes)} tersimpan`
                  }
                  onClick={() => pushPage('storage')}
                />
              </SettingsGroup>

              <SettingsGroup label="TENTANG">
                <SettingsRow
                  icon={<Info className="h-4.5 w-4.5 text-amber-300" />}
                  iconBgClass="bg-amber-500/20"
                  title="KuraStream"
                  subtitle="Versi 1.0 · Pintasan & informasi aplikasi"
                  onClick={() => pushPage('about')}
                />
              </SettingsGroup>

              <SettingsGroup label="AKUN">
                <SettingsRow
                  icon={<UserCog className="h-4.5 w-4.5 text-emerald-300" />}
                  iconBgClass="bg-emerald-500/20"
                  title="Kelola Akun"
                  subtitle={
                    isAuthenticated
                      ? `${profile.name} (#${profile.memberId}) · Ganti akun & keluar`
                      : 'Masuk / Daftar akun Google atau Username'
                  }
                  onClick={() => pushPage('account')}
                />
                <SettingsRow
                  icon={<Crown className="h-4.5 w-4.5 text-amber-300" />}
                  iconBgClass="bg-amber-500/20"
                  title="KuraStream Premium"
                  subtitle={
                    profile.isPremium && profile.premiumUntil
                      ? `VIP Aktif sampai ${formatShortDate(profile.premiumUntil)}`
                      : `Rp 5.000 / minggu via DANA ${DANA_NUMBER}`
                  }
                  onClick={() => {
                    onClose();
                    onOpenPremiumModal();
                  }}
                />
                <SettingsRow
                  icon={<Trophy className="h-4.5 w-4.5 text-orange-300" />}
                  iconBgClass="bg-orange-500/20"
                  title="Rank & Level"
                  subtitle={`Lvl ${levelInfo.level} · ${levelInfo.rank} (${levelInfo.progressPercent}%)`}
                  onClick={() => pushPage('rank')}
                />
                {isAdmin && (
                  <SettingsRow
                    icon={<Shield className="h-4.5 w-4.5 text-sky-300" />}
                    iconBgClass="bg-sky-500/20"
                    title="Panel Admin Pembayaran"
                    subtitle="Kelola konfirmasi transfer DANA"
                    onClick={() => pushPage('admin')}
                  />
                )}
              </SettingsGroup>
            </>
          )}

          {currentPage === 'display' && (
            <>
              <SettingsGroup label="ANIMASI & EFEK">
                <SettingsRow
                  icon={<Sparkles className="h-4.5 w-4.5 text-orange-300" />}
                  iconBgClass="bg-orange-500/20"
                  title="Animasi Banner"
                  subtitle="Gerakan sinematik & partikel pada banner profil"
                  right={
                    <AnimatedSwitch
                      checked={settings.bannerAnimation}
                      onChange={() => onToggleSetting('bannerAnimation')}
                      label="Animasi Banner"
                      accent="orange"
                    />
                  }
                />
                <SettingsRow
                  icon={<Crown className="h-4.5 w-4.5 text-amber-300" />}
                  iconBgClass="bg-amber-500/20"
                  title="Efek Aura Legend"
                  subtitle="Cincin energi, percikan & kilau avatar Legend"
                  right={
                    <AnimatedSwitch
                      checked={settings.legendEffects}
                      onChange={() => onToggleSetting('legendEffects')}
                      label="Efek Aura Legend"
                      accent="amber"
                    />
                  }
                />
                <SettingsRow
                  icon={<Volume2 className="h-4.5 w-4.5 text-rose-300" />}
                  iconBgClass="bg-rose-500/20"
                  title="Efek Suara Sharingan"
                  subtitle="Izinkan audio pada banner Mangekyou Sharingan"
                  right={
                    <AnimatedSwitch
                      checked={settings.soundEffects}
                      onChange={() => onToggleSetting('soundEffects')}
                      label="Efek Suara Sharingan"
                      accent="violet"
                    />
                  }
                />
              </SettingsGroup>

              <SettingsGroup label="KUSTOMISASI PROFIL">
                <SettingsRow
                  icon={<ImageIcon className="h-4.5 w-4.5 text-violet-300" />}
                  iconBgClass="bg-violet-500/20"
                  title="Ganti Banner Profil"
                  subtitle={bannerSubtitle}
                  onClick={() => pushPage('banner')}
                />
                <SettingsRow
                  icon={<Camera className="h-4.5 w-4.5 text-sky-300" />}
                  iconBgClass="bg-sky-500/20"
                  title="Ganti Foto Profil"
                  subtitle="Avatar gacha, galeri, atau link HTTPS"
                  onClick={() => pushPage('avatar')}
                />
                <SettingsRow
                  icon={<Edit3 className="h-4.5 w-4.5 text-emerald-300" />}
                  iconBgClass="bg-emerald-500/20"
                  title="Ubah Nama Profil"
                  subtitle={profile.name}
                  onClick={() => pushPage('name')}
                />
              </SettingsGroup>
            </>
          )}

          {currentPage === 'banner' && (
            <BannerSettingsPanel
              bannerId={profile.bannerId}
              customBannerUrl={profile.customBannerUrl}
              bannerEpisodeSlug={profile.bannerEpisodeSlug}
              episodeChoices={episodeChoices}
              unlockedBanners={ownedBanners}
              isPremium={profile.isPremium}
              onSelectBanner={onUpdateBanner}
              onRequirePremium={() => {
                onClose();
                onOpenPremiumModal();
              }}
              onOpenGacha={() => {
                onClose();
                onOpenGachaTab();
              }}
            />
          )}

          {currentPage === 'avatar' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">Avatar Gacha</h3>
                    <p className="text-[11px] text-zinc-400">
                      Pilih avatar yang sudah terbuka atau buka item baru di Gacha.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateAvatar({
                        avatarId: '',
                        avatarUrl: '',
                        avatarRarity: 'Normal',
                        localAvatarDataUrl: '',
                      });
                    }}
                    className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-zinc-300 hover:text-white"
                  >
                    Reset Inisial
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GACHA_AVATARS.map((preset) => {
                    const owned = ownedAvatars.has(preset.id);
                    const selected =
                      !localAvatarDataUrl && !profile.avatarUrl && profile.avatarId === preset.id;
                    const meta = RARITY_META[preset.rarity];
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          if (!owned) {
                            onClose();
                            onOpenGachaTab();
                            return;
                          }
                          onEquipPresetAvatar(preset.id);
                          handleBack();
                        }}
                        className={`relative flex flex-col items-center gap-1 rounded-2xl border p-2.5 transition-all active:scale-95 ${
                          selected
                            ? `${meta.cardBorderClass} bg-white/[0.12] ring-2 ring-orange-400/70`
                            : `${meta.cardBorderClass} bg-white/[0.04] hover:bg-white/[0.08]`
                        }`}
                      >
                        <span
                          className={`absolute right-1.5 top-1.5 rounded-full border px-1.5 py-0.5 text-[8px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <div
                          className={`relative mt-2 h-12 w-12 overflow-hidden rounded-full ${
                            owned ? meta.avatarRingClass : 'ring-1 ring-white/10'
                          }`}
                        >
                          <img
                            src={preset.imageSrc}
                            alt={preset.name}
                            referrerPolicy="no-referrer"
                            className={`h-full w-full object-cover ${preset.filterClass} ${
                              owned
                                ? preset.rarity === 'Legend' && settings.legendEffects
                                  ? 'legend-avatar-float'
                                  : ''
                                : 'grayscale opacity-50'
                            }`}
                          />
                          {!owned && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                              <Lock className="h-3.5 w-3.5 text-zinc-200" />
                            </div>
                          )}
                        </div>
                        <span className="truncate max-w-full text-[11px] font-semibold text-zinc-100">
                          {preset.name}
                        </span>
                        {!owned && (
                          <span className="text-[9px] text-amber-300">Buka di Gacha</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4 space-y-3">
                <h3 className="font-display text-sm font-bold text-white">Unggah / Link Kustom</h3>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLocalFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white hover:bg-white/[0.12] active:scale-[0.98]"
                >
                  <Upload className="h-4 w-4 text-orange-300" />
                  Pilih Foto dari Galeri
                </button>
                <form onSubmit={handleAvatarUrlSubmit} className="flex items-center gap-2">
                  <input
                    type="url"
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="Atau tempel link gambar HTTPS (https://...)"
                    className="min-h-[42px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white placeholder-zinc-500 focus:border-sky-400/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="liquid-glass-orange min-h-[42px] shrink-0 rounded-xl px-4 text-xs font-bold text-white"
                  >
                    Simpan
                  </button>
                </form>
                <p className="text-[11px] text-zinc-400">
                  Gunakan link HTTPS agar foto kustom juga tampil di komentar &amp; Chat Global.
                </p>
              </div>
            </div>
          )}

          {currentPage === 'name' && (
            <form
              onSubmit={saveName}
              className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#14141B] p-4"
            >
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-zinc-300">Nama Tampilan Profil</span>
                <input
                  type="text"
                  maxLength={50}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm font-semibold text-white focus:border-orange-400/70 focus:outline-none"
                  autoFocus
                />
              </label>
              <button
                type="submit"
                className="liquid-glass-orange flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white active:scale-[0.98]"
              >
                {nameSaved ? (
                  <>
                    <Check className="h-4 w-4" />
                    Tersimpan!
                  </>
                ) : (
                  'Simpan Nama'
                )}
              </button>
            </form>
          )}

          {currentPage === 'language' && (
            <SettingsGroup label="PILIH BAHASA">
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = settings.language === opt.value;
                return (
                  <SettingsRow
                    key={opt.value}
                    icon={<Languages className="h-4.5 w-4.5 text-emerald-300" />}
                    iconBgClass="bg-emerald-500/20"
                    title={opt.label}
                    subtitle={opt.desc}
                    onClick={() => onUpdateSetting('language', opt.value)}
                    right={
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-300 ${
                          selected
                            ? 'scale-100 border-emerald-400 bg-emerald-500 text-white'
                            : 'scale-95 border-white/20 bg-transparent text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    }
                  />
                );
              })}
            </SettingsGroup>
          )}

          {currentPage === 'player' && (
            <>
              <SettingsGroup label="PEMUTARAN">
                <SettingsRow
                  icon={<MonitorPlay className="h-4.5 w-4.5 text-sky-300" />}
                  iconBgClass="bg-sky-500/20"
                  title="Putar Otomatis Episode"
                  subtitle="Lanjut ke episode berikutnya secara otomatis"
                  right={
                    <AnimatedSwitch
                      checked={settings.autoPlayNext}
                      onChange={() => onToggleSetting('autoPlayNext')}
                      label="Putar otomatis episode"
                      accent="sky"
                    />
                  }
                />
              </SettingsGroup>

              <SettingsGroup label="KUALITAS DEFAULT">
                {QUALITY_OPTIONS.map((opt) => {
                  const selected = settings.defaultQuality === opt.value;
                  return (
                    <SettingsRow
                      key={opt.value}
                      icon={<Film className="h-4.5 w-4.5 text-indigo-300" />}
                      iconBgClass="bg-indigo-500/20"
                      title={opt.label}
                      subtitle={opt.desc}
                      onClick={() => onUpdateSetting('defaultQuality', opt.value)}
                      right={
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-300 ${
                            selected
                              ? 'scale-100 border-sky-400 bg-sky-500 text-white'
                              : 'scale-95 border-white/20 bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      }
                    />
                  );
                })}
              </SettingsGroup>
            </>
          )}

          {currentPage === 'storage' && (
            <>
              <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#14141B] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-bold text-white">Cache Lokal</p>
                    <p className="text-xs text-zinc-400">
                      Ukuran saat ini:{' '}
                      <strong className="font-mono text-white">
                        {formatCacheSize(cacheBytes)}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-4 text-xs font-bold text-rose-200 transition-transform active:scale-95 hover:bg-rose-500/25"
                  >
                    {cacheCleared ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Bersih!
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3.5 w-3.5" />
                        Bersihkan
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-400">
                  Menghapus cache sementara tanpa mengeluarkan akun, favorit, atau riwayatmu.
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                  APLIKASI &amp; APK
                </h2>
                <PWAInstallButton />
              </div>
            </>
          )}

          {currentPage === 'account' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4 space-y-4">
                {isAuthenticated ? (
                  <>
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600 font-display text-lg font-extrabold text-white">
                        {profile.name.trim().charAt(0).toUpperCase() || 'A'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p
                            className={`truncate font-display text-base font-bold ${
                              profile.isPremium ? 'galaxy-name-text' : 'text-white'
                            }`}
                          >
                            {profile.name}
                          </p>
                          {profile.isPremium && <VerifiedBadge size="sm" />}
                        </div>
                        <p className="text-xs text-zinc-400">
                          {profile.provider === 'username' ? 'Akun Username' : 'Akun Google'} · ID{' '}
                          <span className="font-mono font-bold text-orange-300">
                            #{profile.memberId}
                          </span>
                          {profile.username ? ` · @${profile.username}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAuth();
                        }}
                        className="liquid-glass-orange flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white transition-transform active:scale-[0.98]"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Ganti Akun
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSignOut();
                          onClose();
                        }}
                        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 text-sm font-bold text-rose-200 transition-transform active:scale-[0.98] hover:bg-rose-500/25"
                      >
                        <LogOut className="h-4 w-4" />
                        Keluar dari Akun
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3 text-center py-2">
                    <p className="font-display text-base font-bold text-white">
                      Belum Masuk ke Akun
                    </p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Masuk dengan akun Google atau Username untuk sinkronisasi favorit, riwayat,
                      poin gacha, dan ID Member mulai dari <span className="font-mono text-orange-300">#1</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="liquid-glass-orange flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white active:scale-[0.98]"
                    >
                      <LogIn className="h-4 w-4" />
                      Masuk / Daftar Akun
                    </button>
                  </div>
                )}
              </div>

              <SettingsGroup label="EDIT PROFIL">
                <SettingsRow
                  icon={<Edit3 className="h-4.5 w-4.5 text-emerald-300" />}
                  iconBgClass="bg-emerald-500/20"
                  title="Ubah Nama Profil"
                  subtitle={profile.name}
                  onClick={() => pushPage('name')}
                />
                <SettingsRow
                  icon={<Camera className="h-4.5 w-4.5 text-sky-300" />}
                  iconBgClass="bg-sky-500/20"
                  title="Ganti Foto Profil"
                  onClick={() => pushPage('avatar')}
                />
                <SettingsRow
                  icon={<ImageIcon className="h-4.5 w-4.5 text-violet-300" />}
                  iconBgClass="bg-violet-500/20"
                  title="Ganti Banner Profil"
                  subtitle={bannerSubtitle}
                  onClick={() => pushPage('banner')}
                />
              </SettingsGroup>
            </div>
          )}

          {currentPage === 'rank' && (
            <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="liquid-glass-orange flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-white">
                      Level {levelInfo.level} —{' '}
                      <span className={levelInfo.rankTier.textClass}>{levelInfo.rank}</span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      {levelInfo.nextRankName
                        ? `${levelInfo.levelsToNextRank} level lagi menuju ${levelInfo.nextRankName}`
                        : 'Rank tertinggi tercapai — Apex Immortal!'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-orange-300 tabular-nums">
                  {levelInfo.progressPercent}%
                </span>
              </div>

              <div>
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-black/40">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${levelInfo.rankTier.barClass} transition-all duration-500`}
                    style={{width: `${Math.max(4, levelInfo.progressPercent)}%`}}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-300 tabular-nums">
                  <span>
                    Total Nonton:{' '}
                    <strong className="font-mono text-white">
                      {formatWatchDuration(profile.watchSeconds)}
                    </strong>
                  </span>
                  <span>
                    Butuh{' '}
                    <strong className="font-mono text-orange-300">
                      {levelInfo.remainingMinutes} mnt
                    </strong>{' '}
                    ke Lv. {levelInfo.level + 1}
                  </span>
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Jenjang Rank (Warrior → Immortal)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {RANK_TIERS.map((tier) => {
                    const isCurrent = tier.name === levelInfo.rank;
                    const isUnlocked = levelInfo.level >= tier.minLevel;
                    return (
                      <div
                        key={tier.name}
                        className={`rounded-2xl border p-2.5 text-left ${
                          isCurrent
                            ? `${tier.badgeClass} ring-2 ring-orange-400/60`
                            : isUnlocked
                              ? 'border-white/15 bg-white/[0.06] text-zinc-200'
                              : 'border-white/[0.06] bg-black/25 text-zinc-500'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] opacity-80">
                          <span>{tier.shortLabel}</span>
                          <span>
                            {tier.maxLevel
                              ? `Lv.${tier.minLevel}-${tier.maxLevel}`
                              : `Lv.${tier.minLevel}+`}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-display text-xs font-bold">{tier.name}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {currentPage === 'about' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-5 text-center space-y-2">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 font-display text-2xl font-extrabold text-white shadow-lg">
                  K
                </div>
                <p className="font-display text-lg font-extrabold text-white">KuraStream</p>
                <p className="text-xs text-zinc-400">
                  Versi 1.0 · Platform streaming anime &amp; baca manga subtitle Indonesia.
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                  PINTASAN CEPAT
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {shortcuts.map(({label, Icon, onClick}) => (
                    <button
                      key={label}
                      type="button"
                      onClick={onClick}
                      className="flex min-h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-[#14141B] p-3 text-zinc-100 transition-transform hover:border-orange-400/45 hover:text-orange-300 active:scale-95"
                    >
                      <Icon className="h-5 w-5 text-orange-300" />
                      <span className="text-xs font-medium">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <SettingsGroup label="DUKUNGAN">
                <SettingsRow
                  icon={<Smartphone className="h-4.5 w-4.5 text-sky-300" />}
                  iconBgClass="bg-sky-500/20"
                  title="Pasang di HP / Unduh APK"
                  subtitle="Panduan instalasi PWA & launcher HTML"
                  onClick={() => pushPage('storage')}
                />
              </SettingsGroup>
            </div>
          )}

          {currentPage === 'admin' && isAdmin && <AdminPaymentPanel />}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
