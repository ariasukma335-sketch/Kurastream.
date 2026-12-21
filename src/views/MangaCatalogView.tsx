import {useCallback, useEffect, useState} from 'react';
import {ArrowLeft, Loader2, Search} from 'lucide-react';
import {MangaCard} from '../components/MangaCard';
import {fetchMangaByGenre, fetchMangaList} from '../lib/mangaApi';
import type {ActiveRoute} from '../types/anime';
import {MANGA_GENRES, type MangaListItem, type MangaSortOption, type MangaTypeFilter} from '../types/manga';

interface MangaCatalogViewProps {
  initialGenre?: string;
  initialType?: MangaTypeFilter;
  showBack?: boolean;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function MangaCatalogView({
  initialGenre,
  initialType = 'all',
  showBack = false,
  onBack,
  onNavigate,
}: MangaCatalogViewProps) {
  const [typeFilter, setTypeFilter] = useState<MangaTypeFilter>(initialType);
  const [sort, setSort] = useState<MangaSortOption>('popular');
  const [activeGenre, setActiveGenre] = useState<string>(initialGenre || '');
  const [items, setItems] = useState<MangaListItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActiveGenre(initialGenre || '');
  }, [initialGenre]);

  useEffect(() => {
    setTypeFilter(initialType);
  }, [initialType]);

  const loadPage = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = activeGenre
          ? await fetchMangaByGenre(activeGenre, targetPage)
          : await fetchMangaList({type: typeFilter, sort, page: targetPage});
        setPage(targetPage);
        setHasMore(res.hasMore);
        setItems((prev) => {
          if (!append) return res.data;
          const seen = new Set(prev.map((p) => p.slug));
          return [...prev, ...res.data.filter((d) => !seen.has(d.slug))];
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat katalog manga');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [activeGenre, typeFilter, sort],
  );

  useEffect(() => {
    void loadPage(1, false);
  }, [loadPage]);

  const openDetail = (item: MangaListItem) => {
    onNavigate({
      name: 'manga-detail',
      slug: item.slug,
      hintCover: item.cover,
      hintTitle: item.title,
    });
  };

  return (
    <div className="space-y-5 pb-28 pt-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {showBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali"
              className="liquid-glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-200 hover:text-white"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold text-white truncate">
              {activeGenre
                ? `Genre: ${MANGA_GENRES.find((g) => g.slug === activeGenre)?.label || activeGenre}`
                : 'Katalog Manga Lengkap'}
            </h1>
            <p className="text-xs text-zinc-400">
              Manga, Manhwa & Manhua Sub Indo + pencarian global MangaDex
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({name: 'manga-search'})}
          className="liquid-glass-subtle inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-sky-300"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Cari</span>
        </button>
      </div>

      {/* Type + Sort Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              {id: 'all', label: 'Semua'},
              {id: 'manga', label: 'Manga'},
              {id: 'manhwa', label: 'Manhwa'},
              {id: 'manhua', label: 'Manhua'},
            ] as Array<{id: MangaTypeFilter; label: string}>
          ).map((t) => {
            const active = !activeGenre && typeFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveGenre('');
                  setTypeFilter(t.id);
                }}
                className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-sky-500 text-white'
                    : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {!activeGenre && (
          <div className="liquid-glass-subtle inline-flex rounded-full p-0.5">
            {(
              [
                {id: 'popular', label: 'Populer'},
                {id: 'latest', label: 'Terbaru'},
              ] as Array<{id: MangaSortOption; label: string}>
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSort(s.id)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  sort === s.id ? 'bg-sky-500 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Genre Chips */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveGenre('')}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
            !activeGenre
              ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
              : 'border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
          }`}
        >
          Semua Genre
        </button>
        {MANGA_GENRES.map((g) => (
          <button
            key={g.slug}
            type="button"
            onClick={() => setActiveGenre(g.slug)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              activeGenre === g.slug
                ? 'border border-sky-400/60 bg-sky-500 text-white'
                : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:border-sky-400/35 hover:text-sky-200'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="liquid-glass-subtle rounded-2xl p-4 text-center text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
          {Array.from({length: 12}).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="aspect-[3/4] animate-pulse rounded-2xl bg-white/[0.06]" />
              <div className="h-3 w-3/4 animate-pulse rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="liquid-glass-subtle rounded-3xl p-8 text-center text-sm text-zinc-400">
          Tidak ada komik ditemukan untuk filter ini.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {items.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadPage(page + 1, true)}
                className="liquid-glass-subtle inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 text-xs font-bold text-sky-300 hover:border-sky-400/50 disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingMore ? 'Memuat...' : 'Muat Lebih Banyak'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
