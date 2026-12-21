import type {RarityTier} from '../types/anime';

export const POINTS_PER_WATCH_BLOCK = 50;
export const WATCH_SECONDS_PER_POINT_BLOCK = 300; // 5 menit
export const SPIN_COST = 100;
export const DUPLICATE_REFUND = 30;

export const STARTER_BANNER_ID = 'normal-slate';
export const OBITO_SHARINGAN_BANNER_ID = 'legend-obito-sharingan';
export const STARTER_BANNER_IDS = [STARTER_BANNER_ID, OBITO_SHARINGAN_BANNER_ID];
export const STARTER_AVATAR_ID = 'av-normal-rookie';

export interface RarityMeta {
  tier: RarityTier;
  label: string;
  weight: number; // Percentage sum = 100
  badgeClass: string;
  bannerBorderClass: string;
  avatarRingClass: string;
  cardBorderClass: string;
  textClass: string;
  glowClass: string;
  accentHex: string;
}

export const RARITY_ORDER: RarityTier[] = ['Normal', 'Rare', 'Epic', 'Legend'];

export const RARITY_META: Record<RarityTier, RarityMeta> = {
  Normal: {
    tier: 'Normal',
    label: 'Normal',
    weight: 50,
    badgeClass: 'border-zinc-400/40 bg-zinc-800/80 text-zinc-200',
    bannerBorderClass: 'border-zinc-400/30',
    avatarRingClass: 'ring-2 ring-zinc-300/55 shadow-[0_0_18px_rgba(161,161,170,0.28)]',
    cardBorderClass: 'border-zinc-400/25',
    textClass: 'text-zinc-300',
    glowClass: 'bg-zinc-400/15',
    accentHex: '#A1A1AA',
  },
  Rare: {
    tier: 'Rare',
    label: 'Rare',
    weight: 30,
    badgeClass:
      'border-sky-400/60 bg-sky-500/25 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.35)]',
    bannerBorderClass:
      'border-sky-400/50 shadow-[0_0_24px_-6px_rgba(56,189,248,0.45)]',
    avatarRingClass:
      'ring-[3px] ring-sky-400/85 shadow-[0_0_26px_rgba(56,189,248,0.6)]',
    cardBorderClass: 'border-sky-400/40',
    textClass: 'text-sky-300',
    glowClass: 'bg-sky-500/20',
    accentHex: '#38BDF8',
  },
  Epic: {
    tier: 'Epic',
    label: 'Epic',
    weight: 15,
    badgeClass:
      'border-violet-400/70 bg-violet-500/30 text-violet-100 shadow-[0_0_16px_rgba(168,85,247,0.48)]',
    bannerBorderClass:
      'border-violet-400/60 shadow-[0_0_28px_-6px_rgba(168,85,247,0.55)]',
    avatarRingClass: 'epic-ring-glow ring-[3px] ring-violet-400/95',
    cardBorderClass: 'border-violet-400/45',
    textClass: 'text-violet-300',
    glowClass: 'bg-violet-500/25',
    accentHex: '#A855F7',
  },
  Legend: {
    tier: 'Legend',
    label: 'Legendary',
    weight: 5,
    badgeClass:
      'border-amber-300/85 bg-gradient-to-r from-amber-500/85 via-orange-500/80 to-rose-500/80 text-white shadow-[0_0_18px_rgba(251,191,36,0.6)]',
    bannerBorderClass:
      'border-amber-300/70 shadow-[0_0_32px_-4px_rgba(251,191,36,0.55)]',
    avatarRingClass: 'legend-ring-glow ring-[3px] ring-amber-300',
    cardBorderClass: 'border-amber-300/55',
    textClass: 'text-amber-300',
    glowClass: 'bg-amber-400/25',
    accentHex: '#FBBF24',
  },
};

export interface GachaBannerItem {
  id: string;
  name: string;
  subtitle: string;
  rarity: RarityTier;
  imageSrc: string;
  filterClass: string;
  bgGradient: string;
  particleTheme: 'slate' | 'sakura' | 'ember' | 'galaxy' | 'shadow' | 'sharingan';
  motionClass: 'anime-banner-motion-a' | 'anime-banner-motion-b';
  starter?: boolean;
}

export interface GachaAvatarItem {
  id: string;
  name: string;
  subtitle: string;
  rarity: RarityTier;
  imageSrc: string;
  filterClass: string;
  starter?: boolean;
}

