import {useState} from 'react';
import {Bookmark, BookOpen, Clock, Trash2} from 'lucide-react';
import {formatRelativeTime} from '../lib/api';
import type {ActiveRoute} from '../types/anime';
import type {MangaReadHistoryItem, SavedManga} from '../types/manga';

interface MangaKoleksiViewProps {
  bookmarks: SavedManga[];
  history: MangaReadHistoryItem[];
  onRemoveBookmark: (item: Omit<SavedManga, 'savedAt'>) => void;
  onClearHistory: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function MangaKoleksiView({
  bookmarks,
  history,
  onRemoveBookmark,
  onClearHistory,
  onNavigate,
}: MangaKoleksiViewProps) {
  const [subTab, setSubTab] = useState<'tersimpan' | 'riwayat'>('tersimpan');

  return (
    <div className="space-y-5 pb-28 pt-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Koleksi Manga</h1>
          <p className="text-xs text-zinc-400">Komik tersimpan & riwayat bacamu</p>
        </div>
        {subTab === 'riwayat' && history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-red-500/20 hover:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Bersihkan
          </button>
        )}
      </div>

      <div className="liquid-glass-subtle grid grid-cols-2 rounded-2xl p-1">
        <button
          type="button"
          onClick={() => setSubTab('tersimpan')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-colors ${
            subTab === 'tersimpan'
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          Tersimpan ({bookmarks.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('riwayat')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-colors ${
            subTab === 'riwayat'
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Riwayat ({history.length})
        </button>
      </div>

      {subTab === 'tersimpan' ? (
        bookmarks.length === 0 ? (
          <div className="liquid-glass-subtle rounded-3xl p-8 text-center">
            <Bookmark className="mx-auto h-9 w-9 text-zinc-500" />
            <p className="mt-3 font-display text-base font-bold text-white">
              Belum ada manga tersimpan
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Tekan tombol Simpan di halaman detail manga agar mudah dilanjutkan nanti.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({name: 'manga-catalog', initialType: 'all'})}
              className="mt-4 rounded-full bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-400"
            >
              Jelajahi Manga
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {bookmarks.map((item) => (
              <div key={item.slug} className="group relative">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'manga-detail',
                      slug: item.slug,
                      hintCover: item.cover,
                      hintTitle: item.title,
                    })
                  }
                  className="w-full text-left"
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-zinc-900">
                    {item.cover ? (
                      <img src={item.cover} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sky-400">
                        <BookOpen className="h-7 w-7" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <span className="absolute bottom-2 left-2 text-[10px] font-medium text-sky-200">
                      {item.type || 'Manga'}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-zinc-100">
                    {item.title}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label={`Hapus ${item.title}`}
                  onClick={() => onRemoveBookmark(item)}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/80 text-zinc-200 hover:bg-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <div className="liquid-glass-subtle rounded-3xl p-8 text-center">
          <Clock className="mx-auto h-9 w-9 text-zinc-500" />
          <p className="mt-3 font-display text-base font-bold text-white">Riwayat baca kosong</p>
          <p className="mt-1 text-xs text-zinc-400">
            Chapter yang sudah kamu baca akan otomatis tersimpan di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {history.map((item) => (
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
              className="liquid-glass-subtle flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition-colors hover:border-sky-400/40"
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
                <p className="truncate text-sm font-semibold text-white">{item.mangaTitle}</p>
                <p className="mt-0.5 text-xs text-sky-400">
                  {item.chapterLabel} · {formatRelativeTime(item.readAt)}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-sky-400">
                <BookOpen className="h-4 w-4" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
