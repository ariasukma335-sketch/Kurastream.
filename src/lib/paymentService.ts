import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {OperationType, auth, db, handleFirestoreError} from './firebase';
import {
  DANA_NUMBER,
  PREMIUM_DURATION_DAYS,
  PREMIUM_DURATION_MS,
  PREMIUM_PRICE_IDR,
  getPointPackageById,
} from './paymentConfig';
import type {PaymentOrder} from '../types/anime';

function toEpochMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const ts = value as Timestamp;
    try {
      return ts.toMillis();
    } catch {
      return Date.now();
    }
  }
  return Date.now();
}

function mapPaymentOrder(id: string, data: Record<string, unknown>): PaymentOrder {
  const status =
    data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
  const isLegacyDiamond = data.orderType === 'diamond';
  const orderType = data.orderType === 'points' || isLegacyDiamond ? 'points' : 'premium';
  const rawPoints = isLegacyDiamond ? data.diamonds : data.points;
  return {
    id,
    uid: String(data.uid || ''),
    memberId: String(data.memberId || ''),
    userName: String(data.userName || 'Pengguna'),
    orderType,
    packageId: typeof data.packageId === 'string' && data.packageId ? data.packageId : undefined,
    points:
      typeof rawPoints === 'number' && Number.isFinite(rawPoints)
        ? Math.max(0, Math.floor(rawPoints))
        : undefined,
    amount: Number(data.amount || PREMIUM_PRICE_IDR),
    durationDays: Number(data.durationDays ?? (orderType === 'points' ? 0 : PREMIUM_DURATION_DAYS)),
    method: 'dana',
    targetNumber: String(data.targetNumber || DANA_NUMBER),
    senderName: String(data.senderName || ''),
    referenceCode:
      typeof data.referenceCode === 'string' && data.referenceCode ? data.referenceCode : undefined,
    status,
    approvedUntil:
      typeof data.approvedUntil === 'number' && Number.isFinite(data.approvedUntil)
        ? data.approvedUntil
        : undefined,
    createdAtMs: toEpochMs(data.createdAt),
  };
}

