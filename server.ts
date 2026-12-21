import express from 'express';
import crypto from 'crypto';
import path from 'path';
import {Readable} from 'stream';
import type {ReadableStream as NodeReadableStream} from 'stream/web';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const WAJIK_MIRRORS = [
  'https://wajik-anime-api.vercel.app',
  'https://wajik-anime-api-bice.vercel.app',
];
const OPLOVERZ_ORIGIN = 'https://oploverz.am';
const ANIMEINDO_ORIGIN = 'https://anime-indo.lol';
const SAMEHADAKU_ORIGIN = 'https://v1.samehadaku.how';
const SAMEHADAKU_LI_ORIGIN = 'https://samehadaku.li';

const SEARCH_ALIASES: Record<string, string[]> = {
  'attack on titan': ['shingeki no kyojin'],
  'demon slayer': ['kimetsu no yaiba'],
  'my hero academia': ['boku no hero academia'],
  'solo leveling': ['ore dake level up na ken', 'solo leveling'],
  'the eminence in shadow': ['kage no jitsuryokusha'],
  'frieren': ['sousou no frieren'],
  'slime': ['tensei shitara slime datta ken'],
  'reincarnated as a slime': ['tensei shitara slime datta ken'],
  'classroom of the elite': ['youkoso jitsuryoku'],
  'kaiju no 8': ['kaijuu 8-gou', 'kaiju'],
  'konosuba': ['kono subarashii'],
  're:zero': ['re zero'],
  'rezero': ['re zero'],
  'fullmetal alchemist': ['fullmetal alchemist'],
  'spy x family': ['spy x family'],
  'chainsaw man': ['chainsaw man'],
  'jujutsu kaisen': ['jujutsu kaisen'],
  'one punch man': ['one punch man'],
  'mob psycho': ['mob psycho 100'],
  'tokyo ghoul': ['tokyo ghoul'],
  'hunter x hunter': ['hunter x hunter'],
  'naruto': ['naruto'],
  'bleach': ['bleach'],
  'one piece': ['one piece'],
  'black clover': ['black clover'],
  'blue lock': ['blue lock'],
  'haikyuu': ['haikyuu'],
  'vinland saga': ['vinland saga'],
  'oshi no ko': ['oshi no ko'],
  'dandadan': ['dandadan'],
  'mushoku tensei': ['mushoku tensei'],
  'overlord': ['overlord'],
  'chii fuyo': ['tsuihou sareta cheat fuyo', 'cheat fuyo', 'chii fuyo'],
  'cheat granting mage': ['tsuihou sareta cheat fuyo', 'cheat fuyo', 'chii fuyo'],
  'blue box': ['ao no hako', 'blue box'],
  'reincarnated as a sword': ['tensei shitara ken deshita'],
};

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const posterIndex = new Map<string, string>();
const deadCatalogSlugs = new Set<string>();

function safeEncodeSlug(slug: string): string {
  return /%[0-9a-f]{2}/i.test(slug) ? slug : encodeURIComponent(slug);
}

function canonicalTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/["'“”‘’\[\]()]/g, ' ')
    .replace(/\b(2nd|second)\s+season\b|\bs2\b|\bseason\s*2\b/g, ' season2 ')
    .replace(/\b(3rd|third)\s+season\b|\bs3\b|\bseason\s*3\b/g, ' season3 ')
    .replace(/\b(4th|fourth)\s+season\b|\bs4\b|\bseason\s*4\b/g, ' season4 ')
    .replace(/\b(5th|fifth)\s+season\b|\bs5\b|\bseason\s*5\b/g, ' season5 ')
    .replace(/\bpart\s*(\d+)\b/g, ' part$1 ')
    .replace(/\bsubtitle indonesia\b|\bsub indo\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '');
}

function markSlugDead(slug: string): void {
  deadCatalogSlugs.add(slug);
  const cachedCat = getCached<{
    sections: CatalogSection[];
    all: CatalogItem[];
    byTitle: Map<string, string>;
  }>('unified:catalog', true);
  if (cachedCat) {
    cachedCat.all = cachedCat.all.filter((item) => item.slug !== slug);
    for (const sec of cachedCat.sections) {
      sec.animeList = sec.animeList.filter((item) => item.slug !== slug);
    }
  }
}

async function probePlayableVideoUrlTimed(
  url: string,
  referer?: string,
  timeoutMs = 2800,
): Promise<{ok: boolean; ms: number}> {
  const t0 = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
      Range: 'bytes=0-511',
    };
    if (referer && !url.includes('googlevideo.com')) {
      headers.Referer = referer;
    }
    const res = await fetch(url, {signal: controller.signal, headers});
    clearTimeout(timer);
    if (!res.ok && res.status !== 206) {
      res.body?.cancel().catch(() => {});
      return {ok: false, ms: Date.now() - t0};
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    res.body?.cancel().catch(() => {});
    if (ct.includes('yt-ump') || ct.includes('text/html') || ct.includes('application/json')) {
      return {ok: false, ms: Date.now() - t0};
    }
    return {ok: true, ms: Date.now() - t0};
  } catch {
    return {ok: false, ms: Date.now() - t0};
  }
}

async function probePlayableVideoUrl(url: string, referer?: string): Promise<boolean> {
  const res = await probePlayableVideoUrlTimed(url, referer);
  return res.ok;
}

function getCached<T>(key: string, allowStale = false): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (allowStale || Date.now() < hit.expiresAt) {
    return hit.data as T;
  }
  return null;
}

function setCached<T>(key: string, data: T, ttlMs: number): void {
  cache.set(key, {data, expiresAt: Date.now() + ttlMs});
}

function unescapeHtml(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8211;/g, '-')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function decodeHtmlEntities(input: string): string {
  return unescapeHtml(input).replace(/<[^>]+>/g, '').trim();
}

function extractSlugFromHref(href?: string | null): string {
  if (!href) return '';
  try {
    const clean = href.replace(/\/+$/, '');
    const parts = clean.split('/');
    return parts[parts.length - 1] || '';
  } catch {
    return '';
  }
}

function cleanSeriesName(raw?: string | null, title?: string | null): string {
  const candidate = (raw || title || '').split('\t')[0]?.trim() || '';
  return candidate
    .replace(/\s+Episode\s+\d+.*$/i, '')
    .replace(/\s+Subtitle Indonesia.*$/i, '')
    .trim();
}

function deriveAnimeSlugFromEpisodeSlug(epSlug: string): string {
  return epSlug
    .replace(/-episode-\d+.*$/i, '')
    .replace(/-subtitle-indonesia.*$/i, '')
    .replace(/-end$/i, '')
    .replace(/season-(\d+)/i, 's$1')
    .trim();
}

function toAbsAnimeIndoUrl(src: string): string {
  if (!src) return '';
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  if (src.startsWith('//')) return `https:${src}`;
  return `${ANIMEINDO_ORIGIN}${src.startsWith('/') ? '' : '/'}${src}`;
}

async function fetchText(url: string, referer?: string, timeoutMs = 10000): Promise<string> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
          ...(referer ? {Referer: referer} : {}),
        },
      });
      if ((res.status === 503 || res.status === 429) && attempt === 0) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('HTTP 503');
}

async function fetchWajik<T = unknown>(endpoint: string, ttlMs = 5 * 60 * 1000): Promise<T> {
  const cacheKey = `wajik:${endpoint}`;
  const fresh = getCached<T>(cacheKey);
  if (fresh) return fresh;

  let lastErr: unknown = null;
  for (const base of WAJIK_MIRRORS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11000);
    try {
      const res = await fetch(`${base}${endpoint}`, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
          Accept: 'application/json',
        },
      });
      if (!res.ok) {
        lastErr = new Error(`Upstream HTTP ${res.status} for ${endpoint}`);
        continue;
      }
      const json = (await res.json()) as {statusCode?: number; data?: T};
      if (!json || (json.statusCode && json.statusCode >= 400) || json.data == null) {
        lastErr = new Error(`Upstream API returned status ${json?.statusCode ?? 'empty'}`);
        continue;
      }
      setCached(cacheKey, json.data, ttlMs);
      return json.data;
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }

  const stale = getCached<T>(cacheKey, true);
  if (stale) return stale;
  throw lastErr instanceof Error ? lastErr : new Error('Gagal terhubung ke Wajik45 API');
}

interface CatalogItem {
  title: string;
  slug: string;
  href: string;
  poster?: string;
  type?: string;
  status?: string;
}

interface CatalogSection {
  letter: string;
  animeList: CatalogItem[];
}

function parseOploverzArticles(html: string): Array<Record<string, unknown>> {
  const items: Array<Record<string, unknown>> = [];
  const articleRegex = /<article[\s\S]*?<\/article>/gi;
  const articles = html.match(articleRegex) || [];

  for (const block of articles) {
    const hrefMatch = block.match(/href="(https?:\/\/[^"]*\/anime\/([^/"]+)\/?)"/i);
    const imgMatch = block.match(
      /(?:data-lazy-src|data-src|src)="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i,
    );
    const titleMatch = block.match(/title="([^"]+)"/i) || block.match(/<h2[^>]*>([^<]+)<\/h2>/i);
    const typeMatch = block.match(/<div class="typez[^"]*">([^<]+)<\/div>/i);
    const epMatch = block.match(/<span class="epx">([^<]+)<\/span>/i);

    if (hrefMatch && titleMatch) {
      const slug = hrefMatch[2];
      const poster = imgMatch ? imgMatch[1].replace(/&#038;/g, '&') : '';
      if (poster) posterIndex.set(slug, poster);
      items.push({
        title: decodeHtmlEntities(titleMatch[1]),
        slug,
        href: hrefMatch[1],
        poster,
        type: typeMatch ? typeMatch[1].trim() : 'TV',
        status: epMatch ? epMatch[1].trim() : 'Sub Indo',
      });
    }
  }
  return items;
}

function parseAnimeIndoTableCards(html: string): CatalogItem[] {
  const items: CatalogItem[] = [];
  const seen = new Set<string>();
  const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
  const rows = html.match(rowRegex) || [];

  for (const row of rows) {
    const linkMatch = row.match(/href="\/anime\/([^/"]+)\/?"/i);
    if (!linkMatch) continue;
    const rawSlug = linkMatch[1];
    const slug = `ai--${rawSlug}`;
    if (seen.has(slug)) continue;

    const imgMatch = row.match(/<img[^>]+src="([^"]+)"/i);
    const titleMatch = row.match(/<td class="videsc"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
    const labelMatches = Array.from(row.matchAll(/<span class="label">([^<]+)<\/span>/gi)).map((m) =>
      m[1].trim(),
    );

    if (titleMatch) {
      seen.add(slug);
      const poster = imgMatch ? toAbsAnimeIndoUrl(imgMatch[1]) : '';
      if (poster) posterIndex.set(slug, poster);
      items.push({
        title: decodeHtmlEntities(titleMatch[1]),
        slug,
        href: `${ANIMEINDO_ORIGIN}/anime/${rawSlug}/`,
        poster,
        type: labelMatches[0] || 'Anime',
        status: labelMatches[2] || 'Sub Indo',
      });
    }
  }
  return items;
}

async function getAnimeIndoList(): Promise<CatalogItem[]> {
  const cacheKey = 'animeindo:list';
  const fresh = getCached<CatalogItem[]>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(`${ANIMEINDO_ORIGIN}/anime-list/`, ANIMEINDO_ORIGIN, 12000);
    const regex = /href="\/anime\/([^/"]+)\/?"[^>]*>([^<]+)<\/a>/gi;
    const items: CatalogItem[] = [];
    const seen = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const rawSlug = match[1].trim();
      const title = decodeHtmlEntities(match[2]);
      if (!rawSlug || !title || seen.has(rawSlug)) continue;
      seen.add(rawSlug);
      const slug = `ai--${rawSlug}`;
      items.push({
        title,
        slug,
        href: `${ANIMEINDO_ORIGIN}/anime/${rawSlug}/`,
        poster: posterIndex.get(slug),
      });
    }
    if (items.length > 0) {
      setCached(cacheKey, items, 60 * 60 * 1000);
    }
    return items;
  } catch {
    return getCached<CatalogItem[]>(cacheKey, true) || [];
  }
}

async function getSamehadakuCatalogList(): Promise<CatalogItem[]> {
  const cacheKey = 'sh:list';
  const fresh = getCached<CatalogItem[]>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(`${SAMEHADAKU_ORIGIN}/daftar-anime-2/?list`, SAMEHADAKU_ORIGIN, 12000);
    const regex = /href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/anime\/([^"/]+)\/?)"[^>]*>([\s\S]*?)<\/a>/gi;
    const items: CatalogItem[] = [];
    const seen = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const rawSlug = match[2].trim();
      const title = decodeHtmlEntities(match[3]).replace(/\s+/g, ' ').trim();
      if (!rawSlug || !title || seen.has(rawSlug)) continue;
      seen.add(rawSlug);
      const slug = `sh--${rawSlug}`;
      items.push({
        title,
        slug,
        href: `${SAMEHADAKU_ORIGIN}/anime/${rawSlug}/`,
        poster: posterIndex.get(slug),
        type: 'Anime',
        status: 'Sub Indo',
      });
    }
    if (items.length > 0) {
      setCached(cacheKey, items, 60 * 60 * 1000);
    }
    return items;
  } catch {
    return getCached<CatalogItem[]>(cacheKey, true) || [];
  }
}

async function getUnifiedCatalog(): Promise<{
  sections: CatalogSection[];
  all: CatalogItem[];
  byTitle: Map<string, string>;
}> {
  const cacheKey = 'unified:catalog';
  const fresh = getCached<{
    sections: CatalogSection[];
    all: CatalogItem[];
    byTitle: Map<string, string>;
  }>(cacheKey);
  if (fresh) {
    fresh.all.forEach((item) => {
      if (!item.poster) item.poster = posterIndex.get(item.slug);
    });
    return fresh;
  }

  const [oploverzRes, samehadakuItems, animeIndoItems] = await Promise.all([
    fetchWajik<{sectionList?: CatalogSection[]}>('/oploverz/anime', 30 * 60 * 1000).catch(() => ({
      sectionList: [] as CatalogSection[],
    })),
    getSamehadakuCatalogList(),
    getAnimeIndoList(),
  ]);

  const byNormTitle = new Map<string, CatalogItem>();
  const byTitle = new Map<string, string>();
  const seenSlugs = new Set<string>();

  // 1. Add Oploverz (Wajik45) items first
  for (const sec of oploverzRes.sectionList || []) {
    for (const item of sec.animeList || []) {
      const slug = item.slug || extractSlugFromHref(item.href);
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      const norm = canonicalTitleKey(item.title);
      const entry: CatalogItem = {
        title: item.title,
        slug,
        href: item.href,
        poster: posterIndex.get(slug),
      };
      if (norm) byNormTitle.set(norm, entry);
      byTitle.set(item.title.toLowerCase().trim(), slug);
    }
  }

  // 2. Merge Samehadaku verified list (covers full seasonal releases like Oshi no Ko S2/S3!)
  for (const item of samehadakuItems) {
    const norm = canonicalTitleKey(item.title);
    if (!norm || byNormTitle.has(norm) || seenSlugs.has(item.slug)) continue;
    seenSlugs.add(item.slug);
    byNormTitle.set(norm, item);
    if (!byTitle.has(item.title.toLowerCase().trim())) {
      byTitle.set(item.title.toLowerCase().trim(), item.slug);
    }
  }

  // 3. Merge AnimeIndo items (excluding dead slugs and canonical season duplicates!)
  for (const item of animeIndoItems) {
    if (deadCatalogSlugs.has(item.slug)) continue;
    const norm = canonicalTitleKey(item.title);
    if (!norm || byNormTitle.has(norm) || seenSlugs.has(item.slug)) continue;
    seenSlugs.add(item.slug);
    byNormTitle.set(norm, item);
    if (!byTitle.has(item.title.toLowerCase().trim())) {
      byTitle.set(item.title.toLowerCase().trim(), item.slug);
    }
  }

  const all = Array.from(byNormTitle.values()).sort((a, b) => a.title.localeCompare(b.title));
  const grouped = new Map<string, CatalogItem[]>();

  for (const item of all) {
    const firstChar = item.title.trim().charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(firstChar) ? firstChar : '#';
    const arr = grouped.get(letter) || [];
    arr.push(item);
    grouped.set(letter, arr);
  }

  const letters = Array.from(grouped.keys()).sort((a, b) => {
    if (a === '#') return -1;
    if (b === '#') return 1;
    return a.localeCompare(b);
  });

  const sections: CatalogSection[] = letters.map((letter) => ({
    letter,
    animeList: grouped.get(letter) || [],
  }));

  const result = {sections, all, byTitle};
  setCached(cacheKey, result, 20 * 60 * 1000);
  return result;
}

function resolveSlug(seriesName: string, epSlug: string, byTitle: Map<string, string>): string {
  const exact = byTitle.get(seriesName.toLowerCase().trim());
  if (exact) return exact;

  const normalized = seriesName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  for (const [titleKey, slug] of byTitle.entries()) {
    const normKey = titleKey.replace(/[^a-z0-9]+/g, ' ').trim();
    if (normKey === normalized || normKey.startsWith(normalized) || normalized.startsWith(normKey)) {
      return slug;
    }
  }
  return deriveAnimeSlugFromEpisodeSlug(epSlug);
}

async function scrapeOploverzGenre(genreSlug: string): Promise<Array<Record<string, unknown>>> {
  const cacheKey = `genre:oploverz:${genreSlug}`;
  const fresh = getCached<Array<Record<string, unknown>>>(cacheKey);
  if (fresh) return fresh;

  const pages = [1, 2];
  const allItems: Array<Record<string, unknown>> = [];
  const seen = new Set<string>();

  await Promise.allSettled(
    pages.map(async (page) => {
      const url =
        page === 1
          ? `${OPLOVERZ_ORIGIN}/genres/${encodeURIComponent(genreSlug)}/`
          : `${OPLOVERZ_ORIGIN}/genres/${encodeURIComponent(genreSlug)}/page/${page}/`;
      try {
        const html = await fetchText(url, OPLOVERZ_ORIGIN, 8000);
        for (const item of parseOploverzArticles(html)) {
          const slug = String(item.slug || '');
          if (slug && !seen.has(slug)) {
            seen.add(slug);
            allItems.push(item);
          }
        }
      } catch {
        // Ignore single page error
      }
    }),
  );

  if (allItems.length > 0) setCached(cacheKey, allItems, 20 * 60 * 1000);
  return allItems;
}

