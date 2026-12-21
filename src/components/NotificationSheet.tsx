import {Play, X} from 'lucide-react';
import {AnimePoster} from './AnimePoster';
import type {ActiveRoute, HomeAnimeItem} from '../types/anime';

interface NotificationSheetProps {
  open: boolean;
  items: HomeAnimeItem[];
  onClose: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

export function NotificationSheet({open, items, onClose, onNavigate}: NotificationSheetProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4">
      <div className="liquid-glass w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[82vh] flex flex-col">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-white">Rilis Episode Terbaru</h3>
            <p className="text-xs text-zinc-400">Update langsung dari Wajik45 API</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Notifikasi"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {items.slice(0, 12).map((item, i) => (
            <button
              key={`${item.episodeSlug}-${i}`}
              type="button"
              onClick={() => {
                onClose();
                onNavigate({
                  name: 'watch',
                  episodeSlug: item.episodeSlug,
                  animeSlug: item.slug,
                  hintPoster: item.poster,
                });
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-2.5 text-left transition-colors hover:bg-white/[0.08]"
            >
              <AnimePoster
                src={item.poster}
                alt={item.seriesName}
                className="h-16 w-12 shrink-0 rounded-xl"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{item.seriesName}</p>
                <p className="mt-0.5 text-xs text-orange-400">
                  {item.episode || 'Episode Baru'} {item.releaseTime ? `· ${item.releaseTime}` : ''}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-orange-400">
                <Play className="h-4 w-4 fill-current" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
