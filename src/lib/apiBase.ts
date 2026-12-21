interface CapacitorHttpResponse {
  status: number;
  data: unknown;
}

interface CapacitorHttpPlugin {
  request?: (opts: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    data?: unknown;
    responseType?: 'json' | 'text';
  }) => Promise<CapacitorHttpResponse>;
}

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = RAW_API_BASE;

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
}

/**
 * Recursively prefixes any server-relative "/api/..." media/stream URLs
 * inside JSON payloads when the frontend runs inside a bundled Capacitor APK.
 */
export function resolveApiUrlsDeep<T>(value: T): T {
  if (!RAW_API_BASE) return value;
  if (typeof value === 'string') {
    if (value.startsWith('/api/')) {
      return `${RAW_API_BASE}${value}` as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveApiUrlsDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = resolveApiUrlsDeep(v);
    }
    return out as T;
  }
  return value;
}

function getNativeCapacitorHttp(): CapacitorHttpPlugin | null {
  if (typeof window === 'undefined' || !RAW_API_BASE) return null;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {CapacitorHttp?: CapacitorHttpPlugin};
    };
  }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.CapacitorHttp ?? null;
}

export async function apiRequestJson<T = Record<string, unknown>>(
  path: string,
  init?: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    headers?: Record<string, string>;
    body?: unknown;
    cache?: RequestCache;
  },
): Promise<{ok: boolean; status: number; data: T}> {
  const fullUrl = apiUrl(path);
  const method = init?.method || 'GET';
  const headers = init?.headers || {};
  const nativeHttp = getNativeCapacitorHttp();

  if (nativeHttp?.request) {
    const res = await nativeHttp.request({
      url: fullUrl,
      method,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
      ...(init?.body !== undefined ? {data: init.body} : {}),
      responseType: 'json',
    });
    let parsed: unknown = res.data;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        parsed = {};
      }
    }
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      data: resolveApiUrlsDeep((parsed ?? {}) as T),
    };
  }

  const res = await fetch(fullUrl, {
    method,
    headers,
    ...(init?.body !== undefined
      ? {body: typeof init.body === 'string' ? init.body : JSON.stringify(init.body)}
      : {}),
    ...(init?.cache ? {cache: init.cache} : {}),
  });
  const payload = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    status: res.status,
    data: resolveApiUrlsDeep(payload as T),
  };
}
