import {useEffect, useMemo, useRef, useState} from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Download,
  ExternalLink,
  FastForward,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  RefreshCw,
  Send,
  ThumbsUp,
  Trophy,
  X,
} from 'lucide-react';
import {CommentCard} from '../components/CommentCard';
import {formatWatchDuration} from '../hooks/useAppStore';
import {
  lockLandscapeOrientation,
  setFullscreenSystemBars,
  unlockScreenOrientation,
} from '../lib/nativeBridge';
import {
  POINTS_PER_WATCH_BLOCK,
  WATCH_SECONDS_PER_POINT_BLOCK,
  formatPointTimer,
} from '../lib/gacha';
import {
  extractEpisodeSlug,
  fetchAnimeDetail,
  fetchEpisodeDetail,
} from '../lib/api';
import type {
  ActiveRoute,
  AnimeDetail,
  CommentItem,
  EpisodeDetail,
  LevelProgress,
  SavedAnime,
  WatchHistoryItem,
} from '../types/anime';

interface WatchViewProps {
  episodeSlug: string;
  animeSlugHint?: string;
  hintPoster?: string;
  isLiked: boolean;
  likeCount: number;
  isBookmarked: boolean;
  isPremium?: boolean;
  localAvatarDataUrl?: string;
  watchSeconds: number;
  points?: number;
  pointWatchSeconds?: number;
  lastPointsAwardedAt?: number;
  levelInfo: LevelProgress;
  comments: CommentItem[];
  onWatchComments: (targetKey: string) => () => void;
  onWatchEpisodeLikes: (episodeSlug: string) => () => void;
  onToggleLike: () => void;
  onToggleBookmark: (anime: Omit<SavedAnime, 'savedAt'>) => void;
  onSetEpisodeBanner: (payload: {
    episodeSlug: string;
    episodeTitle: string;
    poster: string;
  }) => void;
  onRecordWatch: (item: Omit<WatchHistoryItem, 'watchedAt'>) => void;
  onAddWatchSeconds: (deltaSeconds: number) => void;
  onAddComment: (text: string) => void;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function WatchView({
  episodeSlug,
  animeSlugHint,
  hintPoster,
  isLiked,
  likeCount,
  isBookmarked,
  isPremium = false,
  localAvatarDataUrl,
  watchSeconds,
  points = 0,
  pointWatchSeconds = 0,
  lastPointsAwardedAt = 0,
  levelInfo,
  comments,
  onWatchComments,
  onWatchEpisodeLikes,
  onToggleLike,
  onToggleBookmark,
  onSetEpisodeBanner,
  onRecordWatch,
  onAddWatchSeconds,
  onAddComment,
  onBack,
  onNavigate,
}: WatchViewProps) {
  const [episode, setEpisode] = useState<EpisodeDetail | null>(null);
  const [animeDetail, setAnimeDetail] = useState<AnimeDetail | null>(null);
  const [selectedServerIdx, setSelectedServerIdx] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [hlsError, setHlsError] = useState<string | null>(null);
  const [isServerReady, setIsServerReady] = useState(false);
  const [serverSwitchNotice, setServerSwitchNotice] = useState<string | null>(null);
  const [bannerSavedNotice, setBannerSavedNotice] = useState(false);
  const [showPointReward, setShowPointReward] = useState(false);
  const [isSpeedBoost, setIsSpeedBoost] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const activeEpBtnRef = useRef<HTMLButtonElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const triedServersRef = useRef<Set<number>>(new Set());
  const holdTimerRef = useRef<number | null>(null);
  const prevPlaybackRateRef = useRef(1);
  const isBoostingRef = useRef(false);

  const isExpanded = isFullscreen || isPseudoFullscreen;

  const lockLandscapeSafe = () => {
    setFullscreenSystemBars(true);
    void lockLandscapeOrientation();
  };

  const unlockOrientationSafe = () => {
    setFullscreenSystemBars(false);
    void unlockScreenOrientation();
  };

  const toggleLandscapeFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const activeFs = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (activeFs || isPseudoFullscreen) {
      if (activeFs) {
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (doc.webkitExitFullscreen) {
            await doc.webkitExitFullscreen();
          }
        } catch {
          // Ignore
        }
      }
      setIsPseudoFullscreen(false);
      setIsFullscreen(false);
      unlockOrientationSafe();
      return;
    }

