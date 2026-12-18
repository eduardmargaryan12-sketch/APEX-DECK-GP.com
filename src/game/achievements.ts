import type { AchievementDef, AchievementId, AchievementStats, AchievementStoreState } from './types';

const STORAGE_KEY = 'apex_deck_gp_achievements_v1';
export const OWNER_ACHIEVEMENT_GRANT_KEY = 'apex_deck_owner_achievements_granted_v1';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_win',
    title: 'First Win',
    description: 'Finish in 1st place in any race.',
    accentHex: '#F59E0B',
  },
  {
    id: 'perfect_lap',
    title: 'Perfect Lap',
    description: 'Complete a full lap without leaving the track or taking any hits.',
    accentHex: '#10B981',
  },
  {
    id: 'laps_5',
    title: 'Road Runner',
    description: 'Complete 5 total laps across races.',
    accentHex: '#38BDF8',
    target: 5,
    statKey: 'totalLaps',
  },
  {
    id: 'laps_15',
    title: 'Endurance Driver',
    description: 'Complete 15 total laps across races.',
    accentHex: '#8B5CF6',
    target: 15,
    statKey: 'totalLaps',
  },
  {
    id: 'fireball_hit',
    title: 'Direct Hit',
    description: 'Strike a rival racer with a Fireball.',
    accentHex: '#F97316',
  },
  {
    id: 'shield_block',
    title: 'Iron Bumper',
    description: 'Block an incoming attack using Energy Shield.',
    accentHex: '#34D399',
  },
  {
    id: 'wins_5',
    title: 'Podium Regular',
    description: 'Win 5 total races.',
    accentHex: '#EC4899',
    target: 5,
    statKey: 'totalWins',
  },
  {
    id: 'grand_prix_champ',
    title: 'Grand Prix Champion',
    description: 'Finish 1st overall in a 5-Round Grand Prix.',
    accentHex: '#EAB308',
  },
  {
    id: 'laps_30',
    title: 'Century Runner',
    description: 'Complete 30 total laps across every race.',
    accentHex: '#22D3EE',
    target: 30,
    statKey: 'totalLaps',
  },
  {
    id: 'perfect_laps_5',
    title: 'Untouchable',
    description: 'Complete 5 perfect laps with no track faults or hits.',
    accentHex: '#A7F3D0',
    target: 5,
    statKey: 'perfectLaps',
  },
  {
    id: 'wins_10',
    title: 'Double Digits',
    description: 'Win 10 races.',
    accentHex: '#F472B6',
    target: 10,
    statKey: 'totalWins',
  },
  {
    id: 'wins_25',
    title: 'Legend of the Grid',
    description: 'Win 25 races.',
    accentHex: '#FACC15',
    target: 25,
    statKey: 'totalWins',
  },
  {
    id: 'hard_wins_5',
    title: 'Hard-Line Specialist',
    description: 'Win 5 races against Hard AI rivals.',
    accentHex: '#FB7185',
    target: 5,
    statKey: 'hardWins',
  },
  {
    id: 'hard_champ',
    title: 'No Mercy Champion',
    description: 'Win a complete 5-Round Grand Prix on Hard difficulty.',
    accentHex: '#C084FC',
  },
  {
    id: 'combat_master',
    title: 'Combat Master',
    description: 'Land 20 Fireball hits and block 20 incoming attacks.',
    accentHex: '#EF4444',
  },
  {
    id: 'races_50',
    title: 'Veteran Racer',
    description: 'Finish 50 races.',
    accentHex: '#94A3B8',
    target: 50,
    statKey: 'totalRaces',
  },
  {
    id: 'secret_nightmare',
    title: 'Nightmare Crown',
    description: 'Win 10 Hard races in Night or Storm weather.',
    accentHex: '#A78BFA',
    isSecret: true,
  },
  {
    id: 'secret_flawless',
    title: 'Beyond Perfect',
    description: 'Complete 10 perfect laps.',
    accentHex: '#34D399',
    isSecret: true,
  },
  {
    id: 'secret_arsenal',
    title: 'Unstoppable Arsenal',
    description: 'Land 50 Fireball hits and block 50 incoming attacks.',
    accentHex: '#FB7185',
    isSecret: true,
  },
  {
    id: 'secret_overlord',
    title: 'Crown of the Circuit',
    description: 'Win 3 Hard Grand Prix championships.',
    accentHex: '#FBBF24',
    isSecret: true,
  },
  {
    id: 'secret_centurion',
    title: 'One Hundred Victories',
    description: 'Win 100 races.',
    accentHex: '#38BDF8',
    isSecret: true,
  },
];

