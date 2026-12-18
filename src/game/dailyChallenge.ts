import { ACTIVE_CARD_IDS, PASSIVE_CARD_IDS } from './cards.ts';
import { MAP_ORDER, getCompiledTrack } from './maps.ts';
import {
  REWARD_LIVERIES,
  type AiDifficulty,
  type CardId,
  type DailyChallengeDef,
  type DailyRewardDef,
  type DailyRewardId,
  type DailyStoreState,
  type OwnedCard,
  type WeatherCondition,
} from './types.ts';

const DAILY_STORAGE_KEY = 'apex_deck_daily_store_v1';

const CHALLENGE_TITLES = [
  'Midnight Apex Run',
  'Thermal Overload',
  'Slipstream Gauntlet',
  'Stormfront Circuit',
  'Nitro Velocity Trial',
  'Frostbite Sprint',
  'High-Voltage Grand Prix',
  'Razor Edge Time Attack',
  'Turbo Grid Showdown',
  'Iron Grip Challenge',
];

const DAILY_WEATHERS: WeatherCondition[] = ['CLEAR', 'RAIN', 'NIGHT', 'FOG', 'STORM'];

export const DAILY_REWARDS: DailyRewardDef[] = [
  {
    id: 'daily_first',
    title: 'Daily Contender',
    requirement: 'Finish any Daily Challenge race',
    liveryId: REWARD_LIVERIES[0].id,
    liveryLabel: REWARD_LIVERIES[0].label,
    bodyColor: REWARD_LIVERIES[0].bodyColor,
    trimColor: REWARD_LIVERIES[0].trimColor,
  },
  {
    id: 'daily_win',
    title: 'Circuit Victor',
    requirement: 'Win 1st place in a Daily Challenge',
    liveryId: REWARD_LIVERIES[1].id,
    liveryLabel: REWARD_LIVERIES[1].label,
    bodyColor: REWARD_LIVERIES[1].bodyColor,
    trimColor: REWARD_LIVERIES[1].trimColor,
  },
  {
    id: 'daily_target',
    title: 'Gold Pace',
    requirement: 'Beat the Daily Gold Target Time',
    liveryId: REWARD_LIVERIES[2].id,
    liveryLabel: REWARD_LIVERIES[2].label,
    bodyColor: REWARD_LIVERIES[2].bodyColor,
    trimColor: REWARD_LIVERIES[2].trimColor,
  },
  {
    id: 'daily_veteran',
    title: 'Grand Veteran',
    requirement: 'Complete 3 different Daily Challenges',
    liveryId: REWARD_LIVERIES[3].id,
    liveryLabel: REWARD_LIVERIES[3].label,
    bodyColor: REWARD_LIVERIES[3].bodyColor,
    trimColor: REWARD_LIVERIES[3].trimColor,
  },
];

export function getUtcDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNextUtcMidnightMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, (d || 1) + 1, 0, 0, 0, 0);
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyChallengeForDate(dateKey: string = getUtcDateKey()): DailyChallengeDef {
  const rng = mulberry32(hashString(`apex-deck-daily-${dateKey}`));

  const mapId = MAP_ORDER[Math.floor(rng() * MAP_ORDER.length)];
  const weather = DAILY_WEATHERS[Math.floor(rng() * DAILY_WEATHERS.length)];
  const difficulty: AiDifficulty = rng() < 0.45 ? 'HARD' : 'NORMAL';
  const title = CHALLENGE_TITLES[Math.floor(rng() * CHALLENGE_TITLES.length)];

  // Pick 3 distinct fixed Active cards and 1 fixed Passive card
  const shuffledActives = [...ACTIVE_CARD_IDS].sort(() => rng() - 0.5);
  const pickedActives = shuffledActives.slice(0, 3);
  const upgradeIdx = Math.floor(rng() * 3);

  const fixedActives: OwnedCard[] = pickedActives.map((id, idx) => ({
    id,
    level: idx === upgradeIdx ? 2 : 1,
    cooldownRemaining: 0,
  }));

  const passiveId = PASSIVE_CARD_IDS[Math.floor(rng() * PASSIVE_CARD_IDS.length)];
  const fixedPassives: Partial<Record<CardId, number>> = {
    [passiveId]: 1,
  };

  // Calibrate Gold Target Time directly from compiled track length & weather
  const compiled = getCompiledTrack(mapId);
  const totalDist = compiled.totalLength * compiled.map.laps;
  const baseSpeed = passiveId === 'turbo' ? 428 : 405;
  const weatherPenalty =
    weather === 'STORM' ? 3.0 : weather === 'RAIN' ? 2.0 : weather === 'FOG' ? 1.0 : 0;
  const rawTarget = totalDist / baseSpeed + weatherPenalty;
  const targetTimeSec = Math.round(rawTarget * 2) / 2;

  return {
    dateKey,
    title,
    mapId,
    weather,
    difficulty,
    fixedActives,
    fixedPassives,
    targetTimeSec,
    resetsAtUtc: getNextUtcMidnightMs(dateKey),
  };
}

