import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Columns2,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Rows3,
  X,
} from 'lucide-react';
import {fetchMangaChapter, fetchMangaDetail} from '../lib/mangaApi';
import type {ActiveRoute} from '../types/anime';
import type {MangaChapterDetail, MangaChapterSummary, MangaReadHistoryItem} from '../types/manga';

interface MangaReaderViewProps {
  chapterSlug: string;
  mangaSlugHint?: string;
  mangaTitleHint?: string;
  hintCover?: string;
  isChapterRead: (mangaSlug: string, chapterSlug: string) => boolean;
  onRecordRead: (entry: Omit<MangaReadHistoryItem, 'readAt'>) => void;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function MangaReaderView({
  chapterSlug,
  mangaSlugHint,
  mangaTitleHint,
  hintCover,
  isChapterRead,
  onRecordRead,
  onBack,
  onNavigate,
}: MangaReaderViewProps) {
  const [chapter, setChapter] = useState<MangaChapterDetail | null>(null);
  const [chaptersList, setChaptersList] = useState<MangaChapterSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [readMode, setReadMode] = useState<'scroll' | 'page'>('scroll');
  const [pageIdx, setPageIdx] = useState(0);
  const [wideMode, setWideMode] = useState(true);
  const [useDirect, setUseDirect] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [showChapterSheet, setShowChapterSheet] = useState(false);
  const [failedPages, setFailedPages] = useState<Record<number, number>>({});
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPageIdx(0);
    setFailedPages({});
    window.scrollTo({top: 0, behavior: 'auto'});

    fetchMangaChapter(chapterSlug)
      .then((ch) => {
        if (cancelled) return;
        setChapter(ch);
        const targetMangaSlug = ch.mangaSlug || mangaSlugHint || '';
        const targetMangaTitle = ch.mangaTitle || mangaTitleHint || 'Manga';
        onRecordRead({
          mangaSlug: targetMangaSlug || chapterSlug,
          mangaTitle: targetMangaTitle,
          cover: hintCover || '',
          chapterSlug: ch.slug,
          chapterLabel: ch.title,
        });

        if (targetMangaSlug) {
          fetchMangaDetail(targetMangaSlug)
            .then((d) => {
              if (!cancelled) setChaptersList(d.chapters || []);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat chapter');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [chapterSlug, reloadNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resolve prev/next cleanly from both scraper metadata and full chapters list
  const {prevSlug, nextSlug} = useMemo(() => {
    let prev = chapter?.prevSlug;
    let next = chapter?.nextSlug;
    if (chaptersList.length > 0 && chapter) {
      const idx = chaptersList.findIndex((c) => c.slug === chapter.slug);
      if (idx >= 0) {
        // chaptersList is ordered newest -> oldest
        if (!next && idx > 0) next = chaptersList[idx - 1].slug;
        if (!prev && idx < chaptersList.length - 1) prev = chaptersList[idx + 1].slug;
      }
    }
    return {prevSlug: prev, nextSlug: next};
  }, [chapter, chaptersList]);

  const goToChapter = (targetSlug?: string) => {
    if (!targetSlug) return;
    setShowChapterSheet(false);
    onNavigate({
      name: 'manga-reader',
      chapterSlug: targetSlug,
      mangaSlug: chapter?.mangaSlug || mangaSlugHint,
      mangaTitle: chapter?.mangaTitle || mangaTitleHint,
      hintCover,
    });
  };

  const pages = chapter?.pages || [];
  const totalPages = pages.length;

  const resolvePageSrc = (idx: number) => {
    const p = pages[idx];
    if (!p) return '';
    const failCount = failedPages[idx] || 0;
    if (failCount === 1) return useDirect ? p.url : p.directUrl;
    return useDirect ? p.directUrl : p.url;
  };

  const handlePageError = (idx: number) => {
    setFailedPages((prev) => {
      const count = prev[idx] || 0;
      if (count >= 2) return prev;
      return {...prev, [idx]: count + 1};
    });
  };

  return (
    <div className="min-h-screen pb-24">
      {/* Top Reader Bar */}
      <div
        className={`fixed inset-x-0 top-0 z-50 border-b border-white/12 bg-[#07070B]/[0.96] transition-transform duration-200 ${
          showHud ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate font-display text-xs sm:text-sm font-bold text-white">
              {chapter?.title || mangaTitleHint || 'Membaca Manga'}
            </p>
            <p className="truncate text-[10px] text-sky-400">
              {chapter?.mangaTitle || mangaTitleHint || ''}
              {totalPages > 0 ? ` · ${totalPages} Hal` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowChapterSheet(true)}
            aria-label="Daftar Chapter"
            className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 text-[11px] font-bold text-zinc-100"
          >
            <List className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Chapter</span>
          </button>
        </div>
      </div>

      {/* Main Reader Area */}
      <div className="pt-14">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-28 text-zinc-300">
            <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
            <p className="text-xs font-medium">Memuat halaman chapter...</p>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-md px-4 py-20 text-center">
            <div className="liquid-glass rounded-3xl p-6 space-y-3">
              <p className="text-sm font-semibold text-rose-300">{error}</p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Muat Ulang
              </button>
            </div>
          </div>
        ) : pages.length === 0 ? (
          <div className="mx-auto max-w-md px-4 py-20 text-center">
            <div className="liquid-glass rounded-3xl p-6 space-y-3">
              <p className="text-sm text-zinc-300">
                Belum ada gambar halaman tersedia untuk chapter ini.
              </p>
              {prevSlug && (
                <button
                  type="button"
                  onClick={() => goToChapter(prevSlug)}
                  className="rounded-full bg-sky-500 px-5 py-2 text-xs font-bold text-white"
                >
                  Coba Chapter Sebelumnya
                </button>
              )}
            </div>
          </div>
        ) : readMode === 'scroll' ? (
          /* Vertical Webtoon Scroll Mode */
          <div
            onClick={() => setShowHud((v) => !v)}
            className={`mx-auto w-full select-none ${wideMode ? 'max-w-3xl' : 'max-w-xl'}`}
          >
            {pages.map((_p, idx) => (
              <div key={`${chapter?.slug}-${idx}`} className="w-full bg-[#09090f]">
                <img
                  src={resolvePageSrc(idx)}
                  alt={`Halaman ${idx + 1}`}
                  loading={idx < 4 ? 'eager' : 'lazy'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => handlePageError(idx)}
                  className="block h-auto w-full"
                />
              </div>
            ))}

            {/* End-of-chapter quick nav */}
            <div className="mx-auto max-w-xl px-4 py-8 text-center space-y-3">
              <p className="text-xs font-semibold text-zinc-400">
                Selesai membaca {chapter?.title}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={!prevSlug}
                  onClick={(e) => {
                    e.stopPropagation();
                    goToChapter(prevSlug);
                  }}
                  className="liquid-glass-subtle inline-flex min-h-[42px] items-center gap-1 rounded-full px-5 text-xs font-bold text-white disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={!nextSlug}
                  onClick={(e) => {
                    e.stopPropagation();
                    goToChapter(nextSlug);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-sky-500 px-5 text-xs font-bold text-white hover:bg-sky-400 disabled:opacity-40"
                >
                  Chapter Berikutnya
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Single Page-by-Page Mode */
          <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-3xl flex-col items-center justify-center px-2 py-4">
            <div className="relative w-full overflow-hidden rounded-xl bg-[#09090f]">
              <img
                key={`${chapter?.slug}-page-${pageIdx}-${useDirect}`}
                src={resolvePageSrc(pageIdx)}
                alt={`Halaman ${pageIdx + 1}`}
                referrerPolicy="no-referrer"
                onError={() => handlePageError(pageIdx)}
                className="mx-auto block max-h-[82vh] w-auto max-w-full object-contain"
              />
              {/* Tap zones for previous / HUD / next */}
              <button
                type="button"
                aria-label="Halaman Sebelumnya"
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                className="absolute inset-y-0 left-0 w-1/3"
              />
              <button
                type="button"
                aria-label="Tampilkan Kontrol"
                onClick={() => setShowHud((v) => !v)}
                className="absolute inset-y-0 left-1/3 w-1/3"
              />
              <button
                type="button"
                aria-label="Halaman Berikutnya"
                onClick={() => setPageIdx((i) => Math.min(totalPages - 1, i + 1))}
                className="absolute inset-y-0 right-0 w-1/3"
              />
            </div>

            <div className="mt-4 flex w-full max-w-sm items-center justify-between gap-3">
              <button
                type="button"
                disabled={pageIdx <= 0}
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-white disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-mono text-xs font-bold text-zinc-200">
                Hal {pageIdx + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={pageIdx >= totalPages - 1}
                onClick={() => setPageIdx((i) => Math.min(totalPages - 1, i + 1))}
                className="liquid-glass-subtle flex h-10 w-10 items-center justify-center rounded-full text-white disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Reader Controls Bar */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 border-t border-white/12 bg-[#07070B]/[0.96] transition-transform duration-200 ${
          showHud ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-2 px-3">
          <button
            type="button"
            disabled={!prevSlug}
            onClick={() => goToChapter(prevSlug)}
            className="flex h-9 items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 text-[11px] font-bold text-white disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReadMode((m) => (m === 'scroll' ? 'page' : 'scroll'))}
              className="flex h-9 items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 text-[11px] font-semibold text-zinc-100"
            >
              {readMode === 'scroll' ? (
                <>
                  <Rows3 className="h-3.5 w-3.5 text-sky-400" />
                  <span>Scroll</span>
                </>
              ) : (
                <>
                  <Columns2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>Halaman</span>
                </>
              )}
            </button>

            {readMode === 'scroll' && (
              <button
                type="button"
                onClick={() => setWideMode((w) => !w)}
                aria-label="Ubah Lebar Gambar"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-zinc-200"
              >
                {wideMode ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setFailedPages({});
                setUseDirect((d) => !d);
              }}
              className="flex h-9 items-center rounded-full border border-white/15 bg-white/[0.06] px-2.5 text-[10px] font-bold text-zinc-200"
            >
              {useDirect ? 'Srv: Langsung' : 'Srv: Proxy'}
            </button>
          </div>

          <button
            type="button"
            disabled={!nextSlug}
            onClick={() => goToChapter(nextSlug)}
            className="flex h-9 items-center gap-1 rounded-full bg-sky-500 px-3 text-[11px] font-bold text-white disabled:opacity-35"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Chapter Picker Sheet */}
      {showChapterSheet && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/82 p-0 sm:p-4">
          <div className="liquid-glass flex max-h-[80vh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-white">Pilih Chapter</h3>
                <p className="text-[11px] text-zinc-400">
                  {chaptersList.length} chapter tersedia
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowChapterSheet(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-1.5 pr-1">
              {chaptersList.map((ch) => {
                const isCurrent = ch.slug === chapter?.slug;
                const read = Boolean(
                  (chapter?.mangaSlug || mangaSlugHint) &&
                    isChapterRead(chapter?.mangaSlug || mangaSlugHint || '', ch.slug),
                );
                return (
                  <button
                    key={ch.slug}
                    type="button"
                    onClick={() => goToChapter(ch.slug)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold ${
                      isCurrent
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : read
                          ? 'border-white/5 bg-white/[0.02] text-zinc-400'
                          : 'border-white/10 bg-white/[0.04] text-zinc-100 hover:border-sky-400/40'
                    }`}
                  >
                    <span className="truncate">{ch.title}</span>
                    {ch.date && <span className="ml-2 shrink-0 text-[10px] text-zinc-500">{ch.date}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
