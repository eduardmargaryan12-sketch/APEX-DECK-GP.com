import type { AiDifficulty, CarModelId, WeatherCondition } from './types.ts';

export interface CarModelDef {
  id: CarModelId;
  name: string;
  category: string;
  tagline: string;
  price: number;
  accentHex: string;
  isSecret?: boolean;
  secretClue?: string;
  secretUnlockLabel?: string;
}

export const CAR_CATALOG: CarModelDef[] = [
  {
    id: 'apex_gt',
    name: 'Apex GT',
    category: 'Factory Spec',
    tagline: 'Balanced grand tourer chassis issued to every rookie on the grid.',
    price: 0,
    accentHex: '#10b981',
  },
  {
    id: 'nova_kart',
    name: 'Apex Kart Pro',
    category: 'Pro Kart',
    tagline: 'Lightweight open-frame sprint kart with exposed sidepods and wide slicks.',
    price: 180,
    accentHex: '#34d399',
  },
  {
    id: 'blade_f1',
    name: 'Formula Blade',
    category: 'Open-Wheel',
    tagline: 'Exposed carbon suspension arms, halo cockpit, and sweeping aero wings.',
    price: 250,
    accentHex: '#38bdf8',
  },
  {
    id: 'rally_buggy',
    name: 'Dune Raider',
    category: 'Off-Road Rally',
    tagline: 'Tubular roll-cage chassis with roof light pod, spare tire deck, and wide treads.',
    price: 350,
    accentHex: '#fb923c',
  },
  {
    id: 'venom_hyper',
    name: 'Venom X9',
    category: 'Hypercar',
    tagline: 'Razor wedge nose, dual NACA hood ducts, and split swan-neck rear wing.',
    price: 500,
    accentHex: '#f97316',
  },
  {
    id: 'retro_wedge',
    name: 'Countach 84',
    category: 'Retro Classic',
    tagline: 'Iconic 80s wedge silhouette with pop-up light pods and louvered rear engine deck.',
    price: 600,
    accentHex: '#f43f5e',
  },
  {
    id: 'gt_le_mans',
    name: 'Horizon GT-R',
    category: 'Endurance GT',
    tagline: 'Vented wide-fender endurance racer with roof air snorkel and swan-neck wing.',
    price: 680,
    accentHex: '#60a5fa',
  },
  {
    id: 'drift_coupe',
    name: 'Ronin Widebody',
    category: 'Street Tuner',
    tagline: 'Flared widebody fenders, vented hood louvers, and towering GT aero wing.',
    price: 750,
    accentHex: '#ec4899',
  },
  {
    id: 'twin_catamaran',
    name: 'Manta Twin-Hull',
    category: 'Aero Experimental',
    tagline: 'Split catamaran front pontoons channeling airflow around a suspended cockpit pod.',
    price: 900,
    accentHex: '#06b6d4',
  },
  {
    id: 'monza_speedster',
    name: 'Monza Barchetta',
    category: 'Open Speedster',
    tagline: 'Open-cockpit dual-hump roadster with twin aero screens and forged roll hoops.',
    price: 1050,
    accentHex: '#fb7185',
  },
  {
    id: 'cyber_proto',
    name: 'Volt LMP',
    category: 'Prototype',
    tagline: 'Le Mans endurance canopy with glowing nose light-bar and shark-fin spine.',
    price: 1100,
    accentHex: '#a855f7',
  },
  {
    id: 'armored_truck',
    name: 'Juggernaut Rig',
    category: 'Heavy Spec',
    tagline: 'Armored cab chassis with steel bullbar bumper, twin stacks, and heavy dually rears.',
    price: 1250,
    accentHex: '#94a3b8',
  },
  {
    id: 'titan_muscle',
    name: 'Titan V8',
    category: 'Interceptor',
    tagline: 'Broad muscle stance with supercharger hood scoop and staggered slicks.',
    price: 1500,
    accentHex: '#facc15',
  },
  {
    id: 'stealth_jet',
    name: 'Spectre Stealth',
    category: 'Jet Concept',
    tagline: 'Faceted stealth-delta fuselage with forward canards and twin afterburner vents.',
    price: 1750,
    accentHex: '#6366f1',
  },
  {
    id: 'crown_royale',
    name: 'Aurelia Crown',
    category: 'Prestige GT',
    tagline: 'Long-tail luxury hyper-tourer featuring panoramic glass canopy and gold trim crest.',
    price: 2200,
    accentHex: '#fbbf24',
  },
  {
    id: 'hyper_vortex',
    name: 'Vortex Zen',
    category: 'Hyper Concept',
    tagline: 'Sculpted next-gen hypercar with active butterfly wing and glowing twin tailfins.',
    price: 2600,
    accentHex: '#c084fc',
  },
  // Secret Unlockable Chassis (Not purchasable with CR)
  {
    id: 'phantom_zero',
    name: 'Phantom X-0',
    category: 'Secret · Shadow Stealth',
    tagline: 'Shadow-ops delta stealth arrow forged for midnight storms with glowing violet plasma trim.',
    price: 0,
    accentHex: '#a855f7',
    isSecret: true,
    secretClue: 'Win 1st place in any race during Night or Storm weather.',
    secretUnlockLabel: 'Night / Storm Victory',
  },
  {
    id: 'chrono_hover',
    name: 'Chrono Mag-Lev',
    category: 'Secret · Anti-Grav',
    tagline: 'Wheelless magnetic levitation pod gliding over asphalt on glowing cyan repulsor pads.',
    price: 0,
    accentHex: '#22d3ee',
    isSecret: true,
    secretClue: 'Complete any Perfect Lap (zero off-road faults) or beat the Daily Challenge target.',
    secretUnlockLabel: 'Perfect Lap / Daily Gold',
  },
  {
    id: 'inferno_demon',
    name: 'Hellfire 666',
    category: 'Secret · Interceptor',
    tagline: 'Wicked twin-blower hot-rod wedge with spiked front splitter and blazing crimson vents.',
    price: 0,
    accentHex: '#ef4444',
    isSecret: true,
    secretClue: 'Win a race on Hard AI difficulty or claim the 5-Round Grand Prix Cup.',
    secretUnlockLabel: 'Hard AI Win / Grand Prix Champ',
  },
  {
    id: 'omega_prism',
    name: 'Omega Prism',
    category: 'Secret · Vault Prototype',
    tagline: 'Faceted diamond-prism prototype featuring iridescent gold geometry and tri-blade stabilizer.',
    price: 0,
    accentHex: '#facc15',
    isSecret: true,
    secretClue: 'Own 8+ Garage cars OR crack the Showroom Vault (tap the Vault badge 5x or type APEX).',
    secretUnlockLabel: 'Collector (8+ Cars) / Vault Code',
  },
  {
    id: 'solar_revenant',
    name: 'Solar Revenant',
    category: 'Secret · Eclipse Racer',
    tagline: 'A gold-and-black eclipse prototype with a split solar blade and corona-tailed rear fins.',
    price: 0,
    accentHex: '#f59e0b',
    isSecret: true,
    secretClue: 'Win 3 races on Hard in Night or Storm weather.',
    secretUnlockLabel: 'Nightmare Triple',
  },
  {
    id: 'void_sovereign',
    name: 'Void Sovereign',
    category: 'Secret · Grand Titan',
    tagline: 'A towering void-black sovereign with a crimson crown wing and eight-pointed stabilizers.',
    price: 0,
    accentHex: '#dc2626',
    isSecret: true,
    secretClue: 'Win 15 races and earn 3 Grand Prix Championship wins.',
    secretUnlockLabel: 'Sovereign Champion',
  },
  {
    id: 'quantum_apex',
    name: 'Quantum Apex',
    category: 'Secret · Time Paradox',
    tagline: 'A shifting cyan-white quantum wedge that appears to exist one lap ahead of itself.',
    price: 0,
    accentHex: '#67e8f9',
    isSecret: true,
    secretClue: 'Complete 30 laps and 5 perfect laps.',
    secretUnlockLabel: 'Quantum Veteran',
  },
  {
    id: 'storm_wraith',
    name: 'Storm Wraith',
    category: 'Secret · Combat Phantom',
    tagline: 'A jagged electric-blue wraith built to punish attacks and block every counterstrike.',
    price: 0,
    accentHex: '#818cf8',
    isSecret: true,
    secretClue: 'Land 20 Fireball hits and block 20 incoming attacks.',
    secretUnlockLabel: 'Combat Apocalypse',
  },
  {
    id: 'apex_overlord',
    name: 'Apex Overlord',
    category: 'Secret · Ultimate Spec',
    tagline: 'The ultimate royal-purple racing machine, reserved for a flawless Hard Grand Prix.',
    price: 0,
    accentHex: '#c084fc',
    isSecret: true,
    secretClue: 'Win a complete 5-Round Grand Prix on Hard difficulty.',
    secretUnlockLabel: 'Hard Grand Prix Overlord',
  },
  {
    id: 'owner_car',
    name: 'The Owner Car',
    category: "Owner's Signature",
    tagline: 'A gold-trimmed, unstoppable hypercar with unmatched speed and total ability immunity.',
    price: 0,
    accentHex: '#facc15',
    isSecret: true,
    secretClue: 'Win 25 races to unlock this ultimate car.',
    secretUnlockLabel: 'Win 25 Races',
  },
];

