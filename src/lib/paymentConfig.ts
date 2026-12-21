export const DANA_NUMBER = '081572987102';
export const WA_NUMBER = '6281572987102';
export const PREMIUM_PRICE_IDR = 5000;
export const PREMIUM_DURATION_DAYS = 7;
export const PREMIUM_DURATION_MS = PREMIUM_DURATION_DAYS * 24 * 60 * 60 * 1000;
export const ADMIN_EMAIL = 'aria.sukmawardana@gmail.com';
export const LAST_DANA_SENDER_KEY = 'kurastream_last_dana_sender_v1';

export interface PointPackage {
  id: string;
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
  spinCount: number;
  priceIdr: number;
  badge?: string;
  popular?: boolean;
}

export const POINT_PACKAGES: PointPackage[] = [
  {
    id: 'pt_100',
    basePoints: 100,
    bonusPoints: 0,
    totalPoints: 100,
    spinCount: 2,
    priceIdr: 2000,
  },
  {
    id: 'pt_275',
    basePoints: 250,
    bonusPoints: 25,
    totalPoints: 275,
    spinCount: 5,
    priceIdr: 5000,
    badge: 'Hemat',
  },
  {
    id: 'pt_680',
    basePoints: 600,
    bonusPoints: 80,
    totalPoints: 680,
    spinCount: 13,
    priceIdr: 10000,
    badge: 'Populer',
    popular: true,
  },
  {
    id: 'pt_1750',
    basePoints: 1500,
    bonusPoints: 250,
    totalPoints: 1750,
    spinCount: 35,
    priceIdr: 25000,
    badge: 'Best Value',
  },
  {
    id: 'pt_4200',
    basePoints: 3500,
    bonusPoints: 700,
    totalPoints: 4200,
    spinCount: 84,
    priceIdr: 50000,
    badge: 'Sultan',
  },
];

export function getPointPackageById(packageId?: string): PointPackage | undefined {
  return POINT_PACKAGES.find((p) => p.id === packageId);
}

export function getSavedDanaSender(): string {
  try {
    return (localStorage.getItem(LAST_DANA_SENDER_KEY) || '').trim().slice(0, 60);
  } catch {
    return '';
  }
}

export function saveDanaSender(name: string): void {
  try {
    const clean = name.trim().slice(0, 60);
    if (clean.length >= 2) {
      localStorage.setItem(LAST_DANA_SENDER_KEY, clean);
    }
  } catch {
    // Ignore storage failures
  }
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatShortDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function buildDanaWhatsAppMessage(params: {
  orderId: string;
  memberId: string;
  userName: string;
  senderName: string;
  referenceCode?: string;
  orderType?: 'premium' | 'points';
  points?: number;
  amount?: number;
}): string {
  const isPoints = params.orderType === 'points' && (params.points || 0) > 0;
  const header = isPoints
    ? `Halo Admin KuraStream, saya sudah transfer *Top Up ${params.points?.toLocaleString('id-ID')} Poin Gacha (${formatRupiah(params.amount || 0)})* ke DANA *${DANA_NUMBER}*.`
    : `Halo Admin KuraStream, saya sudah transfer *Premium Mingguan (Rp 5.000 / 7 hari)* ke DANA *${DANA_NUMBER}*.`;

  const lines = [
    header,
    '',
    `ID Member: #${params.memberId}`,
    `Nama Profil: ${params.userName}`,
    `Nama Pengirim DANA: ${params.senderName}`,
    `Order ID: ${params.orderId}`,
  ];
  if (params.referenceCode?.trim()) {
    lines.push(`Catatan/Ref: ${params.referenceCode.trim()}`);
  }
  lines.push(
    '',
    isPoints
      ? 'Saya lampirkan bukti transfernya. Mohon kirim Poin Gacha ke akun saya ya, terima kasih!'
      : 'Saya lampirkan bukti transfernya. Mohon diaktifkan ya, terima kasih!',
  );
  return lines.join('\n');
}

export function buildDanaWhatsAppUrl(params: {
  orderId: string;
  memberId: string;
  userName: string;
  senderName: string;
  referenceCode?: string;
  orderType?: 'premium' | 'points';
  points?: number;
  amount?: number;
}): string {
  const text = buildDanaWhatsAppMessage(params);
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}