export async function submitDanaPaymentOrder(params: {
  uid: string;
  memberId: string;
  userName: string;
  senderName: string;
  referenceCode?: string;
}): Promise<PaymentOrder> {
  const cleanSender = params.senderName.trim().slice(0, 60);
  if (cleanSender.length < 2) {
    throw new Error('Nama pengirim DANA minimal 2 karakter.');
  }
  const cleanRef = (params.referenceCode || '').trim().slice(0, 64);
  const safeId = `dana_${Date.now()}_${Math.random().toString(36).slice(2, 8).replace(/[^a-zA-Z0-9]/g, '')}`;
  const path = `payment_orders/${safeId}`;

  const activeUid = auth.currentUser?.uid;
  if (!activeUid) {
    throw new Error('Sesi login belum siap. Silakan masuk ulang dulu lalu coba lagi.');
  }
  const cleanMemberId = String(params.memberId || '1').trim().slice(0, 16) || '1';
  const cleanUserName = String(params.userName || 'Otaku KuraStream').trim().slice(0, 50) || 'Otaku KuraStream';

  const payload: Record<string, unknown> = {
    uid: activeUid,
    memberId: cleanMemberId,
    userName: cleanUserName,
    orderType: 'premium',
    amount: PREMIUM_PRICE_IDR,
    durationDays: PREMIUM_DURATION_DAYS,
    method: 'dana',
    targetNumber: DANA_NUMBER,
    senderName: cleanSender,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanRef) {
    payload.referenceCode = cleanRef;
  }

  try {
    await setDoc(doc(db, 'payment_orders', safeId), payload);
    return {
      id: safeId,
      uid: activeUid,
      memberId: cleanMemberId,
      userName: cleanUserName,
      orderType: 'premium',
      amount: PREMIUM_PRICE_IDR,
      durationDays: PREMIUM_DURATION_DAYS,
      method: 'dana',
      targetNumber: DANA_NUMBER,
      senderName: cleanSender,
      referenceCode: cleanRef || undefined,
      status: 'pending',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitPointPaymentOrder(params: {
  uid: string;
  memberId: string;
  userName: string;
  packageId: string;
  senderName: string;
  referenceCode?: string;
}): Promise<PaymentOrder> {
  const pkg = getPointPackageById(params.packageId);
  if (!pkg) {
    throw new Error('Paket Poin tidak valid.');
  }
  const cleanSender = params.senderName.trim().slice(0, 60);
  if (cleanSender.length < 2) {
    throw new Error('Nama pengirim DANA minimal 2 karakter.');
  }
  const cleanRef = (params.referenceCode || '').trim().slice(0, 64);
  const safeId = `pt_${Date.now()}_${Math.random().toString(36).slice(2, 8).replace(/[^a-zA-Z0-9]/g, '')}`;
  const path = `payment_orders/${safeId}`;

  const activeUid = auth.currentUser?.uid;
  if (!activeUid) {
    throw new Error('Sesi login belum siap. Silakan masuk ulang dulu lalu coba lagi.');
  }
  const cleanMemberId = String(params.memberId || '1').trim().slice(0, 16) || '1';
  const cleanUserName = String(params.userName || 'Otaku KuraStream').trim().slice(0, 50) || 'Otaku KuraStream';

  const payload: Record<string, unknown> = {
    uid: activeUid,
    memberId: cleanMemberId,
    userName: cleanUserName,
    orderType: 'points',
    packageId: pkg.id,
    points: pkg.totalPoints,
    amount: pkg.priceIdr,
    durationDays: 0,
    method: 'dana',
    targetNumber: DANA_NUMBER,
    senderName: cleanSender,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanRef) {
    payload.referenceCode = cleanRef;
  }

  try {
    await setDoc(doc(db, 'payment_orders', safeId), payload);
    return {
      id: safeId,
      uid: activeUid,
      memberId: cleanMemberId,
      userName: cleanUserName,
      orderType: 'points',
      packageId: pkg.id,
      points: pkg.totalPoints,
      amount: pkg.priceIdr,
      durationDays: 0,
      method: 'dana',
      targetNumber: DANA_NUMBER,
      senderName: cleanSender,
      referenceCode: cleanRef || undefined,
      status: 'pending',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeMyPaymentOrders(
  uid: string,
  onData: (orders: PaymentOrder[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'payment_orders';
  const q = query(collection(db, path), where('uid', '==', uid), limit(15));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapPaymentOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      console.warn('payment_orders listener error:', error.message);
    },
  );
}

export function subscribeAdminPaymentOrders(
  onData: (orders: PaymentOrder[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'payment_orders';
  const q = query(collection(db, path), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapPaymentOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return b.createdAtMs - a.createdAtMs;
        });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      if (error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export async function approvePaymentOrder(order: PaymentOrder): Promise<{
  approvedUntil?: number;
  newPoints?: number;
}> {
  const userRef = doc(db, 'users', order.uid);
  const orderRef = doc(db, 'payment_orders', order.id);

  try {
    const userSnap = await getDoc(userRef);

    if (order.orderType === 'points' && (order.points || 0) > 0) {
      const existingPoints = userSnap.exists()
        ? Math.max(0, Math.floor(Number(userSnap.data().points || 0)))
        : 0;
      const nextPoints = Math.min(10000000, existingPoints + (order.points || 0));

      const batch = writeBatch(db);
      batch.update(orderRef, {
        status: 'approved',
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (userSnap.exists()) {
        batch.update(userRef, {
          points: nextPoints,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return {newPoints: nextPoints};
    }

    let baseMs = Date.now();
    if (userSnap.exists()) {
      const existingUntil = Number(userSnap.data().premiumUntil || 0);
      if (existingUntil > baseMs) {
        baseMs = existingUntil;
      }
    }
    const nextUntil = baseMs + PREMIUM_DURATION_MS;

    const batch = writeBatch(db);
    batch.update(orderRef, {
      status: 'approved',
      approvedUntil: nextUntil,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (userSnap.exists()) {
      batch.update(userRef, {
        isPremium: true,
        premiumUntil: nextUntil,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {approvedUntil: nextUntil};
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payment_orders/${order.id}`);
  }
}

export async function rejectPaymentOrder(order: PaymentOrder): Promise<void> {
  const path = `payment_orders/${order.id}`;
  try {
    await updateDoc(doc(db, 'payment_orders', order.id), {
      status: 'rejected',
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePaymentOrder(orderId: string): Promise<void> {
  const path = `payment_orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'payment_orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