// 16 Real Official Anime Battle & Action Banners (Zero AI art)
export const GACHA_BANNERS: GachaBannerItem[] = [
  // NORMAL (4)
  {
    id: 'normal-slate',
    name: 'Naruto Shippuden',
    subtitle: 'Shinobi duel & chakra',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/1735.jpg',
    filterClass: '',
    bgGradient: 'from-[#24160b] via-[#12101a] to-[#08080c]',
    particleTheme: 'ember',
    motionClass: 'anime-banner-motion-a',
    starter: true,
  },
  {
    id: 'normal-mist',
    name: 'Vinland Saga',
    subtitle: 'Pertarungan ksatria utara',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/101348-pivKKffCAwAY.jpg',
    filterClass: '',
    bgGradient: 'from-[#18181f] via-[#101318] to-[#08080c]',
    particleTheme: 'slate',
    motionClass: 'anime-banner-motion-b',
  },
  {
    id: 'normal-opm',
    name: 'One Punch Man',
    subtitle: 'Aksi pukulan maut Saitama',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/21087-sHb9zUZFsHe1.jpg',
    filterClass: '',
    bgGradient: 'from-[#241d0b] via-[#18100d] to-[#08080c]',
    particleTheme: 'ember',
    motionClass: 'anime-banner-motion-a',
  },
  {
    id: 'normal-kaiju',
    name: 'Kaiju No. 8',
    subtitle: 'Pertempuran pasukan anti-kaiju',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/153288-JNsWuMPMAuJL.jpg',
    filterClass: '',
    bgGradient: 'from-[#0a1d26] via-[#0f131f] to-[#08080c]',
    particleTheme: 'slate',
    motionClass: 'anime-banner-motion-b',
  },

  // RARE (4)
  {
    id: 'rare-azure',
    name: 'One Piece',
    subtitle: 'Pertarungan lautan Grand Line',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/21-wf37VakJmZqs.jpg',
    filterClass: '',
    bgGradient: 'from-[#072038] via-[#0c1a30] to-[#07080f]',
    particleTheme: 'galaxy',
    motionClass: 'anime-banner-motion-b',
  },
  {
    id: 'rare-frost',
    name: 'Hunter × Hunter',
    subtitle: 'Benturan Nen Gon & Killua',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/11061-8WkkTZ6duKpq.jpg',
    filterClass: '',
    bgGradient: 'from-[#082236] via-[#0d1f21] to-[#07080f]',
    particleTheme: 'galaxy',
    motionClass: 'anime-banner-motion-a',
  },
  {
    id: 'rare-mob',
    name: 'Mob Psycho 100',
    subtitle: 'Ledakan esper 100%',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/21507-Qx8bGsLXUgLo.jpg',
    filterClass: '',
    bgGradient: 'from-[#0d1c36] via-[#1c1030] to-[#07080f]',
    particleTheme: 'shadow',
    motionClass: 'anime-banner-motion-b',
  },
  {
    id: 'rare-mugen',
    name: 'Demon Slayer: Mugen',
    subtitle: 'Kobaran api Rengoku',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/129874-3ipZzS50i9Ta.jpg',
    filterClass: '',
    bgGradient: 'from-[#2e1209] via-[#1d1016] to-[#07080f]',
    particleTheme: 'ember',
    motionClass: 'anime-banner-motion-a',
  },

  // EPIC (4)
  {
    id: 'epic-monarch',
    name: 'Attack on Titan',
    subtitle: 'Pertarungan pasukan pengintai',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/16498-8jpFCOcDmneX.jpg',
    filterClass: '',
    bgGradient: 'from-[#291712] via-[#1a1324] to-[#08080e]',
    particleTheme: 'ember',
    motionClass: 'anime-banner-motion-a',
  },
  {
    id: 'epic-sakura',
    name: 'Chainsaw Man',
    subtitle: 'Duel iblis berdarah',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/127230-o8IRwCGVr9KW.jpg',
    filterClass: '',
    bgGradient: 'from-[#360c1b] via-[#1d0e28] to-[#08080f]',
    particleTheme: 'ember',
    motionClass: 'anime-banner-motion-b',
  },
  {
    id: 'epic-jjk1',
    name: 'Jujutsu Kaisen',
    subtitle: 'Domain expansion & kutukan',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/113415-jQBSkxWAAk83.jpg',
    filterClass: '',
    bgGradient: 'from-[#220b3d] via-[#13113c] to-[#08080e]',
    particleTheme: 'shadow',
    motionClass: 'anime-banner-motion-a',
  },
  {
    id: 'epic-dbs',
    name: 'Dragon Ball Super',
    subtitle: 'Turnamen kekuatan semesta',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/21175-Qo9gdGPUm4Im.jpg',
    filterClass: '',
    bgGradient: 'from-[#101c42] via-[#2b1038] to-[#08080e]',
    particleTheme: 'galaxy',
    motionClass: 'anime-banner-motion-b',
  },

  // LEGEND (4)
  {
    id: 'legend-crimson',
    name: 'Kimetsu: Yuukaku-hen',
    subtitle: 'Duel klimaks Distrik Hiburan',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/142329-i413SzLmToZN.jpg',
    filterClass: '',
    bgGradient: 'from-[#3b1207] via-[#4a1c06] to-[#0b0708]',
    particleTheme: 'ember',
    motionClass: 'anime-banner-motion-b',
  },
  {
    id: 'legend-galaxy',
    name: 'JJK Season 2',
    subtitle: 'Insiden Shibuya legendaris',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/145064-esDtAY2He7sk.jpg',
    filterClass: '',
    bgGradient: 'from-[#07263d] via-[#26124d] to-[#090812]',
    particleTheme: 'galaxy',
    motionClass: 'anime-banner-motion-a',
  },
  {
    id: 'legend-bleach',
    name: 'Bleach: TYBW',
    subtitle: 'Perang darah seribu tahun',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/116674-l2YlIyJzvGSV.jpg',
    filterClass: '',
    bgGradient: 'from-[#2e0c0d] via-[#1b0e2e] to-[#08080f]',
    particleTheme: 'shadow',
    motionClass: 'anime-banner-motion-a',
  },
  {
    id: 'legend-solo',
    name: 'Solo Leveling',
    subtitle: 'Kebangkitan Shadow Monarch',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/151807-37yfQA3ym8PA.jpg',
    filterClass: '',
    bgGradient: 'from-[#0c1338] via-[#1b0f40] to-[#07080f]',
    particleTheme: 'galaxy',
    motionClass: 'anime-banner-motion-b',
  },
  {
    id: OBITO_SHARINGAN_BANNER_ID,
    name: 'Sharingan Obito',
    subtitle: 'Mangekyou Kamui berputar',
    rarity: 'Legend',
    imageSrc: '',
    filterClass: '',
    bgGradient: 'from-[#2e0508] via-[#140305] to-[#050204]',
    particleTheme: 'sharingan',
    motionClass: 'anime-banner-motion-a',
    starter: true,
  },
];