export const SECRET_CARS = CAR_CATALOG.filter((car) => car.isSecret);
export const BUYABLE_CARS = CAR_CATALOG.filter((car) => !car.isSecret);

export interface GarageStoreState {
  credits: number;
  unlockedCars: CarModelId[];
  equippedCar: CarModelId;
}

const GARAGE_STORAGE_KEY = 'apex_deck_garage_v1';
const STARTER_CREDITS = 300;

export function isValidCarModelId(raw: unknown): raw is CarModelId {
  return (
    typeof raw === 'string' && CAR_CATALOG.some((model) => model.id === raw)
  );
}

export function getCarModelDef(id?: CarModelId | null): CarModelDef {
  return CAR_CATALOG.find((m) => m.id === id) ?? CAR_CATALOG[0];
}

export function loadGarageStore(): GarageStoreState {
  const fallback: GarageStoreState = {
    credits: STARTER_CREDITS,
    unlockedCars: ['apex_gt'],
    equippedCar: 'apex_gt',
  };

  try {
    const raw = localStorage.getItem(GARAGE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GarageStoreState> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const credits =
      typeof parsed.credits === 'number' &&
      Number.isFinite(parsed.credits) &&
      parsed.credits >= 0
        ? Math.floor(parsed.credits)
        : STARTER_CREDITS;

    const unlockedSet = new Set<CarModelId>(['apex_gt']);
    if (Array.isArray(parsed.unlockedCars)) {
      for (const item of parsed.unlockedCars) {
        if (isValidCarModelId(item)) unlockedSet.add(item);
      }
    }
    const unlockedCars = Array.from(unlockedSet);

    const equippedCar: CarModelId =
      isValidCarModelId(parsed.equippedCar) && unlockedSet.has(parsed.equippedCar)
        ? parsed.equippedCar
        : 'apex_gt';

    return { credits, unlockedCars, equippedCar };
  } catch {
    return fallback;
  }
}

export function saveGarageStore(store: GarageStoreState): void {
  try {
    localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage error
  }
}

export function grantAllGarageCars(store: GarageStoreState): GarageStoreState {
  const nextStore: GarageStoreState = {
    ...store,
    unlockedCars: CAR_CATALOG.map((car) => car.id),
  };
  saveGarageStore(nextStore);
  return nextStore;
}

export function purchaseCarModel(
  store: GarageStoreState,
  carId: CarModelId
): { nextStore: GarageStoreState; purchased: boolean } {
  const def = getCarModelDef(carId);
  if (store.unlockedCars.includes(carId)) {
    const nextStore: GarageStoreState = { ...store, equippedCar: carId };
    saveGarageStore(nextStore);
    return { nextStore, purchased: false };
  }
  if (def.isSecret) {
    return { nextStore: store, purchased: false };
  }
  if (store.credits < def.price) {
    return { nextStore: store, purchased: false };
  }
  const nextStore: GarageStoreState = {
    credits: store.credits - def.price,
    unlockedCars: [...store.unlockedCars, carId],
    equippedCar: carId,
  };
  saveGarageStore(nextStore);
  return { nextStore, purchased: true };
}

export function equipCarModel(
  store: GarageStoreState,
  carId: CarModelId
): GarageStoreState {
  if (!store.unlockedCars.includes(carId)) return store;
  const nextStore: GarageStoreState = { ...store, equippedCar: carId };
  saveGarageStore(nextStore);
  return nextStore;
}

export interface SecretUnlockContext {
  perfectLap?: boolean;
  wonRace?: boolean;
  weather?: WeatherCondition | null;
  difficulty?: AiDifficulty;
  wonChampionship?: boolean;
  beatDailyTarget?: boolean;
  vaultEasterEgg?: boolean;
  totalLaps?: number;
  perfectLaps?: number;
  totalWins?: number;
  fireballHits?: number;
  shieldBlocks?: number;
  hardWins?: number;
  hardChampionshipWins?: number;
  nightStormHardWins?: number;
  championshipWins?: number;
}

export function evaluateSecretCarUnlocks(
  store: GarageStoreState,
  ctx: SecretUnlockContext
): { nextStore: GarageStoreState; newlyUnlocked: CarModelDef[] } {
  const unlockedSet = new Set<CarModelId>(store.unlockedCars);
  const newlyUnlocked: CarModelDef[] = [];

  const tryUnlock = (id: CarModelId) => {
    if (!unlockedSet.has(id)) {
      unlockedSet.add(id);
      newlyUnlocked.push(getCarModelDef(id));
    }
  };

  if (ctx.wonRace && (ctx.weather === 'NIGHT' || ctx.weather === 'STORM')) {
    tryUnlock('phantom_zero');
  }

  if (ctx.perfectLap || ctx.beatDailyTarget) {
    tryUnlock('chrono_hover');
  }

  if ((ctx.wonRace && ctx.difficulty === 'HARD') || ctx.wonChampionship) {
    tryUnlock('inferno_demon');
  }

  if (unlockedSet.size >= 12 || ctx.vaultEasterEgg) {
    tryUnlock('omega_prism');
  }

  if ((ctx.nightStormHardWins ?? 0) >= 3) {
    tryUnlock('solar_revenant');
  }

  if ((ctx.totalWins ?? 0) >= 15 && (ctx.championshipWins ?? 0) >= 3) {
    tryUnlock('void_sovereign');
  }

  if ((ctx.totalLaps ?? 0) >= 30 && (ctx.perfectLaps ?? 0) >= 5) {
    tryUnlock('quantum_apex');
  }

  if ((ctx.fireballHits ?? 0) >= 20 && (ctx.shieldBlocks ?? 0) >= 20) {
    tryUnlock('storm_wraith');
  }

  if ((ctx.hardChampionshipWins ?? 0) >= 1) {
    tryUnlock('apex_overlord');
  }

  if ((ctx.totalWins ?? 0) >= 25) {
    tryUnlock('owner_car');
  }

  if (newlyUnlocked.length === 0) {
    return { nextStore: store, newlyUnlocked: [] };
  }

  const nextStore: GarageStoreState = {
    ...store,
    unlockedCars: Array.from(unlockedSet),
  };
  saveGarageStore(nextStore);
  return { nextStore, newlyUnlocked };
}

export function computeRaceCreditPayout(params: {
  rank: number;
  wonChampionship?: boolean;
  beatDailyTarget?: boolean;
}): number {
  const baseByRank =
    params.rank === 1
      ? 250
      : params.rank === 2
        ? 160
        : params.rank === 3
          ? 110
          : 75;
  const champBonus = params.wonChampionship ? 120 : 0;
  const dailyBonus = params.beatDailyTarget ? 80 : 0;
  return baseByRank + champBonus + dailyBonus;
}

export function awardGarageCredits(
  store: GarageStoreState,
  amount: number
): GarageStoreState {
  if (!Number.isFinite(amount) || amount <= 0) return store;
  const nextStore: GarageStoreState = {
    ...store,
    credits: store.credits + Math.floor(amount),
  };
  saveGarageStore(nextStore);
  return nextStore;
}
