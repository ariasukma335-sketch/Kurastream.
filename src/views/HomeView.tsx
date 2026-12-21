import {useEffect, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Gamepad2,
  Play,
  RefreshCw,
} from 'lucide-react';
import {AnimePoster} from '../components/AnimePoster';
import {formatRelativeTime} from '../lib/api';
import type {
  ActiveRoute,
  HomeAnimeItem,
  ScheduleDayGroup,
  WatchHistoryItem,
} from '../types/anime';

interface HomeViewProps {
  popularToday: HomeAnimeItem[];
  latestRelease: HomeAnimeItem[];
  schedule: ScheduleDayGroup[];
  history: WatchHistoryItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenMinigame: () => void;
}

const QUICK_GENRES = [
  'Action',
  'Adventure',
  'Fantasy',
  'Isekai',
  'Romance',
  'Comedy',
  'Shounen',
  'Sci-Fi',
  'Drama',
  'Slice of Life',
  'Supernatural',
  'Mystery',
  'Sports',
];

const DAY_LABELS: Record<string, string> = {
  Monday: 'Senin',
  Tuesday: 'Selasa',
  Wednesday: 'Rabu',
  Thursday: 'Kamis',
  Friday: 'Jumat',
  Saturday: 'Sabtu',
  Sunday: 'Minggu',
};

