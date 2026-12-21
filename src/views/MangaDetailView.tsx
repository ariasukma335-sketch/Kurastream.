import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  BookOpen,
  Check,
  Loader2,
  Search,
} from 'lucide-react';
import {fetchMangaDetail} from '../lib/mangaApi';
import type {ActiveRoute} from '../types/anime';
import type {MangaChapterSummary, MangaDetail, SavedManga} from '../types/manga';

interface MangaDetailViewProps {
  slug: string;
  hintCover?: string;
  hintTitle?: string;
  isBookmarked: boolean;
  isChapterRead: (mangaSlug: string, chapterSlug: string) => boolean;
  onToggleBookmark: (item: Omit<SavedManga, 'savedAt'>) => void;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

const CHAPTERS_PAGE_SIZE = 60;

export function MangaDetailView({
  slug,
  hintCover,
  hintTitle,
  isBookmarked,
  isChapterRead,
  onToggleBookmark,
  onBack,
  onNavigate,
}: MangaDetailViewProps) {
  const [detail, setDetail] = useState<MangaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chapterQuery, setChapterQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [visibleCount, setVisibleCount] = useState(CHAPTERS_PAGE_SIZE);
  const [expandSynopsis, setExpandSynopsis] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setVisibleCount(CHAPTERS_PAGE_SIZE);
    setChapterQuery('');
    fetchMangaDetail(slug)
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat detail manga');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const filteredChapters = useMemo(() => {
    const list = detail?.chapters || [];
    const ordered = sortAsc ? [...list].reverse() : list;
    const q = chapterQuery.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter(
      (c) => c.title.toLowerCase().includes(q) || c.chapter.toLowerCase().includes(q),
    );
  }, [detail?.chapters, sortAsc, chapterQuery]);

  const shownChapters = filteredChapters.slice(0, visibleCount);
  const firstChapter = detail?.chapters?.[detail.chapters.length - 1];
  const latestChapter = detail?.chapters?.[0];

  const openChapter = (ch: MangaChapterSummary) => {
    onNavigate({
      name: 'manga-reader',
      chapterSlug: ch.slug,
      mangaSlug: detail?.slug || slug,
      mangaTitle: detail?.title || hintTitle,
      hintCover: detail?.cover || hintCover,
    });
  };

  return (
    <div className="space-y-6 pb-28 pt-4">
      <button
        type="button"
        onClick={onBack}
        className="liquid-glass-subtle inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-zinc-200 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </button>

      {loading && !detail ? (
        <div className="liquid-glass rounded-3xl p-6">
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="mx-auto sm:mx-0 aspect-[3/4] w-40 sm:w-48 shrink-0 overflow-hidden rounded-2xl bg-white/[0.06]">
              {hintCover ? (
                <img src={hintCover} alt={hintTitle || ''} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full animate-pulse" />
              )}
            </div>
            <div className="flex-1 space-y-3">
              <h1 className="font-display text-xl font-bold text-white">
                {hintTitle || 'Memuat detail manga...'}
              </h1>
              <div className="flex items-center gap-2 text-xs text-sky-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Mengambil daftar chapter lengkap...
              </div>
            </div>
          </div>
        </div>
      ) : error && !detail ? (
        <div className="liquid-glass rounded-3xl p-8 text-center">
          <p className="text-sm text-rose-300">{error}</p>
        </div>
      ) : detail ? (
        <>
          {/* Hero Detail Card */}
          <section className="liquid-glass rounded-3xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-5">
              <div className="mx-auto sm:mx-0 aspect-[3/4] w-40 sm:w-48 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-zinc-900">
                {detail.cover ? (
                  <img src={detail.cover} alt={detail.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sky-400">
                    <BookOpen className="h-10 w-10" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sky-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                    {detail.type}
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                    {detail.status}
                  </span>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    {detail.source === 'komiku' ? 'Sub Indo' : 'MangaDex ID/EN'}
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-mono text-zinc-300">
                    {detail.chapters.length} Chapter
                  </span>
                </div>

                <div>
                  <h1 className="font-display text-2xl font-extrabold text-white leading-tight">
                    {detail.title}
                  </h1>
                  {detail.altTitle && (
                    <p className="mt-0.5 text-xs text-zinc-400 line-clamp-1">{detail.altTitle}</p>
                  )}
                  {detail.author && (
                    <p className="mt-1 text-xs text-zinc-300">
                      Penulis: <span className="font-semibold text-white">{detail.author}</span>
                    </p>
                  )}
                </div>

                {detail.genres.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {detail.genres.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() =>
                          onNavigate({
                            name: 'manga-catalog',
                            initialGenre: g.toLowerCase().replace(/\s+/g, '-'),
                          })
                        }
                        className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-sky-400/50 hover:text-sky-300"
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed text-zinc-300 ${
                      expandSynopsis ? '' : 'line-clamp-3'
                    }`}
                  >
                    {detail.synopsis}
                  </p>
                  {detail.synopsis.length > 180 && (
                    <button
                      type="button"
                      onClick={() => setExpandSynopsis((v) => !v)}
                      className="mt-1 text-[11px] font-bold text-sky-400 hover:underline"
                    >
                      {expandSynopsis ? 'Tutup sinopsis' : 'Baca selengkapnya'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {firstChapter && (
                    <button
                      type="button"
                      onClick={() => openChapter(firstChapter)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-sky-500 px-5 text-xs font-bold text-white hover:bg-sky-400 active:scale-95 transition-transform"
                    >
                      <BookOpen className="h-4 w-4" />
                      Mulai Ch. {firstChapter.chapter}
                    </button>
                  )}
                  {latestChapter && latestChapter.slug !== firstChapter?.slug && (
                    <button
                      type="button"
                      onClick={() => openChapter(latestChapter)}
                      className="liquid-glass-subtle inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-xs font-bold text-sky-300 hover:border-sky-400/50"
                    >
                      Terbaru: Ch. {latestChapter.chapter}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onToggleBookmark({
                        slug: detail.slug,
                        title: detail.title,
                        cover: detail.cover,
                        type: detail.type,
                        status: detail.status,
                      })
                    }
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-colors ${
                      isBookmarked
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                        : 'border-white/15 bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    {isBookmarked ? 'Tersimpan' : 'Simpan'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Complete Chapter List */}
          <section className="liquid-glass rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="font-display text-base font-bold text-white">
                Daftar Chapter ({filteredChapters.length})
              </h2>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="flex flex-1 sm:w-48 items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                  <input
                    type="text"
                    value={chapterQuery}
                    onChange={(e) => {
                      setChapterQuery(e.target.value);
                      setVisibleCount(CHAPTERS_PAGE_SIZE);
                    }}
                    placeholder="Cari nomor chapter..."
                    className="w-full bg-transparent text-xs text-white placeholder-zinc-400 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSortAsc((v) => !v)}
                  className="liquid-glass-subtle inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full px-3 text-[11px] font-bold text-zinc-200"
                >
                  <ArrowUpDown className="h-3.5 w-3.5 text-sky-400" />
                  {sortAsc ? 'Terlama' : 'Terbaru'}
                </button>
              </div>
            </div>

            {shownChapters.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                Belum ada chapter tersedia untuk judul ini.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {shownChapters.map((ch) => {
                  const read = isChapterRead(detail.slug, ch.slug);
                  return (
                    <button
                      key={ch.slug}
                      type="button"
                      onClick={() => openChapter(ch)}
                      className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                        read
                          ? 'border-white/8 bg-white/[0.02] text-zinc-400'
                          : 'border-white/12 bg-white/[0.045] text-zinc-100 hover:border-sky-400/50 hover:bg-sky-500/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">{ch.title}</p>
                        {ch.date && <p className="mt-0.5 text-[10px] text-zinc-500">{ch.date}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-zinc-300">
                          {ch.lang}
                        </span>
                        {read && <Check className="h-3.5 w-3.5 text-sky-400" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {filteredChapters.length > visibleCount && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 100)}
                  className="liquid-glass-subtle min-h-[40px] rounded-full px-5 text-xs font-bold text-sky-300 hover:border-sky-400/50"
                >
                  Tampilkan lebih banyak ({filteredChapters.length - visibleCount} tersisa)
                </button>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
