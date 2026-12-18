import type { CardDef, CardId, OwnedCard } from './types';

export const CARDS: Record<CardId, CardDef> = {
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    kind: 'ACTIVE',
    cooldown: 6.5,
    accentHex: '#F97316',
    imageUrl: '/src/assets/images/card_fireball_1795612009118.jpg',
    shortTag: 'Attack · Slows Hit Car',
    description:
      'Launch a homing fireball ahead. Explodes on impact to scorch and slow the struck car by 55% for 2.6s.',
    upgradeNote: '+0.6s slow duration, faster projectile, -0.8s cooldown per level',
  },
  boost: {
    id: 'boost',
    name: 'Nitro Boost',
    kind: 'ACTIVE',
    cooldown: 6.0,
    accentHex: '#0EA5E9',
    imageUrl: '/src/assets/images/card_nitro_boost_1795612010352.jpg',
    shortTag: 'Speed · +46% Velocity',
    description:
      'Ignite twin nitro burners for +46% top speed and instant thrust for 2.3s.',
    upgradeNote: '+8% boost speed and +0.4s duration per level',
  },
  frost: {
    id: 'frost',
    name: 'Frost Shard',
    kind: 'ACTIVE',
    cooldown: 7.0,
    accentHex: '#38BDF8',
    imageUrl: '/src/assets/images/card_frost_shard_1795612009486.jpg',
    shortTag: 'Attack · Freeze & Wobble',
    description:
      'Fire an icy lance ahead that chills the target car, slowing it by 50% and shaking its steering.',
    upgradeNote: '+0.6s chill duration and wider impact radius per level',
  },
  shield: {
    id: 'shield',
    name: 'Energy Shield',
    kind: 'ACTIVE',
    cooldown: 8.5,
    accentHex: '#10B981',
    imageUrl: '/src/assets/images/card_energy_shield_1795612011152.jpg',
    shortTag: 'Defense · Blocks Attacks',
    description:
      'Deploy a 3.6s forcefield that blocks incoming Fireballs, Frost, Oil, and EMPs while bumping rivals away.',
    upgradeNote: '+0.8s shield duration and -0.8s cooldown per level',
  },
  emp: {
    id: 'emp',
    name: 'Shockwave EMP',
    kind: 'ACTIVE',
    cooldown: 8.0,
    accentHex: '#EAB308',
    imageUrl: '/src/assets/images/card_shockwave_emp_1795612011396.jpg',
    shortTag: 'Area · Zaps Nearby Cars',
    description:
      'Release an electric pulse around your car that zaps rivals within 240px and slows them by 45%.',
    upgradeNote: '+45px blast radius and +0.5s slow per level',
  },
  oil: {
    id: 'oil',
    name: 'Oil Slick',
    kind: 'ACTIVE',
    cooldown: 6.5,
    accentHex: '#94A3B8',
    imageUrl: '/src/assets/images/card_oil_slick_1795612010835.jpg',
    shortTag: 'Trap · Rear Hazard',
    description:
      'Drop a slippery oil puddle behind your rear bumper. Trailing rivals spin and lose 50% speed.',
    upgradeNote: 'Larger puddle radius and longer trap duration per level',
  },
  magnet: {
    id: 'magnet',
    name: 'Slipstream Pull',
    kind: 'ACTIVE',
    cooldown: 7.5,
    accentHex: '#EC4899',
    imageUrl: '/src/assets/images/card_slipstream_pull_1795612010619.jpg',
    shortTag: 'Utility · Catch Leader',
    description:
      'Tether onto the nearest car ahead, surging forward (+30% speed) while sapping 15% of their speed.',
    upgradeNote: 'Stronger pull speed and +0.5s tether duration per level',
  },
  plasma: {
    id: 'plasma',
    name: 'Plasma Twin-Shot',
    kind: 'ACTIVE',
    cooldown: 7.0,
    accentHex: '#F43F5E',
    imageUrl: '/src/assets/images/card_plasma_shot_1795713412045.jpg',
    shortTag: 'Attack · Twin Laser',
    description:
      'Fire two high-velocity plasma bolts ahead in a tight spread that scorch and slow struck rivals by 48%.',
    upgradeNote: '+90 bolt speed, wider hit radius, and +0.45s slow per level',
  },
  mines: {
    id: 'mines',
    name: 'Proximity Mines',
    kind: 'ACTIVE',
    cooldown: 7.5,
    accentHex: '#FB7185',
    imageUrl: '/src/assets/images/card_proximity_mines_1795713413437.jpg',
    shortTag: 'Trap · Explosive Cluster',
    description:
      'Drop 2 armed shock mines behind your rear bumper that detonate on trailing rivals, spinning them out.',
    upgradeNote: '+1 extra mine deployed and wider blast trigger radius per level',
  },
  warp: {
    id: 'warp',
    name: 'Phase Blink',
    kind: 'ACTIVE',
    cooldown: 8.0,
    accentHex: '#A855F7',
    imageUrl: '/src/assets/images/card_phase_blink_1795713412691.jpg',
    shortTag: 'Utility · Warp Ahead',
    description:
      'Teleport 210px forward along the racing line, clearing active slows and phasing past traffic.',
    upgradeNote: '+45px blink distance and longer post-warp speed burst per level',
  },
  overdrive: {
    id: 'overdrive',
    name: 'Apex Overdrive',
    kind: 'ACTIVE',
    cooldown: 9.0,
    accentHex: '#14B8A6',
    imageUrl: '/src/assets/images/card_apex_overdrive_1795713414065.jpg',
    shortTag: 'Hybrid · Surge + Cleanse',
    description:
      'Purge all slows and spins instantly, gain 2.6s of +34% overdrive speed, and deploy a brief bump guard.',
    upgradeNote: '+0.6s duration, +6% overdrive pace, and longer guard per level',
  },
  grip: {
    id: 'grip',
    name: 'Apex Tires',
    kind: 'PASSIVE',
    cooldown: 0,
    accentHex: '#22C55E',
    imageUrl: '/src/assets/images/card_apex_tires_1795612012526.jpg',
    shortTag: 'Passive · Cornering',
    description:
      'Permanent +16% cornering grip, sharper drift control, and +25% off-road traction.',
    upgradeNote: 'Stacks up to Level 3 for razor-sharp handling',
  },
  turbo: {
    id: 'turbo',
    name: 'Twin Turbo',
    kind: 'PASSIVE',
    cooldown: 0,
    accentHex: '#F59E0B',
    imageUrl: '/src/assets/images/card_twin_turbo_1795612012477.jpg',
    shortTag: 'Passive · Top Speed',
    description:
      'Permanent +9% base top speed and +14% engine acceleration across all tracks.',
    upgradeNote: 'Stacks up to Level 3 for blistering straight-line pace',
  },
  cooldown: {
    id: 'cooldown',
    name: 'Quick Reload',
    kind: 'PASSIVE',
    cooldown: 0,
    accentHex: '#8B5CF6',
    imageUrl: '/src/assets/images/card_quick_reload_1795612027676.jpg',
    shortTag: 'Passive · Card Haste',
    description:
      'Reduces cooldowns on all your Active Ability Cards by 20% permanently.',
    upgradeNote: 'Stacks up to Level 3 (up to 48% faster card recharge)',
  },
  aerobrake: {
    id: 'aerobrake',
    name: 'Aero Draft',
    kind: 'PASSIVE',
    cooldown: 0,
    accentHex: '#06B6D4',
    imageUrl: '/src/assets/images/card_aero_draft_1795713414594.jpg',
    shortTag: 'Passive · Draft & Resist',
    description:
      'Gain +14% slipstream speed when trailing rivals and recover 35% faster from incoming slow effects.',
    upgradeNote: 'Stacks up to Level 3 for +24% draft pace and faster slow recovery',
  },
  bounty: {
    id: 'bounty',
    name: 'Kinetic Dynamo',
    kind: 'PASSIVE',
    cooldown: 0,
    accentHex: '#E879F9',
    imageUrl: '/src/assets/images/card_kinetic_dynamo_1795713415026.jpg',
    shortTag: 'Passive · Drift Recharge',
    description:
      'Drifting through corners or riding a Nitro Boost recharges all active ability cooldowns 65% faster.',
    upgradeNote: 'Stacks up to Level 3 (up to 195% faster recharge while drifting)',
  },
};

