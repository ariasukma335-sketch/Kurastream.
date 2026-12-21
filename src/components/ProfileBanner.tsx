import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Crown, Film, Lock, Pause, Play, Sparkles, Volume2, VolumeX} from 'lucide-react';
import {fetchEpisodeDetail} from '../lib/api';
import {
  startSharinganAudioFromGesture,
  stopSharinganAudio,
} from '../lib/sharinganSound';
import {
  GACHA_BANNERS,
  OBITO_SHARINGAN_BANNER_ID,
  RARITY_META,
  STARTER_BANNER_ID,
  STARTER_BANNER_IDS,
  getBannerItemById,
} from '../lib/gacha';
import type {HomeAnimeItem, RarityTier} from '../types/anime';
import {SharinganObitoArt} from './SharinganObitoArt';

export interface BannerPreset {
  id: string;
  name: string;
  subtitle: string;
  rarity: RarityTier;
  premiumOnly: boolean;
  accentHex: string;
  bgGradient: string;
  imageSrc: string;
  filterClass: string;
  motionClass: 'anime-banner-motion-a' | 'anime-banner-motion-b';
}

export const BANNER_PRESETS: BannerPreset[] = GACHA_BANNERS.map((b) => ({
  id: b.id,
  name: b.name,
  subtitle: b.subtitle,
  rarity: b.rarity,
  premiumOnly: false,
  accentHex: RARITY_META[b.rarity].accentHex,
  bgGradient: b.bgGradient,
  imageSrc: b.imageSrc,
  filterClass: b.filterClass,
  motionClass: b.motionClass,
}));

export interface BannerUpdatePayload {
  bannerId: string;
  bannerRarity?: RarityTier;
  customBannerUrl?: string;
  bannerEpisodeSlug?: string;
  bannerEpisodeTitle?: string;
  bannerPoster?: string;
}

interface ProfileBannerProps {
  bannerId?: string;
  bannerRarity?: RarityTier;
  customBannerUrl?: string;
  bannerEpisodeSlug?: string;
  bannerEpisodeTitle?: string;
  bannerPoster?: string;
  isPremium: boolean;
  onReplayLegend?: () => void;
  rightTopSlot?: ReactNode;
  animationEnabled?: boolean;
  legendEffectsEnabled?: boolean;
  soundEnabledPref?: boolean;
}

