import {useState} from 'react';
import {BookOpen} from 'lucide-react';
import type {MangaListItem} from '../types/manga';

interface MangaCardProps {
  item: MangaListItem;
  onOpen: (item: MangaListItem) => void;
  compact?: boolean;
}

export function MangaCard({item, onOpen, compact = false}: MangaCardProps) {
  const [imgError, setImgError] = useState(false);

  const typeBadgeClass =
    item.type.toLowerCase() === 'manhwa'
      ? 'bg-emerald-500/85 text-white'
      : item.type.toLowerCase() === 'manhua'
        ? 'bg-purple-500/85 text-white'
        : 'bg-sky-500/85 text-white';

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={`group text-left ${compact ? 'w-[126px] sm:w-[144px] shrink-0' : 'w-full'}`}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#12121c]">
        {item.cover && !imgError ? (
          <img
            src={item.cover}
            alt={item.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-950/60 to-zinc-900 text-sky-400/70">
            <BookOpen className="h-8 w-8" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25" />

        {/* Type badge */}
        <span
          className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${typeBadgeClass}`}
        >
          {item.type}
        </span>

        {/* Source / Colored indicator */}
        {item.source === 'mangadex' ? (
          <span className="absolute right-1.5 top-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 border border-amber-400/30">
            MDX
          </span>
        ) : item.isColored ? (
          <span className="absolute right-1.5 top-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-pink-300 border border-pink-400/30">
            Warna
          </span>
        ) : null}

        {/* Latest chapter */}
        {(item.latestChapter || item.updatedAt) && (
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 text-[10px]">
            {item.latestChapter && (
              <span className="truncate font-bold text-sky-200">{item.latestChapter}</span>
            )}
            {item.updatedAt && (
              <span className="hidden sm:inline shrink-0 text-[9px] text-zinc-300">
                {item.updatedAt}
              </span>
            )}
          </div>
        )}
      </div>

      <p className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-zinc-100 group-hover:text-sky-300 transition-colors">
        {item.title}
      </p>
      {item.genre && (
        <p className="mt-0.5 truncate text-[10px] text-zinc-400">{item.genre}</p>
      )}
    </button>
  );
}