export const ALL_CARD_IDS = Object.keys(CARDS) as CardId[];
export const ACTIVE_CARD_IDS = ALL_CARD_IDS.filter((id) => CARDS[id].kind === 'ACTIVE');
export const PASSIVE_CARD_IDS = ALL_CARD_IDS.filter((id) => CARDS[id].kind === 'PASSIVE');

export function getEffectiveCooldown(cardId: CardId, level: number, cooldownPassiveLvl: number): number {
  const base = CARDS[cardId].cooldown;
  if (base <= 0) return 0;
  const levelDiscount = (level - 1) * 0.7;
  const hasteFactor = Math.pow(0.8, cooldownPassiveLvl);
  return Math.max(2.4, (base - levelDiscount) * hasteFactor);
}

/**
 * Generates 3 balanced draft choices for the player before each round.
 * Round 1 offers 1 offense, 1 speed/mobility, and 1 defensive/tactical card.
 */
export function generateDraftChoices(
  roundIndex: number,
  ownedActives: OwnedCard[],
  passiveLevels: Partial<Record<CardId, number>>
): CardDef[] {
  if (roundIndex === 0 && ownedActives.length === 0) {
    const offensePool: CardId[] = ['fireball', 'plasma', 'frost', 'emp'];
    const mobilityPool: CardId[] = ['boost', 'warp', 'overdrive'];
    const tacticalPool: CardId[] = ['shield', 'mines', 'oil', 'magnet'];
    const first = offensePool[Math.floor(Math.random() * offensePool.length)];
    const second = mobilityPool[Math.floor(Math.random() * mobilityPool.length)];
    const third = tacticalPool[Math.floor(Math.random() * tacticalPool.length)];
    return [CARDS[first], CARDS[second], CARDS[third]];
  }

  const ownedMap = new Map(ownedActives.map((c) => [c.id, c.level]));
  const eligible: CardId[] = [];

  for (const id of ALL_CARD_IDS) {
    const def = CARDS[id];
    if (def.kind === 'ACTIVE') {
      const lvl = ownedMap.get(id) ?? 0;
      if (lvl < 3) eligible.push(id);
    } else {
      const lvl = passiveLevels[id] ?? 0;
      if (lvl < 3) eligible.push(id);
    }
  }

  // Shuffle eligible pool
  const pool = [...eligible].sort(() => Math.random() - 0.5);
  const chosen: CardId[] = [];

  // Ensure at least 1 unowned active or upgradeable active if player has < 3 actives
  if (ownedActives.length < 3) {
    const unownedActive = pool.find((id) => CARDS[id].kind === 'ACTIVE' && !ownedMap.has(id));
    if (unownedActive) chosen.push(unownedActive);
  }

  for (const id of pool) {
    if (chosen.length >= 3) break;
    if (!chosen.includes(id)) chosen.push(id);
  }

  // Fallback if everything maxed
  while (chosen.length < 3) {
    const fallback = ALL_CARD_IDS[chosen.length % ALL_CARD_IDS.length];
    if (!chosen.includes(fallback)) chosen.push(fallback);
    else break;
  }

  return chosen.map((id) => CARDS[id]);
}
