import type {
  MangaChapterDetail,
  MangaDetail,
  MangaHomeData,
  MangaListItem,
  MangaSortOption,
  MangaTypeFilter,
} from '../types/manga';
import {apiRequestJson} from './apiBase';

async function fetchMangaJson<T>(url: string): Promise<T> {
  const res = await apiRequestJson<T & {error?: string}>(url);
  if (!res.ok) {
    throw new Error(res.data?.error || `Gagal memuat data manga (${res.status})`);
  }
  return res.data as T;
}

export async function fetchMangaHome(): Promise<MangaHomeData> {
  const res = await fetchMangaJson<{data: MangaHomeData}>('/api/manga/home');
  return res.data;
}

export async function fetchMangaList(params: {
  type?: MangaTypeFilter;
  sort?: MangaSortOption;
  page?: number;
}): Promise<{data: MangaListItem[]; page: number; hasMore: boolean}> {
  const type = params.type || 'all';
  const sort = params.sort || 'popular';
  const page = params.page || 1;
  return fetchMangaJson(
    `/api/manga/list?type=${encodeURIComponent(type)}&sort=${encodeURIComponent(sort)}&page=${page}`,
  );
}

export async function fetchMangaByGenre(
  genre: string,
  page = 1,
): Promise<{data: MangaListItem[]; page: number; hasMore: boolean}> {
  return fetchMangaJson(`/api/manga/genre/${encodeURIComponent(genre)}?page=${page}`);
}

export async function searchManga(query: string): Promise<MangaListItem[]> {
  const res = await fetchMangaJson<{data: MangaListItem[]}>(
    `/api/manga/search?q=${encodeURIComponent(query)}`,
  );
  return res.data || [];
}

export async function fetchMangaDetail(slug: string): Promise<MangaDetail> {
  const res = await fetchMangaJson<{data: MangaDetail}>(
    `/api/manga/detail/${encodeURIComponent(slug)}`,
  );
  return res.data;
}

export async function fetchMangaChapter(slug: string): Promise<MangaChapterDetail> {
  const res = await fetchMangaJson<{data: MangaChapterDetail}>(
    `/api/manga/chapter/${encodeURIComponent(slug)}`,
  );
  return res.data;
}
