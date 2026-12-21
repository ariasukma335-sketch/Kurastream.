import {useEffect, useMemo, useState} from 'react';
import {ArrowLeft, Film, Search, Sparkles} from 'lucide-react';
import {AnimePoster} from '../components/AnimePoster';
import {fetchAnimeByGenre, fetchCatalog} from '../lib/api';
import type {ActiveRoute, CatalogAnimeItem, CatalogSection} from '../types/anime';

interface CatalogViewProps {
  initialGenre?: string;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

const GENRES = [
  'Semua',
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
  'Horror',
];

export function CatalogView({initialGenre, onBack, onNavigate}: CatalogViewProps) {
  const [sections, setSections] = useState<CatalogSection[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [visibleSectionsCount, setVisibleSectionsCount] = useState<number>(4);
  const [selectedGenre, setSelectedGenre] = useState<string>(initialGenre || 'Semua');
  const [genreItems, setGenreItems] = useState<CatalogAnimeItem[]>([]);
  const [filterQuery, setFilterQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [genreLoading, setGenreLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchCatalog()
      .then((res) => {
        if (cancelled) return;
        setSections(res.sections || []);
        setTotal(res.total || 0);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedGenre === 'Semua') {
      setGenreItems([]);
      return;
    }
    let cancelled = false;
    setGenreLoading(true);
    fetchAnimeByGenre(selectedGenre)
      .then((items) => {
        if (!cancelled) setGenreItems(items);
      })
      .catch(() => {
        if (!cancelled) setGenreItems([]);
      })
      .finally(() => {
        if (!cancelled) setGenreLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGenre]);

  const filteredSections = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return sections
      .filter((s) => q !== '' || selectedLetter === 'ALL' || s.letter === selectedLetter)
      .map((s) => ({
        ...s,
        animeList: q
          ? s.animeList.filter((a) => a.title.toLowerCase().includes(q))
          : s.animeList,
      }))
      .filter((s) => s.animeList.length > 0);
  }, [sections, selectedLetter, filterQuery]);

  const displayedSections = useMemo(() => {
    if (filterQuery.trim() || selectedLetter !== 'ALL') return filteredSections;
    return filteredSections.slice(0, visibleSectionsCount);
  }, [filteredSections, filterQuery, selectedLetter, visibleSectionsCount]);

  const filteredGenreItems = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return genreItems;
    return genreItems.filter((a) => a.title.toLowerCase().includes(q));
  }, [genreItems, filterQuery]);

  return (
    <div className="space-y-5 pb-28 pt-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="liquid-glass-pill flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-display text-lg font-bold text-white">Katalog Anime Lengkap</h1>
            <p className="text-xs text-zinc-400 tabular-nums">
              {total > 0
                ? `${total.toLocaleString('id-ID')} judul anime Sub Indo tersedia`
                : 'Memuat 4.600+ katalog anime...'}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Search Input */}
      <div className="liquid-glass-subtle flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
        <Search className="h-4.5 w-4.5 text-orange-400 shrink-0" />
        <input
          type="text"
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder="Cari cepat di antara 4.600+ judul anime..."
          className="w-full bg-transparent text-sm text-white placeholder-zinc-400 focus:outline-none"
        />
      </div>

      {/* Genre Chips */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
          <Sparkles className="h-3.5 w-3.5 text-orange-400" />
          <span>Filter Genre</span>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {GENRES.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`min-h-[38px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'liquid-glass-orange text-white'
                    : 'liquid-glass-subtle text-zinc-200 hover:text-white'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      {/* Genre Mode vs Full A-Z Catalog Mode */}
      {selectedGenre !== 'Semua' ? (
        genreLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
            {Array.from({length: 12}).map((_, idx) => (
              <div key={idx} className="aspect-[3/4] animate-pulse rounded-2xl bg-white/[0.08]" />
            ))}
          </div>
        ) : filteredGenreItems.length === 0 ? (
          <div className="liquid-glass-subtle rounded-3xl p-8 text-center">
            <p className="text-sm font-semibold text-white">
              Tidak ada hasil untuk genre {selectedGenre}
            </p>
            <button
              type="button"
              onClick={() => setSelectedGenre('Semua')}
              className="liquid-glass-orange mt-3 rounded-full px-4 py-2 text-xs font-semibold text-white"
            >
              Tampilkan Semua A-Z
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
            {filteredGenreItems.map((item, idx) => (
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
                className="group text-left"
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/20 bg-zinc-900">
                  <AnimePoster
                    src={item.poster}
                    alt={item.title}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                  <div className="liquid-glass-subtle absolute inset-x-2 bottom-2 flex items-center justify-between rounded-xl px-2 py-1 text-[10px] text-zinc-100">
                    <span>{item.type || 'TV'}</span>
                    <span className="text-orange-300">{item.status || ''}</span>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold text-zinc-100 group-hover:text-orange-400">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        )
      ) : (
        <>
          {/* Alphabet Jump Pills */}
          {sections.length > 0 && (
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedLetter('ALL');
                  setVisibleSectionsCount(4);
                }}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-semibold ${
                  selectedLetter === 'ALL'
                    ? 'liquid-glass-orange text-white'
                    : 'liquid-glass-subtle text-zinc-300 hover:text-white'
                }`}
              >
                Semua
              </button>
              {sections.map((sec) => (
                <button
                  key={sec.letter}
                  type="button"
                  onClick={() => setSelectedLetter(sec.letter)}
                  className={`min-h-[36px] min-w-[36px] shrink-0 rounded-lg px-2 font-mono text-xs font-semibold ${
                    selectedLetter === sec.letter
                      ? 'liquid-glass-orange text-white'
                      : 'liquid-glass-subtle text-zinc-300 hover:text-white'
                  }`}
                >
                  {sec.letter}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {Array.from({length: 8}).map((_, idx) => (
                <div key={idx} className="h-14 animate-pulse rounded-2xl bg-white/[0.08]" />
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {displayedSections.map((sec) => (
                <div key={sec.letter} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-white/[0.1] pb-1.5">
                    <span className="font-display text-base font-bold text-orange-400">
                      {sec.letter}
                    </span>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {sec.animeList.length} judul
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {sec.animeList.map((item, idx) => (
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
                        className="liquid-glass-subtle flex items-center gap-3 rounded-2xl p-2.5 text-left transition-colors hover:border-orange-400/45 hover:bg-white/[0.12]"
                      >
                        {item.poster ? (
                          <AnimePoster
                            src={item.poster}
                            alt={item.title}
                            className="h-14 w-10 shrink-0 rounded-xl"
                          />
                        ) : (
                          <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-orange-400">
                            <Film className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-semibold text-zinc-100">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-400">Sub Indo · Lengkap</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {!filterQuery.trim() &&
                selectedLetter === 'ALL' &&
                visibleSectionsCount < filteredSections.length && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleSectionsCount((c) => c + 5)}
                      className="liquid-glass-pill min-h-[44px] rounded-full px-6 py-2.5 text-xs font-semibold text-white hover:scale-[1.02]"
                    >
                      Muat Huruf Berikutnya ({filteredSections.length - visibleSectionsCount} lagi)
                    </button>
                  </div>
                )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
