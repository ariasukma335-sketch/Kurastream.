import {GACHA_AVATARS, getAvatarItemById} from './gacha';
import type {RarityTier} from '../types/anime';

export interface AvatarPreset {
  id: string;
  name: string;
  src: string;
  rarity: RarityTier;
  filterClass: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = GACHA_AVATARS.map((item) => ({
  id: item.id,
  name: item.name,
  src: item.imageSrc,
  rarity: item.rarity,
  filterClass: item.filterClass,
}));

export function resolveAvatarSrc(input: {
  avatarId?: string;
  avatarUrl?: string;
  localAvatarDataUrl?: string;
}): string | undefined {
  if (input.localAvatarDataUrl && input.localAvatarDataUrl.startsWith('data:image/')) {
    return input.localAvatarDataUrl;
  }
  if (input.avatarUrl && /^https?:\/\//i.test(input.avatarUrl.trim())) {
    return input.avatarUrl.trim();
  }
  if (input.avatarId) {
    const found = getAvatarItemById(input.avatarId);
    if (found) return found.imageSrc;
  }
  return undefined;
}

export function resolveAvatarFilterClass(avatarId?: string): string {
  const found = getAvatarItemById(avatarId);
  return found?.filterClass || '';
}
