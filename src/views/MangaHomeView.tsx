import {BookOpen, ChevronRight, Clock, Flame, RefreshCw, Search, Sparkles} from 'lucide-react';
import {MangaCard} from '../components/MangaCard';
import {formatRelativeTime} from '../lib/api';
import type {ActiveRoute} from '../types/anime';
import {MANGA_GENRES, type MangaHomeData, type MangaListItem, type MangaReadHistoryItem} from '../types/manga';

interface MangaHomeViewProps {
  data: MangaHomeData | null;
  history: MangaReadHistoryItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function MangaHomeView({
  data,
  history,
  loading,
  error,
  onRetry,
  onNavigate,
}: MangaHomeViewProps) {
  const openDetail = (item: MangaListItem) => {
    onNavigate({
      name: 'manga-detail',
      slug: item.slug,
      hintCover: item.cover,
      hintTitle: item.title,
    });
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 pb-28 pt-4">
        <div className="h-56 sm:h-72 w-full animate-pulse rounded-3xl bg-white/[0.06]" />
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {Array.from({length: 6}).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[3/4] animate-pulse rounded-2xl bg-white/[0.06]" />
              <div className="h-3 w-3/4 animate-pulse rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="pb-28 pt-8">
        <div className="liquid-glass rounded-3xl p-8 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-sky-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-white">Gagal memuat katalog Manga</h2>
          <p className="mt-1 text-xs text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  const hot = data?.hot || [];
  const latest = data?.latest || [];
  const recommended = data?.recommended || [];
  const manhwa = data?.popularManhwa || [];
  const manhua = data?.popularManhua || [];
  const featured = hot[0] || recommended[0] || latest[0];

  return (
    <div className="space-y-7 pb-28 pt-4">
      {/* Hero Banner */}
      {featured && (
        <section className="relative overflow-hidden rounded-3xl border border-sky-400/20 bg-[#0d111d]">
          {featured.cover && (
            <img
              src={featured.cover}
              alt={featured.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-40"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#07070B] via-[#07070B]/85 to-transparent" />
          <div className="relative z-10 flex flex-col justify-end p-5 sm:p-8 min-h-[220px] sm:min-h-[270px] max-w-2xl">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                <Flame className="h-3 w-3" />
                Komik Populer
              </span>
              <span className="rounded-full border border-white/20 bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                {featured.type}
              </span>
              {featured.latestChapter && (
                <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
                  {featured.latestChapter}
                </span>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight text-white line-clamp-2">
              {featured.title}
            </h1>
            {featured.synopsis && (
              <p className="mt-2 line-clamp-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                {featured.synopsis}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => openDetail(featured)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-sky-500 px-5 text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(14,165,233,0.6)] hover:bg-sky-400 active:scale-95 transition-transform"
              >
                <BookOpen className="h-4 w-4" />
                Baca Sekarang
              </button>
              <button
                type="button"
                onClick={() => onNavigate({name: 'manga-search'})}
                className="liquid-glass-subtle inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-zinc-100 hover:bg-white/[0.12]"
              >
                <Search className="h-3.5 w-3.5 text-sky-400" />
                Cari Judul
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Type Filters */}
      <section className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {[
          {label: 'Semua Komik', type: 'all' as const},
          {label: 'Manga (Jepang)', type: 'manga' as const},
          {label: 'Manhwa (Korea)', type: 'manhwa' as const},
          {label: 'Manhua (China)', type: 'manhua' as const},
        ].map((chip) => (
          <button
            key={chip.type}
            type="button"
            onClick={() => onNavigate({name: 'manga-catalog', initialType: chip.type})}
            className="liquid-glass-subtle shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-sky-400/50 hover:text-sky-300 transition-colors"
          >
            {chip.label}
          </button>
        ))}
        {MANGA_GENRES.slice(0, 6).map((g) => (
          <button
            key={g.slug}
            type="button"
            onClick={() => onNavigate({name: 'manga-catalog', initialGenre: g.slug})}
            className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-sky-400/40 hover:text-sky-300 transition-colors"
          >
            {g.label}
          </button>
        ))}
      </section>

      {/* Continue Reading */}
      {history.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-bold text-white">
              <Clock className="h-4.5 w-4.5 text-sky-400" />
              Lanjut Baca
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({name: 'tabs', tab: 'koleksi'})}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-sky-400 hover:underline"
            >
              Semua <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {history.slice(0, 8).map((item) => (
              <button
                key={item.mangaSlug}
                type="button"
                onClick={() =>
                  onNavigate({
                    name: 'manga-reader',
                    chapterSlug: item.chapterSlug,
                    mangaSlug: item.mangaSlug,
                    mangaTitle: item.mangaTitle,
                    hintCover: item.cover,
                  })
                }
                className="liquid-glass-subtle flex w-[235px] shrink-0 items-center gap-3 rounded-2xl p-2 text-left hover:border-sky-400/40 transition-colors"
              >
                <div className="h-16 w-12 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                  {item.cover ? (
                    <img src={item.cover} alt={item.mangaTitle} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sky-400">
                      <BookOpen className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">{item.mangaTitle}</p>
                  <p className="mt-0.5 truncate text-[11px] font-semibold text-sky-400">
                    {item.chapterLabel}
                  </p>
                  <p className="mt-0.5 text-[10px] text-zinc-400">{formatRelativeTime(item.readAt)}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Hot & Populer */}
      {hot.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-bold text-white">
              <Flame className="h-4.5 w-4.5 text-rose-400" />
              Hot & Populer
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({name: 'manga-catalog', initialType: 'all'})}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-sky-400 hover:underline"
            >
              Lihat Semua <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {hot.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} compact />
            ))}
          </div>
        </section>
      )}

      {/* Update Terbaru */}
      {latest.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-bold text-white">
              <Sparkles className="h-4.5 w-4.5 text-sky-400" />
              Update Terbaru Sub Indo
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({name: 'manga-catalog', initialType: 'all'})}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-sky-400 hover:underline"
            >
              Katalog <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {latest.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} />
            ))}
          </div>
        </section>
      )}

      {/* Manhwa Korea Populer */}
      {manhwa.length > 0 && (
        <section className="scroll-section-opt space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              Manhwa Korea Terbaik
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({name: 'manga-catalog', initialType: 'manhwa'})}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-sky-400 hover:underline"
            >
              Semua <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {manhwa.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} compact />
            ))}
          </div>
        </section>
      )}

      {/* Manhua China Populer */}
      {manhua.length > 0 && (
        <section className="scroll-section-opt space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              Manhua Populer
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({name: 'manga-catalog', initialType: 'manhua'})}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-sky-400 hover:underline"
            >
              Semua <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {manhua.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} compact />
            ))}
          </div>
        </section>
      )}

      {/* Rekomendasi */}
      {recommended.length > 0 && (
        <section className="scroll-section-opt space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              Rekomendasi Pilihan
            </h2>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {recommended.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