// 16 Real Official Anime Character Portraits (Zero AI art)
export const GACHA_AVATARS: GachaAvatarItem[] = [
  // NORMAL (4)
  {
    id: 'av-normal-rookie',
    name: 'Naruto Uzumaki',
    subtitle: 'Hokage Ketujuh Konoha',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b17-phjcWCkRuIhu.png',
    filterClass: '',
    starter: true,
  },
  {
    id: 'av-normal-petal',
    name: 'Saitama',
    subtitle: 'Pahlawan satu pukulan',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b73935-ON5d0mAcrItd.jpg',
    filterClass: '',
  },
  {
    id: 'av-normal-tanjiro',
    name: 'Tanjiro Kamado',
    subtitle: 'Pembasmi iblis Hinokami',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b126071-BTNEc1nRIv68.png',
    filterClass: '',
  },
  {
    id: 'av-normal-eren',
    name: 'Eren Yeager',
    subtitle: 'Pengendali Attack Titan',
    rarity: 'Normal',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b40882-dsj7IP943WFF.jpg',
    filterClass: '',
  },

  // RARE (4)
  {
    id: 'av-rare-azure',
    name: 'Sasuke Uchiha',
    subtitle: 'Rival Naruto & Rinnegan',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b13-SISLEw1oAD7a.png',
    filterClass: '',
  },
  {
    id: 'av-rare-frost',
    name: 'Killua Zoldyck',
    subtitle: 'Godspeed kilat Zoldyck',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b27-Z5O02kQUydpT.jpg',
    filterClass: '',
  },
  {
    id: 'av-rare-kakashi',
    name: 'Kakashi Hatake',
    subtitle: 'Ninja Peniru Sharingan',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b85-mkVBh2yjxjmx.png',
    filterClass: '',
  },
  {
    id: 'av-rare-luffy',
    name: 'Monkey D. Luffy',
    subtitle: 'Kapten Topi Jerami',
    rarity: 'Rare',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b40-MNypXsxSRb1R.png',
    filterClass: '',
  },

  // EPIC (4)
  {
    id: 'av-epic-phantom',
    name: 'Itachi Uchiha',
    subtitle: 'Master Mangekyou Sharingan',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b14-9Kb1E5oel1ke.png',
    filterClass: '',
  },
  {
    id: 'av-epic-sakura',
    name: 'Levi Ackerman',
    subtitle: 'Prajurit terkuat manusia',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b45627-CR68RyZmddGG.png',
    filterClass: '',
  },
  {
    id: 'av-epic-zoro',
    name: 'Roronoa Zoro',
    subtitle: 'Pendekar tiga pedang',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b62-S7oAeA9WInjV.png',
    filterClass: '',
  },
  {
    id: 'av-epic-ichigo',
    name: 'Ichigo Kurosaki',
    subtitle: 'Shinigami Bankai Zangetsu',
    rarity: 'Epic',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b5-a7bkJgjhhigE.png',
    filterClass: '',
  },

  // LEGEND (4)
  {
    id: 'av-legend-shogun',
    name: 'Madara Uchiha',
    subtitle: 'Legenda Klan Uchiha',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b53901-HnRKSoHMG5Vg.png',
    filterClass: '',
  },
  {
    id: 'av-legend-galaxy',
    name: 'Satoru Gojo',
    subtitle: 'Penyihir jujutsu terkuat',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b127691-9zqh1xpIubn7.png',
    filterClass: '',
  },
  {
    id: 'av-legend-sukuna',
    name: 'Ryomen Sukuna',
    subtitle: 'Raja Kutukan Legendaris',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b133701-rCQuDpHr3UZL.png',
    filterClass: '',
  },
  {
    id: 'av-legend-jinwoo',
    name: 'Sung Jinwoo',
    subtitle: 'Raja Bayangan Monarch',
    rarity: 'Legend',
    imageSrc: 'https://s4.anilist.co/file/anilistcdn/character/large/b129928-BCEjVaP0AQSw.png',
    filterClass: '',
  },
];

