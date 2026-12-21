import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type {GlobalChatMessage, LevelProgress, RarityTier, UserProfile} from '../types/anime';
import {OperationType, db, handleFirestoreError} from './firebase';
import {isValidRarity} from './gacha';

const GLOBAL_CHAT_PATH = 'global_chat';
const CHAT_MESSAGE_LIMIT = 60;

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return Date.now();
}

export function subscribeGlobalChat(
  onMessages: (messages: GlobalChatMessage[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const q = query(
    collection(db, GLOBAL_CHAT_PATH),
    orderBy('createdAt', 'desc'),
    limit(CHAT_MESSAGE_LIMIT),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: GlobalChatMessage[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid || ''),
          author: String(data.author || 'Member'),
          memberId: String(data.memberId || '1'),
          level: typeof data.level === 'number' ? Math.max(1, Math.min(999, Math.round(data.level))) : 1,
          rank: String(data.rank || 'Warrior'),
          isVerified: Boolean(data.isVerified),
          text: String(data.text || ''),
          createdAtMs: toEpochMs(data.createdAt),
          avatarId: typeof data.avatarId === 'string' ? data.avatarId : undefined,
          avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
          avatarRarity: isValidRarity(data.avatarRarity) ? (data.avatarRarity as RarityTier) : undefined,
          bannerId: typeof data.bannerId === 'string' ? data.bannerId : undefined,
          bannerRarity: isValidRarity(data.bannerRarity) ? (data.bannerRarity as RarityTier) : undefined,
          bannerPoster: typeof data.bannerPoster === 'string' ? data.bannerPoster : undefined,
          bannerEpisodeTitle:
            typeof data.bannerEpisodeTitle === 'string' ? data.bannerEpisodeTitle : undefined,
        };
      });
      // Show oldest -> newest inside the chat feed
      list.reverse();
      onMessages(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, GLOBAL_CHAT_PATH);
      } catch {
        // Logged via handleFirestoreError; UI displays graceful error notice
      }
    },
  );
}

export async function sendGlobalChatMessage(params: {
  uid: string;
  profile: UserProfile;
  levelInfo: LevelProgress;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 500);
  if (!cleanText) {
    throw new Error('Pesan tidak boleh kosong.');
  }

  const safeId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8).replace(/[^a-zA-Z0-9]/g, '')}`;
  const path = `${GLOBAL_CHAT_PATH}/${safeId}`;

  const payload: Record<string, unknown> = {
    uid: params.uid,
    author: (params.profile.name || 'Member').trim().slice(0, 50) || 'Member',
    memberId: (params.profile.memberId || '1').trim().slice(0, 16) || '1',
    level: Math.max(1, Math.min(999, Math.round(params.levelInfo.level || 1))),
    rank: (params.levelInfo.rank || 'Warrior').trim().slice(0, 40) || 'Warrior',
    isVerified: Boolean(params.profile.isPremium),
    text: cleanText,
    createdAt: serverTimestamp(),
  };

  if (params.profile.avatarId) {
    payload.avatarId = params.profile.avatarId.slice(0, 64);
  }
  if (params.profile.avatarUrl && /^https?:\/\//i.test(params.profile.avatarUrl)) {
    payload.avatarUrl = params.profile.avatarUrl.slice(0, 1000);
  }
  if (isValidRarity(params.profile.avatarRarity)) {
    payload.avatarRarity = params.profile.avatarRarity;
  }
  if (params.profile.bannerId) {
    payload.bannerId = params.profile.bannerId.slice(0, 64);
  }
  if (isValidRarity(params.profile.bannerRarity)) {
    payload.bannerRarity = params.profile.bannerRarity;
  }
  if (params.profile.bannerPoster && /^https?:\/\//i.test(params.profile.bannerPoster)) {
    payload.bannerPoster = params.profile.bannerPoster.slice(0, 1000);
  }
  if (params.profile.bannerEpisodeTitle) {
    payload.bannerEpisodeTitle = params.profile.bannerEpisodeTitle.slice(0, 200);
  }

  try {
    await setDoc(doc(db, GLOBAL_CHAT_PATH, safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGlobalChatMessage(messageId: string): Promise<void> {
  const path = `${GLOBAL_CHAT_PATH}/${messageId}`;
  try {
    await deleteDoc(doc(db, GLOBAL_CHAT_PATH, messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