    const box = playerContainerRef.current as
      | (HTMLDivElement & {webkitRequestFullscreen?: () => Promise<void> | void})
      | null;
    if (!box) return;

    // Immediately rotate natively & hide status bar on APK even before/without Web Fullscreen API
    lockLandscapeSafe();
    try {
      if (box.requestFullscreen) {
        await box.requestFullscreen();
        setIsPseudoFullscreen(false);
        return;
      }
      if (box.webkitRequestFullscreen) {
        await box.webkitRequestFullscreen();
        setIsPseudoFullscreen(false);
        return;
      }
    } catch {
      // WebView blocked DOM fullscreen (common on Android iframe players) — use CSS viewport fullscreen below
    }

    setIsPseudoFullscreen(true);
  };

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & {webkitFullscreenElement?: Element | null};
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(active);
      if (active) {
        lockLandscapeSafe();
      } else if (!isPseudoFullscreen) {
        unlockOrientationSafe();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [isPseudoFullscreen]);

  useEffect(() => {
    return () => {
      unlockOrientationSafe();
    };
  }, []);

  useEffect(() => {
    if (!isPseudoFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isPseudoFullscreen]);

  const stopSpeedBoost = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isBoostingRef.current) {
      isBoostingRef.current = false;
      setIsSpeedBoost(false);
      if (videoRef.current) {
        videoRef.current.playbackRate = prevPlaybackRateRef.current || 1;
      }
    }
  };

  const startSpeedBoostNow = () => {
    const vid = videoRef.current;
    if (!vid || isBoostingRef.current) return;
    prevPlaybackRateRef.current = vid.playbackRate === 2 ? 1 : vid.playbackRate || 1;
    vid.playbackRate = 2;
    isBoostingRef.current = true;
    setIsSpeedBoost(true);
  };

  const handleVideoHoldStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (hlsError) return;
    const rect = e.currentTarget.getBoundingClientRect();
    // Leave the bottom native controls bar untouched (seek bar, play/pause, fullscreen)
    if (e.clientY - rect.top > rect.height - 54) return;
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
    }
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      startSpeedBoostNow();
    }, 220);
  };

  useEffect(() => {
    const onGlobalRelease = () => stopSpeedBoost();
    window.addEventListener('pointerup', onGlobalRelease);
    window.addEventListener('pointercancel', onGlobalRelease);
    window.addEventListener('blur', onGlobalRelease);
    return () => {
      stopSpeedBoost();
      window.removeEventListener('pointerup', onGlobalRelease);
      window.removeEventListener('pointercancel', onGlobalRelease);
      window.removeEventListener('blur', onGlobalRelease);
    };
  }, []);

  useEffect(() => {
    stopSpeedBoost();
  }, [episodeSlug, selectedServerIdx, reloadNonce]);

  useEffect(() => {
    if (!lastPointsAwardedAt) return;
    setShowPointReward(true);
    const t = setTimeout(() => setShowPointReward(false), 3800);
    return () => clearTimeout(t);
  }, [lastPointsAwardedAt]);

  const loadEpisode = () => {
    setLoading(true);
    setError(null);
    setSelectedServerIdx(0);

    fetchEpisodeDetail(episodeSlug)
      .then((epData) => {
        setEpisode(epData);
        const seriesSlug = epData.seriesSlug || animeSlugHint || '';
        if (seriesSlug) {
          fetchAnimeDetail(seriesSlug)
            .then((det) => {
              setAnimeDetail(det.details);
              onRecordWatch({
                animeSlug: det.slug,
                animeTitle: epData.seriesName || det.details.title,
                poster: det.details.poster || hintPoster || '',
                episodeSlug,
                episodeNumber: epData.episodeNumber || '1',
                episodeTitle: epData.title,
              });
            })
            .catch(() => {
              onRecordWatch({
                animeSlug: seriesSlug,
                animeTitle: epData.seriesName,
                poster: hintPoster || '',
                episodeSlug,
                episodeNumber: epData.episodeNumber || '1',
                episodeTitle: epData.title,
              });
            });
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Gagal memuat episode');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setSessionSeconds(0);
    triedServersRef.current = new Set();
    setServerSwitchNotice(null);
    setIsServerReady(false);
    loadEpisode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episodeSlug]);

  useEffect(() => {
    const unsubComments = onWatchComments(episodeSlug);
    const unsubLikes = onWatchEpisodeLikes(episodeSlug);
    return () => {
      unsubComments();
      unsubLikes();
    };
  }, [episodeSlug, onWatchComments, onWatchEpisodeLikes]);

  // Real-time Watch Duration & Level Progression Timer
  useEffect(() => {
    if (loading || error || !episode) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        setSessionSeconds((s) => s + 5);
        onAddWatchSeconds(5);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [loading, error, episode, onAddWatchSeconds]);

  const orderedEpisodes = useMemo(() => {
    return [...(animeDetail?.episodeList || [])].reverse();
  }, [animeDetail?.episodeList]);

  useEffect(() => {
    activeEpBtnRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [orderedEpisodes.length, episodeSlug]);

  const activeServer = episode?.servers?.[selectedServerIdx];
  const activeStreamUrl = activeServer?.url || episode?.streamingUrl || '';

  const advanceToNextServer = (reason: string): boolean => {
    const list = episode?.servers || [];
    if (list.length <= 1) return false;
    triedServersRef.current.add(selectedServerIdx);

    let nextIdx = -1;
    for (let offset = 1; offset < list.length; offset++) {
      const idx = (selectedServerIdx + offset) % list.length;
      if (!triedServersRef.current.has(idx) && list[idx]?.id !== 'upbolt-primary') {
        nextIdx = idx;
        break;
      }
    }
    if (nextIdx === -1) return false;

    setHlsError(null);
    setIsServerReady(false);
    setServerSwitchNotice(`${reason} · Pindah otomatis ke ${list[nextIdx].label}`);
    setSelectedServerIdx(nextIdx);
    return true;
  };

  // Reset ready indicator when switching server or reloading
  useEffect(() => {
    setIsServerReady(false);
  }, [selectedServerIdx, activeStreamUrl, reloadNonce]);

  useEffect(() => {
    if (!serverSwitchNotice) return;
    const timer = setTimeout(() => setServerSwitchNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [serverSwitchNotice]);

  useEffect(() => {
    setHlsError(null);
    if (loading || activeServer?.type !== 'hls' || !activeStreamUrl) return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hls.loadSource(activeStreamUrl);
      hls.attachMedia(videoEl);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        videoEl.play().catch(() => {
          // Autoplay may be blocked by browser policy; user can click play
        });
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            if (!advanceToNextServer('Stream HLS lambat/error')) {
              hls?.startLoad();
            }
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls?.recoverMediaError();
          } else {
            if (!advanceToNextServer('Stream HLS gagal')) {
              setHlsError('Gagal memutar stream HLS. Coba muat ulang atau pilih server lain.');
            }
            hls?.destroy();
          }
        }
      });
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = activeStreamUrl;
      videoEl.play().catch(() => {});
    } else {
      if (!advanceToNextServer('Format HLS tidak didukung')) {
        setHlsError('Browser tidak mendukung pemutaran HLS.');
      }
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, activeServer?.type, activeStreamUrl, reloadNonce]);

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(commentText);
    setCommentText('');
  };

  return (
    <div className="space-y-4 pb-24 pt-2">
      {/* Top Player Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="liquid-glass-pill flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-white"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate font-display text-sm font-bold text-white">
            {episode?.seriesName || 'Memuat Episode...'}
          </p>
          <p className="text-xs text-orange-400">
            {episode ? `Episode ${episode.episodeNumber}` : 'Menyiapkan server'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setReloadNonce((n) => n + 1);
            if (!episode) loadEpisode();
          }}
          aria-label="Muat Ulang Pemutar"
          className="liquid-glass-pill flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-white"
        >
          <RefreshCw className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* 16:9 Cinema Video Player */}
      <div className="liquid-glass overflow-hidden rounded-3xl">
        <div
          ref={playerContainerRef}
          className={`bg-black ${
            isPseudoFullscreen
              ? 'fixed inset-0 z-[150] flex h-dvh w-screen items-center justify-center'
              : isFullscreen
                ? 'relative flex h-screen w-full items-center justify-center'
                : 'relative aspect-video w-full bg-zinc-950'
          }`}
        >
          {isExpanded && (
            <button
              type="button"
              onClick={() => void toggleLandscapeFullscreen()}
              aria-label="Keluar Layar Penuh"
              className="absolute right-4 top-4 z-30 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/25 bg-black/80 px-4 text-xs font-bold text-white shadow-lg"
            >
              <Minimize2 className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          )}
          {loading ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
              <p className="text-xs text-zinc-400">Menghubungkan ke server Wajik45...</p>
            </div>
          ) : error ? (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
              <p className="text-sm font-semibold text-white">{error}</p>
              <button
                type="button"
                onClick={loadEpisode}
                className="liquid-glass-orange mt-3 rounded-full px-4 py-2 text-xs font-semibold text-white"
              >
                Muat Ulang
              </button>
            </div>
          ) : activeStreamUrl ? (
            activeServer?.type === 'hls' || activeServer?.type === 'mp4' ? (
              <div
                className="relative h-full w-full bg-black select-none"
                onPointerDown={handleVideoHoldStart}
                onPointerUp={stopSpeedBoost}
                onPointerLeave={stopSpeedBoost}
                onPointerCancel={stopSpeedBoost}
                onContextMenu={(e) => {
                  if (isBoostingRef.current || holdTimerRef.current !== null) {
                    e.preventDefault();
                  }
                }}
              >
                <video
                  ref={videoRef}
                  key={`${activeServer?.type}-${activeStreamUrl}-${reloadNonce}`}
                  src={activeServer?.type === 'mp4' ? activeStreamUrl : undefined}
                  controls
                  playsInline
                  autoPlay
                  preload="auto"
                  onLoadedMetadata={() => setIsServerReady(true)}
                  onLoadedData={() => setIsServerReady(true)}
                  onCanPlay={() => setIsServerReady(true)}
                  onPlaying={() => setIsServerReady(true)}
                  onError={() => {
                    if (activeServer?.type === 'mp4') {
                      if (!advanceToNextServer('Server MP4 gagal')) {
                        setHlsError('Gagal memutar video MP4. Coba muat ulang atau pilih server lain.');
                      }
                    }
                  }}
                  className="h-full w-full bg-black object-contain"
                />
                {isSpeedBoost && (
                  <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-orange-300/60 bg-black/85 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_8px_24px_rgba(249,115,22,0.45)]">
                    <FastForward className="h-3.5 w-3.5 text-orange-400 animate-pulse" />
                    <span>2x Mempercepat</span>
                  </div>
                )}
                {!isServerReady && !hlsError && (
                  <div className="pointer-events-none absolute top-3 left-3 rounded-full border border-white/15 bg-black/85 px-3 py-1 text-[11px] font-medium text-zinc-200">
                    Menghubungkan {activeServer?.label}...
                  </div>
                )}
                {serverSwitchNotice && (
                  <div className="pointer-events-none absolute top-3 right-3 rounded-full border border-orange-400/40 bg-orange-600/95 px-3 py-1 text-[11px] font-semibold text-white shadow-lg">
                    {serverSwitchNotice}
                  </div>
                )}
                {hlsError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/90 p-4 text-center">
                    <p className="text-xs font-medium text-zinc-200">{hlsError}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHlsError(null);
                          setReloadNonce((n) => n + 1);
                        }}
                        className="liquid-glass-orange rounded-full px-4 py-2 text-xs font-semibold text-white"
                      >
                        Muat Ulang
                      </button>
                      {(episode?.servers?.length || 0) > selectedServerIdx + 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setHlsError(null);
                            setSelectedServerIdx((i) => i + 1);
                          }}
                          className="liquid-glass-subtle rounded-full px-4 py-2 text-xs font-semibold text-zinc-100"
                        >
                          Ganti Server
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative h-full w-full bg-zinc-950">
                <iframe
                  key={`${activeStreamUrl}-${reloadNonce}`}
                  src={activeStreamUrl}
                  title={episode?.title || 'Anime Video Player'}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  onLoad={() => setIsServerReady(true)}
                  className="h-full w-full border-0 bg-zinc-950"
                />
                {serverSwitchNotice && (
                  <div className="pointer-events-none absolute top-3 right-3 rounded-full border border-orange-400/40 bg-orange-600/95 px-3 py-1 text-[11px] font-semibold text-white shadow-lg">
                    {serverSwitchNotice}
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
              <p className="text-sm text-zinc-300">
                Server embed tidak tersedia. Gunakan tombol Unduh / Mirror di bawah.
              </p>
            </div>
          )}
        </div>

        {/* Server Switcher & Prev/Next Bar */}
        {episode && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.12] bg-[#0B0B12]/95 px-3 py-2.5">
            <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto">
              {(episode.servers || []).map((srv, idx) => (
                <button
                  key={`${srv.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setHlsError(null);
                    setServerSwitchNotice(null);
                    triedServersRef.current.delete(idx);
                    setIsServerReady(false);
                    setSelectedServerIdx(idx);
                  }}
                  className={`min-h-[34px] shrink-0 rounded-xl px-3 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    idx === selectedServerIdx
                      ? 'liquid-glass-orange text-white'
                      : 'liquid-glass-subtle text-zinc-200 hover:bg-white/[0.12]'
                  }`}
                >
                  {srv.label}
                </button>
              ))}
              {(activeServer?.type === 'hls' || activeServer?.type === 'mp4') && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    startSpeedBoostNow();
                  }}
                  onPointerUp={stopSpeedBoost}
                  onPointerLeave={stopSpeedBoost}
                  onPointerCancel={stopSpeedBoost}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Tahan untuk mempercepat video 2x"
                  className={`inline-flex min-h-[34px] shrink-0 select-none items-center gap-1 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap transition-colors ${
                    isSpeedBoost
                      ? 'liquid-glass-orange text-white'
                      : 'liquid-glass-subtle text-orange-200 hover:bg-white/[0.12]'
                  }`}
                >
                  <FastForward className="h-3.5 w-3.5" />
                  <span>{isSpeedBoost ? '2x Aktif' : 'Tahan 2x'}</span>
                </button>
              )}
              {activeStreamUrl && (
                <button
                  type="button"
                  onClick={() => void toggleLandscapeFullscreen()}
                  aria-label={isExpanded ? 'Keluar Layar Penuh' : 'Putar Landscape Layar Penuh'}
                  className="liquid-glass-orange inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl px-3 text-[11px] font-bold text-white whitespace-nowrap active:scale-95"
                >
                  {isExpanded ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isExpanded ? 'Keluar' : 'Landscape'}</span>
                </button>
              )}
              {activeStreamUrl && (
                <a
                  href={activeServer?.rawUrl || activeStreamUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-glass-subtle inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl px-3 text-[11px] font-medium text-zinc-200 hover:text-white whitespace-nowrap"
                >
                  <ExternalLink className="h-3 w-3" />
                  Tab Baru
                </a>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {episode.prevEpisodeSlug && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'watch',
                      episodeSlug: episode.prevEpisodeSlug!,
                      animeSlug: episode.seriesSlug,
                      hintPoster: animeDetail?.poster || hintPoster,
                    })
                  }
                  className="liquid-glass-subtle flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold text-zinc-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
              )}
              {episode.nextEpisodeSlug && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'watch',
                      episodeSlug: episode.nextEpisodeSlug!,
                      animeSlug: episode.seriesSlug,
                      hintPoster: animeDetail?.poster || hintPoster,
                    })
                  }
                  className="liquid-glass-orange flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold text-white"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Watch-Time, Level & Gacha Points Strip */}
      <div className="liquid-glass-subtle rounded-2xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span className="font-display font-bold text-white">
              Level {levelInfo.level} ·{' '}
              <span className={levelInfo.rankTier.textClass}>{levelInfo.rank}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-300 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-orange-400" />
            <span>Sesi: +{formatWatchDuration(sessionSeconds)}</span>
            <span>·</span>
            <span>Total: {formatWatchDuration(watchSeconds)}</span>
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${levelInfo.rankTier.barClass} transition-all duration-500`}
            style={{width: `${Math.max(4, levelInfo.progressPercent)}%`}}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums">
          <span>
            {levelInfo.remainingMinutes} mnt lagi ke Level {levelInfo.level + 1}
            {levelInfo.nextRankName ? ` (${levelInfo.nextRankName})` : ''}
          </span>
          <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
            <Coins className="h-3.5 w-3.5" />
            {points} Poin
          </span>
        </div>

        {/* Gacha Point 5-minute bar */}
        <div className="border-t border-white/[0.08] pt-2">
          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="text-zinc-300">
              {showPointReward
                ? `🎉 +${POINTS_PER_WATCH_BLOCK} Poin Gacha diterima!`
                : `Nonton 5 menit = +${POINTS_PER_WATCH_BLOCK} Poin Gacha`}
            </span>
            <span className="font-mono font-bold text-amber-300">
              {formatPointTimer(pointWatchSeconds)} / 5:00
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 transition-all duration-500"
              style={{
                width: `${Math.max(
                  2,
                  Math.min(100, Math.round((pointWatchSeconds / WATCH_SECONDS_PER_POINT_BLOCK) * 100)),
                )}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Title & Action Bar */}
      {episode && (
        <div className="space-y-3">
          <div>
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  name: 'detail',
                  slug: episode.seriesSlug,
                  hintPoster: animeDetail?.poster || hintPoster,
                  hintTitle: episode.seriesName,
                })
              }
              className="text-left font-display text-lg font-bold text-white hover:text-orange-400"
            >
              {episode.seriesName}
            </button>
            <p className="text-xs text-zinc-400">
              Episode {episode.episodeNumber} {episode.releasedOn ? `· ${episode.releasedOn}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLike}
              className={`liquid-glass-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
                isLiked ? 'border-orange-500/50 text-orange-400' : 'text-zinc-200'
              }`}
            >
              <ThumbsUp className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
              <span className="font-mono tabular-nums">{likeCount}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onToggleBookmark({
                  slug: episode.seriesSlug,
                  title: episode.seriesName,
                  poster: animeDetail?.poster || hintPoster || '',
                  type: animeDetail?.type,
                  status: animeDetail?.status,
                  rating: animeDetail?.rating,
                })
              }
              className={`liquid-glass-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
                isBookmarked ? 'border-orange-500/50 text-orange-400' : 'text-zinc-200'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? 'Tersimpan' : 'Simpan'}
            </button>

            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="liquid-glass-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-zinc-200 hover:border-orange-500/40 hover:text-orange-300"
            >
              <Download className="h-4 w-4" />
              Unduh
            </button>

            <button
              type="button"
              onClick={() => {
                onSetEpisodeBanner({
                  episodeSlug,
                  episodeTitle: `${episode.seriesName} Ep ${episode.episodeNumber || '1'}`,
                  poster: animeDetail?.poster || hintPoster || '',
                });
                if (isPremium) {
                  setBannerSavedNotice(true);
                  setTimeout(() => setBannerSavedNotice(false), 2600);
                }
              }}
              className="liquid-glass-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-sky-200 hover:border-sky-400/50 hover:text-white"
            >
              <ImageIcon className="h-4 w-4" />
              {bannerSavedNotice ? 'Banner Dipasang!' : 'Jadikan Banner'}
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Episode Number Selector */}
      {orderedEpisodes.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-sm font-bold text-white">Episode</h2>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {orderedEpisodes.map((ep, idx) => {
              const epSlug = extractEpisodeSlug(ep.href);
              const isCurrent = epSlug === episodeSlug;
              return (
                <button
                  key={`${epSlug}-${idx}`}
                  ref={isCurrent ? activeEpBtnRef : null}
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'watch',
                      episodeSlug: epSlug,
                      animeSlug: episode?.seriesSlug || animeSlugHint,
                      hintPoster: animeDetail?.poster || hintPoster,
                    })
                  }
                  className={`flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl px-3 font-mono text-xs font-bold tabular-nums transition-colors ${
                    isCurrent
                      ? 'liquid-glass-orange text-white'
                      : 'liquid-glass-subtle text-zinc-200 hover:bg-white/[0.12]'
                  }`}
                >
                  {ep.episode}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Komentar Section */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-white">
            Komentar ({comments.length})
          </h2>
          <span className="text-xs text-zinc-400">Terbaru</span>
        </div>

        <div className="space-y-2.5">
          {comments.length === 0 ? (
            <p className="liquid-glass-subtle rounded-2xl py-6 text-center text-xs text-zinc-400">
              Belum ada komentar. Jadilah yang pertama berkomentar.
            </p>
          ) : (
            comments.map((c) => (
              <CommentCard
                key={c.id}
                comment={c}
                isCurrentUserPremium={isPremium}
                localAvatarDataUrl={localAvatarDataUrl}
              />
            ))
          )}
        </div>

        <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Tulis komentar..."
            className="liquid-glass-subtle min-h-[44px] flex-1 rounded-full px-4 text-sm text-white placeholder-zinc-400 focus:border-orange-500/50 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Kirim Komentar"
            className="liquid-glass-orange flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>

      {/* Liquid Glass Download Modal */}
      {showDownloadModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4">
          <div className="liquid-glass w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[80vh] flex flex-col">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/25 sm:hidden" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-white">Unduh Episode</h3>
                <p className="text-xs text-zinc-300">Pilih format & resolusi (MP4 / MKV)</p>
              </div>
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                aria-label="Tutup Unduh"
                className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              {(episode?.download || []).length === 0 ? (
                <p className="text-center text-sm text-zinc-400 py-6">
                  Link unduhan belum tersedia untuk episode ini.
                </p>
              ) : (
                (episode?.download || []).map((fmt) => (
                  <div key={fmt.title} className="space-y-2">
                    <p className="font-mono text-xs font-bold uppercase text-orange-400">
                      Format {fmt.title}
                    </p>
                    <div className="space-y-2">
                      {(fmt.qualityList || []).map((q) => (
                        <div
                          key={q.title}
                          className="liquid-glass-subtle rounded-2xl p-3"
                        >
                          <p className="mb-2 font-mono text-xs font-semibold text-white">
                            {q.title}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(q.urlList || []).map((link) => (
                              <a
                                key={`${q.title}-${link.title}`}
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="liquid-glass-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:border-orange-400/50 hover:text-orange-300"
                              >
                                <Download className="h-3.5 w-3.5" />
                                {link.title}
                              </a>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