function generateLocalPlayerId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `dc_${crypto.randomUUID().slice(0, 10)}`;
    }
  } catch {
    // Ignore
  }
  return `dc_${Math.random().toString(36).slice(2, 12)}`;
}

export function loadDailyStore(): DailyStoreState {
  const defaultState: DailyStoreState = {
    completedDates: [],
    bestTimeByDate: {},
    unlockedRewards: [],
    playerId: generateLocalPlayerId(),
  };

  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(defaultState));
      return defaultState;
    }
    const parsed = JSON.parse(raw) as Partial<DailyStoreState>;
    const state: DailyStoreState = {
      completedDates: Array.isArray(parsed.completedDates) ? parsed.completedDates : [],
      bestTimeByDate:
        parsed.bestTimeByDate && typeof parsed.bestTimeByDate === 'object'
          ? parsed.bestTimeByDate
          : {},
      unlockedRewards: Array.isArray(parsed.unlockedRewards) ? parsed.unlockedRewards : [],
      playerId:
        typeof parsed.playerId === 'string' && parsed.playerId.length > 0
          ? parsed.playerId
          : defaultState.playerId,
    };
    return state;
  } catch {
    return defaultState;
  }
}

export function saveDailyStore(store: DailyStoreState): void {
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordDailyCompletion(
  current: DailyStoreState,
  dateKey: string,
  finishTime: number,
  raceRank: number,
  targetTimeSec: number
): { nextStore: DailyStoreState; newlyUnlocked: DailyRewardDef[]; isNewBest: boolean } {
  const prevBest = current.bestTimeByDate[dateKey];
  const roundedTime = Math.round(finishTime * 100) / 100;
  const isNewBest = prevBest === undefined || roundedTime < prevBest;

  const completedDates = current.completedDates.includes(dateKey)
    ? current.completedDates
    : [...current.completedDates, dateKey];

  const bestTimeByDate = {
    ...current.bestTimeByDate,
    [dateKey]: isNewBest ? roundedTime : prevBest,
  };

  const unlockedSet = new Set<DailyRewardId>(current.unlockedRewards);
  const newlyUnlocked: DailyRewardDef[] = [];

  const grant = (id: DailyRewardId) => {
    if (!unlockedSet.has(id)) {
      unlockedSet.add(id);
      const def = DAILY_REWARDS.find((r) => r.id === id);
      if (def) newlyUnlocked.push(def);
    }
  };

  grant('daily_first');
  if (raceRank === 1) grant('daily_win');
  if (roundedTime <= targetTimeSec) grant('daily_target');
  if (completedDates.length >= 3) grant('daily_veteran');

  const nextStore: DailyStoreState = {
    ...current,
    completedDates,
    bestTimeByDate,
    unlockedRewards: Array.from(unlockedSet),
  };
  saveDailyStore(nextStore);

  return { nextStore, newlyUnlocked, isNewBest };
}
