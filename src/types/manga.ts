export type ContentMode = 'anime' | 'manga';

export type MangaTypeFilter = 'all' | 'manga' | 'manhwa' | 'manhua';
export type MangaSortOption = 'popular' | 'latest';

export interface MangaListItem {
  slug: string;
  title: string;
  cover: string;
  type: string;
  genre?: string;
  latestChapter?: string;
  latestChapterSlug?: string;
  updatedAt?: string;
  synopsis?: string;
  source: 'komiku' | 'mangadex';
  isColored?: boolean;
}

export interface MangaHomeData {
  hot: MangaListItem[];
  latest: MangaListItem[];
  recommended: MangaListItem[];
  popularManhwa: MangaListItem[];
  popularManhua: MangaListItem[];
}

export interface MangaChapterSummary {
  slug: string;
  title: string;
  chapter: string;
  date: string;
  lang: string;
}

export interface MangaDetail {
  slug: string;
  title: string;
  altTitle?: string;
  cover: string;
  type: string;
  status: string;
  author?: string;
  genres: string[];
  synopsis: string;
  chapters: MangaChapterSummary[];
  source: 'komiku' | 'mangadex';
}

export interface MangaPageImage {
  url: string;
  directUrl: string;
}

export interface MangaChapterDetail {
  slug: string;
  title: string;
  mangaSlug: string;
  mangaTitle: string;
  prevSlug?: string;
  nextSlug?: string;
  pages: MangaPageImage[];
  source: 'komiku' | 'mangadex';
}

export interface SavedManga {
  slug: string;
  title: string;
  cover: string;
  type?: string;
  status?: string;
  savedAt: number;
}

export interface MangaReadHistoryItem {
  mangaSlug: string;
  mangaTitle: string;
  cover: string;
  chapterSlug: string;
  chapterLabel: string;
  readAt: number;
}

export const MANGA_GENRES: Array<{label: string; slug: string}> = [
  {label: 'Action', slug: 'action'},
  {label: 'Adventure', slug: 'adventure'},
  {label: 'Fantasy', slug: 'fantasy'},
  {label: 'Isekai', slug: 'isekai'},
  {label: 'Martial Arts', slug: 'martial-arts'},
  {label: 'Comedy', slug: 'comedy'},
  {label: 'Romance', slug: 'romance'},
  {label: 'Drama', slug: 'drama'},
  {label: 'Horror', slug: 'horror'},
  {label: 'Mystery', slug: 'mystery'},
  {label: 'Sci-Fi', slug: 'sci-fi'},
  {label: 'Shounen', slug: 'shounen'},
  {label: 'Seinen', slug: 'seinen'},
  {label: 'Slice of Life', slug: 'slice-of-life'},
  {label: 'Supernatural', slug: 'supernatural'},
  {label: 'School Life', slug: 'school-life'},
  {label: 'Sports', slug: 'sports'},
  {label: 'Psychological', slug: 'psychological'},
  {label: 'Thriller', slug: 'thriller'},
  {label: 'Historical', slug: 'historical'},
  {label: 'Magic', slug: 'magic'},
  {label: 'Reincarnation', slug: 'reincarnation'},
];
