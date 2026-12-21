import {useEffect, useState} from 'react';
import {ArrowLeft, Search, TrendingUp, X} from 'lucide-react';
import {AnimePoster} from '../components/AnimePoster';
import {searchAnime} from '../lib/api';
import type {ActiveRoute, CatalogAnimeItem} from '../types/anime';

interface SearchViewProps {
  initialQuery?: string;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

const POPULAR_SEARCHES = [
  'One Piece',
  'Black Clover',
  'Jujutsu Kaisen',
  'Solo Leveling',
  'Naruto',
  'Demon Slayer',
  'Attack on Titan',
  'Bleach',
];

export function SearchView({initialQuery = '', onBack, onNavigate}: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<CatalogAnimeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearched(false);
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      searchAnime(trimmed)
        .then((items) => {
          setResults(items);
          setSearched(true);
        })
        .catch(() => {
          setResults([]);
          setSearched(true);
        })
        .finally(() => setLoading(false));
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="space-y-5 pb-28 pt-3">
      {/* Top Search Bar */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="liquid-glass flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-white"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="liquid-glass flex flex-1 items-center gap-2.5 rounded-full px-4 py-2">
          <Search className="h-4.5 w-4.5 shrink-0 text-orange-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul anime (cth: One Piece, Naruto)..."
            className="min-h-[32px] w-full bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Bersihkan pencarian"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-zinc-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Popular Searches */}
      {!query.trim() && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <TrendingUp className="h-4 w-4 text-orange-400" />
            <span>Pencarian Populer</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {POPULAR_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="liquid-glass-subtle min-h-[40px] rounded-xl px-4 py-2 text-xs font-medium text-zinc-200 hover:border-orange-500/40 hover:text-orange-300"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
          {Array.from({length: 12}).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-white/[0.05]" />
          ))}
        </div>
      ) : searched && results.length === 0 ? (
        <div className="liquid-glass-subtle rounded-3xl p-8 text-center">
          <p className="font-display text-base font-bold text-white">Anime tidak ditemukan</p>
          <p className="mt-1 text-xs text-zinc-400">
            Coba kata kunci lain atau jelajahi Katalog A-Z lengkap.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({name: 'catalog'})}
            className="mt-4 rounded-full bg-orange-500 px-5 py-2 text-xs font-semibold text-white"
          >
            Buka Katalog Lengkap
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
          {results.map((item, idx) => (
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
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-zinc-900">
                <AnimePoster
                  src={item.poster}
                  alt={item.title}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                <div className="absolute inset-x-2 bottom-2 flex items-center justify-between text-[10px] text-zinc-200">
                  <span>{item.type || 'Anime'}</span>
                  <span className="text-orange-300">{item.status || ''}</span>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-xs font-semibold text-zinc-100 group-hover:text-orange-400">
                {item.title}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
