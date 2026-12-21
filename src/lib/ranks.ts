import type {LevelProgress, RankTierInfo} from '../types/anime';

export const RANK_TIERS: RankTierInfo[] = [
  {
    name: 'Warrior',
    minLevel: 1,
    maxLevel: 4,
    badgeClass: 'border-amber-700/50 bg-amber-900/35 text-amber-200',
    barClass: 'from-amber-700 via-amber-500 to-amber-300',
    textClass: 'text-amber-300',
    shortLabel: 'Tier I',
  },
  {
    name: 'Elite',
    minLevel: 5,
    maxLevel: 9,
    badgeClass: 'border-slate-300/40 bg-slate-500/25 text-slate-100',
    barClass: 'from-slate-400 via-sky-300 to-white',
    textClass: 'text-slate-200',
    shortLabel: 'Tier II',
  },
  {
    name: 'Master',
    minLevel: 10,
    maxLevel: 14,
    badgeClass: 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200',
    barClass: 'from-emerald-500 via-teal-400 to-emerald-200',
    textClass: 'text-emerald-300',
    shortLabel: 'Tier III',
  },
  {
    name: 'Grandmaster',
    minLevel: 15,
    maxLevel: 19,
    badgeClass: 'border-cyan-400/45 bg-cyan-500/20 text-cyan-200',
    barClass: 'from-cyan-500 via-sky-400 to-cyan-200',
    textClass: 'text-cyan-300',
    shortLabel: 'Tier IV',
  },
  {
    name: 'Epic',
    minLevel: 20,
    maxLevel: 29,
    badgeClass: 'border-violet-400/50 bg-violet-500/25 text-violet-200',
    barClass: 'from-violet-500 via-purple-400 to-fuchsia-300',
    textClass: 'text-violet-300',
    shortLabel: 'Tier V',
  },
  {
    name: 'Legend',
    minLevel: 30,
    maxLevel: 39,
    badgeClass: 'border-yellow-400/50 bg-yellow-500/20 text-yellow-200',
    barClass: 'from-yellow-500 via-amber-400 to-yellow-200',
    textClass: 'text-yellow-300',
    shortLabel: 'Tier VI',
  },
  {
    name: 'Mythic',
    minLevel: 40,
    maxLevel: 54,
    badgeClass: 'border-fuchsia-400/55 bg-fuchsia-500/25 text-fuchsia-200',
    barClass: 'from-fuchsia-500 via-pink-400 to-amber-300',
    textClass: 'text-fuchsia-300',
    shortLabel: 'Tier VII',
  },
  {
    name: 'Mythical Honor',
    minLevel: 55,
    maxLevel: 69,
    badgeClass: 'border-blue-400/55 bg-blue-500/25 text-sky-100',
    barClass: 'from-blue-500 via-cyan-400 to-indigo-200',
    textClass: 'text-sky-300',
    shortLabel: 'Tier VIII',
  },
  {
    name: 'Mythical Glory',
    minLevel: 70,
    maxLevel: 89,
    badgeClass: 'border-rose-400/60 bg-rose-500/25 text-rose-100',
    barClass: 'from-rose-500 via-orange-400 to-amber-200',
    textClass: 'text-rose-300',
    shortLabel: 'Tier IX',
  },
  {
    name: 'Immortal',
    minLevel: 90,
    maxLevel: null,
    badgeClass: 'border-amber-300/70 bg-gradient-to-r from-rose-500/35 via-amber-400/35 to-fuchsia-500/35 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.35)]',
    barClass: 'from-rose-500 via-amber-300 to-fuchsia-400',
    textClass: 'text-amber-200',
    shortLabel: 'Apex',
  },
];

export function getRankTierByLevel(level: number): {
  current: RankTierInfo;
  next: RankTierInfo | null;
} {
  let currentIdx = 0;
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (level >= RANK_TIERS[i].minLevel) {
      currentIdx = i;
      break;
    }
  }
  return {
    current: RANK_TIERS[currentIdx],
    next: currentIdx < RANK_TIERS.length - 1 ? RANK_TIERS[currentIdx + 1] : null,
  };
}

// Watch-time Level Progression:
// Threshold for level L = 3 * (L - 1)^2 minutes (Lv 1: 0m, Lv 2: 3m, Lv 3: 12m, Lv 5: 48m...)
export function computeLevelProgress(watchSeconds: number): LevelProgress {
  const totalMinutes = Math.floor(Math.max(0, watchSeconds) / 60);
  const level = 1 + Math.floor(Math.sqrt(totalMinutes / 3));
  const currentThresholdMin = 3 * Math.pow(level - 1, 2);
  const nextThresholdMin = 3 * Math.pow(level, 2);
  const span = Math.max(1, nextThresholdMin - currentThresholdMin);
  const earnedInLevel = Math.max(0, totalMinutes - currentThresholdMin);
  const progressPercent = Math.min(100, Math.round((earnedInLevel / span) * 100));
  const remainingMinutes = Math.max(1, nextThresholdMin - totalMinutes);

  const {current, next} = getRankTierByLevel(level);

  return {
    level,
    rank: current.name,
    rankTier: current,
    nextRankName: next?.name,
    levelsToNextRank: next ? Math.max(1, next.minLevel - level) : undefined,
    totalMinutes,
    currentLevelMinutes: currentThresholdMin,
    nextLevelMinutes: nextThresholdMin,
    progressPercent,
    remainingMinutes,
  };
}
