import type {
  AnimeDetail,
  CatalogAnimeItem,
  CatalogSection,
  EpisodeDetail,
  HomeAnimeItem,
  ScheduleDayGroup,
} from '../types/anime';
import {apiRequestJson} from './apiBase';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await apiRequestJson<T & {error?: string}>(url);
  if (!res.ok) {
    throw new Error(res.data?.error || `Request gagal (${res.status})`);
  }
  return res.data as T;
}

export async function fetchHomeFeed(): Promise<{
  popularToday: HomeAnimeItem[];
  latestRelease: HomeAnimeItem[];
}> {
  const res = await fetchJson<{
    data: {popularToday: HomeAnimeItem[]; latestRelease: HomeAnimeItem[]};
  }>('/api/anime/home');
  return res.data;
}

export async function fetchSchedule(): Promise<ScheduleDayGroup[]> {
  const res = await fetchJson<{data: ScheduleDayGroup[]}>('/api/anime/schedule');
  return res.data;
}

export async function fetchCatalog(): Promise<{
  total: number;
  letters: string[];
  sections: CatalogSection[];
}> {
  return fetchJson('/api/anime/catalog');
}

export async function searchAnime(query: string): Promise<CatalogAnimeItem[]> {
  const res = await fetchJson<{data: CatalogAnimeItem[]}>(
    `/api/anime/search?q=${encodeURIComponent(query)}`,
  );
  return res.data || [];
}

export async function fetchAnimeByGenre(genre: string): Promise<CatalogAnimeItem[]> {
  const res = await fetchJson<{data: CatalogAnimeItem[]}>(
    `/api/anime/genre/${encodeURIComponent(genre)}`,
  );
  return res.data || [];
}

export async function fetchAnimeDetail(slug: string): Promise<{slug: string; details: AnimeDetail}> {
  const res = await fetchJson<{slug: string; data: AnimeDetail}>(
    `/api/anime/detail/${encodeURIComponent(slug)}`,
  );
  return {slug: res.slug, details: res.data};
}

export async function fetchEpisodeDetail(episodeSlug: string): Promise<EpisodeDetail> {
  const res = await fetchJson<{data: EpisodeDetail}>(
    `/api/anime/episode/${encodeURIComponent(episodeSlug)}`,
  );
  return res.data;
}

export function extractEpisodeSlug(href: string): string {
  return href.replace(/\/+$/, '').split('/').pop() || '';
}

export function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} hari lalu`;
}
