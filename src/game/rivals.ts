import type { CardId, RivalPersonality } from './types.ts';

export interface RivalPersonalityMeta {
  id: RivalPersonality;
  label: string;
  roleTitle: string;
  accentHex: string;
  summary: string;
  activeDeck: CardId[];
  passiveCard: CardId;
  cooldownMultiplier: number;
  telegraphDuration: number;
  laneAggression: number;
}

export const RIVAL_PROFILES: Record<RivalPersonality, RivalPersonalityMeta> = {
  AGGRESSIVE: {
    id: 'AGGRESSIVE',
    label: 'Aggressive',
    roleTitle: 'Hunter',
    accentHex: '#ef4444',
    summary:
      'Hunts leaders with Fireballs and Twin Plasma shots, triggers close EMPs, and charges hard.',
    activeDeck: ['fireball', 'plasma', 'emp'],
    passiveCard: 'turbo',
    cooldownMultiplier: 0.84,
    telegraphDuration: 0.48,
    laneAggression: 1.25,
  },
  DEFENSIVE: {
    id: 'DEFENSIVE',
    label: 'Defensive',
    roleTitle: 'Guardian',
    accentHex: '#3b82f6',
    summary:
      'Deploys Energy Shields against threats and lays Proximity Mines and Frost Traps to hold position.',
    activeDeck: ['shield', 'mines', 'frost'],
    passiveCard: 'grip',
    cooldownMultiplier: 1.0,
    telegraphDuration: 0.55,
    laneAggression: 0.75,
  },
  STRATEGIC: {
    id: 'STRATEGIC',
    label: 'Strategic',
    roleTitle: 'Tactician',
    accentHex: '#eab308',
    summary:
      'Chains Phase Blink warps with Apex Overdrive surges and Slipstream pulls to ambush on straights.',
    activeDeck: ['warp', 'overdrive', 'magnet'],
    passiveCard: 'cooldown',
    cooldownMultiplier: 0.94,
    telegraphDuration: 0.52,
    laneAggression: 1.0,
  },
};

export interface RivalDriverTemplate {
  id: string;
  name: string;
  bodyColor: string;
  trimColor: string;
  number: string;
  skill: number;
  personality: RivalPersonality;
}

export const SOLO_RIVAL_ROSTER: RivalDriverTemplate[] = [
  {
    id: 'ai_1',
    name: 'Viper',
    bodyColor: '#ef4444',
    trimColor: '#fecaca',
    number: '07',
    skill: 0.96,
    personality: 'AGGRESSIVE',
  },
  {
    id: 'ai_2',
    name: 'Cobalt',
    bodyColor: '#3b82f6',
    trimColor: '#bfdbfe',
    number: '14',
    skill: 0.92,
    personality: 'DEFENSIVE',
  },
  {
    id: 'ai_3',
    name: 'Mantis',
    bodyColor: '#eab308',
    trimColor: '#fef08a',
    number: '22',
    skill: 0.88,
    personality: 'STRATEGIC',
  },
];

export const MP_BOT_TEMPLATES: RivalDriverTemplate[] = [
  ...SOLO_RIVAL_ROSTER,
  {
    id: 'ai_4',
    name: 'Nova',
    bodyColor: '#a855f7',
    trimColor: '#e9d5ff',
    number: '33',
    skill: 0.9,
    personality: 'STRATEGIC',
  },
];
