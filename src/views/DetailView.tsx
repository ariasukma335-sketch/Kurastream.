import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  Grid2x2,
  List,
  Play,
  RefreshCw,
  Search,
  Send,
  Star,
} from 'lucide-react';
import {AnimePoster} from '../components/AnimePoster';
import {CommentCard} from '../components/CommentCard';
import {
  extractEpisodeSlug,
  fetchAnimeByGenre,
  fetchAnimeDetail,
} from '../lib/api';
import type {
  ActiveRoute,
  AnimeDetail,
  CatalogAnimeItem,
  CommentItem,
  SavedAnime,
  WatchHistoryItem,
} from '../types/anime';

interface DetailViewProps {
  slug: string;
  hintPoster?: string;
  hintTitle?: string;
  isBookmarked: boolean;
  isPremium?: boolean;
  localAvatarDataUrl?: string;
  history: WatchHistoryItem[];
  comments: CommentItem[];
  onWatchComments: (targetKey: string) => () => void;
  onToggleBookmark: (anime: Omit<SavedAnime, 'savedAt'>) => void;
  onAddComment: (text: string) => void;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function DetailView({
  slug,
  hintPoster,
  hintTitle,
  isBookmarked,
  isPremium = false,
  localAvatarDataUrl,
  history,
  comments,
  onWatchComments,
  onToggleBookmark,
  onAddComment,
  onBack,
  onNavigate,
}: DetailViewProps) {
  const [resolvedSlug, setResolvedSlug] = useState(slug);
  const [detail, setDetail] = useState<AnimeDetail | null>(null);
  const [related, setRelated] = useState<CatalogAnimeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'episode' | 'komentar'>('episode');
  const [epSearch, setEpSearch] = useState('');
  const [epAscending, setEpAscending] = useState(false);
  const [epGrid, setEpGrid] = useState(false);
  const [expandSynopsis, setExpandSynopsis] = useState(false);
  const [commentText, setCommentText] = useState('');

  const loadDetail = () => {
    setLoading(true);
    setError(null);
    fetchAnimeDetail(slug)
      .then((res) => {
        setResolvedSlug(res.slug);
        setDetail(res.details);
        const firstGenre = res.details.genres?.[0];
        if (firstGenre) {
          fetchAnimeByGenre(firstGenre)
            .then((items) =>
              setRelated(items.filter((i) => i.slug !== res.slug).slice(0, 10)),
            )
            .catch(() => {});
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Gagal memuat detail anime');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    return onWatchComments(slug);
  }, [onWatchComments, slug]);

  const episodes = useMemo(() => {
    const raw = [...(detail?.episodeList || [])];
    const sorted = epAscending ? [...raw].reverse() : raw;
    const q = epSearch.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (ep) =>
        ep.episode.toLowerCase().includes(q) || ep.title.toLowerCase().includes(q),
    );
  }, [detail?.episodeList, epAscending, epSearch]);

  const lastWatchedForSeries = useMemo(
    () => history.find((h) => h.animeSlug === resolvedSlug || h.animeSlug === slug),
    [history, resolvedSlug, slug],
  );

  const firstEpisode = useMemo(() => {
    const list = detail?.episodeList || [];
    return list[list.length - 1] || list[0];
  }, [detail?.episodeList]);

  const watchedSet = useMemo(
    () => new Set(history.map((h) => h.episodeSlug)),
    [history],
  );

  const synopsisText = (detail?.synopsis?.paragraphList || []).join('\n\n');
  const displayPoster = detail?.poster || hintPoster || '';
  const displayTitle = detail?.title || hintTitle || 'Memuat Anime...';

  const handlePrimaryWatch = () => {
    if (lastWatchedForSeries) {
      onNavigate({
        name: 'watch',
        episodeSlug: lastWatchedForSeries.episodeSlug,
        animeSlug: resolvedSlug,
        hintPoster: displayPoster,
      });
      return;
    }
    if (firstEpisode) {
      onNavigate({
        name: 'watch',
        episodeSlug: extractEpisodeSlug(firstEpisode.href),
        animeSlug: resolvedSlug,
        hintPoster: displayPoster,
      });
    }
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(commentText);
    setCommentText('');
  };

  return (
    <div className="space-y-5 pb-24 pt-3">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="liquid-glass flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white hover:bg-white/[0.12]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() =>
            onToggleBookmark({
              slug: resolvedSlug,
              title: displayTitle,
              poster: displayPoster,
              type: detail?.type,
              status: detail?.status,
              rating: detail?.rating,
            })
          }
          className={`liquid-glass flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors ${
            isBookmarked ? 'text-orange-400 border-orange-500/40' : 'text-zinc-200'
          }`}
        >
          <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          {isBookmarked ? 'Tersimpan' : 'Simpan'}
        </button>
      </div>

      {/* Hero Info Card */}
      <div className="liquid-glass-subtle rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
          <div className="mx-auto sm:mx-0 w-36 sm:w-44 shrink-0">
            <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-xl">
              <AnimePoster src={displayPoster} alt={displayTitle} className="h-full w-full" />
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between">
            <div>
              {detail?.season && (
                <p className="text-xs font-medium text-orange-400">{detail.season}</p>
              )}
              <h1 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-white [text-wrap:balance]">
                {displayTitle}
              </h1>

              {detail && (
                <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                  <span>{detail.type || 'TV'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-200 font-medium">{detail.status}</span>
                  {detail.rating && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-amber-300 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {detail.rating}
                      </span>
                    </>
                  )}
                  {detail.studio && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{detail.studio}</span>
                    </>
                  )}
                </div>
              )}

              {/* Genre Interactive Filter Buttons */}
              {detail?.genres && detail.genres.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detail.genres.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onNavigate({name: 'catalog', initialGenre: g})}
                      className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-orange-500/40 hover:text-orange-300"
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5">
              {firstEpisode ? (
                <button
                  type="button"
                  onClick={handlePrimaryWatch}
                  className="liquid-glass-orange flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white transition-transform active:scale-[0.98]"
                >
                  <Play className="h-4.5 w-4.5 fill-current" />
                  {lastWatchedForSeries
                    ? `Lanjut Eps ${lastWatchedForSeries.episodeNumber}`
                    : `Tonton Eps ${firstEpisode.episode}`}
                </button>
              ) : loading ? (
                <div className="h-12 w-48 animate-pulse rounded-2xl bg-white/[0.08]" />
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {error && !detail && (
        <div className="liquid-glass-subtle rounded-2xl p-6 text-center">
          <p className="text-sm text-zinc-300">{error}</p>
          <button
            type="button"
            onClick={loadDetail}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba Lagi
          </button>
        </div>
      )}

      {/* Sinopsis */}
      {synopsisText && (
        <section className="space-y-1.5">
          <h2 className="font-display text-sm font-bold text-white">Sinopsis</h2>
          <p
            className={`text-sm leading-relaxed text-zinc-300 whitespace-pre-line ${
              expandSynopsis ? '' : 'line-clamp-4'
            }`}
          >
            {synopsisText}
          </p>
          {synopsisText.length > 180 && (
            <button
              type="button"
              onClick={() => setExpandSynopsis((v) => !v)}
              className="text-xs font-semibold text-orange-400 hover:underline"
            >
              {expandSynopsis ? 'Sembunyikan' : 'Baca selengkapnya'}
            </button>
          )}
        </section>
      )}

      {/* Terkait / Rekomendasi */}
      {related.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-bold text-white">Terkait</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {related.map((item, idx) => (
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
                className="group w-28 sm:w-32 shrink-0 text-left"
              >
                <div className="aspect-[3/4] overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
                  <AnimePoster
                    src={item.poster}
                    alt={item.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="mt-1.5 line-clamp-2 text-[11px] font-medium text-zinc-300 group-hover:text-orange-400">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Episode | Komentar Tabs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setTab('episode')}
              className={`min-h-[36px] text-sm font-bold transition-colors ${
                tab === 'episode'
                  ? 'text-orange-400 border-b-2 border-orange-500 pb-1'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Episode ({detail?.episodeList?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setTab('komentar')}
              className={`min-h-[36px] text-sm font-bold transition-colors ${
                tab === 'komentar'
                  ? 'text-orange-400 border-b-2 border-orange-500 pb-1'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Komentar ({comments.length})
            </button>
          </div>

          {tab === 'episode' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEpAscending((v) => !v)}
                aria-label="Urutkan Episode"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]"
              >
                <ArrowUpDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEpGrid((v) => !v)}
                aria-label="Ubah Tampilan Episode"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]"
              >
                {epGrid ? <List className="h-4 w-4" /> : <Grid2x2 className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>

        {tab === 'episode' ? (
          <div className="space-y-3">
            {(detail?.episodeList?.length || 0) > 6 && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                <Search className="h-4 w-4 text-zinc-400 shrink-0" />
                <input
                  type="text"
                  value={epSearch}
                  onChange={(e) => setEpSearch(e.target.value)}
                  placeholder="Cari nomor episode..."
                  className="w-full bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
                />
              </div>
            )}

            {loading && !detail ? (
              <div className="space-y-2.5">
                {Array.from({length: 6}).map((_, i) => (
                  <div key={i} className="h-14 animate-pulse rounded-2xl bg-white/[0.05]" />
                ))}
              </div>
            ) : epGrid ? (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {episodes.map((ep, idx) => {
                  const epSlug = extractEpisodeSlug(ep.href);
                  const watched = watchedSet.has(epSlug);
                  return (
                    <button
                      key={`${epSlug}-${idx}`}
                      type="button"
                      onClick={() =>
                        onNavigate({
                          name: 'watch',
                          episodeSlug: epSlug,
                          animeSlug: resolvedSlug,
                          hintPoster: displayPoster,
                        })
                      }
                      className={`min-h-[46px] rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors ${
                        watched
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                          : 'border-white/10 bg-white/[0.05] text-zinc-200 hover:border-orange-500/40 hover:bg-white/[0.09]'
                      }`}
                    >
                      {ep.episode}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {episodes.map((ep, idx) => {
                  const epSlug = extractEpisodeSlug(ep.href);
                  const watched = watchedSet.has(epSlug);
                  return (
                    <button
                      key={`${epSlug}-${idx}`}
                      type="button"
                      onClick={() =>
                        onNavigate({
                          name: 'watch',
                          episodeSlug: epSlug,
                          animeSlug: resolvedSlug,
                          hintPoster: displayPoster,
                        })
                      }
                      className="liquid-glass-subtle flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:border-orange-500/35 hover:bg-white/[0.08]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">
                          Episode {ep.episode}
                          {watched && (
                            <span className="ml-2 text-[11px] font-medium text-orange-400">
                              · Ditonton
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">{ep.date}</p>
                      </div>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-400">
                        <Play className="h-4 w-4 fill-current" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Tulis komentar tentang anime ini..."
                className="min-h-[44px] flex-1 rounded-full border border-white/10 bg-white/[0.05] px-4 text-sm text-white placeholder-zinc-500 focus:border-orange-500/50 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Kirim Komentar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white hover:bg-orange-400"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            <div className="space-y-3">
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
          </div>
        )}
      </section>
    </div>
  );
}
