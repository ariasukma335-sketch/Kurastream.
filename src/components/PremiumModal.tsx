import {useEffect, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  LogIn,
  Send,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DANA_NUMBER,
  PREMIUM_DURATION_DAYS,
  PREMIUM_PRICE_IDR,
  buildDanaWhatsAppUrl,
  formatRupiah,
  formatShortDate,
} from '../lib/paymentConfig';
import {auth} from '../lib/firebase';
import {submitDanaPaymentOrder, subscribeMyPaymentOrders} from '../lib/paymentService';
import type {PaymentOrder, UserProfile} from '../types/anime';
import {GooglePlayPaySheet} from './GooglePlayPaySheet';
import {VerifiedBadge} from './VerifiedBadge';

interface PremiumModalProps {
  open: boolean;
  isAuthenticated: boolean;
  profile: UserProfile;
  onOpenAuth: () => void;
  onClose: () => void;
}

const BENEFITS = [
  'Klip episode anime asli & link MP4/WebM kustom jadi banner profil',
  'Nama warna Galaxy animasi & lencana Centang Biru di profil dan komentar',
  'Label VIP di header banner profil & 2x kecepatan naik level',
  `Masa aktif ${PREMIUM_DURATION_DAYS} hari per transfer (bisa diperpanjang kapan saja)`,
];