async function scrapeAnimeIndoGenre(genreSlug: string): Promise<CatalogItem[]> {
  const cacheKey = `genre:ai:${genreSlug}`;
  const fresh = getCached<CatalogItem[]>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(
      `${ANIMEINDO_ORIGIN}/genres/${encodeURIComponent(genreSlug)}/`,
      ANIMEINDO_ORIGIN,
      9000,
    );
    const items = parseAnimeIndoTableCards(html);
    if (items.length > 0) setCached(cacheKey, items, 20 * 60 * 1000);
    return items;
  } catch {
    return [];
  }
}

interface DetailEpisodeItem {
  episode: string;
  title: string;
  date: string;
  href: string;
}

function extractEpisodeKey(epLabel: string, href = ''): string {
  const clean = epLabel.replace(/\(end\)|end|episode|sub indo/gi, '').trim();
  const numMatch = clean.match(/^0*(\d+(?:\.\d+)?)$/);
  if (numMatch) return numMatch[1];
  const anyNum = clean.match(/\b0*(\d+(?:\.\d+)?)\b/);
  if (anyNum && !/ova|special|movie/i.test(clean)) return anyNum[1];
  const hrefMatch = href.match(/episode-0*(\d+(?:\.\d+)?)(?:\D|$)/i);
  if (hrefMatch) return hrefMatch[1];
  return clean.toLowerCase().replace(/[^a-z0-9]+/g, '-') || '1';
}

function mergeEpisodesDescending(
  primary: DetailEpisodeItem[],
  ...extras: DetailEpisodeItem[][]
): DetailEpisodeItem[] {
  const byKey = new Map<string, DetailEpisodeItem>();
  for (const ep of primary) {
    const key = extractEpisodeKey(ep.episode, ep.href);
    if (!byKey.has(key)) byKey.set(key, ep);
  }
  for (const list of extras) {
    for (const ep of list) {
      const key = extractEpisodeKey(ep.episode, ep.href);
      if (!byKey.has(key)) byKey.set(key, ep);
    }
  }
  return Array.from(byKey.entries())
    .sort((a, b) => {
      const na = parseFloat(a[0]);
      const nb = parseFloat(b[0]);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return nb - na;
      if (!Number.isNaN(na)) return -1;
      if (!Number.isNaN(nb)) return 1;
      return b[0].localeCompare(a[0]);
    })
    .map(([, ep]) => ep);
}

function extractSamehadakuServersFromHtml(
  epHtml: string,
  seen: Set<string>,
  servers: ResolvedServer[],
  idPrefix = 'sh',
): Promise<void[]> {
  const tasks: Array<Promise<void>> = [];

  const opts = Array.from(
    epHtml.matchAll(/class="east_player_option[^"]*"([\s\S]*?)<span>([^<]+)<\/span>/gi),
  );
  for (let i = 0; i < opts.length; i++) {
    const attrs = opts[i][1];
    const rawLabel = decodeHtmlEntities(opts[i][2]) || `Server ${i + 1}`;
    const embedRaw = (attrs.match(/data-embed="([^"]*)"/i) || [])[1] || '';
    const embedHtml = unescapeHtml(embedRaw);

    // Handle [vidlion id=XXXX] shortcodes used by Samehadaku for Vidhide
    const vidlionMatch = embedHtml.match(/\[vidlion\s+id=([a-zA-Z0-9_-]+)\]/i);
    if (vidlionMatch) {
      const vidUrl = `https://ryderjet.com/v/${vidlionMatch[1]}`;
      if (!seen.has(vidUrl)) {
        seen.add(vidUrl);
        servers.push({
          id: `${idPrefix}-vidhide-${i}`,
          label: rawLabel.replace(/Vidhide/i, 'Vidhide HD'),
          quality: rawLabel.includes('1080') ? '1080p' : rawLabel.includes('720') ? '720p' : 'HD',
          url: vidUrl,
          type: 'iframe',
        });
      }
      continue;
    }

    const srcMatch = embedHtml.match(/src="([^"]+)"/i);
    const src = srcMatch ? srcMatch[1].trim() : '';
    if (!src || seen.has(src)) continue;
    if (src.includes('sametv.online') || src.includes('pixeldrain.com/u/')) continue;
    // Skip truncated WordPress s0.wibufile URLs missing a media extension (e.g. OnK-S2-13-%5BEND)
    if (src.includes('s0.wibufile.com/') && !/\.(mp4|mkv|webm|m3u8)(\?|$)/i.test(src)) {
      continue;
    }
    seen.add(src);

    if (/\.(mp4|m4v)(\?|$)/i.test(src)) {
      servers.push({
        id: `${idPrefix}-mp4-${i}`,
        label: `${rawLabel} (Direct MP4)`,
        quality: rawLabel.includes('1080') ? '1080p' : rawLabel.includes('720') ? '720p' : 'HD',
        url: `/api/video?url=${encodeURIComponent(src)}&ref=${encodeURIComponent(`${SAMEHADAKU_ORIGIN}/`)}`,
        type: 'mp4',
        rawUrl: src,
      });
    } else if (src.includes('blogger.com/video.g')) {
      tasks.push(
        extractBloggerMp4(src, `${rawLabel} (Direct MP4)`, `${idPrefix}-blogger-${i}`).then(
          (directMp4) => {
            if (directMp4) {
              servers.push(directMp4);
            } else {
              servers.push({
                id: `${idPrefix}-iframe-${i}`,
                label: rawLabel,
                quality: 'HD',
                url: src,
                type: 'iframe',
              });
            }
          },
        ),
      );
    } else {
      const normalizedLabel = PLAYERWISH_HOST_RE.test(src)
        ? 'Playerwish HD'
        : rawLabel.replace(/^Pucuk/i, 'Filedon').replace(/^Premium/i, 'Wibufile');
      servers.push({
        id: `${idPrefix}-iframe-${i}`,
        label: normalizedLabel,
        quality: rawLabel.includes('1080') ? '1080p' : rawLabel.includes('720') ? '720p' : 'HD',
        url: src,
        type: 'iframe',
      });
    }
  }

  // Pull up to 2 Filedon view -> embed links from download section
  const filedonMatches = Array.from(
    epHtml.matchAll(/href="(https?:\/\/filedon\.co\/view\/([a-zA-Z0-9]+))"/gi),
  );
  let addedFiledon = 0;
  for (let i = 0; i < filedonMatches.length && addedFiledon < 2; i++) {
    const embedUrl = `https://filedon.co/embed/${filedonMatches[i][2]}`;
    if (seen.has(embedUrl)) continue;
    seen.add(embedUrl);
    addedFiledon++;
    servers.push({
      id: `${idPrefix}-filedon-${i}`,
      label: 'Filedon HD',
      quality: 'HD',
      url: embedUrl,
      type: 'iframe',
    });
  }

  // Also convert mega.nz/file/ links to mega.nz/embed/ as extra mirror
  const megaMatches = Array.from(
    epHtml.matchAll(/href="(https?:\/\/mega\.nz\/file\/([^"#\s<>]+#[^"\s<>]+))"/gi),
  );
  for (let i = 0; i < Math.min(2, megaMatches.length); i++) {
    const embedUrl = `https://mega.nz/embed/${megaMatches[i][2]}`;
    if (seen.has(embedUrl)) continue;
    seen.add(embedUrl);
    servers.push({
      id: `${idPrefix}-mega-${i}`,
      label: 'Mega HD',
      quality: 'HD',
      url: embedUrl,
      type: 'iframe',
    });
  }

  return Promise.all(tasks);
}

async function fetchSamehadakuDetail(rawSlug: string): Promise<Record<string, unknown> | null> {
  const cacheKey = `sh:detail:${rawSlug}`;
  const fresh = getCached<Record<string, unknown>>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(
      `${SAMEHADAKU_ORIGIN}/anime/${safeEncodeSlug(rawSlug)}/`,
      SAMEHADAKU_ORIGIN,
      10000,
    );
    const titleMatch =
      html.match(/<h1[^>]*class="entry-title"[^>]*>([\s\S]*?)<\/h1>/i) ||
      html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const imgMatch =
      html.match(/<div class="thumb"[\s\S]*?<img[^>]+src="([^"]+)"/i) ||
      html.match(/<meta property="og:image" content="([^"]+)"/i);
    const synopsisMatch =
      html.match(/<div class="desc"[\s\S]*?<p>([\s\S]*?)<\/p>/i) ||
      html.match(/<div class="entry-content[^"]*"[\s\S]*?<p>([\s\S]*?)<\/p>/i);
    const genres = Array.from(
      html.matchAll(/href="https?:\/\/[^"]*\/genre\/[^"]+"[^>]*>([^<]+)<\/a>/gi),
    ).map((m) => decodeHtmlEntities(m[1]));

    const epBlockMatch = html.match(/<div class="lstepsiode listeps">([\s\S]*?)<\/div>\s*<\/div>/i) ||
      html.match(/<ul[^>]*>([\s\S]*?episode[\s\S]*?)<\/ul>/i);
    const epSource = epBlockMatch ? epBlockMatch[1] : html;
    const epMatches = Array.from(
      epSource.matchAll(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/([^"/]+episode[^"/]*)\/?)"[^>]*>([\s\S]*?)<\/a>/gi),
    );

    const seenEp = new Set<string>();
    const episodeList: DetailEpisodeItem[] = [];
    for (const m of epMatches) {
      const epSlug = m[2].trim();
      if (!epSlug || seenEp.has(epSlug)) continue;
      seenEp.add(epSlug);
      const rawText = decodeHtmlEntities(m[3]).trim();
      const numMatch =
        rawText.match(/Episode\s*(\d+(?:\.\d+)?)/i) ||
        rawText.match(/^0*(\d+(?:\.\d+)?)$/) ||
        epSlug.match(/episode-0*(\d+(?:\.\d+)?)/i);
      const label = numMatch ? numMatch[1].replace(/^0+(?=\d)/, '') : rawText || '1';
      episodeList.push({
        episode: label,
        title: `Episode ${label}`,
        date: 'Sub Indo',
        href: `${SAMEHADAKU_ORIGIN}/sh--${epSlug}/`,
      });
    }

    if (!titleMatch && episodeList.length === 0) return null;
    const title = (titleMatch ? decodeHtmlEntities(titleMatch[1]) : rawSlug.replace(/-/g, ' '))
      .replace(/\s+Sub Indo.*$/i, '')
      .trim();
    const poster = imgMatch ? imgMatch[1].replace(/&#038;/g, '&') : '';
    if (poster) posterIndex.set(`sh--${rawSlug}`, poster);

    const details = {
      title,
      poster,
      status: 'Sub Indo',
      type: 'Anime',
      genres: Array.from(new Set(genres)),
      synopsis: {
        paragraphList: synopsisMatch ? [decodeHtmlEntities(synopsisMatch[1])] : [],
      },
      episodeList: mergeEpisodesDescending(episodeList),
    };
    setCached(cacheKey, details, 15 * 60 * 1000);
    return details;
  } catch {
    return null;
  }
}

