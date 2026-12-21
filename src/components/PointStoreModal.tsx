import {useEffect, useState} from 'react';
import {CheckCircle2, Clock, Coins, Sparkles, X, XCircle} from 'lucide-react';
import {
  POINT_PACKAGES,
  formatRupiah,
  formatShortDate,
  type PointPackage,
} from '../lib/paymentConfig';
import {subscribeMyPaymentOrders} from '../lib/paymentService';
import type {PaymentOrder, UserProfile} from '../types/anime';
import {GooglePlayPaySheet, type PlayCheckoutItem} from './GooglePlayPaySheet';

interface PointStoreModalProps {
  open: boolean;
  isAuthenticated: boolean;
  profile: UserProfile;
  onOpenAuth: () => void;
  onPointsCredited?: (points: number) => void;
  onClose: () => void;
}

export function PointStoreModal({
  open,
  isAuthenticated,
  profile,
  onOpenAuth,
  onPointsCredited,
  onClose,
}: PointStoreModalProps) {
  const [checkoutItem, setCheckoutItem] = useState<PlayCheckoutItem | null>(null);
  const [myOrders, setMyOrders] = useState<PaymentOrder[]>([]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !checkoutItem) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, checkoutItem, onClose]);

  useEffect(() => {
    if (!open || !isAuthenticated || !profile.uid) {
      setMyOrders([]);
      return;
    }
    const unsub = subscribeMyPaymentOrders(
      profile.uid,
      (list) => setMyOrders(list.filter((o) => o.orderType === 'points')),
      () => {},
    );
    return unsub;
  }, [open, isAuthenticated, profile.uid]);

  if (!open) return null;

  const points = Math.max(0, Math.floor(profile.points || 0));
  const latestOrder = myOrders[0] || null;

  const handleSelectPackage = (pkg: PointPackage) => {
    setCheckoutItem({kind: 'points', pkg});
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="point-store-title"
        onClick={onClose}
      >
        <div
          className="liquid-glass relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/35 bg-[#0D0E16] p-5 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup toko Poin Gacha"
            className="liquid-glass-subtle absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 pr-8">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/45 bg-gradient-to-br from-amber-400/30 to-orange-500/25 text-amber-200">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <h2 id="point-store-title" className="font-display text-lg font-extrabold text-white">
                Top Up Poin Gacha
              </h2>
              <p className="text-xs text-zinc-300">
                Langsung masuk ke saldo Gacha setelah dikonfirmasi admin
              </p>
            </div>
          </div>

          {/* Live Points Balance */}
          <div className="flex items-center justify-between rounded-2xl border border-amber-300/30 bg-amber-500/10 px-4 py-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
                Saldo Poin Gacha Kamu
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
                <Coins className="h-5 w-5 text-amber-300" />
                {points.toLocaleString('id-ID')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-bold text-zinc-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              50 Poin = 1x Spin
            </span>
          </div>

          {/* 5 Direct Point Packages */}
          <div className="grid grid-cols-2 gap-2.5">
            {POINT_PACKAGES.map((pkg, idx) => {
              const isWide = idx === POINT_PACKAGES.length - 1;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => handleSelectPackage(pkg)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-transform active:scale-[0.97] ${
                    isWide ? 'col-span-2 flex-row items-center' : ''
                  } ${
                    pkg.popular
                      ? 'border-amber-300/60 bg-gradient-to-br from-amber-500/20 to-orange-500/15'
                      : 'border-white/12 bg-white/[0.04] hover:border-amber-300/40'
                  }`}
                >
                  {pkg.badge && (
                    <span
                      className={`absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                        pkg.popular
                          ? 'bg-amber-400 text-zinc-950'
                          : 'border border-amber-300/35 bg-amber-400/20 text-amber-200'
                      }`}
                    >
                      {pkg.badge}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-amber-300" />
                      <span className="font-mono text-base font-extrabold text-white tabular-nums">
                        {pkg.basePoints.toLocaleString('id-ID')}
                      </span>
                    </div>
                    {pkg.bonusPoints > 0 ? (
                      <p className="mt-0.5 text-[11px] font-bold text-emerald-300">
                        +{pkg.bonusPoints.toLocaleString('id-ID')} Bonus · {pkg.spinCount}x Spin
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[11px] text-zinc-400">{pkg.spinCount}x Spin Gacha</p>
                    )}
                  </div>

                  <div className={isWide ? 'shrink-0 pr-12 text-right sm:pr-14' : 'mt-3'}>
                    <span className="inline-flex min-h-[30px] items-center justify-center rounded-full bg-emerald-500/90 px-3 text-xs font-extrabold text-zinc-950 transition-colors group-hover:bg-emerald-400">
                      {formatRupiah(pkg.priceIdr)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-center text-[11px] text-zinc-400">
            Ketuk paket untuk bayar via QRIS, E-Wallet, Alfamart, atau DANA. Kamu juga tetap bisa
            dapat +50 Poin gratis setiap nonton 5 menit.
          </p>

          {/* Latest Poin Order Status */}
          {isAuthenticated && latestOrder && (
            <div className="space-y-1 rounded-2xl border border-white/12 bg-black/35 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-zinc-300">
                  Top Up Terakhir: {(latestOrder.points || 0).toLocaleString('id-ID')} Poin
                </span>
                {latestOrder.status === 'pending' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    <Clock className="h-3 w-3" />
                    Menunggu Admin
                  </span>
                )}
                {latestOrder.status === 'approved' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                    <CheckCircle2 className="h-3 w-3" />
                    Sudah Masuk
                  </span>
                )}
                {latestOrder.status === 'rejected' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                    <XCircle className="h-3 w-3" />
                    Ditolak
                  </span>
                )}
              </div>
              <p className="font-mono text-[10px] text-zinc-400">
                {formatRupiah(latestOrder.amount)} · {formatShortDate(latestOrder.createdAtMs)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Google Play-style 1-Click Payment Sheet */}
      <GooglePlayPaySheet
        open={Boolean(checkoutItem)}
        item={checkoutItem}
        isAuthenticated={isAuthenticated}
        profile={profile}
        onOpenAuth={onOpenAuth}
        onPointsCredited={onPointsCredited}
        onClose={() => setCheckoutItem(null)}
      />
    </>
  );
}
