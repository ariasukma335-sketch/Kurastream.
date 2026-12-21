import {useCallback, useEffect, useState} from 'react';
import {
  Check,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Edit3,
  ExternalLink,
  Loader2,
  LogIn,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import {auth} from '../lib/firebase';
import {
  DANA_NUMBER,
  PREMIUM_DURATION_DAYS,
  PREMIUM_PRICE_IDR,
  buildDanaWhatsAppUrl,
  formatRupiah,
  getSavedDanaSender,
  saveDanaSender,
  type PointPackage,
} from '../lib/paymentConfig';
import {submitDanaPaymentOrder, submitPointPaymentOrder} from '../lib/paymentService';
import {
  checkXenditInvoiceStatus,
  claimXenditInvoice,
  createXenditInvoice,
  fetchXenditConfig,
  hasClaimedInvoiceLocally,
  markInvoiceClaimedLocally,
  type XenditChannel,
  type XenditPublicConfig,
} from '../lib/xendit';
import type {PaymentOrder, UserProfile} from '../types/anime';

export type PlayCheckoutItem =
  | {kind: 'points'; pkg: PointPackage}
  | {kind: 'premium'};

type PaymentChoice = 'qris' | 'ewallet' | 'alfamart' | 'dana_manual' | 'telkomsel_info';

interface GooglePlayPaySheetProps {
  open: boolean;
  item: PlayCheckoutItem | null;
  isAuthenticated: boolean;
  profile: UserProfile;
  onOpenAuth: () => void;
  onClose: () => void;
  onOrderCreated?: (order: PaymentOrder) => void;
  onPointsCredited?: (points: number) => void;
}

type CheckoutPhase = 'idle' | 'processing' | 'pending_xendit' | 'success';

const PAYMENT_OPTIONS: Array<{
  id: PaymentChoice;
  label: string;
  desc: string;
  via: 'xendit' | 'manual' | 'info';
  Icon: typeof Wallet;
  accent: string;
}> = [
  {
    id: 'qris',
    label: 'QRIS · Semua E-Wallet',
    desc: 'GoPay, DANA, OVO, ShopeePay, m-Banking',
    via: 'xendit',
    Icon: QrCode,
    accent: 'text-sky-300 bg-sky-500/20 border-sky-400/35',
  },
  {
    id: 'ewallet',
    label: 'E-Wallet (DANA / OVO / ShopeePay)',
    desc: 'Bayar otomatis via Xendit',
    via: 'xendit',
    Icon: Wallet,
    accent: 'text-emerald-300 bg-emerald-500/20 border-emerald-400/35',
  },
  {
    id: 'alfamart',
    label: 'Alfamart / Indomaret',
    desc: 'Kode bayar kasir (umumnya min. Rp 10.000)',
    via: 'xendit',
    Icon: Store,
    accent: 'text-amber-200 bg-amber-500/20 border-amber-300/35',
  },
  {
    id: 'dana_manual',
    label: `DANA Transfer · ${DANA_NUMBER}`,
    desc: 'Aktif sekarang · Verifikasi admin',
    via: 'manual',
    Icon: Wallet,
    accent: 'text-sky-200 bg-sky-500/15 border-sky-400/30',
  },
  {
    id: 'telkomsel_info',
    label: 'Pulsa Telkomsel',
    desc: 'Khusus Google Play Billing resmi',
    via: 'info',
    Icon: Smartphone,
    accent: 'text-rose-200 bg-rose-500/15 border-rose-400/30',
  },
];

export function GooglePlayPaySheet({
  open,
  item,
  isAuthenticated,
  profile,
  onOpenAuth,
  onClose,
  onOrderCreated,
  onPointsCredited,
}: GooglePlayPaySheetProps) {
  const [phase, setPhase] = useState<CheckoutPhase>('idle');
  const [xenditCfg, setXenditCfg] = useState<XenditPublicConfig>({
    configured: false,
    isTestMode: false,
  });
  const [selectedMethod, setSelectedMethod] = useState<PaymentChoice>('dana_manual');
  const [showMethodList, setShowMethodList] = useState(false);

  const [senderName, setSenderName] = useState('');
  const [editingSender, setEditingSender] = useState(false);
  const [referenceCode, setReferenceCode] = useState('');
  const [showRefInput, setShowRefInput] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<PaymentOrder | null>(null);
  const [xenditInvoiceId, setXenditInvoiceId] = useState<string>('');
  const [xenditInvoiceUrl, setXenditInvoiceUrl] = useState<string>('');
  const [xenditExternalId, setXenditExternalId] = useState<string>('');
  const [autoCreditedPoints, setAutoCreditedPoints] = useState<number>(0);
  const [xenditPaidPremium, setXenditPaidPremium] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void fetchXenditConfig().then((cfg) => {
      if (!alive) return;
      setXenditCfg(cfg);
      if (cfg.configured) {
        setSelectedMethod('qris');
      } else {
        setSelectedMethod('dana_manual');
      }
    });
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const saved = getSavedDanaSender();
    const defaultName =
      saved || (profile.isLoggedIn && profile.name ? profile.name.slice(0, 60) : '');
    setSenderName(defaultName);
    setEditingSender(defaultName.trim().length < 2);
    setReferenceCode('');
    setShowRefInput(false);
    setShowMethodList(false);
    setErrorMsg('');
    setPhase('idle');
    setCreatedOrder(null);
    setXenditInvoiceId('');
    setXenditInvoiceUrl('');
    setXenditExternalId('');
    setAutoCreditedPoints(0);
    setXenditPaidPremium(false);
    setCopied(false);
  }, [open, item, profile.isLoggedIn, profile.name]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'processing') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, phase, onClose]);

  const finalizeXenditClaim = useCallback(
    async (invoiceId: string, silentIfUnpaid = false) => {
      const activeUid = auth.currentUser?.uid || profile.uid;
      if (!activeUid || !invoiceId) return;
      if (hasClaimedInvoiceLocally(invoiceId)) {
        setPhase('success');
        return;
      }
      if (!silentIfUnpaid) {
        setPhase('processing');
        setErrorMsg('');
      }
      try {
        const claimed = await claimXenditInvoice(invoiceId, activeUid);
        markInvoiceClaimedLocally(invoiceId);
        if (claimed.orderType === 'points' && claimed.points > 0) {
          onPointsCredited?.(claimed.points);
          setAutoCreditedPoints(claimed.points);
        } else if (claimed.orderType === 'premium') {
          setXenditPaidPremium(true);
          // Record a confirmation entry so admin can activate Premium in 1 tap
          const created = await submitDanaPaymentOrder({
            uid: activeUid,
            memberId: profile.memberId,
            userName: profile.name,
            senderName: `Xendit ${claimed.paymentChannel || 'Auto'}`.slice(0, 60),
            referenceCode: (claimed.externalId || invoiceId).slice(0, 64),
          }).catch(() => null);
          if (created) {
            setCreatedOrder(created);
            onOrderCreated?.(created);
          }
        }
        setPhase('success');
      } catch (err) {
        if (!silentIfUnpaid) {
          setPhase('pending_xendit');
          setErrorMsg(
            err instanceof Error ? err.message : 'Pembayaran belum terkonfirmasi lunas di Xendit.',
          );
        }
      }
    },
    [onOrderCreated, onPointsCredited, profile.memberId, profile.name, profile.uid],
  );

  // Auto-check Xendit invoice status while waiting or when returning to tab
  useEffect(() => {
    if (!open || phase !== 'pending_xendit' || !xenditInvoiceId) return;
    let alive = true;
    let checking = false;

    const checkOnce = async () => {
      if (!alive || checking) return;
      checking = true;
      try {
        const st = await checkXenditInvoiceStatus(xenditInvoiceId);
        if (alive && st.paid && !st.claimed) {
          await finalizeXenditClaim(xenditInvoiceId, true);
        }
      } finally {
        checking = false;
      }
    };

    const timer = window.setInterval(() => {
      void checkOnce();
    }, 4000);
    const onFocus = () => {
      void checkOnce();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkOnce();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [open, phase, xenditInvoiceId, finalizeXenditClaim]);

  if (!open || !item) return null;

  const isPoints = item.kind === 'points';
  const packageId = isPoints ? item.pkg.id : 'premium_7d';
  const title = isPoints
    ? `${item.pkg.totalPoints.toLocaleString('id-ID')} Poin Gacha`
    : `Premium VIP (${PREMIUM_DURATION_DAYS} Hari)`;
  const subtitle = isPoints
    ? item.pkg.bonusPoints > 0
      ? `Bonus +${item.pkg.bonusPoints.toLocaleString('id-ID')} Poin · ${item.pkg.spinCount}x Spin Gacha`
      : `Bisa dipakai untuk ${item.pkg.spinCount}x Spin Gacha`
    : 'Banner episode asli, Nama Galaxy, Centang Biru & 2x XP';
  const price = isPoints ? item.pkg.priceIdr : PREMIUM_PRICE_IDR;

  const activeOption =
    PAYMENT_OPTIONS.find((opt) => opt.id === selectedMethod) || PAYMENT_OPTIONS[3];
  const isXenditChoice = activeOption.via === 'xendit';

  const handleCopyDana = async () => {
    try {
      await navigator.clipboard.writeText(DANA_NUMBER);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = DANA_NUMBER;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleXenditPay = async () => {
    const activeUid = auth.currentUser?.uid || profile.uid;
    if (!isAuthenticated || !activeUid) {
      onClose();
      onOpenAuth();
      return;
    }
    if (!xenditCfg.configured) {
      setErrorMsg(
        'Metode otomatis belum aktif. Pilih DANA Transfer untuk top up sekarang.',
      );
      return;
    }

    setErrorMsg('');
    setPhase('processing');

    try {
      const channel: XenditChannel =
        selectedMethod === 'qris' || selectedMethod === 'ewallet' || selectedMethod === 'alfamart'
          ? selectedMethod
          : 'all';

      const inv = await createXenditInvoice({
        packageId,
        uid: activeUid,
        memberId: profile.memberId,
        userName: profile.name,
        channel,
      });

      setXenditInvoiceId(inv.invoiceId);
      setXenditInvoiceUrl(inv.invoiceUrl);
      setXenditExternalId(inv.externalId);
      setPhase('pending_xendit');
    } catch (err) {
      setPhase('idle');
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuat tagihan pembayaran Xendit.',
      );
    }
  };

  const handleDanaManualPay = async () => {
    const activeUid = auth.currentUser?.uid || profile.uid;
    if (!isAuthenticated || !activeUid) {
      onClose();
      onOpenAuth();
      return;
    }
    const cleanSender = senderName.trim();
    if (cleanSender.length < 2) {
      setEditingSender(true);
      setErrorMsg('Isi nama pemilik akun DANA dulu (tersimpan otomatis untuk 1-ketuk berikutnya).');
      return;
    }

    setErrorMsg('');
    setPhase('processing');
    saveDanaSender(cleanSender);

    try {
      const [order] = await Promise.all([
        isPoints
          ? submitPointPaymentOrder({
              uid: activeUid,
              memberId: profile.memberId,
              userName: profile.name,
              packageId: item.pkg.id,
              senderName: cleanSender,
              referenceCode: referenceCode.trim() || undefined,
            })
          : submitDanaPaymentOrder({
              uid: activeUid,
              memberId: profile.memberId,
              userName: profile.name,
              senderName: cleanSender,
              referenceCode: referenceCode.trim() || undefined,
            }),
        new Promise((resolve) => window.setTimeout(resolve, 650)),
      ]);
      setCreatedOrder(order);
      setPhase('success');
      onOrderCreated?.(order);
    } catch (err) {
      setPhase('idle');
      const raw = err instanceof Error ? err.message : '';
      let detail = '';
      if (raw.startsWith('{')) {
        try {
          const parsed = JSON.parse(raw) as {
            error?: string;
            operationType?: string;
            path?: string;
          };
          const shortErr = parsed.error ? parsed.error.slice(0, 90) : '';
          detail = [parsed.operationType, parsed.path, shortErr].filter(Boolean).join(' · ');
        } catch {
          detail = '';
        }
      }
      if (raw.toLowerCase().includes('permission') || raw.toLowerCase().includes('insufficient')) {
        setErrorMsg(
          `Izin database menolak pesanan${detail ? ` (${detail})` : ''}. Keluar lalu masuk ulang akun, lalu coba lagi.`,
        );
      } else if (raw.toLowerCase().includes('offline') || raw.toLowerCase().includes('unavailable')) {
        setErrorMsg('Koneksi sementara terputus. Coba ketuk sekali lagi beberapa detik lagi.');
      } else {
        setErrorMsg(
          detail
            ? `Gagal membuat pesanan (${detail}).`
            : raw && !raw.startsWith('{')
              ? raw
              : 'Gagal memproses pesanan. Pastikan sudah login & coba lagi.',
        );
      }
    }
  };

  const waHref = createdOrder
    ? buildDanaWhatsAppUrl({
        orderId: createdOrder.id,
        memberId: createdOrder.memberId,
        userName: createdOrder.userName,
        senderName: createdOrder.senderName,
        referenceCode: createdOrder.referenceCode,
        orderType: createdOrder.orderType,
        points: createdOrder.points,
        amount: createdOrder.amount,
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/72 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gp-sheet-title"
      onClick={() => phase !== 'processing' && onClose()}
    >
      <div
        className="gp-sheet-up relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/15 bg-[#1C1D24] px-5 pb-6 pt-3 text-zinc-100 shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" />

        {/* Header Strip */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/20 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="font-display text-xs font-bold tracking-wide text-zinc-200">
              Pembayaran Sekali Klik · KuraStream
            </span>
          </div>
          <button
            type="button"
            disabled={phase === 'processing'}
            onClick={onClose}
            aria-label="Tutup pembayaran"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* PHASE: PROCESSING */}
        {phase === 'processing' && (
          <div className="flex flex-col items-center justify-center space-y-3 py-10 text-center">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-white">Memproses...</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                {isXenditChoice
                  ? `Menyiapkan tagihan Xendit (${activeOption.label})...`
                  : `Membuat pesanan ${title} (${formatRupiah(price)})`}
              </p>
            </div>
          </div>
        )}

        {/* PHASE: PENDING XENDIT */}
        {phase === 'pending_xendit' && (
          <div className="space-y-4 pt-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-500/20 text-sky-300">
              <QrCode className="h-7 w-7" />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-white">
                Selesaikan Pembayaran Xendit
              </h3>
              <p className="mt-1 text-xs text-zinc-300">
                Ketuk tombol di bawah untuk membuka halaman bayar{' '}
                <strong className="text-white">{formatRupiah(price)}</strong>. Setelah lunas,{' '}
                {isPoints ? 'Poin Gacha otomatis masuk ke akunmu.' : 'pembayaran langsung tercatat.'}
              </p>
              <p className="mt-1 font-mono text-[10px] text-zinc-400">
                Ref: {xenditExternalId || xenditInvoiceId}
              </p>
              {errorMsg && (
                <p className="mt-2 rounded-xl border border-amber-300/35 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  {errorMsg}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {xenditInvoiceUrl && (
                <a
                  href={xenditInvoiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-extrabold text-zinc-950 transition-colors hover:bg-emerald-400"
                >
                  <ExternalLink className="h-4 w-4" />
                  Buka Halaman Bayar Xendit
                </a>
              )}
              <button
                type="button"
                onClick={() => void finalizeXenditClaim(xenditInvoiceId, false)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 text-xs font-extrabold text-emerald-200 transition-colors hover:bg-emerald-500/25"
              >
                <Check className="h-4 w-4 stroke-[2.5]" />
                Sudah Bayar? Cek &amp; Klaim
              </button>
              <button
                type="button"
                onClick={() => setPhase('idle')}
                className="min-h-[38px] w-full rounded-full border border-white/15 bg-white/[0.06] text-xs font-bold text-zinc-200 hover:bg-white/[0.12]"
              >
                Ganti Metode Pembayaran
              </button>
            </div>
          </div>
        )}

        {/* PHASE: SUCCESS */}
        {phase === 'success' && (
          <div className="space-y-4 pt-5">
            <div className="flex flex-col items-center space-y-2 text-center">
              <div className="gp-check-pop flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-zinc-950">
                <Check className="h-8 w-8 stroke-[3]" />
              </div>
              <h3 className="font-display text-lg font-extrabold text-white">
                {autoCreditedPoints > 0
                  ? 'Pembayaran Berhasil!'
                  : xenditPaidPremium
                    ? 'Pembayaran Diterima!'
                    : 'Pesanan Berhasil Dibuat!'}
              </h3>
              <p className="max-w-xs text-xs text-zinc-300">
                {autoCreditedPoints > 0 ? (
                  <>
                    <strong className="text-emerald-300">
                      +{autoCreditedPoints.toLocaleString('id-ID')} Poin Gacha
                    </strong>{' '}
                    sudah langsung masuk ke akun kamu. Selamat gacha!
                  </>
                ) : xenditPaidPremium ? (
                  <>
                    Pembayaran Xendit (
                    <span className="font-mono">{xenditExternalId || xenditInvoiceId}</span>) sudah
                    lunas dan masuk antrean aktivasi admin.
                  </>
                ) : (
                  <>
                    Transfer <strong className="text-emerald-300">{formatRupiah(price)}</strong> ke
                    DANA admin, lalu admin klik setujui agar{' '}
                    {isPoints
                      ? `${item.pkg.totalPoints.toLocaleString('id-ID')} Poin Gacha langsung masuk`
                      : 'Premium 7 Hari langsung aktif'}
                    .
                  </>
                )}
              </p>
            </div>

            {!autoCreditedPoints && createdOrder && !xenditPaidPremium && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-200/80">
                    DANA Tujuan Admin
                  </p>
                  <p className="select-all font-mono text-base font-extrabold tracking-wide text-white">
                    {DANA_NUMBER}
                  </p>
                  <p className="truncate font-mono text-[10px] text-zinc-400">
                    Order: {createdOrder.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyDana}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-sky-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-sky-400"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Disalin!' : 'Salin'}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {!autoCreditedPoints && !xenditPaidPremium && waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-extrabold text-zinc-950 transition-colors hover:bg-emerald-400"
                >
                  <ExternalLink className="h-4 w-4" />
                  Kirim Bukti ke WhatsApp Admin
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`min-h-[42px] w-full rounded-full text-xs font-bold transition-colors ${
                  autoCreditedPoints > 0
                    ? 'bg-emerald-500 text-zinc-950 font-extrabold hover:bg-emerald-400'
                    : 'border border-white/15 bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]'
                }`}
              >
                Selesai
              </button>
            </div>
          </div>
        )}

        {/* PHASE: IDLE */}
        {phase === 'idle' && (
          <div className="space-y-4 pt-4">
            {/* Product Summary */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-orange-500/25 text-amber-200">
                  {isPoints ? <Coins className="h-6 w-6" /> : <Crown className="h-6 w-6" />}
                </div>
                <div className="min-w-0">
                  <h2
                    id="gp-sheet-title"
                    className="font-display text-base font-extrabold leading-tight text-white"
                  >
                    {title}
                  </h2>
                  <p className="mt-0.5 text-[11px] font-medium text-zinc-400">
                    KuraStream · {subtitle}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-base font-extrabold text-white tabular-nums">
                  {formatRupiah(price)}
                </p>
                <p className="text-[10px] font-semibold text-emerald-400">
                  {xenditCfg.configured && isXenditChoice
                    ? xenditCfg.isTestMode
                      ? 'Xendit Test Mode'
                      : 'Xendit Live'
                    : 'Tanpa biaya admin'}
                </p>
              </div>
            </div>

            {/* Google Play-style Payment Method Row */}
            <div className="divide-y divide-white/10 rounded-2xl border border-white/12 bg-white/[0.04]">
              <button
                type="button"
                onClick={() => setShowMethodList((v) => !v)}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.04]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-11 shrink-0 items-center justify-center rounded-lg border ${activeOption.accent}`}
                  >
                    <activeOption.Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">{activeOption.label}</p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {activeOption.via === 'xendit' && !xenditCfg.configured
                        ? 'Menunggu API Key Xendit · ketuk untuk ganti'
                        : activeOption.desc}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
                    showMethodList ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {/* Expandable Method Picker */}
              {showMethodList && (
                <div className="space-y-1 p-2">
                  {PAYMENT_OPTIONS.map((opt) => {
                    const selected = opt.id === selectedMethod;
                    const disabled = opt.via === 'info';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedMethod(opt.id);
                          setShowMethodList(false);
                          setErrorMsg('');
                        }}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-emerald-500/15 ring-1 ring-emerald-400/50'
                            : disabled
                              ? 'opacity-55 cursor-not-allowed'
                              : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-8 w-9 shrink-0 items-center justify-center rounded-lg border ${opt.accent}`}
                          >
                            <opt.Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">{opt.label}</p>
                            <p className="truncate text-[10px] text-zinc-400">{opt.desc}</p>
                          </div>
                        </div>
                        {opt.via === 'xendit' && (
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold ${
                              xenditCfg.configured
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/10 text-zinc-400'
                            }`}
                          >
                            {xenditCfg.configured ? 'Otomatis' : 'Setup Key'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Sender Name Row (only for manual DANA transfer) */}
              {selectedMethod === 'dana_manual' && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditingSender((v) => !v)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <p className="truncate text-[11px] text-zinc-300">
                      {senderName.trim().length >= 2
                        ? `Pengirim DANA: ${senderName.trim()}`
                        : 'Ketuk untuk isi nama pengirim DANA'}
                    </p>
                    <Edit3 className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  </button>
                  {editingSender && (
                    <div className="space-y-2 p-3.5">
                      <input
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        maxLength={60}
                        placeholder="Nama pemilik akun DANA (contoh: Budi)"
                        autoFocus
                        className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-white placeholder-zinc-500 focus:border-emerald-400/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRefInput((v) => !v)}
                        className="text-[11px] font-semibold text-sky-300 hover:underline"
                      >
                        {showRefInput
                          ? 'Sembunyikan catatan/ref'
                          : '+ Tambah catatan / 4 digit ref (opsional)'}
                      </button>
                      {showRefInput && (
                        <input
                          type="text"
                          value={referenceCode}
                          onChange={(e) => setReferenceCode(e.target.value)}
                          maxLength={64}
                          placeholder="Contoh: Ref 4821"
                          className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-white placeholder-zinc-500 focus:border-emerald-400/60 focus:outline-none"
                        />
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-200">
                {errorMsg}
              </p>
            )}

            <p className="text-[11px] leading-relaxed text-zinc-400">
              {isXenditChoice
                ? xenditCfg.configured
                  ? `Setelah pembayaran terkonfirmasi lunas di Xendit, ${isPoints ? 'Poin Gacha langsung masuk otomatis ke akun kamu.' : 'pembayaran tercatat untuk aktivasi Premium.'}`
                  : 'Tambahkan XENDIT_SECRET_KEY di Settings → Secrets untuk mengaktifkan QRIS, E-Wallet, dan Alfamart otomatis.'
                : `Pesanan masuk ke verifikasi admin (ID Member #${profile.memberId}).`}
            </p>

            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-extrabold text-zinc-950 transition-colors hover:bg-emerald-400 active:scale-[0.98]"
              >
                <LogIn className="h-4 w-4" />
                Masuk Akun untuk Beli 1-Ketuk
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void (isXenditChoice ? handleXenditPay() : handleDanaManualPay())
                }
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-emerald-500 text-sm font-extrabold text-zinc-950 transition-colors hover:bg-emerald-400 active:scale-[0.98]"
              >
                {isXenditChoice
                  ? `Bayar via ${activeOption.label.split(' ')[0]} · ${formatRupiah(price)}`
                  : `1-Ketuk · Beli ${formatRupiah(price)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
