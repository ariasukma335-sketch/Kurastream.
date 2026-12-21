import type {
  MangaChapterDetail,
  MangaDetail,
  MangaHomeData,
  MangaListItem,
  MangaSortOption,
  MangaTypeFilter,
} from '../types/manga';
import {apiRequestJson} from './apiBase';
import {
  isNativeMangaSupported,
  nativeFetchMangaByGenre,
  nativeFetchMangaChapter,
  nativeFetchMangaDetail,
  nativeFetchMangaHome,
  nativeFetchMangaList,
  nativeSearchManga,
} from './nativeMangaApi';

async function fetchMangaJson<T>(url: string): Promise<T> {
  const res = await apiRequestJson<T & {error?: string}>(url);
  if (!res.ok) {
    throw new Error(res.data?.error || `Gagal memuat data manga (${res.status})`);
  }
  return res.data as T;
}

export async function fetchMangaHome(): Promise<MangaHomeData> {
  if (isNativeMangaSupported()) {
    return nativeFetchMangaHome();
  }
  const res = await fetchMangaJson<{data?: MangaHomeData}>('/api/manga/home');
  if (!res?.data) {
    throw new Error('Server backend belum menyediakan data manga.');
  }
  return res.data;
}

export async function fetchMangaList(params: {
  type?: MangaTypeFilter;
  sort?: MangaSortOption;
  page?: number;
}): Promise<{data: MangaListItem[]; page: number; hasMore: boolean}> {
  if (isNativeMangaSupported()) {
    return nativeFetchMangaList(params);
  }
  const type = params.type || 'all';
  const sort = params.sort || 'popular';
  const page = params.page || 1;
  const res = await fetchMangaJson<{data?: MangaListItem[]; page?: number; hasMore?: boolean}>(
    `/api/manga/list?type=${encodeURIComponent(type)}&sort=${encodeURIComponent(sort)}&page=${page}`,
  );
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    page: res?.page || page,
    hasMore: Boolean(res?.hasMore),
  };
}

export async function fetchMangaByGenre(
  genre: string,
  page = 1,
): Promise<{data: MangaListItem[]; page: number; hasMore: boolean}> {
  if (isNativeMangaSupported()) {
    return nativeFetchMangaByGenre(genre, page);
  }
  const res = await fetchMangaJson<{data?: MangaListItem[]; page?: number; hasMore?: boolean}>(
    `/api/manga/genre/${encodeURIComponent(genre)}?page=${page}`,
  );
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    page: res?.page || page,
    hasMore: Boolean(res?.hasMore),
  };
}

export async function searchManga(query: string): Promise<MangaListItem[]> {
  if (isNativeMangaSupported()) {
    return nativeSearchManga(query);
  }
  const res = await fetchMangaJson<{data?: MangaListItem[]}>(
    `/api/manga/search?q=${encodeURIComponent(query)}`,
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export async function fetchMangaDetail(slug: string): Promise<MangaDetail> {
  if (isNativeMangaSupported()) {
    return nativeFetchMangaDetail(slug);
  }
  const res = await fetchMangaJson<{data?: MangaDetail}>(
    `/api/manga/detail/${encodeURIComponent(slug)}`,
  );
  if (!res?.data) {
    throw new Error('Detail manga tidak tersedia.');
  }
  return res.data;
}

export async function fetchMangaChapter(slug: string): Promise<MangaChapterDetail> {
  if (isNativeMangaSupported()) {
    return nativeFetchMangaChapter(slug);
  }
  const res = await fetchMangaJson<{data?: MangaChapterDetail}>(
    `/api/manga/chapter/${encodeURIComponent(slug)}`,
  );
  if (!res?.data) {
    throw new Error('Halaman chapter tidak tersedia.');
  }
  return res.data;
}
