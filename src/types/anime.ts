export interface HomeAnimeItem {
  title: string;
  poster: string;
  type?: string;
  episode?: string;
  status?: string;
  score?: string;
  genres?: string[];
  releaseTime?: string;
  seriesName: string;
  slug: string;
  episodeSlug: string;
  href: string;
}

export interface ScheduleAnimeItem {
  title: string;
  poster: string;
  slug: string;
  href: string;
  day: string;
  status: string;
  episode: string;
  type?: string;
}

export interface ScheduleDayGroup {
  day: string;
  animeList: ScheduleAnimeItem[];
}

export interface CatalogAnimeItem {
  title: string;
  slug: string;
  href: string;
  poster?: string;
  type?: string;
  status?: string;
}

export interface CatalogSection {
  letter: string;
  animeList: CatalogAnimeItem[];
}

export interface EpisodeSummary {
  episode: string;
  title: string;
  date: string;
  href: string;
}

export interface AnimeDetail {
  title: string;
  poster: string;
  status: string;
  studio?: string;
  duration?: string;
  season?: string;
  type?: string;
  rating?: string;
  releasedOn?: string;
  updatedOn?: string;
  synopsis?: {
    paragraphList?: string[];
  };
  genres?: string[];
  episodeList?: EpisodeSummary[];
}

export interface StreamServer {
  id: string;
  label: string;
  quality: string;
  url: string;
  type: 'iframe' | 'hls' | 'mp4';
  rawUrl?: string;
}

export interface DownloadUrl {
  title: string;
  url: string;
}

export interface DownloadQualityGroup {
  title: string;
  urlList: DownloadUrl[];
}

export interface DownloadFormatGroup {
  title: string;
  qualityList: DownloadQualityGroup[];
}

export interface EpisodeDetail {
  title: string;
  episodeNumber: string;
  episodeSlug: string;
  seriesName: string;
  seriesSlug: string;
  seriesHref?: string;
  streamingUrl?: string;
  releasedOn?: string;
  hasPrevEpisode?: boolean;
  prevEpisodeSlug?: string;
  hasNextEpisode?: boolean;
  nextEpisodeSlug?: string;
  servers: StreamServer[];
  download?: DownloadFormatGroup[];
}

export interface SavedAnime {
  slug: string;
  title: string;
  poster: string;
  type?: string;
  status?: string;
  rating?: string;
  savedAt: number;
}

export interface WatchHistoryItem {
  animeSlug: string;
  animeTitle: string;
  poster: string;
  episodeSlug: string;
  episodeNumber: string;
  episodeTitle: string;
  watchedAt: number;
}

export type RarityTier = 'Normal' | 'Rare' | 'Epic' | 'Legend';

export interface CommentItem {
  id: string;
  uid?: string;
  author: string;
  level: number;
  rank?: string;
  memberId: string;
  text: string;
  likes: number;
  createdAt: number;
  isOwner?: boolean;
  isVerified?: boolean;
  avatarId?: string;
  avatarUrl?: string;
  avatarRarity?: RarityTier;
  bannerId?: string;
  bannerRarity?: RarityTier;
  customBannerUrl?: string;
  bannerPoster?: string;
  bannerEpisodeTitle?: string;
}

export interface GlobalChatMessage {
  id: string;
  uid: string;
  author: string;
  memberId: string;
  level: number;
  rank: string;
  isVerified: boolean;
  text: string;
  createdAtMs: number;
  avatarId?: string;
  avatarUrl?: string;
  avatarRarity?: RarityTier;
  bannerId?: string;
  bannerRarity?: RarityTier;
  bannerPoster?: string;
  bannerEpisodeTitle?: string;
}

export interface UserProfile {
  uid?: string;
  name: string;
  username?: string;
  provider?: 'google' | 'username';
  isLoggedIn?: boolean;
  memberId: string;
  watchSeconds: number;
  isPremium: boolean;
  premiumUntil?: number;
  bannerId?: string;
  bannerRarity?: RarityTier;
  customBannerUrl?: string;
  bannerEpisodeSlug?: string;
  bannerEpisodeTitle?: string;
  bannerPoster?: string;
  avatarId?: string;
  avatarUrl?: string;
  avatarRarity?: RarityTier;
  points?: number;
  pointWatchSeconds?: number;
  unlockedAvatars?: string[];
  unlockedBanners?: string[];
}

export interface PaymentOrder {
  id: string;
  uid: string;
  memberId: string;
  userName: string;
  orderType?: 'premium' | 'points';
  packageId?: string;
  points?: number;
  amount: number;
  durationDays: number;
  method: 'dana';
  targetNumber: string;
  senderName: string;
  referenceCode?: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedUntil?: number;
  createdAtMs: number;
}

export interface RankTierInfo {
  name: string;
  minLevel: number;
  maxLevel: number | null;
  badgeClass: string;
  barClass: string;
  textClass: string;
  shortLabel: string;
}

export interface LevelProgress {
  level: number;
  rank: string;
  rankTier: RankTierInfo;
  nextRankName?: string;
  levelsToNextRank?: number;
  totalMinutes: number;
  currentLevelMinutes: number;
  nextLevelMinutes: number;
  progressPercent: number;
  remainingMinutes: number;
}

export type PrimaryTab = 'beranda' | 'katalog' | 'chat' | 'koleksi' | 'profil';

export type ActiveRoute =
  | {name: 'tabs'; tab: PrimaryTab}
  | {name: 'catalog'; initialGenre?: string}
  | {name: 'search'; initialQuery?: string}
  | {name: 'detail'; slug: string; hintPoster?: string; hintTitle?: string}
  | {name: 'watch'; episodeSlug: string; animeSlug?: string; hintPoster?: string}
  | {name: 'manga-catalog'; initialGenre?: string; initialType?: 'all' | 'manga' | 'manhwa' | 'manhua'}
  | {name: 'manga-search'; initialQuery?: string}
  | {name: 'manga-detail'; slug: string; hintCover?: string; hintTitle?: string}
  | {
      name: 'manga-reader';
      chapterSlug: string;
      mangaSlug?: string;
      mangaTitle?: string;
      hintCover?: string;
    };
