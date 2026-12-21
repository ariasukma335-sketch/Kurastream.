import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {BannerUpdatePayload} from '../components/ProfileBanner';
import {ensureUserProfileTransaction, logoutAccount} from '../lib/authService';
import {OperationType, auth, db, handleFirestoreError} from '../lib/firebase';
import {ADMIN_EMAIL} from '../lib/paymentConfig';
import {
  POINTS_PER_WATCH_BLOCK,
  SPIN_COST,
  STARTER_AVATAR_ID,
  STARTER_BANNER_ID,
  WATCH_SECONDS_PER_POINT_BLOCK,
  getAvatarItemById,
  getBannerItemById,
  isValidRarity,
  normalizeAvatarId,
  normalizeBannerId,
  rollGachaItem,
  type GachaRollResult,
} from '../lib/gacha';
import {RANK_TIERS, computeLevelProgress} from '../lib/ranks';
import type {
  CommentItem,
  RarityTier,
  SavedAnime,
  UserProfile,
  WatchHistoryItem,
} from '../types/anime';

export {RANK_TIERS, computeLevelProgress};

const STORAGE_KEYS = {
  bookmarks: 'kurastream_bookmarks_v1',
  history: 'kurastream_history_v1',
  likes: 'kurastream_likes_v1',
  comments: 'kurastream_comments_v1',
  profile: 'kurastream_profile_v2',
  localAvatar: 'kurastream_local_avatar_v1',
};

function mergeUnlockedIds(raw: unknown, starterId: string): string[] {
  const list = Array.isArray(raw)
    ? raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : [];
  const unique = Array.from(new Set([starterId, ...list]));
  return unique.slice(0, 60);
}

const GUEST_PROFILE: UserProfile = {
  name: 'Tamu KuraStream',
  memberId: 'Tamu',
  isLoggedIn: false,
  watchSeconds: 0,
  isPremium: false,
  bannerId: STARTER_BANNER_ID,
  bannerRarity: 'Normal',
  avatarId: STARTER_AVATAR_ID,
  avatarRarity: 'Normal',
  points: 0,
  pointWatchSeconds: 0,
  unlockedAvatars: [STARTER_AVATAR_ID],
  unlockedBanners: [STARTER_BANNER_ID],
};

