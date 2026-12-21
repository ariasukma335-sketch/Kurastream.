import {useCallback, useEffect, useState} from 'react';

export type VideoQualityPref = 'auto' | '1080p' | '720p' | '480p';
export type LanguagePref = 'id' | 'en';

export interface AppSettings {
  bannerAnimation: boolean;
  legendEffects: boolean;
  soundEffects: boolean;
  releaseNotifications: boolean;
  autoPlayNext: boolean;
  defaultQuality: VideoQualityPref;
  language: LanguagePref;
}

const STORAGE_KEY = 'kurastream_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  bannerAnimation: true,
  legendEffects: true,
  soundEffects: true,
  releaseNotifications: true,
  autoPlayNext: true,
  defaultQuality: 'auto',
  language: 'id',
};

function readSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      bannerAnimation:
        typeof parsed.bannerAnimation === 'boolean'
          ? parsed.bannerAnimation
          : DEFAULT_SETTINGS.bannerAnimation,
      legendEffects:
        typeof parsed.legendEffects === 'boolean'
          ? parsed.legendEffects
          : DEFAULT_SETTINGS.legendEffects,
      soundEffects:
        typeof parsed.soundEffects === 'boolean'
          ? parsed.soundEffects
          : DEFAULT_SETTINGS.soundEffects,
      releaseNotifications:
        typeof parsed.releaseNotifications === 'boolean'
          ? parsed.releaseNotifications
          : DEFAULT_SETTINGS.releaseNotifications,
      autoPlayNext:
        typeof parsed.autoPlayNext === 'boolean'
          ? parsed.autoPlayNext
          : DEFAULT_SETTINGS.autoPlayNext,
      defaultQuality:
        parsed.defaultQuality === '1080p' ||
        parsed.defaultQuality === '720p' ||
        parsed.defaultQuality === '480p'
          ? parsed.defaultQuality
          : 'auto',
      language: parsed.language === 'en' ? 'en' : 'id',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function getLocalCacheBytes(): number {
  try {
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('firebase:') || k === STORAGE_KEY) continue;
      const v = localStorage.getItem(k) || '';
      bytes += (k.length + v.length) * 2;
    }
    return bytes;
  } catch {
    return 0;
  }
}

export function formatCacheSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clearNonEssentialCache(): number {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith('firebase:') ||
        k === STORAGE_KEY ||
        k === 'kurastream_content_mode' ||
        k.includes('profile') ||
        k.includes('bookmark') ||
        k.includes('history') ||
        k.includes('avatar')
      ) {
        continue;
      }
      keysToRemove.push(k);
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
    return getLocalCacheBytes();
  } catch {
    return 0;
  }
}

export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(readSettings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage failures
    }
  }, [settings]);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => ({...prev, [key]: value}));
    },
    [],
  );

  const toggleSetting = useCallback(
    (
      key:
        | 'bannerAnimation'
        | 'legendEffects'
        | 'soundEffects'
        | 'releaseNotifications'
        | 'autoPlayNext',
    ) => {
      setSettings((prev) => ({...prev, [key]: !prev[key]}));
    },
    [],
  );

  return {settings, updateSetting, toggleSetting};
}
