import {useCallback, useEffect, useState} from 'react';
import type {MangaReadHistoryItem, SavedManga} from '../types/manga';

const BOOKMARKS_KEY = 'kurastream_manga_bookmarks';
const HISTORY_KEY = 'kurastream_manga_history';
const READ_CHAPTERS_KEY = 'kurastream_manga_read_chapters';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useMangaStore() {
  const [bookmarks, setBookmarks] = useState<SavedManga[]>(() => loadJson(BOOKMARKS_KEY, []));
  const [history, setHistory] = useState<MangaReadHistoryItem[]>(() => loadJson(HISTORY_KEY, []));
  const [readChapters, setReadChapters] = useState<Record<string, string[]>>(() =>
    loadJson(READ_CHAPTERS_KEY, {}),
  );

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore quota errors
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(READ_CHAPTERS_KEY, JSON.stringify(readChapters));
    } catch {
      // Ignore quota errors
    }
  }, [readChapters]);

  const isBookmarked = useCallback(
    (slug: string) => bookmarks.some((item) => item.slug === slug),
    [bookmarks],
  );

  const toggleBookmark = useCallback((item: Omit<SavedManga, 'savedAt'>) => {
    setBookmarks((prev) => {
      if (prev.some((b) => b.slug === item.slug)) {
        return prev.filter((b) => b.slug !== item.slug);
      }
      return [{...item, savedAt: Date.now()}, ...prev].slice(0, 120);
    });
  }, []);

  const recordRead = useCallback((entry: Omit<MangaReadHistoryItem, 'readAt'>) => {
    if (!entry.chapterSlug) return;
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.mangaSlug !== entry.mangaSlug);
      return [{...entry, readAt: Date.now()}, ...filtered].slice(0, 80);
    });
    if (entry.mangaSlug) {
      setReadChapters((prev) => {
        const list = prev[entry.mangaSlug] || [];
        if (list.includes(entry.chapterSlug)) return prev;
        return {
          ...prev,
          [entry.mangaSlug]: [entry.chapterSlug, ...list].slice(0, 500),
        };
      });
    }
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setReadChapters({});
  }, []);

  const isChapterRead = useCallback(
    (mangaSlug: string, chapterSlug: string) =>
      Boolean(readChapters[mangaSlug]?.includes(chapterSlug)),
    [readChapters],
  );

  return {
    bookmarks,
    history,
    isBookmarked,
    toggleBookmark,
    recordRead,
    clearHistory,
    isChapterRead,
  };
}