const DEFAULT_STATS: AchievementStats = {
  totalLaps: 0,
  totalWins: 0,
  totalRaces: 0,
  perfectLaps: 0,
  fireballHits: 0,
  shieldBlocks: 0,
  championshipWins: 0,
  hardWins: 0,
  hardChampionshipWins: 0,
  nightStormHardWins: 0,
};

export function loadAchievementStore(): AchievementStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<AchievementStoreState>) : null;
    const loaded: AchievementStoreState = {
      unlocked: parsed?.unlocked ?? {},
      stats: { ...DEFAULT_STATS, ...(parsed?.stats ?? {}) },
    };
    return window.localStorage.getItem(OWNER_ACHIEVEMENT_GRANT_KEY) === 'true'
      ? grantAllAchievements(loaded).nextState
      : loaded;
  } catch {
    return { unlocked: {}, stats: { ...DEFAULT_STATS } };
  }
}

export function saveAchievementStore(state: AchievementStoreState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetAchievementStore(): AchievementStoreState {
  const fresh: AchievementStoreState = { unlocked: {}, stats: { ...DEFAULT_STATS } };
  saveAchievementStore(fresh);
  return fresh;
}

export function grantAllAchievements(
  current: AchievementStoreState
): { nextState: AchievementStoreState; newlyUnlocked: AchievementDef[] } {
  const now = Date.now();
  const unlocked = { ...current.unlocked };
  const newlyUnlocked: AchievementDef[] = [];

  for (const achievement of ACHIEVEMENTS) {
    if (!unlocked[achievement.id]) {
      unlocked[achievement.id] = now;
      newlyUnlocked.push(achievement);
    }
  }

  const nextState: AchievementStoreState = {
    unlocked,
    stats: {
      ...current.stats,
      totalLaps: Math.max(current.stats.totalLaps, 30),
      totalWins: Math.max(current.stats.totalWins, 100),
      totalRaces: Math.max(current.stats.totalRaces, 50),
      perfectLaps: Math.max(current.stats.perfectLaps, 10),
      fireballHits: Math.max(current.stats.fireballHits, 50),
      shieldBlocks: Math.max(current.stats.shieldBlocks, 50),
      championshipWins: Math.max(current.stats.championshipWins, 3),
      hardWins: Math.max(current.stats.hardWins, 5),
      hardChampionshipWins: Math.max(current.stats.hardChampionshipWins, 3),
      nightStormHardWins: Math.max(current.stats.nightStormHardWins, 10),
    },
  };
  saveAchievementStore(nextState);
  return { nextState, newlyUnlocked };
}

function evaluateNewUnlocks(state: AchievementStoreState): {
  nextState: AchievementStoreState;
  newlyUnlocked: AchievementDef[];
} {
  const now = Date.now();
  const nextUnlocked = { ...state.unlocked };
  const newlyUnlocked: AchievementDef[] = [];
  const s = state.stats;

  const check = (id: AchievementId, condition: boolean) => {
    if (condition && !nextUnlocked[id]) {
      nextUnlocked[id] = now;
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) newlyUnlocked.push(def);
    }
  };

  check('first_win', s.totalWins >= 1);
  check('perfect_lap', s.perfectLaps >= 1);
  check('laps_5', s.totalLaps >= 5);
  check('laps_15', s.totalLaps >= 15);
  check('fireball_hit', s.fireballHits >= 1);
  check('shield_block', s.shieldBlocks >= 1);
  check('wins_5', s.totalWins >= 5);
  check('grand_prix_champ', s.championshipWins >= 1);
  check('laps_30', s.totalLaps >= 30);
  check('perfect_laps_5', s.perfectLaps >= 5);
  check('wins_10', s.totalWins >= 10);
  check('wins_25', s.totalWins >= 25);
  check('hard_wins_5', s.hardWins >= 5);
  check('hard_champ', s.hardChampionshipWins >= 1);
  check('combat_master', s.fireballHits >= 20 && s.shieldBlocks >= 20);
  check('races_50', s.totalRaces >= 50);
  check('secret_nightmare', s.nightStormHardWins >= 10);
  check('secret_flawless', s.perfectLaps >= 10);
  check('secret_arsenal', s.fireballHits >= 50 && s.shieldBlocks >= 50);
  check('secret_overlord', s.hardChampionshipWins >= 3);
  check('secret_centurion', s.totalWins >= 100);

  return {
    nextState: { unlocked: nextUnlocked, stats: s },
    newlyUnlocked,
  };
}

export function applyStatUpdate(
  current: AchievementStoreState,
  updater: (stats: AchievementStats) => AchievementStats
): {
  nextState: AchievementStoreState;
  newlyUnlocked: AchievementDef[];
} {
  const updated: AchievementStoreState = {
    unlocked: { ...current.unlocked },
    stats: updater({ ...current.stats }),
  };
  const res = evaluateNewUnlocks(updated);
  saveAchievementStore(res.nextState);
  return res;
}
