import {useEffect, useState} from 'react';
import {ArrowLeft, Loader2, Search, X} from 'lucide-react';
import {MangaCard} from '../components/MangaCard';
import {searchManga} from '../lib/mangaApi';
import type {ActiveRoute} from '../types/anime';
import type {MangaListItem} from '../types/manga';

const QUICK_TAGS = [
  'One Piece',
  'Solo Leveling',
  'Naruto',
  'Jujutsu Kaisen',
  'Chainsaw Man',
  'Blue Lock',
  'Lookism',
  'Frieren',
  'Boruto',
  'Bleach',
];

interface MangaSearchViewProps {
  initialQuery?: string;
  onBack: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function MangaSearchView({initialQuery = '', onBack, onNavigate}: MangaSearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<MangaListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const clean = query.trim();
    if (!clean) {
      setResults([]);
      setSearched(false);
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      searchManga(clean)
        .then((list) => {
          setResults(list);
          setSearched(true);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Gagal mencari manga');
        })
        .finally(() => setLoading(false));
    }, 350);

    return () => window.clearTimeout(timer);
  }, [query]);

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
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="liquid-glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-200 hover:text-white"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </button>
        <div className="liquid-glass-subtle flex flex-1 items-center gap-2 rounded-full px-3.5 py-1.5 border-sky-400/25">
          <Search className="h-4 w-4 shrink-0 text-sky-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari manga, manhwa, atau manhua..."
            autoFocus
            className="w-full bg-transparent py-1 text-sm text-white placeholder-zinc-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-zinc-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick tags */}
      {!query.trim() && (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-zinc-400">Pencarian Populer</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setQuery(tag)}
                className="liquid-glass-subtle rounded-full px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-sky-400/50 hover:text-sky-300"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
          Mencari di Komiku Sub Indo & MangaDex...
        </div>
      )}

      {error && (
        <div className="liquid-glass-subtle rounded-2xl p-4 text-center text-xs text-rose-300">
          {error}
        </div>
      )}

      {!loading && searched && results.length === 0 && (
        <div className="liquid-glass-subtle rounded-3xl p-8 text-center text-sm text-zinc-400">
          Tidak ditemukan komik untuk <strong className="text-white">"{query}"</strong>. Coba judul
          Jepang/Inggris lain.
        </div>
      )}

      {!loading && results.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-zinc-400">
            Menampilkan <strong className="text-white">{results.length}</strong> hasil untuk "
            {query.trim()}" (Komiku Sub Indo & MangaDex)
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {results.map((item) => (
              <MangaCard key={item.slug} item={item} onOpen={openDetail} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