async function fetchSamehadakuEpisodeBySlug(rawEpSlug: string): Promise<Record<string, unknown> | null> {
  const cacheKey = `sh:ep:${rawEpSlug}`;
  const fresh = getCached<Record<string, unknown>>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(
      `${SAMEHADAKU_ORIGIN}/${safeEncodeSlug(rawEpSlug)}/`,
      SAMEHADAKU_ORIGIN,
      10000,
    );
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const title = h1Match ? decodeHtmlEntities(h1Match[1]) : rawEpSlug.replace(/-/g, ' ');
    const epNumMatch = title.match(/Episode\s+(\d+(?:\.\d+)?)/i) || rawEpSlug.match(/episode-0*(\d+)/i);
    const episodeNumber = epNumMatch ? epNumMatch[1].replace(/^0+(?=\d)/, '') : '1';
    const seriesName = title
      .replace(/\s+Episode\s+\d+.*$/i, '')
      .replace(/\s+Subtitle Indonesia.*$/i, '')
      .trim();

    const seriesMatch = html.match(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/anime\/([^"/]+)\/?)"/i);
    const seriesSlug = seriesMatch ? `sh--${seriesMatch[2]}` : '';

    const prevMatch = html.match(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/([^"/]+)\/?)"[^>]*>[^<]*(?:Previous|Prev|Sebelumnya)/i);
    const nextMatch = html.match(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/([^"/]+)\/?)"[^>]*>[^<]*(?:Next|Selanjutnya)/i);

    const servers: ResolvedServer[] = [];
    const seen = new Set<string>();
    await extractSamehadakuServersFromHtml(html, seen, servers, 'sh');

    const [aiServers, shLiServers] = await Promise.all([
      fetchAnimeIndoServersByTitle(seriesName, episodeNumber),
      fetchSamehadakuLiServers(seriesName, episodeNumber),
    ]);
    for (const s of [...aiServers, ...shLiServers]) {
      if (!seen.has(s.url)) {
        seen.add(s.url);
        servers.push(s);
      }
    }

    const finalServers = prioritizeAndFilterServers(servers);
    if (finalServers.length === 0) return null;

    const payload = {
      title,
      episodeNumber,
      episodeSlug: `sh--${rawEpSlug}`,
      seriesName,
      seriesSlug,
      streamingUrl: finalServers[0]?.url || '',
      releasedOn: 'Sub Indo',
      hasPrevEpisode: Boolean(prevMatch),
      prevEpisodeSlug: prevMatch ? `sh--${prevMatch[2]}` : '',
      hasNextEpisode: Boolean(nextMatch),
      nextEpisodeSlug: nextMatch ? `sh--${nextMatch[2]}` : '',
      servers: finalServers,
      download: [],
    };
    setCached(cacheKey, payload, 15 * 60 * 1000);
    return payload;
  } catch {
    return null;
  }
}

async function fetchSamehadakuLiServers(
  seriesName: string,
  episodeNumber: string,
): Promise<ResolvedServer[]> {
  const cleanTitle = seriesName
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+Subtitle Indonesia.*$/i, '')
    .trim();
  if (!cleanTitle) return [];

  const isEnd = /^end$/i.test(String(episodeNumber).trim());
  const epNumClean =
    (String(episodeNumber || '1').match(/\d+(?:\.\d+)?/) || [])[0]?.replace(/^0+(?=\d)/, '') || '1';
  const cacheKey = `shli:servers:${cleanTitle.toLowerCase()}:${isEnd ? 'end' : epNumClean}`;
  const fresh = getCached<ResolvedServer[]>(cacheKey);
  if (fresh) return fresh;

  try {
    const candidates = buildTitleSearchCandidates(seriesName);
    let bestHit: { url: string; title: string; score: number } | null = null;
    for (const candidate of candidates) {
      const searchQuery = candidate
        .replace(/["'“”\[\]]/g, ' ')
        .replace(/\b(2nd|3rd|\d+th)\s+season\b/gi, '')
        .replace(/\bseason\s+\d+\b/gi, '')
        .trim();
      if (!searchQuery) continue;
      const searchHtml = await fetchText(
        `${SAMEHADAKU_LI_ORIGIN}/?s=${encodeURIComponent(searchQuery)}`,
        SAMEHADAKU_LI_ORIGIN,
        9000,
      );
      const hits = Array.from(
        searchHtml.matchAll(/href="(https?:\/\/samehadaku\.li\/anime\/([^"/]+)\/)"[^>]*title="([^"]+)"/gi),
      ).map((m) => ({
        url: m[1],
        title: decodeHtmlEntities(m[3]),
      }));
      for (const hit of hits) {
        const s = Math.max(
          ...candidates.map((c) => scoreTitleMatch(c, hit.title)),
        );
        if (!bestHit || s > bestHit.score) {
          bestHit = { ...hit, score: s };
        }
      }
      if (bestHit && bestHit.score >= 70) break;
    }
    if (!bestHit || bestHit.score < 20) return [];

    const detailHtml = await fetchText(bestHit.url, SAMEHADAKU_LI_ORIGIN, 9000);
    const epLinks = Array.from(
      new Set(
        Array.from(detailHtml.matchAll(/href="(https?:\/\/samehadaku\.li\/[^"]*episode[^"]*\/)"/gi)).map(
          (m) => m[1],
        ),
      ),
    );
    const epPattern = new RegExp(`episode-0*${epNumClean}(?:\\D|$)`, 'i');
    const matchedEp = isEnd ? epLinks[0] : epLinks.find((u) => epPattern.test(u));
    if (!matchedEp) return [];

    const epHtml = await fetchText(matchedEp, bestHit.url, 9000);
    const opts = Array.from(epHtml.matchAll(/<option[^>]+value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/gi));
    const seen = new Set<string>();
    const tasks: Array<Promise<ResolvedServer | null>> = [];

    for (let i = 0; i < opts.length; i++) {
      const rawVal = opts[i][1].trim();
      const rawDecodedLabel = decodeHtmlEntities(opts[i][2]) || `Mirror ${i + 1}`;
      const label = /^<iframe/i.test(rawDecodedLabel) ? `Mirror ${i + 1}` : rawDecodedLabel;
      if (!rawVal) continue;
      let decoded = rawVal;
      if (!rawVal.startsWith('http') && !rawVal.startsWith('<')) {
        try {
          decoded = Buffer.from(rawVal, 'base64').toString('utf8');
        } catch {
          // ignore
        }
      }
      const srcMatch = decoded.match(/src="([^"]+)"/i);
      const src = srcMatch ? srcMatch[1].trim() : decoded.startsWith('http') ? decoded : '';
      if (!src || seen.has(src) || src.includes('upbolt.to') || src.includes('sametv.online')) continue;
      seen.add(src);

      if (src.includes('blogger.com/video.g')) {
        tasks.push(
          extractBloggerMp4(src, 'B-TUBE (Direct MP4)', `shli-blogger-${i}`).then(
            (directMp4) =>
              directMp4 || {
                id: `shli-${i}`,
                label: 'B-TUBE',
                quality: 'HD',
                url: src,
                type: 'iframe',
              },
          ),
        );
      } else {
        const isWish = PLAYERWISH_HOST_RE.test(src) || /playerwish/i.test(label);
        tasks.push(
          Promise.resolve({
            id: `shli-${i}`,
            label: isWish ? 'Playerwish HD' : label === 'Video' ? 'Mirror HD' : label,
            quality: 'HD',
            url: src,
            type: 'iframe',
          }),
        );
      }
    }

    const servers = (await Promise.all(tasks)).filter((s): s is ResolvedServer => s !== null);
    if (servers.length > 0) setCached(cacheKey, servers, 15 * 60 * 1000);
    return servers;
  } catch {
    return [];
  }
}

async function fetchCrossSourceEpisodes(
  seriesTitle: string,
  includeAnimeIndo = false,
): Promise<{
  oploverzEps: DetailEpisodeItem[];
  samehadakuEps: DetailEpisodeItem[];
  animeIndoEps: DetailEpisodeItem[];
  oploverzDetails?: Record<string, unknown>;
  samehadakuDetails?: Record<string, unknown>;
  animeIndoDetails?: Record<string, unknown>;
}> {
  const clean = seriesTitle
    .replace(/["'“”\[\]]/g, ' ')
    .replace(/\bSubtitle Indonesia.*$/i, '')
    .trim();
  if (!clean) return {oploverzEps: [], samehadakuEps: [], animeIndoEps: []};

  const targetCanon = canonicalTitleKey(clean);
  const searchTerm = clean
    .replace(/\b(2nd|3rd|\d+th)\s+season\b|\bseason\s+\d+\b|\bs\d+\b/gi, '')
    .trim();

  const [oploverzRes, shRes, aiRes] = await Promise.allSettled([
    (async () => {
      const res = await fetchWajik<{animeList?: Array<{title: string; slug: string; href?: string}>}>(
        `/oploverz/search?q=${encodeURIComponent(searchTerm || clean)}`,
        10 * 60 * 1000,
      );
      const hit = (res.animeList || []).find((a) => canonicalTitleKey(a.title) === targetCanon);
      if (!hit) return null;
      const slug = hit.slug || extractSlugFromHref(hit.href);
      const det = await fetchWajik<{details?: Record<string, unknown>}>(
        `/oploverz/anime/${encodeURIComponent(slug)}`,
        15 * 60 * 1000,
      );
      return det.details || null;
    })(),
    (async () => {
      const list = await getSamehadakuCatalogList();
      let match = list.find((a) => canonicalTitleKey(a.title) === targetCanon);
      if (!match) {
        const html = await fetchText(
          `${SAMEHADAKU_ORIGIN}/?s=${encodeURIComponent(searchTerm || clean)}`,
          SAMEHADAKU_ORIGIN,
          9000,
        );
        const hits = Array.from(
          html.matchAll(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/anime\/([^"/]+)\/)"[^>]*title="([^"]+)"/gi),
        );
        const matched = hits.find((m) => canonicalTitleKey(decodeHtmlEntities(m[3])) === targetCanon);
        if (matched) {
          match = {
            title: decodeHtmlEntities(matched[3]),
            slug: `sh--${matched[2]}`,
            href: matched[1],
          };
        }
      }
      if (!match) return null;
      return fetchSamehadakuDetail(match.slug.replace(/^sh--/, ''));
    })(),
    includeAnimeIndo
      ? (async () => {
          const aiList = await getAnimeIndoList();
          let match = aiList.find((a) => canonicalTitleKey(a.title) === targetCanon);
          if (!match) {
            const html = await fetchText(
              `${ANIMEINDO_ORIGIN}/search/${encodeURIComponent(searchTerm || clean)}/`,
              ANIMEINDO_ORIGIN,
              8000,
            );
            const cards = parseAnimeIndoTableCards(html);
            match = cards.find((c) => canonicalTitleKey(c.title) === targetCanon) || cards[0];
          }
          if (!match) return null;
          return fetchAnimeIndoDetail(match.slug.replace(/^ai--/, ''), true, true);
        })()
      : Promise.resolve(null),
  ]);

  const opDet = oploverzRes.status === 'fulfilled' ? oploverzRes.value : null;
  const shDet = shRes.status === 'fulfilled' ? shRes.value : null;
  const aiDet = aiRes.status === 'fulfilled' ? aiRes.value : null;
  const oploverzEps = Array.isArray(opDet?.episodeList)
    ? (opDet!.episodeList as DetailEpisodeItem[])
    : [];
  const samehadakuEps = Array.isArray(shDet?.episodeList)
    ? (shDet!.episodeList as DetailEpisodeItem[])
    : [];
  const animeIndoEps = Array.isArray(aiDet?.episodeList)
    ? (aiDet!.episodeList as DetailEpisodeItem[])
    : [];

  return {
    oploverzEps,
    samehadakuEps,
    animeIndoEps,
    oploverzDetails: opDet || undefined,
    samehadakuDetails: shDet || undefined,
    animeIndoDetails: aiDet || undefined,
  };
}

async function fetchAnimeIndoDetail(
  rawSlug: string,
  skipValidation = false,
  skipCross = false,
): Promise<Record<string, unknown> | null> {
  const cacheKey = `ai:detail:${rawSlug}`;
  const fresh = getCached<Record<string, unknown>>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(
      `${ANIMEINDO_ORIGIN}/anime/${safeEncodeSlug(rawSlug)}/`,
      ANIMEINDO_ORIGIN,
      10000,
    );

    const detailMatch = html.match(/<div class="detail">([\s\S]*?)<\/div>/i);
    const detailBlock = detailMatch ? detailMatch[1] : html;
    const titleMatch =
      detailBlock.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const imgMatch = detailBlock.match(/<img[^>]+src="([^"]+)"/i);
    const synopsisMatch = detailBlock.match(/<p>([\s\S]*?)<\/p>/i);
    const genres = Array.from(
      detailBlock.matchAll(/href="\/genres\/[^"]+"[^>]*>([^<]+)<\/a>/gi),
    ).map((m) => decodeHtmlEntities(m[1]));

    const seenEp = new Set<string>();
    const aiEpisodes: DetailEpisodeItem[] = [];

    const epBlockMatch = html.match(/<div class="ep">([\s\S]*?)<\/div>/i);
    const epAnchorSource = epBlockMatch ? epBlockMatch[1] : '';
    const blockMatches = epAnchorSource
      ? Array.from(epAnchorSource.matchAll(/href="(\/[^"/]+\/?)"[^>]*>([\s\S]*?)<\/a>/gi))
      : [];
    const fallbackMatches = Array.from(
      html.matchAll(/href="(\/[^"]+-episode-[^"/]+\/?)"[^>]*>([\s\S]*?)<\/a>/gi),
    );

    for (const m of [...blockMatches, ...fallbackMatches]) {
      const epPath = m[1].replace(/^\/|\/$/g, '');
      if (
        !epPath ||
        seenEp.has(epPath) ||
        epPath.startsWith('anime/') ||
        epPath.startsWith('genres/') ||
        epPath.endsWith('.php')
      ) {
        continue;
      }
      seenEp.add(epPath);
      const label = decodeHtmlEntities(m[2]).replace(/^Episode\s*/i, '').trim() || '1';
      aiEpisodes.push({
        episode: label,
        title: `Episode ${label}`,
        date: 'Sub Indo',
        href: `https://anime-indo.lol/ai--${epPath}/`,
      });
    }

    const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : rawSlug.replace(/-/g, ' ');
    let poster = imgMatch ? toAbsAnimeIndoUrl(imgMatch[1]) : '';

    // Cross-merge missing episodes from Oploverz & Samehadaku (fixes Oshi no Ko S2 having only 6 eps on AnimeIndo!)
    const cross = skipCross
      ? {oploverzEps: [], samehadakuEps: [], animeIndoEps: []}
      : await fetchCrossSourceEpisodes(title, false);
    const mergedEpisodes = mergeEpisodesDescending(
      aiEpisodes,
      cross.oploverzEps,
      cross.samehadakuEps,
    );

    if (mergedEpisodes.length === 0) {
      markSlugDead(`ai--${rawSlug}`);
      return null;
    }

    // If this anime exists ONLY on AnimeIndo (no Oploverz/Samehadaku match), verify Ep 1 actually has servers
    if (
      !skipValidation &&
      cross.oploverzEps.length === 0 &&
      cross.samehadakuEps.length === 0 &&
      aiEpisodes.length > 0
    ) {
      const sampleEp = mergedEpisodes[mergedEpisodes.length - 1];
      const epSlug = extractSlugFromHref(sampleEp.href).replace(/^ai--/, '');
      const epData = (await fetchAnimeIndoEpisode(epSlug, true)) as {
        servers?: ResolvedServer[];
      } | null;
      if (!epData?.servers || epData.servers.length === 0) {
        markSlugDead(`ai--${rawSlug}`);
        return null;
      }
    }

    if (!poster) {
      poster = String(cross.oploverzDetails?.poster || cross.samehadakuDetails?.poster || '');
    }
    if (poster) posterIndex.set(`ai--${rawSlug}`, poster);

    const details = {
      title,
      poster,
      status: String(cross.oploverzDetails?.status || 'Sub Indo'),
      type: String(cross.oploverzDetails?.type || 'Anime'),
      genres: genres.length > 0 ? genres : (cross.oploverzDetails?.genres as string[]) || [],
      synopsis: {
        paragraphList: synopsisMatch
          ? [decodeHtmlEntities(synopsisMatch[1])]
          : ((cross.oploverzDetails?.synopsis as {paragraphList?: string[]})?.paragraphList || []),
      },
      episodeList: mergedEpisodes,
    };
    setCached(cacheKey, details, 15 * 60 * 1000);
    return details;
  } catch {
    return null;
  }
}

interface ResolvedServer {
  id: string;
  label: string;
  quality: string;
  url: string;
  type: 'iframe' | 'hls' | 'mp4';
  rawUrl?: string;
}

const PLAYERWISH_HOST_RE = /(?:playerwish|streamwish|hlswish|vidwish|wishfast|awish)\./i;
const GDRIVE_HOST_RE = /(?:drive\.google\.com|hls\.php)/i;

function isGdriveServer(s: ResolvedServer): boolean {
  const lbl = (s.label || '').toLowerCase();
  const raw = (s.rawUrl || '').toLowerCase();
  const url = (s.url || '').toLowerCase();
  if ((lbl.includes('gdrive') || lbl.includes('google drive')) && !lbl.includes('alt')) {
    return true;
  }
  return GDRIVE_HOST_RE.test(raw) || GDRIVE_HOST_RE.test(url);
}

function isPlayerwishServer(s: ResolvedServer): boolean {
  const lbl = (s.label || '').toLowerCase();
  const raw = (s.rawUrl || '').toLowerCase();
  const url = (s.url || '').toLowerCase();
  return (
    PLAYERWISH_HOST_RE.test(url) ||
    PLAYERWISH_HOST_RE.test(raw) ||
    lbl.includes('playerwish')
  );
}

function prioritizeAndFilterServers(servers: ResolvedServer[]): ResolvedServer[] {
  const deduped: ResolvedServer[] = [];
  const seen = new Set<string>();
  for (const s of servers) {
    if (!s.url || seen.has(s.url)) continue;
    seen.add(s.url);
    deduped.push(s);
  }

  const preferred = deduped.filter((s) => isGdriveServer(s) || isPlayerwishServer(s));
  const pool = preferred.length > 0 ? preferred : deduped;

  const rank = (s: ResolvedServer) => {
    if (isGdriveServer(s)) {
      if (s.type === 'hls') return 0;
      if (s.type === 'mp4') return 1;
      return 2;
    }
    if (isPlayerwishServer(s)) return 3;
    if (s.type === 'hls') return 4;
    if (s.type === 'mp4') {
      if (s.rawUrl?.includes('blogger.com')) {
        return /blogspot/i.test(s.label) ? 6 : 5;
      }
      if (s.rawUrl?.includes('xtwap.top')) return 8;
      return 7;
    }
    if (s.url.includes('filedon.co')) return 9;
    if (s.url.includes('blogger.com/video.g')) return 11;
    return 10;
  };

  const sorted = pool.sort((a, b) => {
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    const qRank = (q: string) => (q.includes('720') ? 0 : q.includes('1080') ? 1 : 2);
    return qRank(a.quality) - qRank(b.quality);
  });

  // Never trap an episode with only Direct MP4 when an original Blogger iframe source is available
  const hasNonMp4 = sorted.some((s) => s.type !== 'mp4');
  if (!hasNonMp4 && sorted.length > 0) {
    const extraIframes: ResolvedServer[] = [];
    for (const s of sorted) {
      if (s.rawUrl && /blogger\.com\/video\.g/i.test(s.rawUrl) && !seen.has(s.rawUrl)) {
        seen.add(s.rawUrl);
        extraIframes.push({
          id: `${s.id}-iframe-bak`,
          label: `${s.label.replace(/\s*\(Direct MP4\)/i, '')} (Iframe)`,
          quality: s.quality || 'HD',
          url: s.rawUrl,
          type: 'iframe',
        });
      }
    }
    if (extraIframes.length > 0) {
      return [...sorted, ...extraIframes];
    }
  }

  return sorted;
}

function buildTitleSearchCandidates(seriesName: string): string[] {
  const candidates: string[] = [];
  const push = (val: string) => {
    const cleaned = val
      .replace(/\s+Subtitle Indonesia.*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || cleaned.length < 3) return;
    if (!candidates.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      candidates.push(cleaned);
    }
  };

  const mainTitle = seriesName.replace(/\s*\([^)]*\)\s*/g, ' ');
  push(mainTitle);

  for (const m of seriesName.matchAll(/\(([^)]{3,60})\)/g)) {
    const inner = m[1].trim();
    if (!/^(tv|ova|ona|movie|special|sub indo|bd)$/i.test(inner)) {
      push(inner);
    }
  }

  const beforeColon = mainTitle.split(':')[0]?.trim();
  if (beforeColon && beforeColon.length >= 4 && beforeColon !== mainTitle.trim()) {
    push(beforeColon);
  }

  const lowerAll = seriesName.toLowerCase();
  for (const [alias, targets] of Object.entries(SEARCH_ALIASES)) {
    if (lowerAll.includes(alias)) {
      for (const target of targets) push(target);
    }
  }

  return candidates.slice(0, 6);
}

function normalizeMatchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b(subtitle indonesia|sub indo|season \d+|2nd season|3rd season|s\d+|part \d+|tv|movie|ova)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractSeasonTag(title: string): string {
  const m = canonicalTitleKey(title).match(/season(\d+)/);
  return m ? m[1] : '1';
}

function scoreTitleMatch(queryTitle: string, candidateTitle: string): number {
  const qCanon = canonicalTitleKey(queryTitle);
  const cCanon = canonicalTitleKey(candidateTitle);
  if (qCanon && cCanon && qCanon === cCanon) return 300;

  const qNorm = normalizeMatchText(queryTitle);
  const cNorm = normalizeMatchText(candidateTitle);
  let pts = 0;
  if (qNorm && cNorm && qNorm === cNorm) {
    pts += 100;
  } else {
    for (const w of qNorm.split(/\s+/).filter(Boolean)) {
      if (cNorm.includes(w)) pts += 10;
    }
    for (const [alias, targets] of Object.entries(SEARCH_ALIASES)) {
      if (qNorm.includes(alias) && targets.some((t) => cNorm.includes(t))) {
        pts += 90;
      }
    }
  }

  const qSeason = extractSeasonTag(queryTitle);
  const cSeason = extractSeasonTag(candidateTitle);
  if (qSeason === cSeason) pts += 40;
  else pts -= 50;

  return pts;
}

function toSamehadakuFetchUrl(url: string): string {
  return url.replace(/https?:\/\/v\d*\.samehadaku\.[^/]+/i, SAMEHADAKU_ORIGIN);
}

async function fetchSamehadakuServers(
  seriesName: string,
  episodeNumber: string,
): Promise<ResolvedServer[]> {
  const candidates = buildTitleSearchCandidates(seriesName);
  const cleanTitle = candidates[0] || '';
  if (!cleanTitle) return [];

  const epNumClean =
    (String(episodeNumber || '1').match(/\d+(?:\.\d+)?/) || [])[0]?.replace(/^0+(?=\d)/, '') || '1';
  const cacheKey = `sh:servers:${cleanTitle.toLowerCase()}:${epNumClean}`;
  const fresh = getCached<ResolvedServer[]>(cacheKey);
  if (fresh) return fresh;

  try {
    const catalogList = await getSamehadakuCatalogList();
    let bestAnimeUrl = '';

    // 1. Exact canonical match across all title candidates (including parenthesized aliases)
    for (const cand of candidates) {
      const targetCanon = canonicalTitleKey(cand);
      const exactHit = catalogList.find((a) => canonicalTitleKey(a.title) === targetCanon);
      if (exactHit) {
        bestAnimeUrl = exactHit.href;
        break;
      }
    }

    // 2. High-confidence scored catalog match (handles e.g. "Chii Fuyo" -> "Tsuihou sareta Cheat Fuyo Majutsushi")
    if (!bestAnimeUrl && catalogList.length > 0) {
      let bestScore = 0;
      let bestHit: {href: string; title: string} | null = null;
      for (const item of catalogList) {
        for (const cand of candidates) {
          const s = scoreTitleMatch(cand, item.title);
          if (s > bestScore) {
            bestScore = s;
            bestHit = item;
          }
        }
      }
      if (bestHit && bestScore >= 70) {
        bestAnimeUrl = bestHit.href;
      }
    }

    // 3. Upstream search fallback across candidates
    if (!bestAnimeUrl) {
      for (const cand of candidates.slice(0, 3)) {
        const searchQuery = cand
          .replace(/["'“”\[\]]/g, ' ')
          .replace(/\b(2nd|3rd|\d+th)\s+season\b/gi, '')
          .replace(/\bseason\s+\d+\b/gi, '')
          .trim();
        const searchHtml = await fetchText(
          `${SAMEHADAKU_ORIGIN}/?s=${encodeURIComponent(searchQuery || cand)}`,
          SAMEHADAKU_ORIGIN,
          9000,
        ).catch(() => '');
        if (!searchHtml) continue;

        const animeHits = Array.from(
          searchHtml.matchAll(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/anime\/([^"/]+)\/)"[^>]*title="([^"]+)"/gi),
        ).map((m) => ({
          url: toSamehadakuFetchUrl(m[1]),
          slug: m[2],
          title: decodeHtmlEntities(m[3]),
        }));
        if (animeHits.length === 0) continue;

        animeHits.sort((a, b) => scoreTitleMatch(cand, b.title) - scoreTitleMatch(cand, a.title));
        if (scoreTitleMatch(cand, animeHits[0].title) >= 40) {
          bestAnimeUrl = animeHits[0].url;
          break;
        }
      }
      if (!bestAnimeUrl) return [];
    }

    const detailHtml = await fetchText(bestAnimeUrl, SAMEHADAKU_ORIGIN, 9000);
    const epLinks = Array.from(
      new Set(
        Array.from(
          detailHtml.matchAll(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/[^"]*episode[^"]*\/)"/gi),
        ).map((m) => toSamehadakuFetchUrl(m[1])),
      ),
    );

    const epPattern = new RegExp(`episode-0*${epNumClean}(?:\\D|$)`, 'i');
    const matchedEpUrl = epLinks.find((u) => epPattern.test(u));
    if (!matchedEpUrl) return [];

    const epHtml = await fetchText(matchedEpUrl, bestAnimeUrl, 9000);
    const servers: ResolvedServer[] = [];
    const seen = new Set<string>();
    await extractSamehadakuServersFromHtml(epHtml, seen, servers, 'sh');

    servers.sort((a, b) => {
      const rank = (s: ResolvedServer) => {
        if (s.type === 'mp4') return s.quality.includes('720') ? 0 : 1;
        if (s.url.includes('filedon.co')) return 2;
        if (s.url.includes('blogger.com')) return 3;
        if (s.url.includes('wibufile.com')) return 4;
        return 5;
      };
      return rank(a) - rank(b);
    });

    if (servers.length > 0) {
      setCached(cacheKey, servers, 15 * 60 * 1000);
    }
    return servers;
  } catch {
    return [];
  }
}

async function extractBloggerMp4(
  bloggerUrl: string,
  label: string,
  id: string,
): Promise<ResolvedServer | null> {
  try {
    const html = await fetchText(bloggerUrl, undefined, 8000);
    const decoded = html
      .replace(/\\u003d/gi, '=')
      .replace(/\\u0026/gi, '&')
      .replace(/\\\//g, '/')
      .replace(/&quot;/g, '"');
    const matches = Array.from(
      decoded.matchAll(/https:\/\/[^"'\s<>\\]*googlevideo\.com\/videoplayback[^"'\s<>\\]+/gi),
    ).map((m) => m[0]);

    // Never allow yt-ump streams (cannot play in HTML5 <video>)
    const nonUmp = matches.filter((u) => !u.includes('ump='));
    if (nonUmp.length === 0) return null;

    // Order candidates: 720p itag=22, 360p/HD itag=18/37/59, then others
    const ordered = [
      ...nonUmp.filter((u) => /[?&]itag=22(?:&|$)/.test(u)),
      ...nonUmp.filter((u) => /[?&]itag=(?:37|59|18)(?:&|$)/.test(u)),
      ...nonUmp,
    ];
    const uniqueCandidates = Array.from(new Set(ordered)).slice(0, 3);

    const probed = await Promise.all(
      uniqueCandidates.map(async (candidate) => {
        const res = await probePlayableVideoUrlTimed(candidate);
        return {candidate, ...res};
      }),
    );

    const working = probed.filter((p) => p.ok);
    if (working.length === 0) return null;

    // Prefer fast HD (itag=22 under 1.4s), otherwise pick lowest-latency working stream
    const fastHd = working.find((p) => /[?&]itag=22(?:&|$)/.test(p.candidate) && p.ms < 1400);
    working.sort((a, b) => a.ms - b.ms);
    const chosen = fastHd || working[0];

    return {
      id,
      label,
      quality: /[?&]itag=22(?:&|$)/.test(chosen.candidate) ? '720p' : 'HD',
      url: `/api/video?url=${encodeURIComponent(chosen.candidate)}&raw=${encodeURIComponent(bloggerUrl)}`,
      type: 'mp4',
      rawUrl: bloggerUrl,
    };
  } catch {
    return null;
  }
}

async function extractXtwapServer(
  rawUrl: string,
  name: string,
  id: string,
): Promise<ResolvedServer | null> {
  try {
    if (rawUrl.includes('.m3u8')) {
      return {
        id: `${id}-hls`,
        label: `${name} (Direct HD)`,
        quality: 'HD',
        url: `/api/hls?url=${encodeURIComponent(rawUrl)}&ref=${encodeURIComponent(`${ANIMEINDO_ORIGIN}/`)}`,
        type: 'hls',
        rawUrl,
      };
    }

    const playerHtml = await fetchText(rawUrl, ANIMEINDO_ORIGIN, 8000);
    const refOrigin = new URL(rawUrl).origin + '/';

    const m3u8Match =
      playerHtml.match(/"file"\s*:\s*"(https?:\/\/[^"]+\.m3u8[^"]*)"/i) ||
      playerHtml.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/i);
    if (m3u8Match) {
      return {
        id: `${id}-hls`,
        label: `${name} (Direct HD)`,
        quality: 'HD',
        url: `/api/hls?url=${encodeURIComponent(m3u8Match[1])}&ref=${encodeURIComponent(refOrigin)}`,
        type: 'hls',
        rawUrl,
      };
    }

    const allMediaMatches = Array.from(
      new Set([
        ...Array.from(playerHtml.matchAll(/<source[^>]+src="(https?:\/\/[^"]+)"/gi)).map((m) =>
          decodeHtmlEntities(m[1]),
        ),
        ...Array.from(playerHtml.matchAll(/"file"\s*:\s*"(https?:\/\/[^"]+\.mp4[^"]*)"/gi)).map((m) =>
          decodeHtmlEntities(m[1]),
        ),
        ...Array.from(
          playerHtml.matchAll(/(https?:\/\/[^\s"'<>]*googlevideo\.com\/videoplayback[^\s"'<>]*)/gi),
        ).map((m) => decodeHtmlEntities(m[1])),
      ]),
    ).filter((u) => u && !u.includes('ump='));

    const probed = await Promise.all(
      allMediaMatches.slice(0, 3).map(async (mp4Url) => {
        const refToUse = mp4Url.includes('googlevideo.com') ? '' : refOrigin;
        const res = await probePlayableVideoUrlTimed(mp4Url, refToUse || undefined);
        return {mp4Url, refToUse, ...res};
      }),
    );
    const working = probed.filter((p) => p.ok);
    if (working.length > 0) {
      const fastHd = working.find((p) => /[?&]itag=22(?:&|$)/.test(p.mp4Url) && p.ms < 1400);
      working.sort((a, b) => a.ms - b.ms);
      const chosen = fastHd || working[0];
      return {
        id: `${id}-mp4`,
        label: `${name} (Direct MP4)`,
        quality: /[?&]itag=22(?:&|$)/.test(chosen.mp4Url) ? '720p' : 'HD',
        url: chosen.refToUse
          ? `/api/video?url=${encodeURIComponent(chosen.mp4Url)}&ref=${encodeURIComponent(chosen.refToUse)}&raw=${encodeURIComponent(rawUrl)}`
          : `/api/video?url=${encodeURIComponent(chosen.mp4Url)}&raw=${encodeURIComponent(rawUrl)}`,
        type: 'mp4',
        rawUrl,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

async function fetchOploverzDirectServers(epSlug: string): Promise<ResolvedServer[]> {
  try {
    const html = await fetchText(`${OPLOVERZ_ORIGIN}/${encodeURIComponent(epSlug)}/`, OPLOVERZ_ORIGIN, 8000);
    const opts = Array.from(html.matchAll(/<option[^>]+value="([^"]+)"[^>]*>([^<]+)<\/option>/gi));
    const seen = new Set<string>();
    const tasks: Array<Promise<ResolvedServer | null>> = [];

    for (let i = 0; i < opts.length; i++) {
      const rawVal = opts[i][1].trim();
      const label = decodeHtmlEntities(opts[i][2]) || `Server ${i + 1}`;
      if (!rawVal) continue;
      let decoded = rawVal;
      if (!rawVal.startsWith('http') && !rawVal.startsWith('<')) {
        try {
          decoded = Buffer.from(rawVal, 'base64').toString('utf8');
        } catch {
          // ignore
        }
      }
      const srcMatch = decoded.match(/src="([^"]+)"/i);
      const src = srcMatch ? srcMatch[1].trim() : decoded.startsWith('http') ? decoded : '';
      if (!src || seen.has(src) || src.includes('upbolt.to')) continue;
      seen.add(src);

      if (src.includes('blogger.com/video.g')) {
        tasks.push(
          extractBloggerMp4(src, `B-TUBE (Direct MP4)`, `op-blogger-${i}`).then(
            (directMp4) =>
              directMp4 || {
                id: `op-direct-${i}`,
                label: 'B-TUBE',
                quality: 'HD',
                url: src,
                type: 'iframe',
              },
          ),
        );
      } else {
        tasks.push(
          Promise.resolve({
            id: `op-direct-${i}`,
            label: PLAYERWISH_HOST_RE.test(src)
              ? 'Playerwish HD'
              : label.replace(/google[- ]?v2/i, 'Blogger HD'),
            quality: 'HD',
            url: src,
            type: 'iframe',
          }),
        );
      }
    }
    return (await Promise.all(tasks)).filter((s): s is ResolvedServer => s !== null);
  } catch {
    return [];
  }
}

async function fetchAnimeIndoServersByTitle(
  seriesName: string,
  episodeNumber: string,
): Promise<ResolvedServer[]> {
  const candidates = buildTitleSearchCandidates(seriesName);
  const cleanTitle = candidates[0] || '';
  if (!cleanTitle) return [];

  const isEnd = /^end$/i.test(String(episodeNumber).trim());
  const epNumClean =
    (String(episodeNumber || '1').match(/\d+(?:\.\d+)?/) || [])[0]?.replace(/^0+(?=\d)/, '') || '1';
  const cacheKey = `ai:bytitle:${cleanTitle.toLowerCase()}:${epNumClean}`;
  const fresh = getCached<ResolvedServer[]>(cacheKey);
  if (fresh) return fresh;

  try {
    let best: {slug: string; title: string} | null = null;
    for (const cand of candidates.slice(0, 4)) {
      const searchQuery = cand
        .replace(/\b(s\d+|season\s+\d+|part\s+\d+)\b/gi, '')
        .trim();
      const html = await fetchText(
        `${ANIMEINDO_ORIGIN}/search/${encodeURIComponent(searchQuery || cand)}/`,
        ANIMEINDO_ORIGIN,
        8000,
      ).catch(() => '');
      if (!html) continue;
      const cards = parseAnimeIndoTableCards(html);
      if (cards.length === 0) continue;

      cards.sort((a, b) => scoreTitleMatch(cand, b.title) - scoreTitleMatch(cand, a.title));
      if (scoreTitleMatch(cand, cards[0].title) >= 40) {
        best = cards[0];
        break;
      }
    }
    if (!best) return [];
    const detail = (await fetchAnimeIndoDetail(best.slug.replace(/^ai--/, ''), true)) as {
      episodeList?: Array<{episode: string; href: string}>;
    } | null;
    const epList = detail?.episodeList || [];
    if (epList.length === 0) return [];

    const matchedEp = isEnd
      ? epList[0]
      : epList.find((e) => extractEpisodeKey(e.episode, e.href) === epNumClean);
    if (!matchedEp) return [];

    const epSlug = extractSlugFromHref(matchedEp.href);
    if (epSlug.startsWith('ai--')) {
      const epData = (await fetchAnimeIndoEpisode(epSlug.slice(4), true)) as {
        servers?: ResolvedServer[];
      } | null;
      const servers = epData?.servers || [];
      if (servers.length > 0) setCached(cacheKey, servers, 15 * 60 * 1000);
      return servers;
    }
    return [];
  } catch {
    return [];
  }
}

async function fetchAnimeIndoEpisode(
  rawEpSlug: string,
  skipCrossFallback = false,
): Promise<Record<string, unknown> | null> {
  const cacheKey = `ai:ep:${rawEpSlug}`;
  const fresh = getCached<Record<string, unknown>>(cacheKey);
  if (fresh) return fresh;

  try {
    const html = await fetchText(
      `${ANIMEINDO_ORIGIN}/${safeEncodeSlug(rawEpSlug)}/`,
      ANIMEINDO_ORIGIN,
      10000,
    );

    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const title = h1Match ? decodeHtmlEntities(h1Match[1]) : rawEpSlug.replace(/-/g, ' ');
    const epNumMatch = title.match(/Episode\s+(\d+(?:\.\d+)?)/i) || rawEpSlug.match(/episode-0*(\d+)/i);
    const episodeNumber = epNumMatch ? epNumMatch[1] : '1';

    const seriesMatch = html.match(/href="\/anime\/([^/"]+)\/?"[^>]*>\s*Semua Episode/i) ||
      html.match(/href="\/anime\/([^/"]+)\/?"/i);
    const rawSeriesSlug = seriesMatch ? seriesMatch[1] : '';
    const seriesSlug = rawSeriesSlug ? `ai--${rawSeriesSlug}` : '';
    const seriesName = title
      .replace(/\s+Episode\s+\d+.*$/i, '')
      .replace(/\s+Subtitle Indonesia.*$/i, '')
      .trim();

    const prevMatch = html.match(/href="\/([^/"]+)\/?"[^>]*>\s*(?:Prev|Episode Sebelumnya)/i);
    const nextMatch = html.match(/href="\/([^/"]+)\/?"[^>]*>\s*(?:Next|Episode Selanjutnya)/i);

    const seenUrls = new Set<string>();
    const serverMatches = Array.from(html.matchAll(/data-video="([^"]+)"[^>]*>([^<]+)<\/a>/gi));
    const extractTasks: Array<Promise<ResolvedServer | null>> = [];

    for (let i = 0; i < serverMatches.length; i++) {
      const rawUrl = toAbsAnimeIndoUrl(decodeHtmlEntities(serverMatches[i][1]));
      const name = decodeHtmlEntities(serverMatches[i][2]) || `Server ${i + 1}`;
      if (!rawUrl || seenUrls.has(rawUrl)) continue;
      seenUrls.add(rawUrl);

      if (rawUrl.includes('xtwap.top/') || rawUrl.includes('.m3u8')) {
        extractTasks.push(extractXtwapServer(rawUrl, name, `ai-srv-${i}`));
        continue;
      }

      if (rawUrl.includes('blogger.com/video.g')) {
        extractTasks.push(
          extractBloggerMp4(rawUrl, `${name} (Direct MP4)`, `ai-srv-${i}-mp4`).then(
            (directMp4) =>
              directMp4 || {
                id: `ai-srv-${i}`,
                label: name,
                quality: 'HD',
                url: rawUrl,
                type: 'iframe',
              },
          ),
        );
        continue;
      }

      if (rawUrl.includes('gdplayer.to')) {
        continue;
      }

      if (rawUrl.includes('/yup.php?url=') || rawUrl.includes('yourupload.com')) {
        extractTasks.push(
          (async (): Promise<ResolvedServer | null> => {
            try {
              const inner = rawUrl.includes('/yup.php?url=')
                ? new URL(rawUrl).searchParams.get('url') || ''
                : rawUrl;
              if (!inner) return null;
              const check = await fetch(inner, {
                method: 'HEAD',
                headers: {'User-Agent': 'Mozilla/5.0'},
              }).catch(() => null);
              if (check && (check.status === 404 || check.status === 410)) {
                return null;
              }
              return {
                id: `ai-srv-${i}`,
                label: name,
                quality: 'HD',
                url: inner,
                type: 'iframe',
              };
            } catch {
              return null;
            }
          })(),
        );
        continue;
      }

      extractTasks.push(
        Promise.resolve({
          id: `ai-srv-${i}`,
          label: name,
          quality: 'HD',
          url: rawUrl,
          type: 'iframe',
        }),
      );
    }

    const servers: ResolvedServer[] = (await Promise.all(extractTasks)).filter(
      (s): s is ResolvedServer => s !== null,
    );

    if (servers.length === 0) {
      const iframeMatch = html.match(/<iframe[^>]+src="([^"]+)"/i);
      if (iframeMatch && iframeMatch[1] && !iframeMatch[1].includes('gdplayer.to')) {
        servers.push({
          id: 'ai-default',
          label: 'Server Utama',
          quality: 'HD',
          url: toAbsAnimeIndoUrl(iframeMatch[1]),
          type: 'iframe',
        });
      }
    }

    if (!skipCrossFallback) {
      const hasGdrive = servers.some(isGdriveServer);
      const hasPlayerwish = servers.some(isPlayerwishServer);
      const [shServers, shLiServers] = await Promise.all([
        !hasGdrive || servers.length === 0
          ? fetchSamehadakuServers(seriesName, episodeNumber)
          : Promise.resolve([] as ResolvedServer[]),
        !hasPlayerwish
          ? fetchSamehadakuLiServers(seriesName, episodeNumber)
          : Promise.resolve([] as ResolvedServer[]),
      ]);
      for (const s of [...shLiServers, ...shServers]) {
        if (seenUrls.has(s.url)) continue;
        seenUrls.add(s.url);
        servers.push(s);
      }
    }

    const finalServers = skipCrossFallback ? servers : prioritizeAndFilterServers(servers);
    if (finalServers.length === 0) return null;

    const payload = {
      title,
      episodeNumber,
      episodeSlug: `ai--${rawEpSlug}`,
      seriesName,
      seriesSlug,
      streamingUrl: finalServers[0]?.url || '',
      releasedOn: 'Sub Indo',
      hasPrevEpisode: Boolean(prevMatch),
      prevEpisodeSlug: prevMatch ? `ai--${prevMatch[1]}` : '',
      hasNextEpisode: Boolean(nextMatch),
      nextEpisodeSlug: nextMatch ? `ai--${nextMatch[1]}` : '',
      servers: finalServers,
      download: [],
    };
    setCached(cacheKey, payload, 15 * 60 * 1000);
    return payload;
  } catch {
    if (skipCrossFallback) return null;
    const guessEp = (rawEpSlug.match(/episode-0*(\d+)/i) || [])[1] || '1';
    const guessTitle = rawEpSlug
      .replace(/-episode-\d+.*$/i, '')
      .replace(/-/g, ' ')
      .trim();
    const [shServers, shLiServers] = await Promise.all([
      fetchSamehadakuServers(guessTitle, guessEp),
      fetchSamehadakuLiServers(guessTitle, guessEp),
    ]);
    const combined = prioritizeAndFilterServers([...shLiServers, ...shServers]);
    if (combined.length > 0) {
      return {
        title: `${guessTitle} Episode ${guessEp}`,
        episodeNumber: guessEp,
        episodeSlug: `ai--${rawEpSlug}`,
        seriesName: guessTitle,
        seriesSlug: `ai--${rawEpSlug.replace(/-episode-\d+.*$/i, '')}`,
        streamingUrl: combined[0].url,
        releasedOn: 'Sub Indo',
        hasPrevEpisode: false,
        prevEpisodeSlug: '',
        hasNextEpisode: false,
        nextEpisodeSlug: '',
        servers: combined,
        download: [],
      };
    }
    return null;
  }
}

async function searchAllSources(query: string): Promise<Array<Record<string, unknown>>> {
  const normalized = query.trim().toLowerCase();
  const candidates = new Set<string>([query.trim()]);
  for (const [alias, targets] of Object.entries(SEARCH_ALIASES)) {
    if (normalized.includes(alias)) {
      targets.forEach((t) => candidates.add(t));
    }
  }

  const results: Array<Record<string, unknown>> = [];
  const seenTitles = new Set<string>();

  const pushUnique = (item: Record<string, unknown>) => {
    const slugKey = String(item.slug || '');
    if (!slugKey || deadCatalogSlugs.has(slugKey)) return;
    const titleKey = canonicalTitleKey(String(item.title || ''));
    if (seenTitles.has(titleKey || slugKey)) return;
    seenTitles.add(titleKey || slugKey);
    results.push(item);
  };

  const oploverzHits: Array<Record<string, unknown>> = [];
  const samehadakuHits: Array<Record<string, unknown>> = [];
  const animeIndoHits: Array<Record<string, unknown>> = [];

  await Promise.allSettled([
    // 1. Wajik45 Oploverz search
    ...Array.from(candidates).map(async (term) => {
      try {
        const data = await fetchWajik<{animeList?: Array<Record<string, unknown>>}>(
          `/oploverz/search?q=${encodeURIComponent(term)}`,
          5 * 60 * 1000,
        );
        for (const item of data.animeList || []) {
          const slug = String(item.slug || extractSlugFromHref(String(item.href || '')));
          const poster = String(item.poster || '');
          if (slug && poster) posterIndex.set(slug, poster);
          oploverzHits.push({...item, slug});
        }
      } catch {
        // ignore
      }
    }),
    // 2. Samehadaku live search
    ...Array.from(candidates).slice(0, 1).map(async (term) => {
      try {
        const html = await fetchText(
          `${SAMEHADAKU_ORIGIN}/?s=${encodeURIComponent(term)}`,
          SAMEHADAKU_ORIGIN,
          8000,
        );
        const matches = Array.from(
          html.matchAll(/href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/anime\/([^"/]+)\/)"[^>]*title="([^"]+)"/gi),
        );
        for (const m of matches) {
          samehadakuHits.push({
            title: decodeHtmlEntities(m[3]),
            slug: `sh--${m[2]}`,
            href: m[1],
            poster: posterIndex.get(`sh--${m[2]}`) || '',
            type: 'Anime',
            status: 'Sub Indo',
          });
        }
      } catch {
        // ignore
      }
    }),
    // 3. AnimeIndo live search (covers 4,600+ series!)
    ...Array.from(candidates).slice(0, 2).map(async (term) => {
      try {
        const html = await fetchText(
          `${ANIMEINDO_ORIGIN}/search/${encodeURIComponent(term)}/`,
          ANIMEINDO_ORIGIN,
          9000,
        );
        for (const item of parseAnimeIndoTableCards(html)) {
          animeIndoHits.push(item as unknown as Record<string, unknown>);
        }
      } catch {
        // ignore
      }
    }),
  ]);

  // Push in strict source quality order: Oploverz -> Samehadaku -> AnimeIndo
  for (const item of [...oploverzHits, ...samehadakuHits, ...animeIndoHits]) {
    pushUnique(item);
  }

  // 3. Instant local match across unified 4,650+ catalog
  try {
    const catalog = await getUnifiedCatalog();
    const terms = Array.from(candidates).map((c) => c.toLowerCase());
    for (const a of catalog.all) {
      if (terms.some((t) => a.title.toLowerCase().includes(t))) {
        pushUnique({
          title: a.title,
          slug: a.slug,
          href: a.href,
          poster: a.poster || posterIndex.get(a.slug) || '',
          type: a.type || 'Anime',
          status: a.status || 'Sub Indo',
        });
      }
    }
  } catch {
    // ignore
  }

  const qCanon = canonicalTitleKey(query);
  const qNorm = query.trim().toLowerCase();
  results.sort((a, b) => {
    const score = (item: Record<string, unknown>) => {
      const t = String(item.title || '');
      const tLower = t.toLowerCase();
      const tCanon = canonicalTitleKey(t);
      const slug = String(item.slug || '');
      let s = 0;
      if (tCanon === qCanon || tLower === qNorm) s += 500;
      else if (tLower.startsWith(qNorm)) s += 250;
      else if (tLower.includes(qNorm)) s += 100;
      if (!slug.startsWith('ai--') && !slug.startsWith('sh--')) s += 40;
      else if (slug.startsWith('sh--')) s += 20;
      s -= Math.min(30, t.length / 4);
      return s;
    };
    return score(b) - score(a);
  });

  return results.slice(0, 60);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, sources: ['wajik45-oploverz', 'animeindo'], uptime: process.uptime()});
  });

  app.get('/api/anime/home', async (_req, res) => {
    try {
      const [homeData, catalog] = await Promise.all([
        fetchWajik<{
          popularToday?: {animeList?: Array<Record<string, unknown>>};
          latestRelease?: {animeList?: Array<Record<string, unknown>>};
        }>('/oploverz/home', 4 * 60 * 1000),
        getUnifiedCatalog().catch(() => ({sections: [], all: [], byTitle: new Map<string, string>()})),
      ]);

      const normalizeHomeItem = (item: Record<string, unknown>) => {
        const epHref = String(item.href || '');
        const episodeSlug = extractSlugFromHref(epHref);
        const seriesName = cleanSeriesName(String(item.seriesName || ''), String(item.title || ''));
        const slug = resolveSlug(seriesName, episodeSlug, catalog.byTitle);
        const poster = String(item.poster || '');
        if (slug && poster) posterIndex.set(slug, poster);
        return {
          ...item,
          seriesName,
          slug,
          episodeSlug,
        };
      };

      res.json({
        statusCode: 200,
        data: {
          popularToday: (homeData.popularToday?.animeList || []).map(normalizeHomeItem),
          latestRelease: (homeData.latestRelease?.animeList || []).map(normalizeHomeItem),
        },
      });
    } catch (err) {
      res.status(502).json({
        statusCode: 502,
        error: err instanceof Error ? err.message : 'Gagal memuat beranda Wajik45 API',
      });
    }
  });

  app.get('/api/anime/schedule', async (_req, res) => {
    const cacheKey = 'unified:schedule';
    const fresh = getCached<Array<{day: string; animeList: Array<Record<string, unknown>>}>>(cacheKey);
    if (fresh) {
      return res.json({statusCode: 200, data: fresh});
    }

    const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const byDay = new Map<string, Array<Record<string, unknown>>>();
    const seenCanonByDay = new Map<string, Set<string>>();
    for (const d of DAY_ORDER) {
      byDay.set(d, []);
      seenCanonByDay.set(d, new Set());
    }

    try {
      const [opRes, shHtmlRes, catalogRes] = await Promise.allSettled([
        fetchWajik<{
          scheduleList?: Array<{day: string; animeList: Array<Record<string, unknown>>}>;
        }>('/oploverz/schedule', 10 * 60 * 1000),
        fetchText(`${SAMEHADAKU_ORIGIN}/jadwal-rilis/`, SAMEHADAKU_ORIGIN, 10000),
        getUnifiedCatalog(),
      ]);

      const catalogByCanon = new Map<string, CatalogItem>();
      if (catalogRes.status === 'fulfilled') {
        for (const item of catalogRes.value.all) {
          const canon = canonicalTitleKey(item.title);
          if (canon && !catalogByCanon.has(canon)) {
            catalogByCanon.set(canon, item);
          }
        }
      }

      if (opRes.status === 'fulfilled') {
        for (const dayGroup of opRes.value.scheduleList || []) {
          const day = DAY_ORDER.find((d) => d.toLowerCase() === dayGroup.day.toLowerCase());
          if (!day) continue;
          const list = byDay.get(day)!;
          const seenCanon = seenCanonByDay.get(day)!;
          for (const item of dayGroup.animeList || []) {
            const slug = String(item.slug || extractSlugFromHref(String(item.href || '')));
            const title = String(item.title || '');
            const poster = String(item.poster || '');
            if (!slug || deadCatalogSlugs.has(slug)) continue;
            if (slug && poster) posterIndex.set(slug, poster);
            const canon = canonicalTitleKey(title);
            if (canon) seenCanon.add(canon);
            list.push({...item, slug});
          }
        }
      }

      if (shHtmlRes.status === 'fulfilled' && shHtmlRes.value) {
        const html = shHtmlRes.value;
        for (let i = 0; i < DAY_ORDER.length; i++) {
          const day = DAY_ORDER[i];
          const dayLower = day.toLowerCase();
          const startRe = new RegExp(`x-show="activeDay === '${dayLower}'"`, 'i');
          const m = startRe.exec(html);
          if (!m) continue;
          const startIdx = m.index;
          const nextIdx =
            i + 1 < DAY_ORDER.length
              ? html.search(
                  new RegExp(`x-show="activeDay === '${DAY_ORDER[i + 1].toLowerCase()}'"`, 'i'),
                )
              : html.indexOf('</main>', startIdx);
          const chunk = html.slice(startIdx, nextIdx > startIdx ? nextIdx : startIdx + 35000);
          const posts = Array.from(
            chunk.matchAll(
              /<a href="(https?:\/\/[^"]*samehadaku\.[^/"]+\/anime\/([^"/]+)\/?)" title="([^"]+)"[\s\S]*?<img src="([^"]+)"[\s\S]*?<div class="type [^"]*">([^<]+)<\/div>/gi,
            ),
          );

          const list = byDay.get(day)!;
          const seenCanon = seenCanonByDay.get(day)!;
          for (const p of posts) {
            const rawSlug = p[2].trim();
            const title = decodeHtmlEntities(p[3]).trim();
            const poster = p[4].trim();
            const typeLabel = decodeHtmlEntities(p[5]).trim() || 'TV';
            if (!rawSlug || !title) continue;
            const canon = canonicalTitleKey(title);
            if (canon && seenCanon.has(canon)) continue;
            if (canon) seenCanon.add(canon);

            const matchedCatalog = canon ? catalogByCanon.get(canon) : undefined;
            const slug = matchedCatalog?.slug || `sh--${rawSlug}`;
            if (deadCatalogSlugs.has(slug)) continue;
            if (poster) posterIndex.set(slug, poster);

            list.push({
              title,
              slug,
              href: `${SAMEHADAKU_ORIGIN}/anime/${rawSlug}/`,
              poster: matchedCatalog?.poster || poster,
              type: typeLabel,
              status: 'Ongoing',
              episode: '',
            });
          }
        }
      }

      const scheduleList = DAY_ORDER.map((day) => ({
        day,
        animeList: byDay.get(day) || [],
      })).filter((g) => g.animeList.length > 0);

      if (scheduleList.length > 0) {
        setCached(cacheKey, scheduleList, 10 * 60 * 1000);
        return res.json({statusCode: 200, data: scheduleList});
      }

      res.status(502).json({
        statusCode: 502,
        error: 'Gagal memuat jadwal rilis',
      });
    } catch (err) {
      res.status(502).json({
        statusCode: 502,
        error: err instanceof Error ? err.message : 'Gagal memuat jadwal rilis',
      });
    }
  });

  app.get('/api/anime/catalog', async (req, res) => {
    try {
      await Promise.allSettled([
        fetchWajik('/oploverz/home', 4 * 60 * 1000),
        fetchWajik('/oploverz/schedule', 10 * 60 * 1000),
      ]);

      const catalog = await getUnifiedCatalog();
      const q = String(req.query.q || '').trim().toLowerCase();
      const letter = String(req.query.letter || '').trim().toUpperCase();

      if (q) {
        const filtered = catalog.all.filter((a) => a.title.toLowerCase().includes(q));
        return res.json({statusCode: 200, total: catalog.all.length, items: filtered});
      }
      if (letter) {
        const section = catalog.sections.find((s) => s.letter.toUpperCase() === letter);
        return res.json({
          statusCode: 200,
          total: catalog.all.length,
          items: section?.animeList || [],
        });
      }

      res.json({
        statusCode: 200,
        total: catalog.all.length,
        letters: catalog.sections.map((s) => s.letter),
        sections: catalog.sections,
      });
    } catch (err) {
      res.status(502).json({
        statusCode: 502,
        error: err instanceof Error ? err.message : 'Gagal memuat katalog anime',
      });
    }
  });

  app.get('/api/anime/search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({statusCode: 200, data: []});
    try {
      const list = await searchAllSources(q);
      res.json({statusCode: 200, data: list});
    } catch (err) {
      res.status(502).json({
        statusCode: 502,
        error: err instanceof Error ? err.message : 'Pencarian gagal',
      });
    }
  });

  app.get('/api/anime/genre/:genre', async (req, res) => {
    const genreName = String(req.params.genre || '').trim();
    const genreSlug = genreName.toLowerCase().replace(/\s+/g, '-');
    try {
      const [oploverzItems, aiItems] = await Promise.all([
        scrapeOploverzGenre(genreSlug),
        scrapeAnimeIndoGenre(genreSlug),
      ]);

      const combined: Array<CatalogItem | Record<string, unknown>> = [];
      const seenTitles = new Set<string>();
      for (const item of [...oploverzItems, ...aiItems]) {
        const key = String(item.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
        if (!key || seenTitles.has(key)) continue;
        seenTitles.add(key);
        combined.push(item);
      }

      res.json({statusCode: 200, genre: genreName, data: combined});
    } catch (err) {
      res.status(502).json({
        statusCode: 502,
        error: err instanceof Error ? err.message : 'Gagal memuat genre',
      });
    }
  });

  app.get('/api/anime/detail/:slug', async (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug) return res.status(400).json({statusCode: 400, error: 'Slug diperlukan'});

    if (slug.startsWith('ai--')) {
      const aiDetails = await fetchAnimeIndoDetail(slug.slice(4));
      if (aiDetails) {
        return res.json({statusCode: 200, slug, data: aiDetails});
      }
      return res.status(404).json({statusCode: 404, error: 'Detail anime tidak ditemukan'});
    }

    if (slug.startsWith('sh--')) {
      const shDetails = await fetchSamehadakuDetail(slug.slice(4));
      if (shDetails) {
        const title = String(shDetails.title || '');
        const baseEps = (shDetails.episodeList as DetailEpisodeItem[]) || [];
        const cross = await fetchCrossSourceEpisodes(title, baseEps.length === 0);
        const merged = mergeEpisodesDescending(baseEps, cross.oploverzEps, cross.animeIndoEps);
        if (merged.length === 0) {
          markSlugDead(slug);
          return res.status(404).json({statusCode: 404, error: 'Anime belum memiliki episode yang dapat diputar'});
        }
        shDetails.episodeList = merged;
        return res.json({statusCode: 200, slug, data: shDetails});
      }
      return res.status(404).json({statusCode: 404, error: 'Detail anime tidak ditemukan'});
    }

    const tryWajikDetail = async (targetSlug: string) => {
      const data = await fetchWajik<{details?: Record<string, unknown>}>(
        `/oploverz/anime/${encodeURIComponent(targetSlug)}`,
        15 * 60 * 1000,
      );
      const details = {...(data.details || {})};
      if (details.poster) posterIndex.set(targetSlug, String(details.poster));
      const baseEps = Array.isArray(details.episodeList)
        ? (details.episodeList as DetailEpisodeItem[])
        : [];
      const title = String(details.title || '');
      if (title && baseEps.length < 150) {
        const cross = await fetchCrossSourceEpisodes(title, baseEps.length === 0);
        details.episodeList = mergeEpisodesDescending(
          baseEps,
          cross.samehadakuEps,
          cross.animeIndoEps,
        );
      }
      const finalEps = (details.episodeList as DetailEpisodeItem[]) || [];
      if (finalEps.length === 0) {
        markSlugDead(targetSlug);
        throw new Error('NO_EPISODES');
      }
      return {slug: targetSlug, details};
    };

    try {
      const hit = await tryWajikDetail(slug);
      return res.json({statusCode: 200, slug: hit.slug, data: hit.details});
    } catch {
      const shDirect = await fetchSamehadakuDetail(slug);
      if (shDirect && Array.isArray(shDirect.episodeList) && shDirect.episodeList.length > 0) {
        return res.json({statusCode: 200, slug: `sh--${slug}`, data: shDirect});
      }
      const aiDirect = await fetchAnimeIndoDetail(slug);
      if (aiDirect) {
        return res.json({statusCode: 200, slug: `ai--${slug}`, data: aiDirect});
      }

      const words = slug.replace(/-/g, ' ');
      const searchResults = await searchAllSources(words);
      for (const candidate of searchResults.slice(0, 4)) {
        const candSlug = String(candidate.slug || '');
        if (!candSlug || candSlug === slug) continue;
        if (candSlug.startsWith('ai--')) {
          const aiHit = await fetchAnimeIndoDetail(candSlug.slice(4));
          if (aiHit) return res.json({statusCode: 200, slug: candSlug, data: aiHit});
        } else if (candSlug.startsWith('sh--')) {
          const shHit = await fetchSamehadakuDetail(candSlug.slice(4));
          if (shHit && Array.isArray(shHit.episodeList) && shHit.episodeList.length > 0) {
            return res.json({statusCode: 200, slug: candSlug, data: shHit});
          }
        } else {
          try {
            const hit = await tryWajikDetail(candSlug);
            return res.json({statusCode: 200, slug: hit.slug, data: hit.details});
          } catch {
            // next candidate
          }
        }
      }
      return res.status(404).json({statusCode: 404, error: 'Detail anime tidak ditemukan'});
    }
  });

  app.get('/api/anime/episode/:slug', async (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!slug) return res.status(400).json({statusCode: 400, error: 'Episode slug diperlukan'});

    if (slug.startsWith('ai--')) {
      const aiEp = await fetchAnimeIndoEpisode(slug.slice(4));
      if (aiEp) {
        return res.json({statusCode: 200, data: aiEp});
      }
      return res.status(404).json({statusCode: 404, error: 'Episode tidak ditemukan'});
    }

    if (slug.startsWith('sh--')) {
      const shEp = await fetchSamehadakuEpisodeBySlug(slug.slice(4));
      if (shEp) {
        return res.json({statusCode: 200, data: shEp});
      }
      return res.status(404).json({statusCode: 404, error: 'Episode tidak ditemukan'});
    }

    try {
      const data = await fetchWajik<{details?: Record<string, unknown>}>(
        `/oploverz/episode/${encodeURIComponent(slug)}`,
        15 * 60 * 1000,
      );
      const details = data.details || {};
      const downloadGroups = Array.isArray(details.download)
        ? (details.download as Array<{
            title: string;
            qualityList?: Array<{title: string; urlList?: Array<{title: string; url: string}>}>;
          }>)
        : [];

      const servers: ResolvedServer[] = [];
      const seenUrls = new Set<string>();

      for (const formatGroup of downloadGroups) {
        for (const qGroup of formatGroup.qualityList || []) {
          for (const link of qGroup.urlList || []) {
            const upTitle = link.title?.toUpperCase() || '';
            if (upTitle.includes('FILEDON') && link.url?.includes('filedon.co/view/')) {
              const embedUrl = link.url.replace('filedon.co/view/', 'filedon.co/embed/');
              if (!seenUrls.has(embedUrl)) {
                seenUrls.add(embedUrl);
                servers.push({
                  id: `filedon-${qGroup.title}-${formatGroup.title}`.toLowerCase(),
                  label: `Filedon ${qGroup.title} (${formatGroup.title.toUpperCase()})`,
                  quality: qGroup.title,
                  url: embedUrl,
                  type: 'iframe',
                });
              }
            } else if (upTitle.includes('MEGA') && /mega\.nz\/file\//i.test(link.url || '')) {
              const embedUrl = link.url.replace('mega.nz/file/', 'mega.nz/embed/');
              if (!seenUrls.has(embedUrl)) {
                seenUrls.add(embedUrl);
                servers.push({
                  id: `mega-${qGroup.title}-${formatGroup.title}`.toLowerCase(),
                  label: `Mega ${qGroup.title} (${formatGroup.title.toUpperCase()})`,
                  quality: qGroup.title,
                  url: embedUrl,
                  type: 'iframe',
                });
              }
            }
          }
        }
      }

      const seriesTitle = String(details.seriesName || cleanSeriesName('', String(details.title || '')));
      const epNum = String(details.episodeNumber || (slug.match(/episode-0*(\d+)/i) || [])[1] || 'end');
      const [opDirectServers, shServers, shLiServers, aiServers] = await Promise.all([
        fetchOploverzDirectServers(slug),
        fetchSamehadakuServers(seriesTitle, epNum),
        fetchSamehadakuLiServers(seriesTitle, epNum),
        fetchAnimeIndoServersByTitle(seriesTitle, epNum),
      ]);

      for (const srv of [...aiServers, ...opDirectServers, ...shServers, ...shLiServers]) {
        if (!seenUrls.has(srv.url)) {
          seenUrls.add(srv.url);
          servers.push(srv);
        }
      }

      const primaryStream = String(details.streamingUrl || '');
      if (servers.length === 0 && primaryStream && !seenUrls.has(primaryStream)) {
        seenUrls.add(primaryStream);
        servers.push({
          id: 'upbolt-primary',
          label: 'Upbolt (Buka Tab Baru)',
          quality: 'HD',
          url: primaryStream,
          type: 'iframe',
        });
      }

      const finalServers = prioritizeAndFilterServers(servers);
      const prevHref = (details.prevEpisode as {href?: string} | null)?.href;
      const nextHref = (details.nextEpisode as {href?: string} | null)?.href;

      res.json({
        statusCode: 200,
        data: {
          ...details,
          episodeSlug: slug,
          streamingUrl: finalServers[0]?.url || primaryStream,
          prevEpisodeSlug: extractSlugFromHref(prevHref),
          nextEpisodeSlug: extractSlugFromHref(nextHref),
          servers: finalServers,
        },
      });
    } catch {
      const shEp = await fetchSamehadakuEpisodeBySlug(slug);
      if (shEp) {
        return res.json({statusCode: 200, data: shEp});
      }
      const aiEp = await fetchAnimeIndoEpisode(slug);
      if (aiEp) {
        return res.json({statusCode: 200, data: aiEp});
      }

      // Slug guessed (e.g. oshi-no-ko-season-2-episode-13-subtitle-indonesia when real slug is -s2-...-end)
      const guessEp = (slug.match(/episode-0*(\d+)/i) || [])[1] || '1';
      const guessTitle = slug
        .replace(/-episode-\d+.*$/i, '')
        .replace(/-subtitle-indonesia.*$/i, '')
        .replace(/-/g, ' ')
        .trim();
      const [shServers, shLiServers, aiServers] = await Promise.all([
        fetchSamehadakuServers(guessTitle, guessEp),
        fetchSamehadakuLiServers(guessTitle, guessEp),
        fetchAnimeIndoServersByTitle(guessTitle, guessEp),
      ]);
      const combined = prioritizeAndFilterServers([...aiServers, ...shLiServers, ...shServers]);
      if (combined.length > 0) {
        return res.json({
          statusCode: 200,
          data: {
            title: `${guessTitle} Episode ${guessEp}`,
            episodeNumber: guessEp,
            episodeSlug: slug,
            seriesName: guessTitle,
            seriesSlug: slug.replace(/-episode-\d+.*$/i, ''),
            streamingUrl: combined[0].url,
            releasedOn: 'Sub Indo',
            hasPrevEpisode: false,
            prevEpisodeSlug: '',
            hasNextEpisode: false,
            nextEpisodeSlug: '',
            servers: combined,
            download: [],
          },
        });
      }

      res.status(502).json({
        statusCode: 502,
        error: 'Gagal memuat video episode',
      });
    }
  });

  app.get('/api/img', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
      return res.status(400).end();
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const referer = rawUrl.includes('anime-indo') ? `${ANIMEINDO_ORIGIN}/` : `${OPLOVERZ_ORIGIN}/`;
      const upstream = await fetch(rawUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
          Referer: referer,
        },
      });
      clearTimeout(timer);
      if (!upstream.ok) return res.status(upstream.status).end();
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  app.get('/api/video', async (req, res) => {
    const queryUrl = String(req.query.url || '');
    const ref = String(req.query.ref || '');
    const rawSource = String(req.query.raw || '');
    if (!queryUrl.startsWith('http://') && !queryUrl.startsWith('https://')) {
      return res.status(400).end();
    }

    const controller = new AbortController();
    const connectTimer = setTimeout(() => controller.abort(), 10000);
    res.on('close', () => {
      clearTimeout(connectTimer);
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    const buildHeaders = (targetUrl: string): Record<string, string> => {
      const reqHeaders: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
      };
      const isGoogleVideo = targetUrl.includes('googlevideo.com');
      if (ref && !isGoogleVideo) {
        reqHeaders.Referer = ref;
      }

      const rawRange = req.headers.range ? String(req.headers.range) : '';
      if (rawRange) {
        const rangeMatch = isGoogleVideo ? rawRange.match(/^bytes=(\d+)-(\d*)$/i) : null;
        if (rangeMatch) {
          const start = Number(rangeMatch[1]);
          const requestedEnd = rangeMatch[2] ? Number(rangeMatch[2]) : null;
          const chunkMax = 1536 * 1024 - 1;
          const cappedEnd =
            requestedEnd !== null ? Math.min(requestedEnd, start + chunkMax) : start + chunkMax;
          reqHeaders.Range = `bytes=${start}-${cappedEnd}`;
        } else {
          reqHeaders.Range = rawRange;
        }
      }
      return reqHeaders;
    };

    const refreshFromRaw = async (): Promise<string | null> => {
      if (!rawSource.startsWith('http')) return null;
      let resolved: ResolvedServer | null = null;
      if (rawSource.includes('blogger.com/video.g')) {
        resolved = await extractBloggerMp4(rawSource, 'B-TUBE (Direct MP4)', 'refresh');
      } else if (rawSource.includes('xtwap.top')) {
        resolved = await extractXtwapServer(rawSource, 'B-TUBE', 'refresh');
      }
      if (!resolved?.url) return null;
      try {
        const parsed = new URL(resolved.url, 'http://localhost');
        const nextUrl = parsed.searchParams.get('url');
        if (nextUrl) {
          setCached(`video:refresh:${rawSource}`, nextUrl, 2 * 60 * 60 * 1000);
          return nextUrl;
        }
      } catch {
        // ignore
      }
      return null;
    };

    try {
      let targetUrl =
        (rawSource ? getCached<string>(`video:refresh:${rawSource}`) : null) || queryUrl;

      let upstream = await fetch(targetUrl, {
        signal: controller.signal,
        headers: buildHeaders(targetUrl),
      }).catch(() => null);

      if ((!upstream || (!upstream.ok && upstream.status !== 206)) && rawSource) {
        const healedUrl = await refreshFromRaw();
        if (healedUrl && healedUrl !== targetUrl) {
          targetUrl = healedUrl;
          upstream = await fetch(targetUrl, {
            signal: controller.signal,
            headers: buildHeaders(targetUrl),
          }).catch(() => null);
        }
      }

      clearTimeout(connectTimer);

      if (!upstream) {
        return res.status(504).end();
      }

      if (!upstream.ok && upstream.status !== 206) {
        return res.status(upstream.status).end();
      }

      res.status(upstream.status);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'video/mp4');
      res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
      const len = upstream.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);
      const cr = upstream.headers.get('content-range');
      if (cr) res.setHeader('Content-Range', cr);

      if (!upstream.body) {
        return res.end();
      }

      const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeReadableStream);
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      nodeStream.pipe(res);
    } catch {
      clearTimeout(connectTimer);
      if (!res.headersSent) res.status(504).end();
    }
  });

  app.get('/api/hls', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    const ref = String(req.query.ref || 'https://play.xtwap.top/');
    if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
      return res.status(400).end();
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const upstream = await fetch(rawUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
          Referer: ref,
          Origin: ref.replace(/\/$/, ''),
        },
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        return res.status(upstream.status).end();
      }

      const contentType = upstream.headers.get('content-type') || '';
      const maybePlaylist =
        rawUrl.includes('.m3u8') ||
        contentType.includes('mpegurl') ||
        contentType.includes('x-mpegurl') ||
        contentType.includes('text/plain');

      res.setHeader('Access-Control-Allow-Origin', '*');

      if (maybePlaylist) {
        const text = await upstream.text();
        if (text.trimStart().startsWith('#EXTM3U')) {
          const rewritten = text
            .split(/\r?\n/)
            .map((line) => {
              const trimmed = line.trim();
              if (!trimmed) return line;
              if (trimmed.startsWith('#')) {
                return trimmed.replace(/URI="([^"]+)"/gi, (_m, uri: string) => {
                  const abs = new URL(uri, rawUrl).toString();
                  return `URI="/api/hls?url=${encodeURIComponent(abs)}&ref=${encodeURIComponent(ref)}"`;
                });
              }
              const abs = new URL(trimmed, rawUrl).toString();
              return `/api/hls?url=${encodeURIComponent(abs)}&ref=${encodeURIComponent(ref)}`;
            })
            .join('\n');

          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
          res.setHeader('Cache-Control', 'no-cache');
          return res.send(rewritten);
        }
        return res.send(text);
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType || 'video/mp2t');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(buf);
    } catch {
      return res.status(502).end();
    }
  });

  const KURASTREAM_PUBLIC_URL = 'https://wajikanime-stream.ai.studio';
  const KURASTREAM_PWABUILDER_URL = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(KURASTREAM_PUBLIC_URL)}`;

  app.get('/api/download-launcher', (_req, res) => {
    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KuraStream — Launcher Aplikasi</title>
  <meta name="theme-color" content="#07070B" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: radial-gradient(circle at top left, rgba(249,115,22,.22), transparent 45%),
                  radial-gradient(circle at bottom right, rgba(56,189,248,.16), transparent 45%),
                  #07070B;
      color: #F4F4F6;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.18);
      border-radius: 28px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 24px 60px rgba(0,0,0,0.65);
      backdrop-filter: blur(24px);
    }
    .logo {
      width: 68px;
      height: 68px;
      margin: 0 auto 14px;
      border-radius: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      font-weight: 800;
      color: #fff;
      background: linear-gradient(135deg, #FB923C, #EA580C);
      box-shadow: 0 12px 28px rgba(249,115,22,0.45);
    }
    h1 { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
    p { margin-top: 8px; font-size: 13px; line-height: 1.55; color: #D4D4D8; }
    .btn {
      display: block;
      width: 100%;
      margin-top: 14px;
      padding: 13px 18px;
      border-radius: 999px;
      text-decoration: none;
      font-size: 14px;
      font-weight: 700;
      transition: transform 0.12s ease;
    }
    .btn:active { transform: scale(0.98); }
    .btn-primary {
      background: linear-gradient(135deg, #FB923C, #EA580C);
      color: #fff;
      box-shadow: 0 10px 24px rgba(249,115,22,0.4);
    }
    .btn-secondary {
      background: rgba(56,189,248,0.16);
      border: 1px solid rgba(56,189,248,0.4);
      color: #BAE6FD;
    }
    .note {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid rgba(255,255,255,0.1);
      font-size: 12px;
      color: #A1A1AA;
      line-height: 1.55;
      text-align: left;
    }
    .note strong { color: #fff; }
  </style>
</head>
<body>
  <main class="card">
    <div class="logo">K</div>
    <h1>KuraStream</h1>
    <p>File peluncur cepat untuk membuka aplikasi streaming anime KuraStream di HP atau komputer.</p>
    <a class="btn btn-primary" href="${KURASTREAM_PUBLIC_URL}">Buka KuraStream Sekarang</a>
    <a class="btn btn-secondary" href="${KURASTREAM_PWABUILDER_URL}" target="_blank" rel="noopener noreferrer">Buat File .APK di PWABuilder</a>
    <div class="note">
      <strong>Cara pasang seperti aplikasi di HP Android:</strong><br/>
      1. Buka KuraStream lewat tombol di atas di Chrome.<br/>
      2. Ketuk menu <strong>&#8942;</strong> di pojok kanan atas.<br/>
      3. Pilih <strong>Instal aplikasi / Tambahkan ke layar utama</strong>.
    </div>
  </main>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="KuraStream.html"');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(html);
  });

  // =========================================================================
  // MANGA / MANHWA / MANHUA API (Komiku Sub Indo + MangaDex ID/EN fallback)
  // =========================================================================
  const KOMIKU_ORIGIN = 'https://komiku.org';
  const KOMIKU_API_ORIGIN = 'https://api.komiku.org';
  const MANGADEX_API = 'https://api.mangadex.org';
  const MANGA_ALLOWED_IMAGE_HOSTS = new Set([
    'komiku.org',
    'api.komiku.org',
    'komiku.id',
    'komiku.to',
    'thumbnail.komiku.to',
    'thumbnail.komiku.id',
    'img.mangaku.top',
    'mangaku.top',
    'uploads.mangadex.org',
    'cmdxd98sb0x3yprd.mangadex.network',
  ]);

  function isAllowedMangaImageUrl(raw: string): URL | null {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      const host = parsed.hostname.toLowerCase();
      if (
        MANGA_ALLOWED_IMAGE_HOSTS.has(host) ||
        host.endsWith('.komiku.to') ||
        host.endsWith('.komiku.id') ||
        host.endsWith('.komiku.org') ||
        host.endsWith('.mangaku.top') ||
        host.endsWith('.mangadex.org') ||
        host.endsWith('.mangadex.network')
      ) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  function decodeHtmlEntities(input: string): string {
    return input
      .replace(/&#038;/g, '&')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#039;|&apos;|&#8217;/g, "'")
      .replace(/&#8216;/g, "'")
      .replace(/&#8220;|&#8221;/g, '"')
      .replace(/&#8211;|&#8212;/g, '-')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripHtmlTags(input: string): string {
    return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '));
  }

  function toProxyImg(rawUrl: string): string {
    const clean = decodeHtmlEntities(rawUrl);
    if (!clean) return '';
    const abs = clean.startsWith('//')
      ? `https:${clean}`
      : clean.startsWith('/')
        ? `${KOMIKU_ORIGIN}${clean}`
        : clean;
    if (!isAllowedMangaImageUrl(abs)) return abs;
    return `/api/manga/image?url=${encodeURIComponent(abs)}`;
  }

  function extractSlugFromKomikuUrl(href: string): string {
    const cleaned = href.replace(/^https?:\/\/[^/]+/i, '').replace(/\/+$/, '');
    const parts = cleaned.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  }

  interface MangaListItemDto {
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

  function parseKomikuCards(html: string): MangaListItemDto[] {
    const items: MangaListItemDto[] = [];
    const seen = new Set<string>();
    const blocks = html.split(/<div class="bge">/i).slice(1);

    for (const block of blocks) {
      const hrefMatch = block.match(/<div class="bgei">[\s\S]*?<a[^>]*href="([^"]+)"/i);
      const imgMatch = block.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
      const titleMatch = block.match(/<h3>([\s\S]*?)<\/h3>/i);
      if (!hrefMatch || !titleMatch) continue;

      const slug = extractSlugFromKomikuUrl(hrefMatch[1]);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);

      const typeMatch = block.match(/<div class="tpe1_inf">[\s\S]*?<b>([\s\S]*?)<\/b>([\s\S]*?)<\/div>/i);
      const metaMatch = block.match(/<span class="judul2">([\s\S]*?)<\/span>/i);
      const descMatch = block.match(/<p>([\s\S]*?)<\/p>/i);
      const upMatch = block.match(/<span class="up">([\s\S]*?)<\/span>/i);
      const newChapterMatch = block.match(
        /<div class="new1"[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/i,
      );
      const chLinks = [
        ...block.matchAll(/<div class="new1">[\s\S]*?<a[^>]*href="([^"]+)"[^>]*title="([^"]*)"/gi),
      ];
      const latestLink = chLinks.length > 0 ? chLinks[chLinks.length - 1] : null;
      const latestChapterHref = latestLink?.[1] || newChapterMatch?.[1] || '';
      const latestChapterSlug = latestChapterHref
        ? extractSlugFromKomikuUrl(latestChapterHref)
        : undefined;
      const latestLabelMatch = latestChapterSlug?.match(/chapter-([\d.-]+)/i);
      const latestChapter = latestLabelMatch
        ? `Ch. ${latestLabelMatch[1].replace(/-/g, '.')}`
        : upMatch
          ? stripHtmlTags(upMatch[1])
          : undefined;

      const rawMeta = metaMatch ? stripHtmlTags(metaMatch[1]) : '';
      const isColored = /berwarna/i.test(rawMeta);
      const updatedPart = rawMeta
        .split('|')
        .map((s) => s.trim())
        .find((s) => /lalu|hari|jam|menit|detik|baru/i.test(s));

      const rawCover = imgMatch ? decodeHtmlEntities(imgMatch[1]) : '';
      // Prefer slightly higher crisp cover without tiny horizontal resize when possible
      const highCover = rawCover.replace(/\?resize=\d+,\d+/i, '?w=480');

      items.push({
        slug,
        title: stripHtmlTags(titleMatch[1]),
        cover: toProxyImg(highCover),
        type: typeMatch ? stripHtmlTags(typeMatch[1]) : 'Manga',
        genre: typeMatch ? stripHtmlTags(typeMatch[2]) : undefined,
        latestChapter,
        latestChapterSlug,
        updatedAt: updatedPart || undefined,
        synopsis: descMatch ? stripHtmlTags(descMatch[1]).slice(0, 180) : undefined,
        source: 'komiku',
        isColored,
      });
    }

    return items;
  }

  async function fetchKomikuText(url: string, timeoutMs = 9000): Promise<string> {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
        Referer: `${KOMIKU_ORIGIN}/`,
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Komiku HTTP ${res.status}`);
    return res.text();
  }

  async function searchMangaDex(query: string, limit = 14): Promise<MangaListItemDto[]> {
    try {
      const url = `${MANGADEX_API}/manga?title=${encodeURIComponent(query)}&limit=${limit}&includes[]=cover_art&order[followedCount]=desc&contentRating[]=safe&contentRating[]=suggestive`;
      const res = await fetch(url, {
        headers: {'User-Agent': 'KuraStream/1.0'},
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        data?: Array<{
          id: string;
          attributes?: {
            title?: Record<string, string>;
            description?: Record<string, string>;
            originalLanguage?: string;
            lastChapter?: string | null;
            tags?: Array<{attributes?: {name?: Record<string, string>}}>;
          };
          relationships?: Array<{type: string; attributes?: {fileName?: string}}>;
        }>;
      };
      const out: MangaListItemDto[] = [];
      for (const m of json.data || []) {
        const titles = m.attributes?.title || {};
        const title =
          titles.en || titles['ja-ro'] || titles['ko-ro'] || titles['zh-ro'] || Object.values(titles)[0] || '';
        if (!title) continue;
        const coverRel = m.relationships?.find((r) => r.type === 'cover_art');
        const fileName = coverRel?.attributes?.fileName;
        const coverUrl = fileName
          ? toProxyImg(`https://uploads.mangadex.org/covers/${m.id}/${fileName}.512.jpg`)
          : '';
        const lang = m.attributes?.originalLanguage;
        const type = lang === 'ko' ? 'Manhwa' : lang === 'zh' || lang === 'zh-hk' ? 'Manhua' : 'Manga';
        const descMap = m.attributes?.description || {};
        const desc = descMap.id || descMap.en || Object.values(descMap)[0] || '';
        const genre = m.attributes?.tags?.[0]?.attributes?.name?.en;
        out.push({
          slug: `md:${m.id}`,
          title,
          cover: coverUrl,
          type,
          genre,
          latestChapter: m.attributes?.lastChapter ? `Ch. ${m.attributes.lastChapter}` : undefined,
          synopsis: desc ? desc.replace(/\s+/g, ' ').slice(0, 180) : undefined,
          source: 'mangadex',
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  app.get('/api/manga/image', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const parsed = isAllowedMangaImageUrl(rawUrl);
    if (!parsed) {
      res.status(400).send('URL gambar tidak diizinkan');
      return;
    }
    try {
      const isMd =
        parsed.hostname.includes('mangadex.org') || parsed.hostname.includes('mangadex.network');
      const imgRes = await fetch(parsed.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
          ...(isMd ? {} : {Referer: `${KOMIKU_ORIGIN}/`}),
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!imgRes.ok) {
        res.status(imgRes.status).end();
        return;
      }
      const contentType = imgRes.headers.get('content-type') || 'image/webp';
      if (!contentType.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.status(200).send(buf);
    } catch {
      res.status(502).end();
    }
  });

  app.get('/api/manga/home', async (_req, res) => {
    const cacheKey = 'manga:home';
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json({data: cached});
      return;
    }
    try {
      const [hotHtml, latestHtml, recHtml, manhwaHtml, manhuaHtml] = await Promise.all([
        fetchKomikuText(`${KOMIKU_API_ORIGIN}/other/hot/page/1/`).catch(() => ''),
        fetchKomikuText(`${KOMIKU_API_ORIGIN}/manga/page/1/?orderby=modified`).catch(() => ''),
        fetchKomikuText(`${KOMIKU_API_ORIGIN}/other/rekomendasi/page/1/`).catch(() => ''),
        fetchKomikuText(`${KOMIKU_API_ORIGIN}/manga/page/1/?orderby=meta_value_num&tipe=manhwa`).catch(
          () => '',
        ),
        fetchKomikuText(`${KOMIKU_API_ORIGIN}/manga/page/1/?orderby=meta_value_num&tipe=manhua`).catch(
          () => '',
        ),
      ]);
      const data = {
        hot: parseKomikuCards(hotHtml),
        latest: parseKomikuCards(latestHtml),
        recommended: parseKomikuCards(recHtml),
        popularManhwa: parseKomikuCards(manhwaHtml),
        popularManhua: parseKomikuCards(manhuaHtml),
      };
      if (data.hot.length > 0 || data.latest.length > 0) {
        setCached(cacheKey, data, 5 * 60 * 1000);
      }
      res.json({data});
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memuat beranda manga',
      });
    }
  });

  app.get('/api/manga/list', async (req, res) => {
    const rawType = String(req.query.type || 'all').toLowerCase();
    const rawSort = String(req.query.sort || 'popular').toLowerCase();
    const page = Math.max(1, Math.min(200, Number(req.query.page || 1) || 1));
    const typeParam =
      rawType === 'manga' || rawType === 'manhwa' || rawType === 'manhua' ? `&tipe=${rawType}` : '';
    const orderParam = rawSort === 'latest' ? 'modified' : 'meta_value_num';
    const cacheKey = `manga:list:${rawType}:${rawSort}:${page}`;
    const cached = getCached<MangaListItemDto[]>(cacheKey);
    if (cached) {
      res.json({data: cached, page, hasMore: cached.length >= 8});
      return;
    }
    try {
      const url = `${KOMIKU_API_ORIGIN}/manga/page/${page}/?orderby=${orderParam}${typeParam}`;
      const html = await fetchKomikuText(url);
      const items = parseKomikuCards(html);
      setCached(cacheKey, items, 5 * 60 * 1000);
      res.json({data: items, page, hasMore: items.length >= 8});
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memuat daftar manga',
      });
    }
  });

  app.get('/api/manga/genre/:genre', async (req, res) => {
    const genre = String(req.params.genre || '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');
    const page = Math.max(1, Math.min(200, Number(req.query.page || 1) || 1));
    if (!genre) {
      res.status(400).json({error: 'Genre tidak valid'});
      return;
    }
    const cacheKey = `manga:genre:${genre}:${page}`;
    const cached = getCached<MangaListItemDto[]>(cacheKey);
    if (cached) {
      res.json({data: cached, page, hasMore: cached.length >= 8});
      return;
    }
    try {
      const html = await fetchKomikuText(`${KOMIKU_API_ORIGIN}/genre/${genre}/page/${page}/`);
      const items = parseKomikuCards(html);
      setCached(cacheKey, items, 5 * 60 * 1000);
      res.json({data: items, page, hasMore: items.length >= 8});
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memuat genre manga',
      });
    }
  });

  app.get('/api/manga/search', async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 80);
    if (!q) {
      res.json({data: []});
      return;
    }
    const cacheKey = `manga:search:${q.toLowerCase()}`;
    const cached = getCached<MangaListItemDto[]>(cacheKey);
    if (cached) {
      res.json({data: cached});
      return;
    }
    try {
      const [komikuHtml, mdItems] = await Promise.all([
        fetchKomikuText(`${KOMIKU_API_ORIGIN}/?post_type=manga&s=${encodeURIComponent(q)}`).catch(
          () => '',
        ),
        searchMangaDex(q, 14),
      ]);
      const komikuItems = parseKomikuCards(komikuHtml);
      // Merge unique titles (prioritize Sub Indo Komiku results first)
      const seenKeys = new Set(komikuItems.map((i) => canonicalTitleKey(i.title)));
      const merged = [...komikuItems];
      for (const m of mdItems) {
        const key = canonicalTitleKey(m.title);
        if (!key || seenKeys.has(key)) continue;
        seenKeys.add(key);
        merged.push(m);
      }
      setCached(cacheKey, merged, 3 * 60 * 1000);
      res.json({data: merged});
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mencari manga',
      });
    }
  });

  app.get('/api/manga/detail/:slug', async (req, res) => {
    const rawSlug = String(req.params.slug || '').trim();
    if (!rawSlug) {
      res.status(400).json({error: 'Slug manga tidak valid'});
      return;
    }
    const cacheKey = `manga:detail:${rawSlug}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json({data: cached});
      return;
    }

    // MangaDex detail handler
    if (rawSlug.startsWith('md:')) {
      const mdId = rawSlug.slice(3).replace(/[^a-z0-9-]/gi, '');
      try {
        const [metaRes, idFeedRes, enFeedRes] = await Promise.all([
          fetch(`${MANGADEX_API}/manga/${mdId}?includes[]=cover_art&includes[]=author`, {
            headers: {'User-Agent': 'KuraStream/1.0'},
            signal: AbortSignal.timeout(8000),
          }),
          fetch(
            `${MANGADEX_API}/manga/${mdId}/feed?limit=500&translatedLanguage[]=id&order[chapter]=desc&includeEmptyPages=0`,
            {headers: {'User-Agent': 'KuraStream/1.0'}, signal: AbortSignal.timeout(8000)},
          ),
          fetch(
            `${MANGADEX_API}/manga/${mdId}/feed?limit=500&translatedLanguage[]=en&order[chapter]=desc&includeEmptyPages=0`,
            {headers: {'User-Agent': 'KuraStream/1.0'}, signal: AbortSignal.timeout(8000)},
          ),
        ]);
        if (!metaRes.ok) throw new Error(`MangaDex HTTP ${metaRes.status}`);
        const metaJson = (await metaRes.json()) as {
          data?: {
            id: string;
            attributes?: {
              title?: Record<string, string>;
              altTitles?: Array<Record<string, string>>;
              description?: Record<string, string>;
              status?: string;
              originalLanguage?: string;
              tags?: Array<{attributes?: {name?: Record<string, string>}}>;
            };
            relationships?: Array<{type: string; attributes?: {fileName?: string; name?: string}}>;
          };
        };
        const m = metaJson.data;
        if (!m) throw new Error('Manga tidak ditemukan');
        const idFeed = idFeedRes.ok
          ? ((await idFeedRes.json()) as {
              data?: Array<{
                id: string;
                attributes?: {chapter?: string; title?: string; publishAt?: string; translatedLanguage?: string};
              }>;
            }).data || []
          : [];
        const enFeed = enFeedRes.ok
          ? ((await enFeedRes.json()) as {
              data?: Array<{
                id: string;
                attributes?: {chapter?: string; title?: string; publishAt?: string; translatedLanguage?: string};
              }>;
            }).data || []
          : [];

        // Deduplicate by chapter number, preferring Indonesian chapters
        const chapterMap = new Map<
          string,
          {slug: string; title: string; chapter: string; date: string; lang: string}
        >();
        for (const ch of [...idFeed, ...enFeed]) {
          const num = ch.attributes?.chapter || '?';
          const lang = ch.attributes?.translatedLanguage || 'en';
          if (chapterMap.has(num)) continue;
          const dateStr = ch.attributes?.publishAt
            ? new Date(ch.attributes.publishAt).toLocaleDateString('id-ID')
            : '';
          chapterMap.set(num, {
            slug: `mdch:${ch.id}`,
            title: ch.attributes?.title
              ? `Chapter ${num} · ${ch.attributes.title}`
              : `Chapter ${num}`,
            chapter: num,
            date: dateStr,
            lang: lang.toUpperCase(),
          });
        }
        const chapters = [...chapterMap.values()].sort((a, b) => {
          const na = Number.parseFloat(a.chapter);
          const nb = Number.parseFloat(b.chapter);
          if (Number.isFinite(na) && Number.isFinite(nb)) return nb - na;
          return b.chapter.localeCompare(a.chapter);
        });

        const titles = m.attributes?.title || {};
        const title =
          titles.en || titles['ja-ro'] || titles['ko-ro'] || titles['zh-ro'] || Object.values(titles)[0] || 'Manga';
        const coverRel = m.relationships?.find((r) => r.type === 'cover_art');
        const authorRel = m.relationships?.find((r) => r.type === 'author');
        const langOrig = m.attributes?.originalLanguage;
        const type = langOrig === 'ko' ? 'Manhwa' : langOrig === 'zh' || langOrig === 'zh-hk' ? 'Manhua' : 'Manga';
        const descMap = m.attributes?.description || {};
        const data = {
          slug: rawSlug,
          title,
          altTitle: m.attributes?.altTitles?.[0] ? Object.values(m.attributes.altTitles[0])[0] : undefined,
          cover: coverRel?.attributes?.fileName
            ? toProxyImg(`https://uploads.mangadex.org/covers/${m.id}/${coverRel.attributes.fileName}.512.jpg`)
            : '',
          type,
          status: m.attributes?.status || 'Ongoing',
          author: authorRel?.attributes?.name,
          genres: (m.attributes?.tags || [])
            .map((t) => t.attributes?.name?.en)
            .filter((g): g is string => Boolean(g))
            .slice(0, 12),
          synopsis: descMap.id || descMap.en || Object.values(descMap)[0] || 'Belum ada sinopsis.',
          chapters,
          source: 'mangadex',
        };
        setCached(cacheKey, data, 10 * 60 * 1000);
        res.json({data});
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal memuat detail MangaDex',
        });
      }
      return;
    }

    // Komiku Sub Indo detail handler
    const cleanSlug = rawSlug.replace(/[^a-z0-9-]/gi, '');
    try {
      const html = await fetchKomikuText(`${KOMIKU_ORIGIN}/manga/${cleanSlug}/`, 12000);
      const getTableValue = (label: string) => {
        const re = new RegExp(`<td>\\s*${label}\\s*:?\\s*<\\/td>\\s*<td[^>]*>([\\s\\S]*?)<\\/td>`, 'i');
        const m = html.match(re);
        return m ? stripHtmlTags(m[1]) : undefined;
      };
      const coverMatch = html.match(/<div class="ims">[\s\S]*?<img[^>]+src="([^"]+)"/i);
      const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const descMatch = html.match(/<p[^>]*class="desc"[^>]*>([\s\S]*?)<\/p>/i);
      const genres = [
        ...html.matchAll(/<li class="genre"><a[^>]*href="\/genre\/([^"/]+)\/"[^>]*><span>([^<]+)<\/span>/gi),
      ].map((m) => stripHtmlTags(m[2]));
      const uniqueGenres = [...new Set(genres)];

      const tbodyIdx = html.indexOf('id="daftarChapter"');
      const chapterHtml = tbodyIdx >= 0 ? html.slice(tbodyIdx) : html;
      const chapterEnd = chapterHtml.indexOf('</tbody>');
      const scopedRows = chapterEnd > 0 ? chapterHtml.slice(0, chapterEnd) : chapterHtml;
      const rowMatches = [
        ...scopedRows.matchAll(
          /<tr[^>]*>[\s\S]*?<td class="judulseries">[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<td class="tanggalseries">([\s\S]*?)<\/td>/gi,
        ),
      ];
      const chapters: Array<{slug: string; title: string; chapter: string; date: string; lang: string}> = [];
      const seenCh = new Set<string>();
      for (const rm of rowMatches) {
        const chSlug = extractSlugFromKomikuUrl(rm[1]);
        if (!chSlug || seenCh.has(chSlug)) continue;
        seenCh.add(chSlug);
        const chTitle = stripHtmlTags(rm[2]);
        const numMatch = chTitle.match(/chapter\s*([\d.]+)/i) || chSlug.match(/chapter-([\d.-]+)/i);
        chapters.push({
          slug: chSlug,
          title: chTitle || `Chapter ${numMatch ? numMatch[1].replace(/-/g, '.') : ''}`,
          chapter: numMatch ? numMatch[1].replace(/-/g, '.') : chTitle,
          date: stripHtmlTags(rm[3]),
          lang: 'ID',
        });
      }

      const data = {
        slug: cleanSlug,
        title:
          getTableValue('Judul') ||
          (titleMatch ? stripHtmlTags(titleMatch[1]).replace(/^Komik\s+/i, '') : cleanSlug),
        altTitle: getTableValue('Judul Alternatif'),
        cover: coverMatch ? toProxyImg(coverMatch[1]) : '',
        type: getTableValue('Tipe') || 'Manga',
        status: getTableValue('Status') || 'Ongoing',
        author: getTableValue('Pengarang') || getTableValue('Author'),
        genres: uniqueGenres,
        synopsis: descMatch ? stripHtmlTags(descMatch[1]) : 'Belum ada sinopsis.',
        chapters,
        source: 'komiku',
      };
      setCached(cacheKey, data, 10 * 60 * 1000);
      res.json({data});
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memuat detail manga',
      });
    }
  });

  app.get('/api/manga/chapter/:slug', async (req, res) => {
    const rawSlug = String(req.params.slug || '').trim();
    if (!rawSlug) {
      res.status(400).json({error: 'Slug chapter tidak valid'});
      return;
    }
    const cacheKey = `manga:ch:${rawSlug}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.json({data: cached});
      return;
    }

    // MangaDex chapter reader handler
    if (rawSlug.startsWith('mdch:')) {
      const chId = rawSlug.slice(5).replace(/[^a-z0-9-]/gi, '');
      try {
        const [metaRes, atHomeRes] = await Promise.all([
          fetch(`${MANGADEX_API}/chapter/${chId}?includes[]=manga`, {
            headers: {'User-Agent': 'KuraStream/1.0'},
            signal: AbortSignal.timeout(8000),
          }),
          fetch(`${MANGADEX_API}/at-home/server/${chId}`, {
            headers: {'User-Agent': 'KuraStream/1.0'},
            signal: AbortSignal.timeout(8000),
          }),
        ]);
        if (!atHomeRes.ok) throw new Error(`MangaDex At-Home HTTP ${atHomeRes.status}`);
        const ah = (await atHomeRes.json()) as {
          baseUrl?: string;
          chapter?: {hash?: string; data?: string[]; dataSaver?: string[]};
        };
        const baseUrl = ah.baseUrl || '';
        const hash = ah.chapter?.hash || '';
        const files =
          ah.chapter?.dataSaver && ah.chapter.dataSaver.length > 0
            ? {dir: 'data-saver', list: ah.chapter.dataSaver}
            : {dir: 'data', list: ah.chapter?.data || []};
        const pages = files.list.map((f) => {
          const direct = `${baseUrl}/${files.dir}/${hash}/${f}`;
          return {url: toProxyImg(direct), directUrl: direct};
        });
        let title = 'Chapter';
        let mangaSlug = '';
        let mangaTitle = 'Manga';
        if (metaRes.ok) {
          const mj = (await metaRes.json()) as {
            data?: {
              attributes?: {chapter?: string; title?: string};
              relationships?: Array<{id: string; type: string; attributes?: {title?: Record<string, string>}}>;
            };
          };
          const chNum = mj.data?.attributes?.chapter || '';
          const chT = mj.data?.attributes?.title || '';
          title = chNum ? `Chapter ${chNum}${chT ? ` · ${chT}` : ''}` : chT || 'Chapter';
          const mRel = mj.data?.relationships?.find((r) => r.type === 'manga');
          if (mRel) {
            mangaSlug = `md:${mRel.id}`;
            const titles = mRel.attributes?.title || {};
            mangaTitle = titles.en || titles['ja-ro'] || Object.values(titles)[0] || 'Manga';
          }
        }
        const data = {
          slug: rawSlug,
          title,
          mangaSlug,
          mangaTitle,
          prevSlug: undefined,
          nextSlug: undefined,
          pages,
          source: 'mangadex',
        };
        setCached(cacheKey, data, 10 * 60 * 1000);
        res.json({data});
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gagal memuat halaman MangaDex',
        });
      }
      return;
    }

    // Komiku Sub Indo chapter reader handler
    const cleanSlug = rawSlug.replace(/[^a-z0-9-]/gi, '');
    try {
      const html = await fetchKomikuText(`${KOMIKU_ORIGIN}/${cleanSlug}/`, 12000);
      const bacaIdx = html.indexOf('id="Baca_Komik"');
      if (bacaIdx < 0) throw new Error('Halaman baca tidak ditemukan untuk chapter ini');
      const endSection = html.indexOf('</section>', bacaIdx);
      const section = html.slice(bacaIdx, endSection > bacaIdx ? endSection : bacaIdx + 40000);

      const rawImgs = [
        ...section.matchAll(/<img[^>]+(?:data-src|src)="([^"]+)"/gi),
      ].map((m) => decodeHtmlEntities(m[1]));

      const pages: Array<{url: string; directUrl: string}> = [];
      const seenImg = new Set<string>();
      for (const raw of rawImgs) {
        if (!raw) continue;
        if (
          /opening\.|closing\.|iklan|banner|logo|avatar|loading\.|blank\.|spacer\.|gif$/i.test(raw)
        ) {
          continue;
        }
        const abs = raw.startsWith('//')
          ? `https:${raw}`
          : raw.startsWith('/')
            ? `${KOMIKU_ORIGIN}${raw}`
            : raw;
        if (seenImg.has(abs)) continue;
        seenImg.add(abs);
        pages.push({url: toProxyImg(abs), directUrl: abs});
      }

      const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const prevMatch =
        html.match(/<a[^>]+href="([^"]+)"[^>]*aria-label="Prev"/i) ||
        html.match(/<a[^>]+aria-label="Prev"[^>]*href="([^"]+)"/i);
      const nextMatch =
        html.match(/<a[^>]+href="([^"]+)"[^>]*aria-label="Next"/i) ||
        html.match(/<a[^>]+aria-label="Next"[^>]*href="([^"]+)"/i);
      const listMatch =
        html.match(/<a[^>]+href="([^"]*\/manga\/[^"]+)"[^>]*aria-label="List"/i) ||
        html.match(/<a[^>]+aria-label="List"[^>]*href="([^"]*\/manga\/[^"]+)"/i);
      const mangaBreadcrumbMatch = html.match(/<a[^>]+href="[^"]*\/manga\/([^"/]+)\/"[^>]*>([^<]+)<\/a>/i);

      const rawTitle = h1Match ? stripHtmlTags(h1Match[1]) : cleanSlug.replace(/-/g, ' ');
      const data = {
        slug: cleanSlug,
        title: rawTitle,
        mangaSlug: listMatch
          ? extractSlugFromKomikuUrl(listMatch[1])
          : mangaBreadcrumbMatch?.[1] || '',
        mangaTitle: mangaBreadcrumbMatch ? stripHtmlTags(mangaBreadcrumbMatch[2]) : rawTitle.split(/chapter/i)[0].trim(),
        prevSlug: prevMatch ? extractSlugFromKomikuUrl(prevMatch[1]) : undefined,
        nextSlug: nextMatch ? extractSlugFromKomikuUrl(nextMatch[1]) : undefined,
        pages,
        source: 'komiku',
      };
      if (pages.length > 0) {
        setCached(cacheKey, data, 15 * 60 * 1000);
      }
      res.json({data});
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memuat halaman chapter',
      });
    }
  });

  // =========================================================================
  // Xendit Invoice API v2 Integration (QRIS, E-Wallet, Alfamart/Indomaret)
  // Keys stay exclusively in process.env — never hardcoded or logged.
  // =========================================================================
  const XENDIT_PACKAGES: Record<
    string,
    {orderType: 'points' | 'premium'; label: string; amount: number; points: number}
  > = {
    pt_100: {orderType: 'points', label: '100 Poin Gacha KuraStream', amount: 2000, points: 100},
    pt_275: {orderType: 'points', label: '275 Poin Gacha KuraStream', amount: 5000, points: 275},
    pt_680: {orderType: 'points', label: '680 Poin Gacha KuraStream', amount: 10000, points: 680},
    pt_1750: {
      orderType: 'points',
      label: '1.750 Poin Gacha KuraStream',
      amount: 25000,
      points: 1750,
    },
    pt_4200: {
      orderType: 'points',
      label: '4.200 Poin Gacha KuraStream',
      amount: 50000,
      points: 4200,
    },
    premium_7d: {
      orderType: 'premium',
      label: 'KuraStream Premium VIP (7 Hari)',
      amount: 5000,
      points: 0,
    },
  };

  interface XenditOrderRecord {
    invoiceId: string;
    externalId: string;
    invoiceUrl: string;
    uid: string;
    memberId: string;
    packageId: string;
    orderType: 'points' | 'premium';
    amount: number;
    points: number;
    status: string;
    paymentChannel?: string;
    paid: boolean;
    claimed: boolean;
    createdAt: number;
  }

  const xenditOrderStore = new Map<string, XenditOrderRecord>();
  const XENDIT_ID_RE = /^[a-zA-Z0-9_\-]{6,64}$/;

  function getXenditEnv() {
    const secretKey = (process.env.XENDIT_SECRET_KEY || '').trim();
    const callbackToken = (process.env.XENDIT_CALLBACK_TOKEN || '').trim();
    const configured = Boolean(secretKey);
    const isTestMode = secretKey.startsWith('xnd_development_');
    return {secretKey, callbackToken, configured, isTestMode};
  }

  function xenditAuthHeader(secretKey: string): string {
    return `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;
  }

  function isSafeXenditInvoiceUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      return host === 'xendit.co' || host.endsWith('.xendit.co');
    } catch {
      return false;
    }
  }

  function isXenditPaidStatus(status?: string): boolean {
    const st = String(status || '').toUpperCase();
    return st === 'PAID' || st === 'SETTLED';
  }

  function getXenditPaymentMethods(channel: string): string[] | undefined {
    if (channel === 'qris') return ['QRIS'];
    if (channel === 'ewallet') return ['DANA', 'OVO', 'SHOPEEPAY', 'LINKAJA'];
    if (channel === 'alfamart') return ['ALFAMART', 'INDOMARET'];
    return undefined;
  }

  app.get('/api/xendit/config', (_req, res) => {
    const {configured, isTestMode} = getXenditEnv();
    res.json({configured, isTestMode});
  });

  app.post('/api/xendit/create-invoice', async (req, res) => {
    const env = getXenditEnv();
    if (!env.configured) {
      res.status(503).json({
        error:
          'Xendit belum diaktifkan. Tambahkan XENDIT_SECRET_KEY di AI Studio Settings → Secrets.',
        code: 'XENDIT_NOT_CONFIGURED',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const packageId = typeof body?.packageId === 'string' ? body.packageId.trim() : '';
    const pkg = XENDIT_PACKAGES[packageId];
    if (!pkg) {
      res.status(400).json({error: 'Paket pembayaran tidak valid.'});
      return;
    }

    const uid = typeof body?.uid === 'string' ? body.uid.trim().slice(0, 128) : '';
    const memberId = typeof body?.memberId === 'string' ? body.memberId.trim().slice(0, 16) : '';
    const userName =
      typeof body?.userName === 'string' && body.userName.trim()
        ? body.userName.trim().slice(0, 50)
        : 'Member KuraStream';
    const userEmail =
      typeof body?.userEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.userEmail.trim())
        ? body.userEmail.trim().slice(0, 120)
        : undefined;
    const channel = typeof body?.channel === 'string' ? body.channel.trim().toLowerCase() : 'all';

    if (!uid) {
      res
        .status(401)
        .json({error: 'Silakan masuk akun terlebih dahulu sebelum melakukan pembayaran.'});
      return;
    }

    const externalId = `KS-${packageId}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const paymentMethods = getXenditPaymentMethods(channel);
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const safeAppUrl = appUrl && /^https?:\/\//i.test(appUrl) ? appUrl : undefined;

    const payload: Record<string, unknown> = {
      external_id: externalId,
      amount: pkg.amount,
      currency: 'IDR',
      description: `${pkg.label} (ID Member #${memberId || '1'})`,
      invoice_duration: 3600,
      customer: {
        given_names: userName,
        ...(userEmail ? {email: userEmail} : {}),
      },
      ...(userEmail ? {payer_email: userEmail} : {}),
      ...(paymentMethods ? {payment_methods: paymentMethods} : {}),
      ...(safeAppUrl
        ? {
            success_redirect_url: safeAppUrl,
            failure_redirect_url: safeAppUrl,
          }
        : {}),
      items: [
        {
          name: pkg.label,
          quantity: 1,
          price: pkg.amount,
        },
      ],
    };

    try {
      const response = await fetch('https://api.xendit.co/v2/invoices', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: xenditAuthHeader(env.secretKey),
        },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        id?: string;
        external_id?: string;
        invoice_url?: string;
        status?: string;
        message?: string;
        error_code?: string;
      };

      if (!response.ok || !data.id || !data.invoice_url || !isSafeXenditInvoiceUrl(data.invoice_url)) {
        res.status(502).json({
          error:
            data.message ||
            'Xendit menolak pembuatan tagihan. Pastikan XENDIT_SECRET_KEY valid dan metode bayar aktif di dashboard Xendit.',
          code: data.error_code || 'XENDIT_API_ERROR',
        });
        return;
      }

      const record: XenditOrderRecord = {
        invoiceId: data.id,
        externalId: data.external_id || externalId,
        invoiceUrl: data.invoice_url,
        uid,
        memberId: memberId || '1',
        packageId,
        orderType: pkg.orderType,
        amount: pkg.amount,
        points: pkg.points,
        status: String(data.status || 'PENDING').toUpperCase(),
        paid: false,
        claimed: false,
        createdAt: Date.now(),
      };
      xenditOrderStore.set(record.invoiceId, record);

      res.json({
        invoiceId: record.invoiceId,
        externalId: record.externalId,
        invoiceUrl: record.invoiceUrl,
        amount: record.amount,
        orderType: record.orderType,
        points: record.points,
        isTestMode: env.isTestMode,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal terhubung ke server Xendit.',
      });
    }
  });

  app.get('/api/xendit/status/:invoiceId', async (req, res) => {
    const env = getXenditEnv();
    if (!env.configured) {
      res.status(503).json({error: 'Xendit belum dikonfigurasi.'});
      return;
    }
    const invoiceId = String(req.params.invoiceId || '').trim();
    if (!XENDIT_ID_RE.test(invoiceId)) {
      res.status(400).json({error: 'Invoice ID tidak valid.'});
      return;
    }

    try {
      const response = await fetch(
        `https://api.xendit.co/v2/invoices/${encodeURIComponent(invoiceId)}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: xenditAuthHeader(env.secretKey),
          },
        },
      );
      const data = (await response.json()) as {
        id?: string;
        status?: string;
        paid_amount?: number;
        amount?: number;
        payment_channel?: string;
        payment_method?: string;
      };
      if (!response.ok || !data.status) {
        res.status(404).json({
          invoiceId,
          status: 'PENDING',
          paid: false,
          claimed: false,
        });
        return;
      }

      const paidAmount = Math.round(Number(data.paid_amount ?? data.amount ?? 0));
      const paid = isXenditPaidStatus(data.status);
      const record = xenditOrderStore.get(invoiceId);
      if (record) {
        record.status = String(data.status).toUpperCase();
        record.paymentChannel = data.payment_channel || data.payment_method;
        if (paid && paidAmount >= record.amount) {
          record.paid = true;
        }
      }

      res.json({
        invoiceId,
        status: String(data.status).toUpperCase(),
        paymentChannel: data.payment_channel || data.payment_method || '',
        paidAmount,
        paid: record ? record.paid : paid,
        claimed: record ? record.claimed : false,
        orderType: record?.orderType,
        points: record?.points || 0,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memeriksa status Xendit.',
      });
    }
  });

  app.post('/api/xendit/claim/:invoiceId', async (req, res) => {
    const env = getXenditEnv();
    if (!env.configured) {
      res.status(503).json({error: 'Xendit belum dikonfigurasi.'});
      return;
    }
    const invoiceId = String(req.params.invoiceId || '').trim();
    const uid = typeof req.body?.uid === 'string' ? req.body.uid.trim() : '';
    if (!XENDIT_ID_RE.test(invoiceId) || !uid) {
      res.status(400).json({error: 'Permintaan klaim tidak valid.'});
      return;
    }

    const record = xenditOrderStore.get(invoiceId);
    if (!record) {
      res.status(404).json({error: 'Tagihan tidak ditemukan di sesi server.'});
      return;
    }
    if (record.uid !== uid) {
      res.status(403).json({error: 'Tagihan ini bukan milik akun kamu.'});
      return;
    }
    if (record.claimed) {
      res.status(409).json({error: 'Tagihan ini sudah pernah diklaim.', alreadyClaimed: true});
      return;
    }

    // Re-verify live status directly with Xendit before authorizing credit
    try {
      const response = await fetch(
        `https://api.xendit.co/v2/invoices/${encodeURIComponent(invoiceId)}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: xenditAuthHeader(env.secretKey),
          },
        },
      );
      const data = (await response.json()) as {
        status?: string;
        paid_amount?: number;
        amount?: number;
        payment_channel?: string;
        payment_method?: string;
      };
      const paidAmount = Math.round(Number(data.paid_amount ?? data.amount ?? 0));
      const paid = response.ok && isXenditPaidStatus(data.status) && paidAmount >= record.amount;

      if (!paid) {
        res.status(402).json({
          error: 'Pembayaran belum terkonfirmasi lunas di Xendit.',
          status: String(data.status || 'PENDING').toUpperCase(),
        });
        return;
      }

      record.paid = true;
      record.claimed = true;
      record.status = String(data.status || 'PAID').toUpperCase();
      record.paymentChannel = data.payment_channel || data.payment_method;

      res.json({
        ok: true,
        invoiceId: record.invoiceId,
        externalId: record.externalId,
        orderType: record.orderType,
        points: record.points,
        amount: record.amount,
        paymentChannel: record.paymentChannel || '',
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran di Xendit.',
      });
    }
  });

  app.post('/api/xendit/webhook', (req, res) => {
    const env = getXenditEnv();
    if (!env.configured || !env.callbackToken) {
      res.status(503).json({error: 'Xendit webhook token not configured'});
      return;
    }

    const incomingToken = String(req.headers['x-callback-token'] || '');
    const expectedBuf = Buffer.from(env.callbackToken, 'utf8');
    const incomingBuf = Buffer.from(incomingToken, 'utf8');
    if (
      incomingBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(incomingBuf, expectedBuf)
    ) {
      res.status(403).json({error: 'Invalid callback token'});
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const invoiceId = typeof body?.id === 'string' ? body.id.trim() : '';
    const status = typeof body?.status === 'string' ? body.status.trim().toUpperCase() : '';
    const paidAmount = Math.round(Number(body?.paid_amount ?? body?.amount ?? 0));
    const paymentChannel =
      typeof body?.payment_channel === 'string'
        ? body.payment_channel
        : typeof body?.payment_method === 'string'
          ? body.payment_method
          : '';

    if (XENDIT_ID_RE.test(invoiceId)) {
      const record = xenditOrderStore.get(invoiceId);
      if (record) {
        record.status = status || record.status;
        record.paymentChannel = paymentChannel || record.paymentChannel;
        if (isXenditPaidStatus(status) && paidAmount >= record.amount) {
          record.paid = true;
        }
      }
    }

    res.status(200).json({received: true});
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true, hmr: false, ws: false, allowedHosts: true},
      appType: 'spa',
    });
    // Prevent Vite 8's @vite/client from opening a failing HMR WebSocket when ws/hmr are disabled
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled (hmr: false, ws: false) */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KuraStream server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