export function PremiumModal({
  open,
  isAuthenticated,
  profile,
  onOpenAuth,
  onClose,
}: PremiumModalProps) {
  const [copied, setCopied] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [justSubmitted, setJustSubmitted] = useState<PaymentOrder | null>(null);
  const [myOrders, setMyOrders] = useState<PaymentOrder[]>([]);
  const [showOneClickSheet, setShowOneClickSheet] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showOneClickSheet) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, showOneClickSheet, onClose]);

  useEffect(() => {
    if (!open || !isAuthenticated || !profile.uid) {
      setMyOrders([]);
      return;
    }
    const unsub = subscribeMyPaymentOrders(profile.uid, setMyOrders, () => {});
    return unsub;
  }, [open, isAuthenticated, profile.uid]);

  if (!open) return null;

  const handleCopyDana = async () => {
    try {
      await navigator.clipboard.writeText(DANA_NUMBER);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = DANA_NUMBER;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeUid = auth.currentUser?.uid || profile.uid;
    if (!isAuthenticated || !activeUid) {
      onClose();
      onOpenAuth();
      return;
    }
    const cleanSender = senderName.trim();
    if (cleanSender.length < 2) {
      setErrorMsg('Isi nama pemilik akun DANA pengirim (minimal 2 karakter).');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const created = await submitDanaPaymentOrder({
        uid: activeUid,
        memberId: profile.memberId,
        userName: profile.name,
        senderName: cleanSender,
        referenceCode: referenceCode.trim() || undefined,
      });
      setJustSubmitted(created);
      setSenderName('');
      setReferenceCode('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Gagal mengirim konfirmasi. Pastikan kamu sudah login dan coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const latestOrder = justSubmitted || myOrders[0] || null;
  const waHref = latestOrder
    ? buildDanaWhatsAppUrl({
        orderId: latestOrder.id,
        memberId: latestOrder.memberId,
        userName: latestOrder.userName,
        senderName: latestOrder.senderName,
        referenceCode: latestOrder.referenceCode,
      })
    : null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-modal-title"
      onClick={onClose}
    >
      <div
        className="liquid-glass relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/35 bg-[#0D0D14]/95 p-5 sm:p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="liquid-glass-subtle absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pr-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-orange-500/20 text-amber-200">
            <Crown className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h2 id="premium-modal-title" className="font-display text-lg font-extrabold text-white">
                KuraStream Premium
              </h2>
              <VerifiedBadge size="sm" />
            </div>
            <p className="text-xs text-zinc-300">
              {profile.isPremium
                ? profile.premiumUntil
                  ? `Aktif sampai ${formatShortDate(profile.premiumUntil)}`
                  : 'Status Premium kamu sudah aktif'
                : 'Transfer DANA manual · Aktivasi oleh admin'}
            </p>
          </div>
        </div>

        {/* Price + DANA Target */}
        <div className="rounded-2xl border border-sky-400/35 bg-gradient-to-br from-sky-500/15 via-blue-600/10 to-amber-500/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-display text-2xl font-extrabold text-amber-200">
                {formatRupiah(PREMIUM_PRICE_IDR)}
              </span>
              <span className="ml-1 text-xs font-semibold text-zinc-300">
                / minggu ({PREMIUM_DURATION_DAYS} hari)
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-300/40 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-100">
              <Wallet className="h-3 w-3" />
              DANA
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/35 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Nomor DANA Tujuan (100% ke Admin)
              </p>
              <p className="font-mono text-base font-extrabold tracking-wide text-white select-all">
                {DANA_NUMBER}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyDana}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-3 text-xs font-bold text-white transition-colors hover:bg-sky-400"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Disalin!' : 'Salin'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowOneClickSheet(true)}
            className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-emerald-500 text-xs font-extrabold text-zinc-950 transition-colors hover:bg-emerald-400 active:scale-[0.98]"
          >
            <Zap className="h-3.5 w-3.5" />
            Bayar Sekali Klik · {formatRupiah(PREMIUM_PRICE_IDR)}
          </button>
        </div>

        {/* Benefits */}
        <ul className="space-y-1.5">
          {BENEFITS.map((item) => (
            <li key={item} className="flex items-start gap-2 text-xs text-zinc-200">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
                <Check className="h-2.5 w-2.5" />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {/* Checkout Form or Login Prompt */}
        {!isAuthenticated ? (
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 space-y-2.5 text-center">
            <p className="text-xs text-zinc-200">
              Masuk atau daftar akun dulu sebelum mengirim konfirmasi agar admin tahu ID Member
              yang harus diaktifkan.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="liquid-glass-orange inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full text-xs font-bold text-white"
            >
              <LogIn className="h-4 w-4" />
              Masuk / Daftar Akun
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitOrder} className="space-y-2.5 border-t border-white/10 pt-3">
            <p className="font-display text-xs font-bold text-white">
              Sudah transfer? Konfirmasi di sini:
            </p>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-300">
                Nama Pengirim di DANA *
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                maxLength={60}
                placeholder="Contoh: Budi Santoso"
                className="liquid-glass-subtle min-h-[40px] w-full rounded-xl px-3 text-xs text-white placeholder-zinc-400 focus:border-sky-400/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-300">
                Catatan / 4 Digit Terakhir Ref Transaksi (opsional)
              </label>
              <input
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                maxLength={64}
                placeholder="Contoh: Ref 4821 / jam 19:30"
                className="liquid-glass-subtle min-h-[40px] w-full rounded-xl px-3 text-xs text-white placeholder-zinc-400 focus:border-sky-400/50 focus:outline-none"
              />
            </div>

            {errorMsg && <p className="text-[11px] font-semibold text-rose-300">{errorMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-amber-400 text-xs font-extrabold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting
                ? 'Mengirim...'
                : profile.isPremium
                  ? 'Perpanjang +7 Hari (Rp 5.000)'
                  : 'Kirim Konfirmasi Bayar (Rp 5.000)'}
            </button>
          </form>
        )}

        {/* Latest Order Status + WhatsApp Proof Link */}
        {isAuthenticated && latestOrder && (
          <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-zinc-300">Status Pesanan Terakhir</span>
              {latestOrder.status === 'pending' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  <Clock className="h-3 w-3" />
                  Menunggu Cek Admin
                </span>
              )}
              {latestOrder.status === 'approved' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Disetujui
                </span>
              )}
              {latestOrder.status === 'rejected' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                  <XCircle className="h-3 w-3" />
                  Ditolak
                </span>
              )}
            </div>

            <div className="text-[11px] text-zinc-300 space-y-0.5">
              <p>
                Pengirim: <strong className="text-white">{latestOrder.senderName}</strong>
                {latestOrder.referenceCode ? ` · ${latestOrder.referenceCode}` : ''}
              </p>
              <p className="font-mono text-[10px] text-zinc-400">
                ID Member #{latestOrder.memberId} · Order {latestOrder.id}
              </p>
              {latestOrder.status === 'approved' && latestOrder.approvedUntil && (
                <p className="text-emerald-300 font-semibold">
                  Aktif sampai {formatShortDate(latestOrder.approvedUntil)}
                </p>
              )}
            </div>

            {latestOrder.status === 'pending' && waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/30"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Kirim Bukti ke WhatsApp Admin
              </a>
            )}
          </div>
        )}
      </div>
    </div>

    <GooglePlayPaySheet
      open={showOneClickSheet}
      item={{kind: 'premium'}}
      isAuthenticated={isAuthenticated}
      profile={profile}
      onOpenAuth={onOpenAuth}
      onOrderCreated={(order) => setJustSubmitted(order)}
      onClose={() => setShowOneClickSheet(false)}
    />
    </>
  );
}