export function ProfileBanner({
  bannerId = STARTER_BANNER_ID,
  bannerRarity,
  customBannerUrl,
  bannerEpisodeSlug,
  bannerEpisodeTitle,
  bannerPoster,
  isPremium,
  onReplayLegend,
  rightTopSlot,
  animationEnabled = true,
  legendEffectsEnabled = true,
  soundEnabledPref = true,
}: ProfileBannerProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [soundError, setSoundError] = useState('');
  const [syncCycleKey, setSyncCycleKey] = useState(0);
  const [replayBurstKey, setReplayBurstKey] = useState(0);
  const [videoFailed, setVideoFailed] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [episodeMp4Url, setEpisodeMp4Url] = useState<string | null>(null);
  const [loadingEpVideo, setLoadingEpVideo] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeItem = getBannerItemById(bannerId);
  const isEpisodeBanner = Boolean(isPremium && bannerEpisodeSlug);
  const isSharinganBanner = !isEpisodeBanner && activeItem.id === OBITO_SHARINGAN_BANNER_ID;
  const activeRarity: RarityTier = isEpisodeBanner
    ? bannerRarity || 'Legend'
    : activeItem.rarity || bannerRarity || 'Normal';
  const rarityMeta = RARITY_META[activeRarity];

  useEffect(() => {
    let cancelled = false;
    setEpisodeMp4Url(null);
    setVideoFailed(false);

    if (!isEpisodeBanner || !bannerEpisodeSlug) {
      setLoadingEpVideo(false);
      return;
    }

    setLoadingEpVideo(true);
    fetchEpisodeDetail(bannerEpisodeSlug)
      .then((ep) => {
        if (cancelled) return;
        const mp4 = ep.servers.find((s) => s.type === 'mp4' && Boolean(s.url));
        if (mp4) setEpisodeMp4Url(mp4.url);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingEpVideo(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isEpisodeBanner, bannerEpisodeSlug]);

  const resolvedVideoUrl = isPremium
    ? (isEpisodeBanner && episodeMp4Url) || customBannerUrl?.trim() || ''
    : '';
  const canUseVideo = Boolean(resolvedVideoUrl) && !videoFailed;
  const displayPoster = isEpisodeBanner && bannerPoster ? bannerPoster : activeItem.imageSrc;
  const shouldAnimate = isPlaying && animationEnabled;

  useEffect(() => {
    setVideoFailed(false);
  }, [customBannerUrl, episodeMp4Url]);

  useEffect(() => {
    setImgFailed(false);
  }, [activeItem.id, bannerPoster]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !canUseVideo) return;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isPlaying, canUseVideo]);

  useEffect(() => {
    if (!isSharinganBanner || !isPlaying || canUseVideo || !soundEnabledPref) {
      stopSharinganAudio();
      if (!soundEnabledPref) setSoundEnabled(false);
    }
  }, [isSharinganBanner, isPlaying, canUseVideo, soundEnabledPref]);

  useEffect(() => {
    return () => {
      stopSharinganAudio();
    };
  }, []);

  useEffect(() => {
    if (canUseVideo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(280, Math.floor(rect.width * dpr));
      canvas.height = Math.max(140, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const particleCount =
      activeRarity === 'Legend' ? 22 : activeRarity === 'Epic' ? 18 : activeRarity === 'Rare' ? 14 : 8;

    const particles = Array.from({length: particleCount}, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.2 + (idx % 4) * 0.95,
      speed: 0.0016 + (idx % 5) * 0.0007,
      drift: (Math.random() - 0.35) * 0.0016,
      phase: Math.random() * Math.PI * 2,
    }));

    const meteors = Array.from({length: 3}, () => ({
      x: Math.random() * 1.2,
      y: Math.random() * 0.45,
      len: 0.1 + Math.random() * 0.08,
      speed: 0.011 + Math.random() * 0.008,
    }));

    const theme = isEpisodeBanner ? 'galaxy' : activeItem.particleTheme;

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if ((theme === 'galaxy' || activeRarity === 'Legend') && shouldAnimate) {
        for (const m of meteors) {
          m.x -= m.speed;
          m.y += m.speed * 0.52;
          if (m.x < -0.2 || m.y > 1.1) {
            m.x = 0.55 + Math.random() * 0.7;
            m.y = -0.05 + Math.random() * 0.25;
          }
          const x1 = m.x * w;
          const y1 = m.y * h;
          const x2 = x1 + m.len * w;
          const y2 = y1 - m.len * 0.52 * w * (h / w);
          const grad = ctx.createLinearGradient(x1, y1, x2, y2);
          grad.addColorStop(
            0,
            theme === 'ember' ? 'rgba(254, 215, 170, 0.85)' : 'rgba(224, 242, 254, 0.82)',
          );
          grad.addColorStop(
            0.35,
            theme === 'ember' ? 'rgba(251, 146, 60, 0.45)' : 'rgba(168, 85, 247, 0.45)',
          );
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      for (const p of particles) {
        if (shouldAnimate) {
          if (theme === 'sakura') {
            p.y += p.speed * 1.1;
            p.x += Math.sin(time * 0.9 + p.phase) * 0.002 + 0.0012;
            if (p.y > 1.08) p.y = -0.08;
          } else if (theme === 'ember') {
            p.y -= p.speed * 1.25;
            p.x += 0.0016 + Math.sin(time + p.phase) * 0.001;
            if (p.y < -0.08) p.y = 1.08;
          } else {
            p.y -= p.speed * 0.85;
            p.x += p.drift;
            if (p.y < -0.06) p.y = 1.06;
          }
          if (p.x < -0.06) p.x = 1.06;
          if (p.x > 1.06) p.x = -0.06;
        }

        const px = p.x * w;
        const py = p.y * h;
        const twinkle = 0.35 + 0.48 * Math.sin(time * 2.4 + p.phase);
        ctx.save();
        ctx.globalAlpha = Math.max(0.14, twinkle);

        if (theme === 'sakura') {
          ctx.fillStyle = p.phase > 3 ? '#FBCFE8' : '#F472B6';
          ctx.translate(px, py);
          ctx.rotate(time * 1.3 + p.phase);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 2.3, p.r * 1.1, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'ember') {
          ctx.fillStyle = p.phase > 3 ? '#FED7AA' : '#FB923C';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'galaxy') {
          ctx.fillStyle = p.phase > 3 ? '#E0F2FE' : '#C084FC';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'shadow') {
          ctx.fillStyle = p.phase > 3 ? '#DDD6FE' : '#A78BFA';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 1.0, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme === 'sharingan') {
          ctx.fillStyle = p.phase > 3 ? '#FCA5A5' : '#EF4444';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 1.15, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#D4D4D8';
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (shouldAnimate) {
        time += 0.03;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [activeItem.particleTheme, activeRarity, isEpisodeBanner, shouldAnimate, canUseVideo]);


  const badgeLabel = isEpisodeBanner
    ? `${bannerEpisodeTitle || 'Episode Anime'} · ${
        loadingEpVideo ? 'Memuat klip...' : canUseVideo ? 'Klip Asli' : 'Poster Gerak'
      }`
    : activeItem.name;

  const isLegendBanner = activeRarity === 'Legend';
  const showGoldenLegendFx = isLegendBanner && !isSharinganBanner && legendEffectsEnabled;
  const bannerMotionClass = isLegendBanner ? 'legend-banner-kenburns' : activeItem.motionClass;

  const handleReplayClick = () => {
    setIsPlaying(true);
    setReplayBurstKey((k) => k + 1);
    setSyncCycleKey((k) => k + 1);
    onReplayLegend?.();
  };

  return (
    <div
      key={showGoldenLegendFx ? `legend-${bannerId}-${bannerEpisodeSlug || ''}-${replayBurstKey}` : 'std-banner'}
      className={
        showGoldenLegendFx
          ? 'legend-banner-enter-aura relative w-full overflow-hidden rounded-[26px] p-[2.5px]'
          : 'relative w-full'
      }
    >
      {/* Spinning golden/orange/crimson conic border rim for non-Sharingan Legend banners */}
      {showGoldenLegendFx && (
        <div
          aria-hidden="true"
          className={`legend-banner-rim-glow pointer-events-none absolute -inset-1/2 ${
            shouldAnimate ? '' : 'anime-banner-paused'
          }`}
        />
      )}

      <div
        className={`relative h-48 sm:h-60 w-full overflow-hidden bg-gradient-to-br ${activeItem.bgGradient} ${
          showGoldenLegendFx
            ? 'rounded-[23.5px]'
            : `rounded-3xl border ${rarityMeta.bannerBorderClass}`
        }`}
      >
        {canUseVideo ? (
          <video
            ref={videoRef}
            key={resolvedVideoUrl}
            src={resolvedVideoUrl}
            autoPlay={isPlaying}
            loop
            muted
            playsInline
            poster={displayPoster}
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <>
            {isSharinganBanner ? (
              <SharinganObitoArt key={syncCycleKey} mode="banner" paused={!shouldAnimate} />
            ) : (
              !imgFailed &&
              Boolean(displayPoster) && (
                <img
                  src={displayPoster}
                  alt={bannerEpisodeTitle || activeItem.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className={`h-full w-full object-cover ${
                    isEpisodeBanner ? '' : activeItem.filterClass
                  } ${bannerMotionClass} ${shouldAnimate ? '' : 'anime-banner-paused'}`}
                />
              )
            )}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full block"
            />
          </>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07070B]/92 via-[#07070B]/18 to-black/38" />

        {/* Legendary rotating golden light rays, bright sweeping beam, sparks & flash (kept off Sharingan Obito so its exact shape stays pure) */}
        {showGoldenLegendFx && (
          <>
            <div
              aria-hidden="true"
              className={`legend-banner-rays pointer-events-none absolute -inset-1/2 opacity-40 ${
                shouldAnimate ? '' : 'anime-banner-paused'
              }`}
            />
            <div
              aria-hidden="true"
              className={`legend-banner-sheen-bold pointer-events-none absolute inset-y-0 left-0 w-[42%] ${
                shouldAnimate ? '' : 'anime-banner-paused'
              }`}
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {[
                {left: '12%', bottom: '18%', delay: '0s'},
                {left: '32%', bottom: '28%', delay: '0.6s'},
                {left: '58%', bottom: '14%', delay: '1.1s'},
                {left: '78%', bottom: '24%', delay: '0.35s'},
                {left: '88%', bottom: '36%', delay: '1.5s'},
              ].map((s, idx) => (
                <span
                  key={idx}
                  className={`legend-spark absolute h-2 w-2 rounded-full ${
                    shouldAnimate ? '' : 'anime-banner-paused'
                  }`}
                  style={{left: s.left, bottom: s.bottom, animationDelay: s.delay}}
                />
              ))}
            </div>
            <div
              aria-hidden="true"
              className="legend-banner-flash pointer-events-none absolute inset-0"
            />
          </>
        )}

        {/* Top-left compact name & optional Premium mark */}
        <div className="absolute left-3.5 top-3 z-10 flex max-w-[62%] flex-wrap items-center gap-1.5">
          <span className="liquid-glass-subtle inline-flex max-w-full items-center truncate rounded-full px-3 py-1 text-[11px] font-semibold text-zinc-100">
            <span className="truncate">{badgeLabel}</span>
          </span>
          {isPremium && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/30 border border-amber-300/45 px-2 py-0.5 text-[10px] font-bold text-amber-100">
              <Crown className="h-3 w-3" />
              VIP
            </span>
          )}
        </div>

        {/* Top-right Rarity Pill & Settings Gear Slot */}
        <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-extrabold tracking-wide ${rarityMeta.badgeClass}`}
          >
            {isLegendBanner && legendEffectsEnabled && <Sparkles className="h-3 w-3 animate-pulse" />}
            {rarityMeta.label}
          </span>
          {rightTopSlot}
        </div>

        {/* Brief inline audio error hint if browser blocks or fails to load WAV */}
        {isSharinganBanner && soundError && (
          <div className="absolute left-3 bottom-3 z-10 max-w-[58%] rounded-full border border-amber-400/50 bg-[#140e07]/95 px-2.5 py-1 text-[10px] font-semibold text-amber-200 truncate">
            {soundError}
          </div>
        )}

        {/* Bottom-right Controls: Replay Legend Animation, Sharingan Sound & Play/Pause */}
        <div className="absolute right-3 bottom-3 z-10 flex items-center gap-1.5">
          {isLegendBanner && (
            <button
              type="button"
              onClick={handleReplayClick}
              aria-label="Putar ulang animasi Legendary"
              className="liquid-glass-pill flex h-8 items-center gap-1 rounded-full border-amber-300/55 px-2.5 text-[10px] sm:text-[11px] font-bold text-amber-200 transition-transform active:scale-95"
            >
              <Sparkles className="h-3 w-3 text-amber-300" />
              <span>Animasi</span>
            </button>
          )}
          {isSharinganBanner && !canUseVideo && soundEnabledPref && (
            <button
              type="button"
              onClick={() => {
                if (soundEnabled) {
                  stopSharinganAudio();
                  setSoundEnabled(false);
                  setSoundBlocked(false);
                  setSoundError('');
                } else {
                  setSoundBlocked(false);
                  setSoundError('');
                  setIsPlaying(true);
                  setSyncCycleKey((k) => k + 1);
                  void startSharinganAudioFromGesture().then((res) => {
                    if (res.ok) {
                      setSoundEnabled(true);
                    } else {
                      setSoundEnabled(false);
                      setSoundBlocked(true);
                      setSoundError(res.error || 'Gagal memutar suara');
                    }
                  });
                }
              }}
              aria-label={soundEnabled ? 'Matikan Suara Sharingan' : 'Nyalakan Suara Sharingan'}
              className={`liquid-glass-pill flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-transform active:scale-95 ${
                soundEnabled
                  ? 'border-red-400/60 text-red-200'
                  : soundBlocked
                    ? 'border-amber-400/60 text-amber-200'
                    : 'text-zinc-200'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 animate-pulse" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="text-[10px] sm:text-[11px]">
                {soundEnabled ? 'Aktif' : soundBlocked ? 'Ulangi' : 'Suara'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !isPlaying;
              if (!next) {
                stopSharinganAudio();
              } else if (soundEnabled && isSharinganBanner) {
                setSyncCycleKey((k) => k + 1);
                void startSharinganAudioFromGesture();
              }
              setIsPlaying(next);
            }}
            aria-label={isPlaying ? 'Jeda Banner' : 'Putar Banner'}
            className="liquid-glass-pill flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-white transition-transform active:scale-95"
          >
            {isPlaying ? (
              <Pause className="h-3 w-3" />
            ) : (
              <Play className="h-3 w-3 fill-current" />
            )}
            <span className="hidden sm:inline">{isPlaying ? 'Jeda' : 'Putar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface BannerSettingsPanelProps {
  bannerId?: string;
  customBannerUrl?: string;
  bannerEpisodeSlug?: string;
  episodeChoices?: HomeAnimeItem[];
  unlockedBanners?: string[];
  isPremium: boolean;
  onSelectBanner: (update: BannerUpdatePayload) => void;
  onRequirePremium: () => void;
  onOpenGacha?: () => void;
}

export function BannerSettingsPanel({
  bannerId = STARTER_BANNER_ID,
  customBannerUrl,
  bannerEpisodeSlug,
  episodeChoices = [],
  unlockedBanners = [STARTER_BANNER_ID],
  isPremium,
  onSelectBanner,
  onRequirePremium,
  onOpenGacha,
}: BannerSettingsPanelProps) {
  const [urlInput, setUrlInput] = useState(customBannerUrl || '');
  const [savedToast, setSavedToast] = useState('');

  const ownedSet = new Set([...STARTER_BANNER_IDS, ...unlockedBanners]);
  const activeItem = getBannerItemById(bannerId);
  const isEpisodeBanner = Boolean(isPremium && bannerEpisodeSlug);

  useEffect(() => {
    setUrlInput(customBannerUrl || '');
  }, [customBannerUrl]);

  const showSaved = (label: string) => {
    setSavedToast(label);
    setTimeout(() => setSavedToast(''), 2200);
  };

  const handleSaveCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPremium) {
      onRequirePremium();
      return;
    }
    const clean = urlInput.trim();
    if (clean && !/^https?:\/\//i.test(clean)) return;
    onSelectBanner({
      bannerId: activeItem.id,
      bannerRarity: activeItem.rarity,
      customBannerUrl: clean || undefined,
      bannerEpisodeSlug: undefined,
      bannerEpisodeTitle: undefined,
      bannerPoster: undefined,
    });
    showSaved(clean ? 'Banner video kustom dipasang' : 'Banner video kustom dihapus');
  };

  return (
    <div className="liquid-glass rounded-3xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-white">Ganti Banner Profil</h3>
          <p className="text-[11px] text-zinc-400">
            Pilih banner koleksi gacha, klip episode asli, atau link video kustom.
          </p>
        </div>
        {savedToast && (
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-200">
            {savedToast}
          </span>
        )}
      </div>

      {episodeChoices.length > 0 && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-white">
              <Film className="h-3.5 w-3.5 text-sky-400" />
              Klip dari Episode Anime Asli
            </p>
            {!isPremium && (
              <button
                type="button"
                onClick={onRequirePremium}
                className="text-[11px] font-semibold text-amber-300 hover:underline"
              >
                Premium · Rp 5.000/minggu
              </button>
            )}
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {Array.from(new Map(episodeChoices.map((ep) => [ep.episodeSlug, ep])).values())
              .slice(0, 10)
              .map((ep, idx) => {
                const selected = isEpisodeBanner && bannerEpisodeSlug === ep.episodeSlug;
                return (
                  <button
                    key={`${ep.episodeSlug}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (!isPremium) {
                      onRequirePremium();
                      return;
                    }
                    setUrlInput('');
                    onSelectBanner({
                      bannerId: activeItem.id,
                      bannerRarity: 'Legend',
                      customBannerUrl: undefined,
                      bannerEpisodeSlug: ep.episodeSlug,
                      bannerEpisodeTitle: `${ep.seriesName}${
                        ep.episode ? ` Ep ${ep.episode}` : ''
                      }`,
                      bannerPoster: ep.poster,
                    });
                    showSaved(`Banner dipasang: ${ep.seriesName}`);
                  }}
                  className={`group relative w-32 shrink-0 overflow-hidden rounded-xl border p-1.5 text-left transition-all ${
                    selected
                      ? 'border-sky-400 bg-sky-500/20'
                      : 'border-white/15 bg-white/[0.04] hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="relative mb-1 aspect-video w-full overflow-hidden rounded-lg bg-zinc-900">
                    <img
                      src={ep.poster}
                      alt={ep.seriesName}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${!isPremium ? 'opacity-60' : ''}`}
                    />
                    {!isPremium && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                        <Lock className="h-3.5 w-3.5 text-amber-300" />
                      </div>
                    )}
                  </div>
                  <p className="truncate text-[10px] font-bold text-white">{ep.seriesName}</p>
                  <p className="truncate text-[9px] text-zinc-400">
                    {ep.episode ? `Episode ${ep.episode}` : 'Putar sebagai banner'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Koleksi Banner Gacha (Normal / Rare / Epic / Legend) */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-xs font-bold text-white">
            Banner Koleksi (Normal → Legend)
          </p>
          {onOpenGacha && (
            <button
              type="button"
              onClick={onOpenGacha}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:underline"
            >
              <Sparkles className="h-3 w-3" />
              Buka Gacha
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {GACHA_BANNERS.map((preset) => {
            const locked = !ownedSet.has(preset.id);
            const selected =
              !isEpisodeBanner && activeItem.id === preset.id && !customBannerUrl;
            const meta = RARITY_META[preset.rarity];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (locked) {
                    onOpenGacha?.();
                    return;
                  }
                  setUrlInput('');
                  onSelectBanner({
                    bannerId: preset.id,
                    bannerRarity: preset.rarity,
                    customBannerUrl: undefined,
                    bannerEpisodeSlug: undefined,
                    bannerEpisodeTitle: undefined,
                    bannerPoster: undefined,
                  });
                  showSaved(`Banner aktif: ${preset.name}`);
                }}
                className={`group relative overflow-hidden rounded-xl border p-2 text-left transition-all ${
                  selected
                    ? `${meta.cardBorderClass} bg-white/[0.1] ring-2 ring-orange-400/70`
                    : `${meta.cardBorderClass} bg-white/[0.04] hover:bg-white/[0.08]`
                }`}
              >
                <div className="relative mb-1.5 aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                  {preset.id === OBITO_SHARINGAN_BANNER_ID ? (
                    <SharinganObitoArt mode="thumb" paused={locked} />
                  ) : (
                    <img
                      src={preset.imageSrc}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                        preset.filterClass
                      } ${locked ? 'grayscale opacity-50' : preset.rarity === 'Legend' ? 'legend-banner-kenburns' : ''}`}
                    />
                  )}
                  {preset.rarity === 'Legend' &&
                    !locked &&
                    preset.id !== OBITO_SHARINGAN_BANNER_ID && (
                      <div
                        aria-hidden="true"
                        className="legend-mini-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2"
                      />
                    )}
                  <span
                    className={`absolute right-1 top-1 rounded-full border px-1.5 py-0.5 text-[8px] font-bold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  {locked && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                      <Lock className="h-3.5 w-3.5 text-zinc-200" />
                    </div>
                  )}
                </div>
                <span className="block truncate text-[11px] font-bold text-white">
                  {preset.name}
                </span>
                <p className="mt-0.5 truncate text-[10px] text-zinc-400">
                  {locked ? 'Dapatkan di Gacha' : preset.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSaveCustomUrl} className="flex items-center gap-2">
        <input
          type="url"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder={
            isPremium
              ? 'Tempel link video MP4/WebM anime kustom (opsional)...'
              : 'Banner video URL kustom khusus Premium (Rp 5.000/minggu)'
          }
          className="liquid-glass-subtle min-h-[38px] flex-1 rounded-xl px-3 text-xs text-white placeholder-zinc-400 focus:border-orange-400/50 focus:outline-none"
        />
        <button
          type="submit"
          className="liquid-glass-orange min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-semibold text-white"
        >
          {isPremium ? 'Pasang' : 'Premium'}
        </button>
      </form>
    </div>
  );
}