export function HomeView({
  popularToday,
  latestRelease,
  schedule,
  history,
  loading,
  error,
  onRetry,
  onNavigate,
  onOpenMinigame,
}: HomeViewProps) {
  const [heroIndex, setHeroIndex] = useState(0);
  const [discoverTab, setDiscoverTab] = useState<'genre' | 'katalog'>('genre');
  const [selectedDay, setSelectedDay] = useState<string>('');
  const heroSwipeX = useState<{start: number | null}>({start: null})[0];

  const heroSlides = popularToday.length > 0 ? popularToday.slice(0, 6) : latestRelease.slice(0, 6);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    let lastScrollTs = 0;
    const onScroll = () => {
      lastScrollTs = Date.now();
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    const timer = setInterval(() => {
      if (Date.now() - lastScrollTs < 1500) return;
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [heroSlides.length]);

  useEffect(() => {
    if (schedule.length > 0 && !selectedDay) {
      const todayEn = new Date().toLocaleDateString('en-US', {weekday: 'long'});
      const match = schedule.find((s) => s.day.toLowerCase() === todayEn.toLowerCase());
      setSelectedDay(match ? match.day : schedule[0].day);
    }
  }, [schedule, selectedDay]);

  const activeHero = heroSlides[heroIndex % Math.max(1, heroSlides.length)];
  const activeDayGroup = schedule.find((s) => s.day === selectedDay) || schedule[0];

  if (loading && popularToday.length === 0 && latestRelease.length === 0) {
    return (
      <div className="space-y-5 pb-24 pt-4">
        <div className="h-14 animate-pulse rounded-2xl bg-white/[0.08]" />
        <div className="h-64 sm:h-80 animate-pulse rounded-3xl bg-white/[0.08]" />
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {Array.from({length: 6}).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-white/[0.08]" />
          ))}
        </div>
      </div>
    );
  }

  if (error && popularToday.length === 0 && latestRelease.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <div className="liquid-glass max-w-md rounded-3xl p-6">
          <p className="font-display text-base font-bold text-white">Koneksi Wajik45 API Terganggu</p>
          <p className="mt-1.5 text-sm text-zinc-300">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="liquid-glass-orange mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28 pt-3">
      {/* Top Minigame Banner */}
      <button
        type="button"
        onClick={onOpenMinigame}
        className="liquid-glass-subtle flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition-transform duration-150 hover:bg-white/[0.12] active:scale-[0.99]"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/25 text-orange-300 border border-orange-400/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-white">Minigame</p>
            <p className="text-xs text-zinc-300">Main santai sambil tunggu episode baru</p>
          </div>
        </div>
        <span className="liquid-glass-subtle rounded-xl px-3 py-1.5 font-mono text-xs font-semibold text-zinc-100">
          XO
        </span>
      </button>

      {/* Hero Carousel Banner with Luminous Liquid Glass Dock (Swipeable!) */}
      {activeHero && (
        <section
          aria-label="Anime Unggulan"
          onPointerDown={(e) => {
            heroSwipeX.start = e.clientX;
          }}
          onPointerUp={(e) => {
            if (heroSwipeX.start !== null && heroSlides.length > 1) {
              const delta = e.clientX - heroSwipeX.start;
              if (delta > 40) {
                setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
              } else if (delta < -40) {
                setHeroIndex((prev) => (prev + 1) % heroSlides.length);
              }
            }
            heroSwipeX.start = null;
          }}
          className="relative select-none overflow-hidden rounded-3xl border border-white/20"
        >
          <div className="relative h-[330px] sm:h-[400px] lg:h-[450px] w-full">
            <AnimePoster
              src={activeHero.poster}
              alt={activeHero.seriesName}
              className="h-full w-full object-cover object-center scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15" />

            {/* Carousel Left/Right Liquid Glass Controls */}
            {heroSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                  }
                  aria-label="Slide Sebelumnya"
                  className="liquid-glass-pill absolute left-3 top-1/3 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full text-white hover:scale-105"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                  aria-label="Slide Berikutnya"
                  className="liquid-glass-pill absolute right-3 top-1/3 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full text-white hover:scale-105"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Floating Liquid Glass Info Dock */}
            <div className="absolute inset-x-3 bottom-3 sm:inset-x-5 sm:bottom-5">
              <div className="liquid-glass rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-200">
                  <span>{activeHero.type || 'TV'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-orange-300 font-semibold">
                    {activeHero.status || 'TAYANG'}
                  </span>
                  {activeHero.episode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{activeHero.episode}</span>
                    </>
                  )}
                </div>

                <h1 className="mt-1 max-w-2xl font-display text-xl sm:text-3xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                  {activeHero.seriesName}
                </h1>

                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        name: 'watch',
                        episodeSlug: activeHero.episodeSlug,
                        animeSlug: activeHero.slug,
                        hintPoster: activeHero.poster,
                      })
                    }
                    className="liquid-glass-orange inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold text-white transition-transform active:scale-95"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Tonton Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        name: 'detail',
                        slug: activeHero.slug,
                        hintPoster: activeHero.poster,
                        hintTitle: activeHero.seriesName,
                      })
                    }
                    className="liquid-glass-pill inline-flex min-h-[42px] items-center rounded-full px-5 py-2 text-xs sm:text-sm font-semibold text-white transition-transform hover:scale-[1.02] active:scale-95"
                  >
                    Info Lengkap
                  </button>
                </div>

                {/* Pagination Bars */}
                <div className="mt-3.5 flex items-center gap-1.5">
                  {heroSlides.map((slide, idx) => (
                    <button
                      key={`${slide.slug}-${idx}`}
                      type="button"
                      aria-label={`Pilih slide ${idx + 1}`}
                      onClick={() => setHeroIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === heroIndex ? 'w-6 bg-orange-400' : 'w-2 bg-white/35 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Populer Hari Ini */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            <h2 className="font-display text-lg font-bold text-white">Populer Hari Ini</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'katalog'})}
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-zinc-300 hover:text-orange-400"
          >
            Lihat semua
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
          {popularToday.map((item, idx) => (
            <button
              key={`${item.slug}-${idx}`}
              type="button"
              onClick={() =>
                onNavigate({
                  name: 'detail',
                  slug: item.slug,
                  hintPoster: item.poster,
                  hintTitle: item.seriesName,
                })
              }
              className="group w-36 sm:w-44 shrink-0 text-left"
            >
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/15 bg-zinc-900">
                <AnimePoster
                  src={item.poster}
                  alt={item.seriesName}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                <span className="liquid-glass-orange absolute left-2 top-2 rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                  #{idx + 1}
                </span>
                <div className="liquid-glass-subtle absolute inset-x-2 bottom-2 flex items-center justify-between rounded-xl px-2 py-1 text-[10px] font-medium text-zinc-100">
                  <span>{item.type || 'TV'}</span>
                  <span className="font-mono text-orange-300 tabular-nums">
                    {item.episode || ''}
                  </span>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-xs font-semibold text-zinc-100 group-hover:text-orange-400">
                {item.seriesName}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Genre & Katalog Filter Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="liquid-glass-subtle flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setDiscoverTab('genre')}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                discoverTab === 'genre'
                  ? 'bg-orange-500 text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Genre
            </button>
            <button
              type="button"
              onClick={() => {
                setDiscoverTab('katalog');
                onNavigate({name: 'tabs', tab: 'katalog'});
              }}
              className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                discoverTab === 'katalog'
                  ? 'bg-orange-500 text-white'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Katalog A-Z
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'katalog'})}
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-zinc-300 hover:text-orange-400"
          >
            Lihat semua
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {QUICK_GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => onNavigate({name: 'catalog', initialGenre: genre})}
              className="liquid-glass-subtle min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-orange-400/50 hover:text-orange-300 whitespace-nowrap"
            >
              {genre}
            </button>
          ))}
        </div>
      </section>

      {/* Lanjutkan Nonton (Continue Watching) */}
      {history.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Lanjutkan Nonton</h2>
            <p className="text-xs text-zinc-400">Lanjut dari episode terakhir ditonton</p>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {history.slice(0, 10).map((item) => (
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
                className="group w-56 shrink-0 text-left"
              >
                <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/20 bg-zinc-900">
                  <AnimePoster
                    src={item.poster}
                    alt={item.animeTitle}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute left-2.5 top-2 text-[11px] font-medium text-zinc-200">
                    {formatRelativeTime(item.watchedAt)}
                  </div>
                  <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between">
                    <span className="liquid-glass-orange rounded-md px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                      EP {item.episodeNumber}
                    </span>
                    <span className="liquid-glass-pill flex h-7 w-7 items-center justify-center rounded-full text-white">
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 truncate text-xs font-semibold text-zinc-100 group-hover:text-orange-400">
                  {item.animeTitle}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Jadwal Rilis Mingguan */}
      {schedule.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {DAY_LABELS[activeDayGroup?.day || ''] || activeDayGroup?.day || 'Jadwal Tayang'}
              </h2>
              <p className="text-xs text-zinc-400">Jadwal rilis episode mingguan</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({name: 'tabs', tab: 'katalog'})}
              className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-zinc-300 hover:text-orange-400"
            >
              Semua Anime
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {schedule.map((group) => {
              const active = group.day === activeDayGroup?.day;
              return (
                <button
                  key={group.day}
                  type="button"
                  onClick={() => setSelectedDay(group.day)}
                  className={`min-h-[38px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'liquid-glass-orange text-white'
                      : 'liquid-glass-subtle text-zinc-300 hover:text-white'
                  }`}
                >
                  {DAY_LABELS[group.day] || group.day}
                </button>
              );
            })}
          </div>

          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {(activeDayGroup?.animeList || []).map((item, idx) => (
              <button
                key={`${item.slug}-${idx}`}
                type="button"
                onClick={() =>
                  onNavigate({
                    name: 'detail',
                    slug: item.slug,
                    hintPoster: item.poster,
                    hintTitle: item.title,
                  })
                }
                className="group w-36 sm:w-44 shrink-0 text-left"
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/20 bg-zinc-900">
                  <AnimePoster
                    src={item.poster}
                    alt={item.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                  <span className="liquid-glass-subtle absolute left-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-medium text-zinc-100">
                    {item.status === 'released' ? 'Baru Update' : item.status}
                  </span>
                  <div className="liquid-glass-subtle absolute inset-x-2 bottom-2 flex items-center justify-between rounded-xl px-2 py-1 text-[10px] text-zinc-100">
                    <span>{item.type || 'TV'}</span>
                    <span className="font-mono text-orange-300 tabular-nums">
                      {item.episode ? `EP ${item.episode}` : 'Ongoing'}
                    </span>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold text-zinc-100 group-hover:text-orange-400">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Rilis Terbaru (Full Grid) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Rilis Terbaru</h2>
            <p className="text-xs text-zinc-400">Episode terbaru subtitle Indonesia</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({name: 'tabs', tab: 'katalog'})}
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-zinc-300 hover:text-orange-400"
          >
            Jelajahi 450+ Anime
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
          {latestRelease.map((item, idx) => (
            <button
              key={`${item.episodeSlug}-${idx}`}
              type="button"
              onClick={() =>
                onNavigate({
                  name: 'detail',
                  slug: item.slug,
                  hintPoster: item.poster,
                  hintTitle: item.seriesName,
                })
              }
              className="group text-left"
            >
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/15 bg-zinc-900">
                <AnimePoster
                  src={item.poster}
                  alt={item.seriesName}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                {item.score && (
                  <span className="liquid-glass-subtle absolute right-2 top-2 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300 tabular-nums">
                    ★ {item.score}
                  </span>
                )}
                <div className="liquid-glass-subtle absolute inset-x-2 bottom-2 flex items-center justify-between rounded-xl px-2 py-1 text-[10px] text-zinc-100">
                  <span>{item.type || 'TV'}</span>
                  <span className="font-mono font-semibold text-orange-300 tabular-nums">
                    {item.episode || 'Baru'}
                  </span>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-xs font-semibold text-zinc-100 group-hover:text-orange-400">
                {item.seriesName}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                {item.releaseTime || item.status || 'Sub Indo'}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