export function formatWatchDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs} jam ${mins} mnt`;
  if (mins > 0) return `${mins} mnt ${secs} dtk`;
  return `${secs} dtk`;
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export function useAppStore() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [bookmarks, setBookmarks] = useState<SavedAnime[]>(() =>
    readStorage<SavedAnime[]>(STORAGE_KEYS.bookmarks, []),
  );
  const [history, setHistory] = useState<WatchHistoryItem[]>(() =>
    readStorage<WatchHistoryItem[]>(STORAGE_KEYS.history, []),
  );
  const [guestLikes] = useState<Record<string, boolean>>(() =>
    readStorage<Record<string, boolean>>(STORAGE_KEYS.likes, {}),
  );
  const [episodeLikesMap, setEpisodeLikesMap] = useState<
    Record<string, {count: number; likedByMe: boolean}>
  >({});
  const [commentsByKey, setCommentsByKey] = useState<Record<string, CommentItem[]>>(() =>
    readStorage<Record<string, CommentItem[]>>(STORAGE_KEYS.comments, {}),
  );
  const [localAvatarDataUrl, setLocalAvatarDataUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.localAvatar) || '';
    } catch {
      return '';
    }
  });
  const [profile, setProfile] = useState<UserProfile>(() => {
    const stored = readStorage<UserProfile>(STORAGE_KEYS.profile, GUEST_PROFILE);
    return {
      ...GUEST_PROFILE,
      ...stored,
      bannerId: normalizeBannerId(stored.bannerId),
      avatarId: stored.avatarId ? normalizeAvatarId(stored.avatarId) : STARTER_AVATAR_ID,
      bannerRarity: isValidRarity(stored.bannerRarity) ? stored.bannerRarity : 'Normal',
      avatarRarity: isValidRarity(stored.avatarRarity) ? stored.avatarRarity : 'Normal',
      points: Math.max(0, Math.floor(Number(stored.points || 0))),
      pointWatchSeconds: Math.max(
        0,
        Math.min(WATCH_SECONDS_PER_POINT_BLOCK - 1, Math.floor(Number(stored.pointWatchSeconds || 0))),
      ),
      unlockedAvatars: mergeUnlockedIds(stored.unlockedAvatars, STARTER_AVATAR_ID),
      unlockedBanners: mergeUnlockedIds(stored.unlockedBanners, STARTER_BANNER_ID),
      isLoggedIn: false,
    };
  });

  const [lastPointsAwardedAt, setLastPointsAwardedAt] = useState<number>(0);

  const pendingSecondsRef = useRef(0);
  const latestProfileRef = useRef(profile);
  latestProfileRef.current = profile;

  const ensuredProfileUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        ensuredProfileUidRef.current = null;
        pendingSecondsRef.current = 0;
        setProfile({
          ...GUEST_PROFILE,
          ...readStorage<UserProfile>(STORAGE_KEYS.profile, GUEST_PROFILE),
          uid: undefined,
          username: undefined,
          provider: undefined,
          isLoggedIn: false,
        });
        setBookmarks(readStorage<SavedAnime[]>(STORAGE_KEYS.bookmarks, []));
        setHistory(readStorage<WatchHistoryItem[]>(STORAGE_KEYS.history, []));
      } else {
        // Immediately clear stale previous account state so orders never submit an old uid
        setProfile((prev) => {
          if (prev.uid === user.uid) return prev;
          return {
            ...GUEST_PROFILE,
            uid: user.uid,
            name: (user.displayName || 'Otaku KuraStream').trim().slice(0, 50) || 'Otaku KuraStream',
            memberId: '1',
            isLoggedIn: true,
            isPremium: false,
            points: 0,
            pointWatchSeconds: 0,
            unlockedAvatars: [STARTER_AVATAR_ID],
            unlockedBanners: [STARTER_BANNER_ID],
          };
        });
        setBookmarks([]);
        setHistory([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authUser) writeStorage(STORAGE_KEYS.bookmarks, bookmarks);
  }, [authUser, bookmarks]);

  useEffect(() => {
    if (!authUser) writeStorage(STORAGE_KEYS.history, history);
  }, [authUser, history]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.likes, guestLikes);
  }, [guestLikes]);

  useEffect(() => {
    if (!authUser) writeStorage(STORAGE_KEYS.profile, profile);
  }, [authUser, profile]);

  useEffect(() => {
    try {
      if (localAvatarDataUrl) {
        localStorage.setItem(STORAGE_KEYS.localAvatar, localAvatarDataUrl);
      } else {
        localStorage.removeItem(STORAGE_KEYS.localAvatar);
      }
    } catch {
      // Ignore quota errors
    }
  }, [localAvatarDataUrl]);

  // Subscribe to Firestore profile, bookmarks, and history when signed in
  useEffect(() => {
    if (!authUser) return;
    const uid = authUser.uid;
    let cancelled = false;
    let unsubProfile: (() => void) | null = null;
    let unsubBookmarks: (() => void) | null = null;
    let unsubHistory: (() => void) | null = null;

    const attachListeners = async () => {
      try {
        await authUser.getIdToken();
      } catch {
        // Proceed anyway if token retrieval fails transiently
      }
      if (cancelled) return;

      unsubProfile = onSnapshot(
        doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          // Ensure signed-in accounts always have a valid users/{uid} profile document
          if (ensuredProfileUidRef.current !== uid) {
            ensuredProfileUidRef.current = uid;
            const isGoogle = authUser.providerData.some((p) => p.providerId === 'google.com');
            const syntheticUser =
              !isGoogle && authUser.email?.endsWith('@users.kurastream.app')
                ? authUser.email.split('@')[0].slice(0, 24)
                : undefined;
            void ensureUserProfileTransaction(authUser, {
              provider: isGoogle ? 'google' : 'username',
              username: syntheticUser,
            }).catch(() => {
              ensuredProfileUidRef.current = null;
            });
          }
          return;
        }
        const data = snap.data();
        const serverWatch = Number(data.watchSeconds || 0);
        setProfile((prev) => {
          const mergedWatch =
            prev.uid === uid ? Math.max(serverWatch, prev.watchSeconds) : serverWatch;
          const serverBannerId =
            typeof data.bannerId === 'string' && data.bannerId
              ? normalizeBannerId(data.bannerId)
              : STARTER_BANNER_ID;
          const serverAvatarId =
            typeof data.avatarId === 'string' && data.avatarId
              ? normalizeAvatarId(data.avatarId)
              : undefined;
          const serverPoints = Math.max(0, Math.floor(Number(data.points || 0)));
          const serverPointSec = Math.max(
            0,
            Math.min(
              WATCH_SECONDS_PER_POINT_BLOCK - 1,
              Math.floor(Number(data.pointWatchSeconds || 0)),
            ),
          );
          const mergedPoints =
            prev.uid === uid && pendingSecondsRef.current > 0
              ? Math.max(serverPoints, prev.points || 0)
              : serverPoints;
          const mergedPointSec =
            prev.uid === uid && pendingSecondsRef.current > 0
              ? (prev.pointWatchSeconds ?? serverPointSec)
              : serverPointSec;

          const unlockedAvatars = mergeUnlockedIds(data.unlockedAvatars, STARTER_AVATAR_ID);
          const unlockedBanners = mergeUnlockedIds(data.unlockedBanners, STARTER_BANNER_ID);
          if (serverBannerId && !data.bannerEpisodeSlug && !data.customBannerUrl) {
            if (!unlockedBanners.includes(serverBannerId) && getBannerItemById(serverBannerId).id === serverBannerId) {
              unlockedBanners.push(serverBannerId);
            }
          }

          const resolvedBannerRarity: RarityTier = isValidRarity(data.bannerRarity)
            ? data.bannerRarity
            : data.bannerEpisodeSlug
              ? 'Legend'
              : getBannerItemById(serverBannerId).rarity;
          const resolvedAvatarRarity: RarityTier = isValidRarity(data.avatarRarity)
            ? data.avatarRarity
            : serverAvatarId
              ? getAvatarItemById(serverAvatarId)?.rarity || 'Normal'
              : 'Normal';

          const serverPremiumUntil =
            typeof data.premiumUntil === 'number' && Number.isFinite(data.premiumUntil)
              ? data.premiumUntil
              : undefined;
          const effectiveIsPremium = Boolean(
            data.isPremium && (!serverPremiumUntil || serverPremiumUntil > Date.now()),
          );

          return {
            uid,
            name: String(data.name || authUser.displayName || 'Otaku KuraStream'),
            username: typeof data.username === 'string' ? data.username : undefined,
            provider: data.provider === 'username' ? 'username' : 'google',
            isLoggedIn: true,
            memberId: String(data.memberId || data.memberNumber || '1'),
            watchSeconds: mergedWatch,
            isPremium: effectiveIsPremium,
            premiumUntil: serverPremiumUntil,
            bannerId: serverBannerId,
            bannerRarity: resolvedBannerRarity,
            customBannerUrl:
              typeof data.customBannerUrl === 'string' && data.customBannerUrl
                ? data.customBannerUrl
                : undefined,
            bannerEpisodeSlug:
              typeof data.bannerEpisodeSlug === 'string' && data.bannerEpisodeSlug
                ? data.bannerEpisodeSlug
                : undefined,
            bannerEpisodeTitle:
              typeof data.bannerEpisodeTitle === 'string' && data.bannerEpisodeTitle
                ? data.bannerEpisodeTitle
                : undefined,
            bannerPoster:
              typeof data.bannerPoster === 'string' && data.bannerPoster
                ? data.bannerPoster
                : undefined,
            avatarId: serverAvatarId,
            avatarRarity: resolvedAvatarRarity,
            avatarUrl:
              typeof data.avatarUrl === 'string' && data.avatarUrl
                ? data.avatarUrl
                : undefined,
            points: mergedPoints,
            pointWatchSeconds: mergedPointSec,
            unlockedAvatars: unlockedAvatars.slice(0, 60),
            unlockedBanners: unlockedBanners.slice(0, 60),
          };
        });
      },
      (err) => {
        if (err.message.toLowerCase().includes('permission')) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
      },
    );

    unsubBookmarks = onSnapshot(
      collection(db, 'users', uid, 'bookmarks'),
      (snap) => {
        const items: SavedAnime[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            slug: String(v.slug || d.id),
            title: String(v.title || ''),
            poster: String(v.poster || ''),
            type: typeof v.type === 'string' ? v.type : undefined,
            status: typeof v.status === 'string' ? v.status : undefined,
            rating: typeof v.rating === 'string' ? v.rating : undefined,
            savedAt: Number(v.savedAt || Date.now()),
          };
        });
        items.sort((a, b) => b.savedAt - a.savedAt);
        setBookmarks(items);
      },
      (err) => {
        if (err.message.toLowerCase().includes('permission')) {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/bookmarks`);
        }
      },
    );

    unsubHistory = onSnapshot(
      collection(db, 'users', uid, 'history'),
      (snap) => {
        const items: WatchHistoryItem[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            animeSlug: String(v.animeSlug || ''),
            animeTitle: String(v.animeTitle || ''),
            poster: String(v.poster || ''),
            episodeSlug: String(v.episodeSlug || d.id),
            episodeNumber: String(v.episodeNumber || '1'),
            episodeTitle: String(v.episodeTitle || ''),
            watchedAt: Number(v.watchedAt || Date.now()),
          };
        });
        items.sort((a, b) => b.watchedAt - a.watchedAt);
        setHistory(items.slice(0, 60));
      },
      (err) => {
        if (err.message.toLowerCase().includes('permission')) {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/history`);
        }
      },
    );

    };

    void attachListeners();

    return () => {
      cancelled = true;
      unsubProfile?.();
      unsubBookmarks?.();
      unsubHistory?.();
    };
  }, [authUser]);

  const flushWatchSeconds = useCallback(async () => {
    if (!authUser || pendingSecondsRef.current <= 0) return;
    const uid = authUser.uid;
    const current = latestProfileRef.current;
    pendingSecondsRef.current = 0;
    try {
      await updateDoc(doc(db, 'users', uid), {
        watchSeconds: current.watchSeconds,
        points: Math.max(0, Math.floor(current.points || 0)),
        pointWatchSeconds: Math.max(
          0,
          Math.min(
            WATCH_SECONDS_PER_POINT_BLOCK - 1,
            Math.floor(current.pointWatchSeconds || 0),
          ),
        ),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    }
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    const interval = setInterval(() => {
      void flushWatchSeconds();
    }, 25000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        void flushWatchSeconds();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onHide);
      void flushWatchSeconds();
    };
  }, [authUser, flushWatchSeconds]);

  const levelInfo = useMemo(
    () => computeLevelProgress(profile.watchSeconds),
    [profile.watchSeconds],
  );

  const isBookmarked = useCallback(
    (slug: string) => bookmarks.some((b) => b.slug === slug),
    [bookmarks],
  );

  const toggleBookmark = useCallback(
    (anime: Omit<SavedAnime, 'savedAt'>) => {
      const exists = bookmarks.some((b) => b.slug === anime.slug);
      if (authUser) {
        const ref = doc(db, 'users', authUser.uid, 'bookmarks', anime.slug);
        if (exists) {
          void deleteDoc(ref).catch((err) => {
            handleFirestoreError(
              err,
              OperationType.DELETE,
              `users/${authUser.uid}/bookmarks/${anime.slug}`,
            );
          });
        } else {
          const payload: Record<string, unknown> = {
            slug: anime.slug,
            title: anime.title.slice(0, 300),
            poster: anime.poster.slice(0, 1000),
            savedAt: Date.now(),
          };
          if (anime.type) payload.type = anime.type.slice(0, 60);
          if (anime.status) payload.status = anime.status.slice(0, 60);
          if (anime.rating) payload.rating = anime.rating.slice(0, 30);
          void setDoc(ref, payload).catch((err) => {
            handleFirestoreError(
              err,
              OperationType.WRITE,
              `users/${authUser.uid}/bookmarks/${anime.slug}`,
            );
          });
        }
        return;
      }

      setBookmarks((prev) => {
        if (prev.some((b) => b.slug === anime.slug)) {
          return prev.filter((b) => b.slug !== anime.slug);
        }
        return [{...anime, savedAt: Date.now()}, ...prev];
      });
    },
    [authUser, bookmarks],
  );

  const recordWatch = useCallback(
    (item: Omit<WatchHistoryItem, 'watchedAt'>) => {
      if (authUser) {
        const ref = doc(db, 'users', authUser.uid, 'history', item.episodeSlug);
        const payload = {
          animeSlug: item.animeSlug.slice(0, 200),
          animeTitle: item.animeTitle.slice(0, 300),
          poster: item.poster.slice(0, 1000),
          episodeSlug: item.episodeSlug.slice(0, 240),
          episodeNumber: item.episodeNumber.slice(0, 32),
          episodeTitle: item.episodeTitle.slice(0, 300),
          watchedAt: Date.now(),
        };
        void setDoc(ref, payload).catch((err) => {
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `users/${authUser.uid}/history/${item.episodeSlug}`,
          );
        });
        return;
      }

      setHistory((prev) => {
        const filtered = prev.filter((h) => h.episodeSlug !== item.episodeSlug);
        return [{...item, watchedAt: Date.now()}, ...filtered].slice(0, 60);
      });
    },
    [authUser],
  );

  const addWatchSeconds = useCallback((deltaSeconds: number) => {
    if (deltaSeconds <= 0) return;
    const current = latestProfileRef.current;
    const gained = current.isPremium ? deltaSeconds * 2 : deltaSeconds;
    const totalPointSecs = (current.pointWatchSeconds || 0) + deltaSeconds;
    const earnedBlocks = Math.floor(totalPointSecs / WATCH_SECONDS_PER_POINT_BLOCK);
    const nextPointSecs = totalPointSecs % WATCH_SECONDS_PER_POINT_BLOCK;
    const nextPoints = (current.points || 0) + earnedBlocks * POINTS_PER_WATCH_BLOCK;
    const nextWatchSeconds = current.watchSeconds + gained;

    pendingSecondsRef.current += gained;
    latestProfileRef.current = {
      ...current,
      watchSeconds: nextWatchSeconds,
      points: nextPoints,
      pointWatchSeconds: nextPointSecs,
    };

    setProfile((prev) => ({
      ...prev,
      watchSeconds: nextWatchSeconds,
      points: nextPoints,
      pointWatchSeconds: nextPointSecs,
    }));

    if (earnedBlocks > 0) {
      setLastPointsAwardedAt(Date.now());
    }
  }, []);

  const spinGacha = useCallback((): GachaRollResult | null => {
    const current = latestProfileRef.current;
    const currentPoints = Math.max(0, Math.floor(current.points || 0));
    if (currentPoints < SPIN_COST) return null;

    const currentAvatars = mergeUnlockedIds(current.unlockedAvatars, STARTER_AVATAR_ID);
    const currentBanners = mergeUnlockedIds(current.unlockedBanners, STARTER_BANNER_ID);
    const result = rollGachaItem(currentAvatars, currentBanners);

    const nextPoints = currentPoints - SPIN_COST + result.refund;
    const nextAvatars =
      result.kind === 'avatar' && !result.isDuplicate
        ? mergeUnlockedIds([...currentAvatars, result.item.id], STARTER_AVATAR_ID)
        : currentAvatars;
    const nextBanners =
      result.kind === 'banner' && !result.isDuplicate
        ? mergeUnlockedIds([...currentBanners, result.item.id], STARTER_BANNER_ID)
        : currentBanners;
    const safePointSecs = Math.max(
      0,
      Math.min(
        WATCH_SECONDS_PER_POINT_BLOCK - 1,
        Math.floor(current.pointWatchSeconds || 0),
      ),
    );

    pendingSecondsRef.current = 0;
    latestProfileRef.current = {
      ...current,
      points: nextPoints,
      pointWatchSeconds: safePointSecs,
      unlockedAvatars: nextAvatars,
      unlockedBanners: nextBanners,
    };

    setProfile((prev) => ({
      ...prev,
      points: nextPoints,
      pointWatchSeconds: safePointSecs,
      unlockedAvatars: nextAvatars,
      unlockedBanners: nextBanners,
    }));

    if (authUser) {
      void updateDoc(doc(db, 'users', authUser.uid), {
        watchSeconds: current.watchSeconds,
        points: nextPoints,
        pointWatchSeconds: safePointSecs,
        unlockedAvatars: nextAvatars.slice(0, 60),
        unlockedBanners: nextBanners.slice(0, 60),
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
      });
    }

    return result;
  }, [authUser]);

  const addPurchasedPoints = useCallback(
    (deltaPoints: number) => {
      const safeDelta = Math.max(0, Math.floor(deltaPoints));
      if (safeDelta <= 0) return;
      const current = latestProfileRef.current;
      const nextPoints = Math.min(10000000, Math.max(0, Math.floor(current.points || 0)) + safeDelta);
      const safePointSecs = Math.max(
        0,
        Math.min(
          WATCH_SECONDS_PER_POINT_BLOCK - 1,
          Math.floor(current.pointWatchSeconds || 0),
        ),
      );
      pendingSecondsRef.current = 0;
      latestProfileRef.current = {
        ...current,
        points: nextPoints,
        pointWatchSeconds: safePointSecs,
      };
      setProfile((prev) => ({
        ...prev,
        points: nextPoints,
        pointWatchSeconds: safePointSecs,
      }));
      setLastPointsAwardedAt(Date.now());
      if (authUser) {
        void updateDoc(doc(db, 'users', authUser.uid), {
          watchSeconds: current.watchSeconds,
          points: nextPoints,
          pointWatchSeconds: safePointSecs,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        });
      }
    },
    [authUser],
  );

  const clearHistory = useCallback(() => {
    if (authUser) {
      const batch = writeBatch(db);
      for (const h of history) {
        batch.delete(doc(db, 'users', authUser.uid, 'history', h.episodeSlug));
      }
      void batch.commit().catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `users/${authUser.uid}/history`);
      });
      return;
    }
    setHistory([]);
  }, [authUser, history]);

  const watchComments = useCallback((targetKey: string) => {
    if (!targetKey) return () => {};
    const q = query(
      collection(db, 'comments'),
      where('targetKey', '==', targetKey),
      limit(80),
    );
    return onSnapshot(
      q,
      (snap) => {
        const items: CommentItem[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            uid: typeof v.uid === 'string' ? v.uid : undefined,
            author: String(v.author || 'Member'),
            level: Number(v.level || 1),
            rank: typeof v.rank === 'string' ? v.rank : undefined,
            memberId: String(v.memberId || '1'),
            text: String(v.text || ''),
            likes: 0,
            createdAt: Number(v.createdAt || Date.now()),
            isOwner: Boolean(auth.currentUser && v.uid === auth.currentUser.uid),
            isVerified: Boolean(v.isVerified),
            avatarId: typeof v.avatarId === 'string' ? v.avatarId : undefined,
            avatarUrl: typeof v.avatarUrl === 'string' ? v.avatarUrl : undefined,
            avatarRarity: isValidRarity(v.avatarRarity)
              ? v.avatarRarity
              : typeof v.avatarId === 'string'
                ? getAvatarItemById(v.avatarId)?.rarity
                : undefined,
            bannerId: typeof v.bannerId === 'string' ? v.bannerId : undefined,
            bannerRarity: isValidRarity(v.bannerRarity)
              ? v.bannerRarity
              : typeof v.bannerId === 'string'
                ? getBannerItemById(v.bannerId).rarity
                : undefined,
            customBannerUrl:
              typeof v.customBannerUrl === 'string' ? v.customBannerUrl : undefined,
            bannerPoster: typeof v.bannerPoster === 'string' ? v.bannerPoster : undefined,
            bannerEpisodeTitle:
              typeof v.bannerEpisodeTitle === 'string' ? v.bannerEpisodeTitle : undefined,
          };
        });
        items.sort((a, b) => b.createdAt - a.createdAt);
        setCommentsByKey((prev) => ({
          ...prev,
          [targetKey]: items,
        }));
      },
      () => {},
    );
  }, []);

  const watchEpisodeLikes = useCallback(
    (episodeSlug: string) => {
      if (!episodeSlug) return () => {};
      const colRef = collection(db, 'episodes', episodeSlug, 'likes');
      return onSnapshot(
        colRef,
        (snap) => {
          const uid = authUser?.uid;
          setEpisodeLikesMap((prev) => ({
            ...prev,
            [episodeSlug]: {
              count: snap.size,
              likedByMe: Boolean(uid && snap.docs.some((d) => d.id === uid)),
            },
          }));
        },
        () => {},
      );
    },
    [authUser?.uid],
  );

  const getEpisodeLikeState = useCallback(
    (episodeSlug: string) => {
      const live = episodeLikesMap[episodeSlug];
      if (live) return live;
      const localLiked = Boolean(guestLikes[episodeSlug]);
      return {
        count: localLiked ? 1 : 0,
        likedByMe: localLiked,
      };
    },
    [episodeLikesMap, guestLikes],
  );

  const toggleLike = useCallback(
    (episodeSlug: string) => {
      if (!authUser) {
        setAuthModalOpen(true);
        return;
      }
      const ref = doc(db, 'episodes', episodeSlug, 'likes', authUser.uid);
      const currentlyLiked = Boolean(episodeLikesMap[episodeSlug]?.likedByMe);
      if (currentlyLiked) {
        void deleteDoc(ref).catch((err) => {
          handleFirestoreError(
            err,
            OperationType.DELETE,
            `episodes/${episodeSlug}/likes/${authUser.uid}`,
          );
        });
      } else {
        void setDoc(ref, {likedAt: Date.now()}).catch((err) => {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `episodes/${episodeSlug}/likes/${authUser.uid}`,
          );
        });
      }
    },
    [authUser, episodeLikesMap],
  );

  const getComments = useCallback(
    (key: string): CommentItem[] => {
      return commentsByKey[key] || [];
    },
    [commentsByKey],
  );

  const addComment = useCallback(
    (key: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (!authUser) {
        setAuthModalOpen(true);
        return;
      }
      const payload: Record<string, unknown> = {
        targetKey: key.slice(0, 240),
        uid: authUser.uid,
        author: profile.name.slice(0, 50),
        memberId: profile.memberId.slice(0, 16),
        level: levelInfo.level,
        rank: levelInfo.rank.slice(0, 40),
        isVerified: profile.isPremium,
        text: trimmed.slice(0, 1000),
        createdAt: Date.now(),
      };
      if (profile.avatarId) payload.avatarId = profile.avatarId.slice(0, 64);
      if (profile.avatarUrl) payload.avatarUrl = profile.avatarUrl.slice(0, 1000);
      if (profile.avatarRarity) payload.avatarRarity = profile.avatarRarity;
      if (profile.bannerId) payload.bannerId = profile.bannerId.slice(0, 64);
      if (profile.bannerRarity) payload.bannerRarity = profile.bannerRarity;
      if (profile.customBannerUrl)
        payload.customBannerUrl = profile.customBannerUrl.slice(0, 1000);
      if (profile.bannerPoster) payload.bannerPoster = profile.bannerPoster.slice(0, 1000);
      if (profile.bannerEpisodeTitle)
        payload.bannerEpisodeTitle = profile.bannerEpisodeTitle.slice(0, 200);

      void addDoc(collection(db, 'comments'), payload).catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, 'comments');
      });
    },
    [
      authUser,
      levelInfo.level,
      levelInfo.rank,
      profile.avatarId,
      profile.avatarRarity,
      profile.avatarUrl,
      profile.bannerEpisodeTitle,
      profile.bannerId,
      profile.bannerPoster,
      profile.bannerRarity,
      profile.customBannerUrl,
      profile.isPremium,
      profile.memberId,
      profile.name,
    ],
  );

  const updateProfileName = useCallback(
    (name: string) => {
      const trimmed = name.trim().slice(0, 50);
      if (!trimmed) return;
      setProfile((prev) => ({...prev, name: trimmed}));
      if (authUser) {
        void updateDoc(doc(db, 'users', authUser.uid), {
          name: trimmed,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        });
      }
    },
    [authUser],
  );

  const updateProfileBanner = useCallback(
    (update: BannerUpdatePayload) => {
      const cleanCustom = update.customBannerUrl?.trim() || '';
      const cleanEpSlug = update.bannerEpisodeSlug?.trim() || '';
      const cleanEpTitle = update.bannerEpisodeTitle?.trim() || '';
      const cleanPoster = update.bannerPoster?.trim() || '';
      const resolvedRarity: RarityTier = update.bannerRarity
        ? update.bannerRarity
        : cleanEpSlug
          ? 'Legend'
          : getBannerItemById(update.bannerId).rarity;

      setProfile((prev) => ({
        ...prev,
        bannerId: update.bannerId,
        bannerRarity: resolvedRarity,
        customBannerUrl: cleanCustom || undefined,
        bannerEpisodeSlug: cleanEpSlug || undefined,
        bannerEpisodeTitle: cleanEpTitle || undefined,
        bannerPoster: cleanPoster || undefined,
      }));
      if (authUser) {
        void updateDoc(doc(db, 'users', authUser.uid), {
          bannerId: update.bannerId.slice(0, 64),
          bannerRarity: resolvedRarity,
          customBannerUrl: cleanCustom.slice(0, 1000),
          bannerEpisodeSlug: cleanEpSlug.slice(0, 240),
          bannerEpisodeTitle: cleanEpTitle.slice(0, 200),
          bannerPoster: cleanPoster.slice(0, 1000),
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        });
      }
    },
    [authUser],
  );

  const updateProfileAvatar = useCallback(
    (update: {
      avatarId?: string;
      avatarUrl?: string;
      avatarRarity?: RarityTier;
      localAvatarDataUrl?: string;
    }) => {
      const cleanId = update.avatarId?.trim() || '';
      const cleanUrl = update.avatarUrl?.trim() || '';
      const resolvedRarity: RarityTier = update.avatarRarity
        ? update.avatarRarity
        : cleanId
          ? getAvatarItemById(cleanId)?.rarity || 'Normal'
          : 'Normal';

      if (update.localAvatarDataUrl !== undefined) {
        setLocalAvatarDataUrl(update.localAvatarDataUrl);
      }

      setProfile((prev) => ({
        ...prev,
        avatarId: cleanId || undefined,
        avatarUrl: cleanUrl || undefined,
        avatarRarity: resolvedRarity,
      }));

      if (authUser) {
        void updateDoc(doc(db, 'users', authUser.uid), {
          avatarId: cleanId.slice(0, 64),
          avatarUrl: cleanUrl.slice(0, 1000),
          avatarRarity: resolvedRarity,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        });
      }
    },
    [authUser],
  );

  const togglePremium = useCallback(() => {
    setProfile((prev) => {
      const nextVal = !prev.isPremium;
      if (authUser) {
        void updateDoc(doc(db, 'users', authUser.uid), {
          isPremium: nextVal,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        });
      }
      return {...prev, isPremium: nextVal};
    });
  }, [authUser]);

  const signOutUser = useCallback(async () => {
    await flushWatchSeconds();
    await logoutAccount();
  }, [flushWatchSeconds]);

  const myCommentCount = useMemo(() => {
    const uid = authUser?.uid;
    let count = 0;
    for (const list of Object.values(commentsByKey)) {
      for (const item of list) {
        if (uid ? item.uid === uid : item.isOwner) count += 1;
      }
    }
    return count;
  }, [authUser?.uid, commentsByKey]);

  const isAdmin = Boolean(
    authUser?.emailVerified && authUser.email?.toLowerCase() === ADMIN_EMAIL,
  );

  return {
    authReady,
    isAuthenticated: Boolean(authUser),
    isAdmin,
    userEmail: authUser?.email || undefined,
    authModalOpen,
    openAuthModal: () => setAuthModalOpen(true),
    closeAuthModal: () => setAuthModalOpen(false),
    signOutUser,
    bookmarks,
    history,
    likes: guestLikes,
    profile,
    localAvatarDataUrl,
    levelInfo,
    myCommentCount,
    lastPointsAwardedAt,
    isBookmarked,
    toggleBookmark,
    recordWatch,
    addWatchSeconds,
    spinGacha,
    addPurchasedPoints,
    clearHistory,
    watchEpisodeLikes,
    getEpisodeLikeState,
    toggleLike,
    watchComments,
    getComments,
    addComment,
    updateProfileName,
    updateProfileBanner,
    updateProfileAvatar,
    togglePremium,
  };
}
