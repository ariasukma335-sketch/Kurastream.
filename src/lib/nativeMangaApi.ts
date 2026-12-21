import type {
  MangaChapterDetail,
  MangaDetail,
  MangaHomeData,
  MangaListItem,
  MangaSortOption,
  MangaTypeFilter,
} from '../types/manga';

const KOMIKU_ORIGIN = 'https://komiku.org';
const KOMIKU_API_ORIGIN = 'https://api.komiku.org';
const MANGADEX_API = 'https://api.mangadex.org';

interface CapacitorHttpResponse {
  status: number;
  data: unknown;
}

interface CapacitorHttpPlugin {
  request?: (opts: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    responseType?: 'text' | 'json';
    connectTimeout?: number;
    readTimeout?: number;
  }) => Promise<CapacitorHttpResponse>;
}

function getNativeHttp(): CapacitorHttpPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {CapacitorHttp?: CapacitorHttpPlugin};
    };
  }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.CapacitorHttp ?? null;
}

export function isNativeMangaSupported(): boolean {
  return Boolean(getNativeHttp()?.request);
}

async function nativeFetchText(url: string, headers: Record<string, string> = {}): Promise<string> {
  const http = getNativeHttp();
  if (!http?.request) {
    throw new Error('CapacitorHttp tidak tersedia');
  }
  const res = await http.request({
    url,
    method: 'GET',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
      'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8',
      ...headers,
    },
    responseType: 'text',
    connectTimeout: 12000,
    readTimeout: 12000,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}`);
  }
  return typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
}

async function nativeFetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
  const http = getNativeHttp();
  if (!http?.request) {
    throw new Error('CapacitorHttp tidak tersedia');
  }
  const res = await http.request({
    url,
    method: 'GET',
    headers: {
      'User-Agent': 'KuraStream/1.0',
      Accept: 'application/json',
      ...headers,
    },
    responseType: 'json',
    connectTimeout: 12000,
    readTimeout: 12000,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}`);
  }
  if (typeof res.data === 'string') {
    return JSON.parse(res.data) as T;
  }
  return (res.data ?? {}) as T;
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

function canonicalTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/["'“”‘’\[\]()]/g, ' ')
    .replace(/[^a-z0-9]+/g, '');
}

function normalizeKomikuImg(rawUrl: string): string {
  const clean = decodeHtmlEntities(rawUrl);
  if (!clean) return '';
  if (clean.startsWith('//')) return `https:${clean}`;
  if (clean.startsWith('/')) return `${KOMIKU_ORIGIN}${clean}`;
  return clean;
}

function extractSlugFromKomikuUrl(href: string): string {
  const cleaned = href.replace(/^https?:\/\/[^/]+/i, '').replace(/\/+$/, '');
  const parts = cleaned.split('/').filter(Boolean);
  return parts[parts.length - 1] || '';
}

