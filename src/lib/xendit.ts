import {apiRequestJson} from './apiBase';

export interface XenditPublicConfig {
  configured: boolean;
  isTestMode: boolean;
}

export type XenditChannel = 'qris' | 'ewallet' | 'alfamart' | 'all';

const CLAIMED_INVOICES_KEY = 'kurastream_xendit_claimed_v1';

export function hasClaimedInvoiceLocally(invoiceId: string): boolean {
  try {
    const raw = localStorage.getItem(CLAIMED_INVOICES_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) && list.includes(invoiceId);
  } catch {
    return false;
  }
}

export function markInvoiceClaimedLocally(invoiceId: string): void {
  try {
    const raw = localStorage.getItem(CLAIMED_INVOICES_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.from(new Set([...(Array.isArray(list) ? list : []), invoiceId])).slice(-100);
    localStorage.setItem(CLAIMED_INVOICES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchXenditConfig(): Promise<XenditPublicConfig> {
  try {
    const res = await apiRequestJson<Partial<XenditPublicConfig>>('/api/xendit/config', {
      cache: 'no-store',
    });
    if (!res.ok) return {configured: false, isTestMode: false};
    return {
      configured: Boolean(res.data.configured),
      isTestMode: Boolean(res.data.isTestMode),
    };
  } catch {
    return {configured: false, isTestMode: false};
  }
}

export async function createXenditInvoice(params: {
  packageId: string;
  uid: string;
  memberId: string;
  userName: string;
  channel: XenditChannel;
}): Promise<{
  invoiceId: string;
  externalId: string;
  invoiceUrl: string;
  amount: number;
  orderType: 'points' | 'premium';
  points: number;
  isTestMode: boolean;
}> {
  const res = await apiRequestJson<Record<string, unknown>>('/api/xendit/create-invoice', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: params,
  });
  const data = res.data;
  if (!res.ok) {
    throw new Error(String(data.error || 'Gagal membuat tagihan Xendit.'));
  }
  return {
    invoiceId: String(data.invoiceId || ''),
    externalId: String(data.externalId || ''),
    invoiceUrl: String(data.invoiceUrl || ''),
    amount: Number(data.amount || 0),
    orderType: data.orderType === 'premium' ? 'premium' : 'points',
    points: Number(data.points || 0),
    isTestMode: Boolean(data.isTestMode),
  };
}

export async function checkXenditInvoiceStatus(invoiceId: string): Promise<{
  status: string;
  paid: boolean;
  claimed: boolean;
  paymentChannel: string;
}> {
  const res = await apiRequestJson<Record<string, unknown>>(
    `/api/xendit/status/${encodeURIComponent(invoiceId)}`,
    {cache: 'no-store'},
  );
  if (!res.ok) {
    return {status: 'PENDING', paid: false, claimed: false, paymentChannel: ''};
  }
  const data = res.data;
  return {
    status: String(data.status || 'PENDING'),
    paid: Boolean(data.paid),
    claimed: Boolean(data.claimed),
    paymentChannel: String(data.paymentChannel || ''),
  };
}

export async function claimXenditInvoice(
  invoiceId: string,
  uid: string,
): Promise<{
  ok: boolean;
  invoiceId: string;
  externalId: string;
  orderType: 'points' | 'premium';
  points: number;
  amount: number;
  paymentChannel: string;
}> {
  const res = await apiRequestJson<Record<string, unknown>>(
    `/api/xendit/claim/${encodeURIComponent(invoiceId)}`,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: {uid},
    },
  );
  const data = res.data;
  if (!res.ok) {
    throw new Error(String(data.error || 'Pembayaran belum terkonfirmasi lunas di Xendit.'));
  }
  return {
    ok: true,
    invoiceId: String(data.invoiceId || invoiceId),
    externalId: String(data.externalId || ''),
    orderType: data.orderType === 'premium' ? 'premium' : 'points',
    points: Number(data.points || 0),
    amount: Number(data.amount || 0),
    paymentChannel: String(data.paymentChannel || ''),
  };
}
