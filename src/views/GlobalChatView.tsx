import {useEffect, useRef, useState} from 'react';
import {LogIn, MessageCircle, Send, Trash2} from 'lucide-react';
import {SharinganObitoArt} from '../components/SharinganObitoArt';
import {VerifiedBadge} from '../components/VerifiedBadge';
import {formatRelativeTime} from '../lib/api';
import {resolveAvatarFilterClass, resolveAvatarSrc} from '../lib/avatars';
import {
  OBITO_SHARINGAN_BANNER_ID,
  RARITY_META,
  getAvatarItemById,
  getBannerItemById,
  isValidRarity,
} from '../lib/gacha';
import {
  deleteGlobalChatMessage,
  sendGlobalChatMessage,
  subscribeGlobalChat,
} from '../lib/globalChatService';
import type {GlobalChatMessage, LevelProgress, RarityTier, UserProfile} from '../types/anime';

interface GlobalChatViewProps {
  profile: UserProfile;
  localAvatarDataUrl?: string;
  levelInfo: LevelProgress;
  isAuthenticated: boolean;
  isAdmin: boolean;
  onOpenAuth: () => void;
}

export function GlobalChatView({
  profile,
  localAvatarDataUrl,
  levelInfo,
  isAuthenticated,
  isAdmin,
  onOpenAuth,
}: GlobalChatViewProps) {
  const [messages, setMessages] = useState<GlobalChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastCountRef = useRef(0);

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const unsub = subscribeGlobalChat(
      (list) => {
        setMessages(list);
        setLoading(false);
        if (list.length > lastCountRef.current) {
          requestAnimationFrame(() => {
            endRef.current?.scrollIntoView({behavior: lastCountRef.current === 0 ? 'auto' : 'smooth'});
          });
        }
        lastCountRef.current = list.length;
      },
      () => {
        setLoading(false);
        setLoadError('Gagal memuat chat global. Pastikan koneksi stabil.');
      },
    );
    return unsub;
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError('');
    if (!isAuthenticated || !profile.uid) {
      onOpenAuth();
      return;
    }
    const clean = draft.trim();
    if (!clean) return;
    const now = Date.now();
    if (now < cooldownUntil) {
      setSendError('Tunggu sebentar sebelum mengirim pesan lagi.');
      return;
    }
    setSending(true);
    try {
      await sendGlobalChatMessage({
        uid: profile.uid,
        profile,
        levelInfo,
        text: clean,
      });
      setDraft('');
      setCooldownUntil(Date.now() + 2000);
    } catch {
      setSendError('Gagal mengirim pesan. Coba lagi ya.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msgId: string) => {
    setDeletingId(msgId);
    try {
      await deleteGlobalChatMessage(msgId);
    } catch {
      setSendError('Gagal menghapus pesan.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="mx-auto flex max-w-3xl flex-col pb-28 pt-4 sm:pt-6">
      {/* Header */}
      <div className="liquid-glass mb-3 flex items-center justify-between gap-3 rounded-3xl px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-orange-400/35 bg-orange-500/20 text-orange-300">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-base font-extrabold text-white truncate">
              Chat Global KuraStream
            </h1>
            <p className="text-xs text-zinc-400 truncate">
              Ngobrol bareng sesama penonton secara langsung · maks 500 karakter
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-300">
          {messages.length} pesan
        </span>
      </div>

      {/* Chat Messages Feed */}
      <div className="liquid-glass flex h-[calc(100vh-290px)] min-h-[360px] max-h-[620px] flex-col overflow-hidden rounded-3xl">
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 sm:p-4">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-orange-500/30 border-t-orange-400" />
            </div>
          ) : loadError ? (
            <div className="flex h-full items-center justify-center px-6 text-center text-xs text-rose-300">
              {loadError}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <MessageCircle className="mb-2 h-8 w-8 text-zinc-600" />
              <p className="text-sm font-semibold text-zinc-200">Belum ada obrolan</p>
              <p className="mt-1 text-xs text-zinc-400">
                Jadilah yang pertama menyapa komunitas KuraStream!
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = Boolean(profile.uid && msg.uid === profile.uid);
              const canDelete = isMine || isAdmin;
              const avatarItem = getAvatarItemById(msg.avatarId);
              const avatarRarity: RarityTier = isValidRarity(msg.avatarRarity)
                ? msg.avatarRarity
                : avatarItem?.rarity || (msg.isVerified ? 'Legend' : 'Normal');
              const avatarMeta = RARITY_META[avatarRarity];
              const bannerItem = msg.bannerId ? getBannerItemById(msg.bannerId) : undefined;
              const isSharingan = !msg.bannerPoster && bannerItem?.id === OBITO_SHARINGAN_BANNER_ID;
              const avatarSrc = resolveAvatarSrc({
                avatarId: msg.avatarId,
                avatarUrl: msg.avatarUrl,
                localAvatarDataUrl: isMine ? localAvatarDataUrl : undefined,
              });
              const avatarFilter =
                !msg.avatarUrl && !(isMine && localAvatarDataUrl)
                  ? resolveAvatarFilterClass(msg.avatarId)
                  : '';
              const initial = msg.author.trim().charAt(0).toUpperCase() || 'K';

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isMine ? 'flex-row-reverse' : ''}`}
                >
                  {/* Avatar */}
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-extrabold text-white ${avatarMeta.avatarRingClass} ${
                      msg.isVerified
                        ? 'bg-gradient-to-br from-sky-400 via-purple-500 to-pink-500'
                        : 'bg-gradient-to-br from-orange-400 to-orange-600'
                    }`}
                  >
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={msg.author}
                        referrerPolicy="no-referrer"
                        className={`h-full w-full object-cover ${avatarFilter} ${
                          avatarRarity === 'Legend' ? 'legend-char-idle' : ''
                        }`}
                      />
                    ) : (
                      initial
                    )}
                  </div>

                  {/* Message Bubble */}
                  <div
                    className={`relative max-w-[82%] overflow-hidden rounded-2xl border px-3.5 py-2.5 ${
                      isMine
                        ? 'border-orange-400/40 bg-orange-500/18'
                        : 'border-white/14 bg-[#141420]/95'
                    }`}
                  >
                    {isSharingan && (
                      <>
                        <div className="pointer-events-none absolute inset-0 opacity-35">
                          <SharinganObitoArt mode="comment" />
                        </div>
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090f]/92 via-[#09090f]/82 to-[#09090f]/55" />
                      </>
                    )}

                    <div className="relative z-10">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`font-bold ${
                            msg.isVerified ? 'galaxy-name-text' : isMine ? 'text-orange-200' : 'text-white'
                          }`}
                        >
                          {msg.author}
                        </span>
                        {msg.isVerified && <VerifiedBadge size="sm" />}
                        <span className="font-mono text-[10px] text-orange-300/90">
                          Lv.{msg.level}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400">#{msg.memberId}</span>
                        <span className="text-[10px] text-zinc-400">
                          · {formatRelativeTime(msg.createdAtMs)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === msg.id}
                            onClick={() => void handleDelete(msg.id)}
                            aria-label="Hapus pesan"
                            className="ml-auto inline-flex h-5 w-5 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-100">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-white/12 bg-[#0c0c14]/95 p-3">
          {!isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
              <p className="text-xs text-zinc-300">
                Masuk dulu untuk ikut mengobrol di Chat Global.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="liquid-glass-orange inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                Masuk
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSend(e)} className="space-y-1.5">
              <div className="flex items-end gap-2">
                <input
                  type="text"
                  value={draft}
                  maxLength={500}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (sendError) setSendError('');
                  }}
                  placeholder="Tulis pesan untuk semua member..."
                  className="min-h-[44px] flex-1 rounded-2xl border border-white/15 bg-[#161622] px-4 text-sm text-white placeholder-zinc-400 focus:border-orange-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Kirim pesan"
                  className="liquid-glass-orange flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white transition-transform active:scale-95 disabled:opacity-50"
                >
                  <Send className="h-4.5 w-4.5" />
                </button>
              </div>
              <div className="flex items-center justify-between px-1 text-[10px]">
                <span className="text-rose-300">{sendError}</span>
                <span className="font-mono text-zinc-500">{draft.length}/500</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