// Map legacy preset IDs to their modern real-anime equivalents
const LEGACY_BANNER_MAP: Record<string, string> = {
  'shadow-monarch': 'epic-monarch',
  'crimson-eclipse': 'legend-crimson',
  'cyber-prism': 'legend-galaxy',
  'sakura-drift': 'epic-sakura',
};

const LEGACY_AVATAR_MAP: Record<string, string> = {
  shadow: 'av-epic-phantom',
  samurai: 'av-legend-shogun',
  galaxy: 'av-legend-galaxy',
  sakura: 'av-epic-sakura',
};

export function normalizeBannerId(id?: string): string {
  if (!id) return STARTER_BANNER_ID;
  if (LEGACY_BANNER_MAP[id]) return LEGACY_BANNER_MAP[id];
  return id;
}

export function normalizeAvatarId(id?: string): string {
  if (!id) return STARTER_AVATAR_ID;
  if (LEGACY_AVATAR_MAP[id]) return LEGACY_AVATAR_MAP[id];
  return id;
}

export function getBannerItemById(id?: string): GachaBannerItem {
  const norm = normalizeBannerId(id);
  return GACHA_BANNERS.find((b) => b.id === norm) || GACHA_BANNERS[0];
}

export function getAvatarItemById(id?: string): GachaAvatarItem | undefined {
  if (!id) return undefined;
  const norm = normalizeAvatarId(id);
  return GACHA_AVATARS.find((a) => a.id === norm);
}

export function isValidRarity(value: unknown): value is RarityTier {
  return value === 'Normal' || value === 'Rare' || value === 'Epic' || value === 'Legend';
}

export function formatPointTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(WATCH_SECONDS_PER_POINT_BLOCK, Math.floor(seconds)));
  const mm = Math.floor(clamped / 60);
  const ss = clamped % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

export interface GachaRollResult {
  kind: 'avatar' | 'banner';
  item: GachaAvatarItem | GachaBannerItem;
  rarity: RarityTier;
  isDuplicate: boolean;
  refund: number;
}

function rollRarity(): RarityTier {
  const r = Math.random() * 100;
  let acc = 0;
  for (const tier of RARITY_ORDER) {
    acc += RARITY_META[tier].weight;
    if (r < acc) return tier;
  }
  return 'Normal';
}

export function rollGachaItem(
  unlockedAvatars: string[],
  unlockedBanners: string[],
): GachaRollResult {
  const rarity = rollRarity();
  const kind: 'avatar' | 'banner' = Math.random() < 0.5 ? 'avatar' : 'banner';
  const pool =
    kind === 'avatar'
      ? GACHA_AVATARS.filter((a) => a.rarity === rarity && !a.starter)
      : GACHA_BANNERS.filter((b) => b.rarity === rarity && !b.starter);

  const fallbackPool =
    kind === 'avatar'
      ? GACHA_AVATARS.filter((a) => !a.starter)
      : GACHA_BANNERS.filter((b) => !b.starter);

  const picked =
    pool[Math.floor(Math.random() * pool.length)] ||
    fallbackPool[Math.floor(Math.random() * fallbackPool.length)] ||
    (kind === 'avatar' ? GACHA_AVATARS[0] : GACHA_BANNERS[0]);

  const ownedList = kind === 'avatar' ? unlockedAvatars : unlockedBanners;
  const isDuplicate = ownedList.includes(picked.id);

  return {
    kind,
    item: picked,
    rarity: picked.rarity,
    isDuplicate,
    refund: isDuplicate ? DUPLICATE_REFUND : 0,
  };
}