function parseKomikuCards(html: string): MangaListItem[] {
  const items: MangaListItem[] = [];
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

    const rawCover = imgMatch ? normalizeKomikuImg(imgMatch[1]) : '';
    const highCover = rawCover.replace(/\?resize=\d+,\d+/i, '?w=480');

    items.push({
      slug,
      title: stripHtmlTags(titleMatch[1]),
      cover: highCover,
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

async function fetchKomiku(url: string): Promise<string> {
  return nativeFetchText(url, {Referer: `${KOMIKU_ORIGIN}/`});
}

async function searchMangaDexNative(query: string, limit = 14): Promise<MangaListItem[]> {
  try {
    const url = `${MANGADEX_API}/manga?title=${encodeURIComponent(query)}&limit=${limit}&includes[]=cover_art&order[followedCount]=desc&contentRating[]=safe&contentRating[]=suggestive`;
    const json = await nativeFetchJson<{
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
    }>(url);
    const out: MangaListItem[] = [];
    for (const m of json.data || []) {
      const titles = m.attributes?.title || {};
      const title =
        titles.en ||
        titles['ja-ro'] ||
        titles['ko-ro'] ||
        titles['zh-ro'] ||
        Object.values(titles)[0] ||
        '';
      if (!title) continue;
      const coverRel = m.relationships?.find((r) => r.type === 'cover_art');
      const fileName = coverRel?.attributes?.fileName;
      const coverUrl = fileName
        ? `https://uploads.mangadex.org/covers/${m.id}/${fileName}.512.jpg`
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

export async function nativeFetchMangaHome(): Promise<MangaHomeData> {
  const [hotHtml, latestHtml, recHtml, manhwaHtml, manhuaHtml] = await Promise.all([
    fetchKomiku(`${KOMIKU_API_ORIGIN}/other/hot/page/1/`).catch(() => ''),
    fetchKomiku(`${KOMIKU_API_ORIGIN}/manga/page/1/?orderby=modified`).catch(() => ''),
    fetchKomiku(`${KOMIKU_API_ORIGIN}/other/rekomendasi/page/1/`).catch(() => ''),
    fetchKomiku(`${KOMIKU_API_ORIGIN}/manga/page/1/?orderby=meta_value_num&tipe=manhwa`).catch(
      () => '',
    ),
    fetchKomiku(`${KOMIKU_API_ORIGIN}/manga/page/1/?orderby=meta_value_num&tipe=manhua`).catch(
      () => '',
    ),
  ]);
  const data: MangaHomeData = {
    hot: parseKomikuCards(hotHtml),
    latest: parseKomikuCards(latestHtml),
    recommended: parseKomikuCards(recHtml),
    popularManhwa: parseKomikuCards(manhwaHtml),
    popularManhua: parseKomikuCards(manhuaHtml),
  };
  if (
    data.hot.length === 0 &&
    data.latest.length === 0 &&
    data.recommended.length === 0 &&
    data.popularManhwa.length === 0
  ) {
    // Last-resort fallback to MangaDex popular list if Komiku is unreachable on user's ISP
    const fallback = await searchMangaDexNative('a', 18);
    if (fallback.length === 0) {
      throw new Error('Tidak dapat menghubungi server komik (Komiku/MangaDex). Periksa koneksi internet.');
    }
    return {
      hot: fallback.slice(0, 6),
      latest: fallback.slice(6, 12),
      recommended: fallback.slice(0, 12),
      popularManhwa: fallback.filter((m) => m.type === 'Manhwa'),
      popularManhua: fallback.filter((m) => m.type === 'Manhua'),
    };
  }
  return data;
}

export async function nativeFetchMangaList(params: {
  type?: MangaTypeFilter;
  sort?: MangaSortOption;
  page?: number;
}): Promise<{data: MangaListItem[]; page: number; hasMore: boolean}> {
  const rawType = params.type || 'all';
  const rawSort = params.sort || 'popular';
  const page = Math.max(1, params.page || 1);
  const typeParam =
    rawType === 'manga' || rawType === 'manhwa' || rawType === 'manhua' ? `&tipe=${rawType}` : '';
  const orderParam = rawSort === 'latest' ? 'modified' : 'meta_value_num';
  const html = await fetchKomiku(
    `${KOMIKU_API_ORIGIN}/manga/page/${page}/?orderby=${orderParam}${typeParam}`,
  );
  const items = parseKomikuCards(html);
  return {data: items, page, hasMore: items.length >= 8};
}

export async function nativeFetchMangaByGenre(
  genre: string,
  page = 1,
): Promise<{data: MangaListItem[]; page: number; hasMore: boolean}> {
  const safeGenre = genre.toLowerCase().replace(/[^a-z0-9-]/g, '');
  const html = await fetchKomiku(`${KOMIKU_API_ORIGIN}/genre/${safeGenre}/page/${page}/`);
  const items = parseKomikuCards(html);
  return {data: items, page, hasMore: items.length >= 8};
}

export async function nativeSearchManga(query: string): Promise<MangaListItem[]> {
  const q = query.trim().slice(0, 80);
  if (!q) return [];
  const [komikuHtml, mdItems] = await Promise.all([
    fetchKomiku(`${KOMIKU_API_ORIGIN}/?post_type=manga&s=${encodeURIComponent(q)}`).catch(() => ''),
    searchMangaDexNative(q, 14),
  ]);
  const komikuItems = parseKomikuCards(komikuHtml);
  const seenKeys = new Set(komikuItems.map((i) => canonicalTitleKey(i.title)));
  const merged = [...komikuItems];
  for (const m of mdItems) {
    const key = canonicalTitleKey(m.title);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    merged.push(m);
  }
  return merged;
}

export async function nativeFetchMangaDetail(slug: string): Promise<MangaDetail> {
  if (slug.startsWith('md:')) {
    const mdId = slug.slice(3).replace(/[^a-z0-9-]/gi, '');
    const [metaJson, idFeedJson, enFeedJson] = await Promise.all([
      nativeFetchJson<{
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
      }>(`${MANGADEX_API}/manga/${mdId}?includes[]=cover_art&includes[]=author`),
      nativeFetchJson<{
        data?: Array<{
          id: string;
          attributes?: {
            chapter?: string;
            title?: string;
            publishAt?: string;
            translatedLanguage?: string;
          };
        }>;
      }>(
        `${MANGADEX_API}/manga/${mdId}/feed?limit=500&translatedLanguage[]=id&order[chapter]=desc&includeEmptyPages=0`,
      ).catch(() => ({data: []})),
      nativeFetchJson<{
        data?: Array<{
          id: string;
          attributes?: {
            chapter?: string;
            title?: string;
            publishAt?: string;
            translatedLanguage?: string;
          };
        }>;
      }>(
        `${MANGADEX_API}/manga/${mdId}/feed?limit=500&translatedLanguage[]=en&order[chapter]=desc&includeEmptyPages=0`,
      ).catch(() => ({data: []})),
    ]);
    const m = metaJson.data;
    if (!m) throw new Error('Manga tidak ditemukan');

    const chapterMap = new Map<
      string,
      {slug: string; title: string; chapter: string; date: string; lang: string}
    >();
    for (const ch of [...(idFeedJson.data || []), ...(enFeedJson.data || [])]) {
      const num = ch.attributes?.chapter || '?';
      const lang = ch.attributes?.translatedLanguage || 'en';
      if (chapterMap.has(num)) continue;
      const dateStr = ch.attributes?.publishAt
        ? new Date(ch.attributes.publishAt).toLocaleDateString('id-ID')
        : '';
      chapterMap.set(num, {
        slug: `mdch:${ch.id}`,
        title: ch.attributes?.title ? `Chapter ${num} · ${ch.attributes.title}` : `Chapter ${num}`,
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
    return {
      slug,
      title,
      altTitle: m.attributes?.altTitles?.[0] ? Object.values(m.attributes.altTitles[0])[0] : undefined,
      cover: coverRel?.attributes?.fileName
        ? `https://uploads.mangadex.org/covers/${m.id}/${coverRel.attributes.fileName}.512.jpg`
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
  }

  const cleanSlug = slug.replace(/[^a-z0-9-]/gi, '');
  const html = await fetchKomiku(`${KOMIKU_ORIGIN}/manga/${cleanSlug}/`);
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
  const chapters: MangaDetail['chapters'] = [];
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

  return {
    slug: cleanSlug,
    title:
      getTableValue('Judul') ||
      (titleMatch ? stripHtmlTags(titleMatch[1]).replace(/^Komik\s+/i, '') : cleanSlug),
    altTitle: getTableValue('Judul Alternatif'),
    cover: coverMatch ? normalizeKomikuImg(coverMatch[1]) : '',
    type: getTableValue('Tipe') || 'Manga',
    status: getTableValue('Status') || 'Ongoing',
    author: getTableValue('Pengarang') || getTableValue('Author'),
    genres: uniqueGenres,
    synopsis: descMatch ? stripHtmlTags(descMatch[1]) : 'Belum ada sinopsis.',
    chapters,
    source: 'komiku',
  };
}

export async function nativeFetchMangaChapter(slug: string): Promise<MangaChapterDetail> {
  if (slug.startsWith('mdch:')) {
    const chId = slug.slice(5).replace(/[^a-z0-9-]/gi, '');
    const [metaJson, ah] = await Promise.all([
      nativeFetchJson<{
        data?: {
          attributes?: {chapter?: string; title?: string};
          relationships?: Array<{id: string; type: string; attributes?: {title?: Record<string, string>}}>;
        };
      }>(`${MANGADEX_API}/chapter/${chId}?includes[]=manga`).catch(() => ({data: undefined})),
      nativeFetchJson<{
        baseUrl?: string;
        chapter?: {hash?: string; data?: string[]; dataSaver?: string[]};
      }>(`${MANGADEX_API}/at-home/server/${chId}`),
    ]);
    const baseUrl = ah.baseUrl || '';
    const hash = ah.chapter?.hash || '';
    const files =
      ah.chapter?.dataSaver && ah.chapter.dataSaver.length > 0
        ? {dir: 'data-saver', list: ah.chapter.dataSaver}
        : {dir: 'data', list: ah.chapter?.data || []};
    const pages = files.list.map((f) => {
      const direct = `${baseUrl}/${files.dir}/${hash}/${f}`;
      return {url: direct, directUrl: direct};
    });
    let title = 'Chapter';
    let mangaSlug = '';
    let mangaTitle = 'Manga';
    if (metaJson.data) {
      const chNum = metaJson.data.attributes?.chapter || '';
      const chT = metaJson.data.attributes?.title || '';
      title = chNum ? `Chapter ${chNum}${chT ? ` · ${chT}` : ''}` : chT || 'Chapter';
      const mRel = metaJson.data.relationships?.find((r) => r.type === 'manga');
      if (mRel) {
        mangaSlug = `md:${mRel.id}`;
        const titles = mRel.attributes?.title || {};
        mangaTitle = titles.en || titles['ja-ro'] || Object.values(titles)[0] || 'Manga';
      }
    }
    return {
      slug,
      title,
      mangaSlug,
      mangaTitle,
      pages,
      source: 'mangadex',
    };
  }

  const cleanSlug = slug.replace(/[^a-z0-9-]/gi, '');
  const html = await fetchKomiku(`${KOMIKU_ORIGIN}/${cleanSlug}/`);
  const bacaIdx = html.indexOf('id="Baca_Komik"');
  if (bacaIdx < 0) throw new Error('Halaman baca tidak ditemukan untuk chapter ini');
  const endSection = html.indexOf('</section>', bacaIdx);
  const section = html.slice(bacaIdx, endSection > bacaIdx ? endSection : bacaIdx + 40000);

  const rawImgs = [...section.matchAll(/<img[^>]+(?:data-src|src)="([^"]+)"/gi)].map((m) =>
    decodeHtmlEntities(m[1]),
  );

  const pages: MangaChapterDetail['pages'] = [];
  const seenImg = new Set<string>();
  for (const raw of rawImgs) {
    if (!raw) continue;
    if (/opening\.|closing\.|iklan|banner|logo|avatar|loading\.|blank\.|spacer\.|gif$/i.test(raw)) {
      continue;
    }
    const abs = normalizeKomikuImg(raw);
    if (!abs || seenImg.has(abs)) continue;
    seenImg.add(abs);
    pages.push({url: abs, directUrl: abs});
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

  return {
    slug: cleanSlug,
    title: rawTitle,
    mangaSlug: listMatch
      ? extractSlugFromKomikuUrl(listMatch[1])
      : mangaBreadcrumbMatch?.[1] || '',
    mangaTitle: mangaBreadcrumbMatch
      ? stripHtmlTags(mangaBreadcrumbMatch[2])
      : rawTitle.split(/chapter/i)[0].trim(),
    prevSlug: prevMatch ? extractSlugFromKomikuUrl(prevMatch[1]) : undefined,
    nextSlug: nextMatch ? extractSlugFromKomikuUrl(nextMatch[1]) : undefined,
    pages,
    source: 'komiku',
  };
}
