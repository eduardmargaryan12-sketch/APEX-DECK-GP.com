export type GamePhase =
  | 'TITLE_MENU'
  | 'SOLO_DIFFICULTY'
  | 'CARD_DRAFT'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'CHAMPIONSHIP_OVER';

export type GameMode = 'CHAMPIONSHIP' | 'QUICK_RACE' | 'DAILY_CHALLENGE';

export type AiDifficulty = 'EASY' | 'NORMAL' | 'HARD';

export type RivalPersonality = 'AGGRESSIVE' | 'DEFENSIVE' | 'STRATEGIC';

export type TeamSide = 'BLUE' | 'RED';

export type PartyMatchMode = '1v1' | '2v2' | '3v3' | '4v4' | 'FFA';

export type WeatherCondition = 'CLEAR' | 'RAIN' | 'NIGHT' | 'FOG' | 'STORM';

export type ControlMode = 'AUTO' | 'TOUCH' | 'KEYBOARD';

export type CarModelId =
  | 'apex_gt'
  | 'nova_kart'
  | 'blade_f1'
  | 'rally_buggy'
  | 'venom_hyper'
  | 'retro_wedge'
  | 'gt_le_mans'
  | 'drift_coupe'
  | 'twin_catamaran'
  | 'monza_speedster'
  | 'cyber_proto'
  | 'armored_truck'
  | 'titan_muscle'
  | 'stealth_jet'
  | 'crown_royale'
  | 'hyper_vortex'
  | 'phantom_zero'
  | 'chrono_hover'
  | 'inferno_demon'
  | 'omega_prism'
  | 'solar_revenant'
  | 'void_sovereign'
  | 'quantum_apex'
  | 'storm_wraith'
  | 'apex_overlord'
  | 'owner_car';

export type MapId =
  | 'sunstone'
  | 'dune_canyon'
  | 'glacier_pass'
  | 'harbor_docks'
  | 'timber_ridge';

export type CardKind = 'ACTIVE' | 'PASSIVE';

export type CardId =
  | 'fireball'
  | 'boost'
  | 'frost'
  | 'shield'
  | 'emp'
  | 'oil'
  | 'magnet'
  | 'plasma'
  | 'mines'
  | 'warp'
  | 'overdrive'
  | 'grip'
  | 'turbo'
  | 'cooldown'
  | 'aerobrake'
  | 'bounty';

export interface CardDef {
  id: CardId;
  name: string;
  kind: CardKind;
  cooldown: number; // seconds, 0 for passives
  accentHex: string;
  imageUrl: string;
  shortTag: string;
  description: string;
  upgradeNote: string;
}

export interface OwnedCard {
  id: CardId;
  level: number; // 1..3
  cooldownRemaining: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface SplineSample {
  x: number;
  y: number;
  tx: number; // unit tangent x
  ty: number; // unit tangent y
  nx: number; // unit normal x
  ny: number; // unit normal y
  dist: number; // cumulative arc length from start
  t: number; // normalized [0, 1)
}

export interface TrackProp {
  kind:
    | 'tree_palm'
    | 'tree_pine'
    | 'rock'
    | 'cactus'
    | 'grandstand'
    | 'container'
    | 'crane'
    | 'snowbank'
    | 'pond';
  x: number;
  y: number;
  angle: number;
  scale: number;
  color?: string;
}

export interface IceZone {
  tStart: number;
  tEnd: number;
}

export interface TrackTheme {
  groundColor: string;
  groundDetailColor: string;
  asphaltColor: string;
  asphaltEdgeColor: string;
  curbColorA: string;
  curbColorB: string;
  centerLineColor: string;
  guardColor: string;
  waterColor?: string;
}

export interface TrackMap {
  id: MapId;
  name: string;
  subtitle: string;
  laps: number;
  roadWidth: number;
  worldWidth: number;
  worldHeight: number;
  difficultyLabel: string;
  theme: TrackTheme;
  controlPoints: Vec2[];
  iceZones: IceZone[];
  props: TrackProp[];
}

export interface CompiledTrack {
  map: TrackMap;
  samples: SplineSample[];
  totalLength: number;
  minimapPoints: Vec2[];
}

export interface CarState {
  id: string;
  name: string;
  isPlayer: boolean;
  team?: TeamSide | null;
  bodyColor: string;
  trimColor: string;
  customLivery?: CustomLiveryData | null;
  carModel?: CarModelId;
  number: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  steerAngle: number;
  speed: number;
  isDrifting: boolean;
  // Track progress
  sampleIndex: number;
  trackT: number; // 0..1
  lap: number; // 1-indexed current lap
  maxSectorReached: number; // 0..3 anti-cheat sectors per lap
  totalProgress: number; // lap + trackT for live ranking
  finished: boolean;
  finishTime: number;
  rank: number; // 1..4
  // Effects
  boostTimer: number;
  boostPower: number;
  slowTimer: number;
  slowFactor: number; // e.g., 0.45 means 45% of normal speed
  slowSourceName: string;
  shieldTimer: number;
  magnetTimer: number;
  magnetTargetId: string | null;
  spinTimer: number;
  hitFlashTimer: number;
  squashX: number;
  squashY: number;
  // AI state
  rivalPersonality?: RivalPersonality | null;
  aiLaneOffset: number;
  aiSkill: number;
  aiAbilityCooldown: number;
  aiTelegraphTimer: number;
  aiTelegraphCard: CardId | null;
  // Cards
  activeCards: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
}

export interface Projectile {
  id: number;
  kind: 'fireball' | 'frost' | 'plasma';
  ownerId: string;
  ownerColor: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  life: number;
  powerLevel: number;
  targetId: string | null;
}

export interface TrackHazard {
  id: number;
  kind: 'oil' | 'mine';
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  color: string;
  width?: number;
}

export interface ActiveBanner {
  id: number;
  text: string;
  accent: string;
  ttl: number;
}

export interface HudSnapshot {
  countdown: number; // 3, 2, 1, 0 (GO), -1 (racing)
  countdownLabel: string;
  raceTime: number;
  rank: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  speedKmh: number;
  activeCards: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
  statusEffects: {
    boost: number;
    shield: number;
    slow: number;
    magnet: number;
  };
  minimapCars: Array<{
    id: string;
    isPlayer: boolean;
    x: number;
    y: number;
    color: string;
  }>;
  banner: ActiveBanner | null;
  isDrifting: boolean;
  weather: WeatherCondition;
  incomingWeather?: WeatherCondition | null;
}

export interface CarStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  team?: TeamSide | null;
  rivalPersonality?: RivalPersonality | null;
  bodyColor: string;
  number: string;
  rank: number;
  finishTime: number;
  roundPoints: number;
  totalPoints: number;
}

export interface AbilityCastRecord {
  carId: string;
  carName: string;
  bodyColor: string;
  isPlayer: boolean;
  cardId: CardId;
  x: number;
  y: number;
  trackT: number;
  lap: number;
  raceTime: number;
  hits?: number;
}

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  autoGas: boolean;
  easyAssist: boolean;
  useSlotJustPressed: [boolean, boolean, boolean];
  useAnyJustPressed: boolean;
}

export type AchievementId =
  | 'first_win'
  | 'perfect_lap'
  | 'laps_5'
  | 'laps_15'
  | 'fireball_hit'
  | 'shield_block'
  | 'wins_5'
  | 'grand_prix_champ'
  | 'laps_30'
  | 'perfect_laps_5'
  | 'wins_10'
  | 'wins_25'
  | 'hard_wins_5'
  | 'hard_champ'
  | 'combat_master'
  | 'races_50'
  | 'secret_nightmare'
  | 'secret_flawless'
  | 'secret_arsenal'
  | 'secret_overlord'
  | 'secret_centurion';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  accentHex: string;
  isSecret?: boolean;
  target?: number;
  statKey?: keyof AchievementStats;
}

export interface AchievementStats {
  totalLaps: number;
  totalWins: number;
  totalRaces: number;
  perfectLaps: number;
  fireballHits: number;
  shieldBlocks: number;
  championshipWins: number;
  hardWins: number;
  hardChampionshipWins: number;
  nightStormHardWins: number;
}

export interface AchievementStoreState {
  unlocked: Partial<Record<AchievementId, number>>;
  stats: AchievementStats;
}

export const CUSTOM_LIVERY_COLS = 16;
export const CUSTOM_LIVERY_ROWS = 10;
export const CUSTOM_LIVERY_SIZE = CUSTOM_LIVERY_COLS * CUSTOM_LIVERY_ROWS;

export interface CustomLiveryData {
  baseColor: string;
  pixels: string[];
}

export interface CarLivery {
  id: string;
  label: string;
  bodyColor: string;
  trimColor: string;
}

export const CAR_LIVERIES: CarLivery[] = [
  { id: 'emerald', label: 'Apex Green', bodyColor: '#10b981', trimColor: '#d1fae5' },
  { id: 'crimson', label: 'Viper Red', bodyColor: '#ef4444', trimColor: '#fecaca' },
  { id: 'cobalt', label: 'Cobalt Blue', bodyColor: '#3b82f6', trimColor: '#bfdbfe' },
  { id: 'amber', label: 'Solar Gold', bodyColor: '#f59e0b', trimColor: '#fef08a' },
  { id: 'violet', label: 'Hyper Violet', bodyColor: '#8b5cf6', trimColor: '#ddd6fe' },
  { id: 'cyan', label: 'Glacier Cyan', bodyColor: '#06b6d4', trimColor: '#cffafe' },
];

export const REWARD_LIVERIES: CarLivery[] = [
  { id: 'solar_chrome', label: 'Solar Chrome', bodyColor: '#f8fafc', trimColor: '#f59e0b' },
  { id: 'obsidian_apex', label: 'Obsidian Apex', bodyColor: '#1e293b', trimColor: '#34d399' },
  { id: 'plasma_rose', label: 'Plasma Rose', bodyColor: '#e11d48', trimColor: '#fde047' },
  { id: 'aurelia_gold', label: 'Aurelia Gold', bodyColor: '#fbbf24', trimColor: '#ffffff' },
];

export const ALL_LIVERIES: CarLivery[] = [...CAR_LIVERIES, ...REWARD_LIVERIES];

export type DailyRewardId =
  | 'daily_first'
  | 'daily_win'
  | 'daily_target'
  | 'daily_veteran';

export interface DailyRewardDef {
  id: DailyRewardId;
  title: string;
  requirement: string;
  liveryId: string;
  liveryLabel: string;
  bodyColor: string;
  trimColor: string;
}

export interface DailyChallengeDef {
  dateKey: string;
  title: string;
  mapId: MapId;
  weather: WeatherCondition;
  difficulty: AiDifficulty;
  fixedActives: OwnedCard[];
  fixedPassives: Partial<Record<CardId, number>>;
  targetTimeSec: number;
  resetsAtUtc: number;
}

export interface DailyLeaderboardEntry {
  playerId: string;
  playerName: string;
  bodyColor: string;
  finishTime: number;
  raceRank: number;
  submittedAt: number;
}

export interface DailyStoreState {
  completedDates: string[];
  bestTimeByDate: Record<string, number>;
  unlockedRewards: DailyRewardId[];
  playerId: string;
}

export type RoomPhase =
  | 'LOBBY'
  | 'CARD_DRAFT'
  | 'RACING'
  | 'ROUND_SUMMARY'
  | 'CHAMPIONSHIP_OVER';

export interface RoomPlayer {
  id: string;
  name: string;
  bodyColor: string;
  trimColor: string;
  customLivery?: CustomLiveryData | null;
  carModel?: CarModelId;
  number: string;
  ready: boolean;
  isHost: boolean;
  isBot: boolean;
  rivalPersonality?: RivalPersonality | null;
  connected: boolean;
  totalPoints: number;
  pickedCard: boolean;
  team?: TeamSide | null;
}

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  mode: GameMode;
  matchMode: PartyMatchMode;
  mapId: MapId;
  playerCount: number;
  maxPlayers: number;
  phase: RoomPhase;
}

export interface RoomSnapshot {
  code: string;
  phase: RoomPhase;
  mode: GameMode;
  matchMode: PartyMatchMode;
  mapId: MapId;
  roundIndex: number;
  totalRounds: number;
  fillAiBots: boolean;
  hostId: string;
  players: RoomPlayer[];
  draftDeadlineMs: number | null;
  standings: CarStanding[];
  abilityLogs?: AbilityCastRecord[];
}

export interface MpCarSync {
  id: string;
  name: string;
  isBot: boolean;
  team?: TeamSide | null;
  rivalPersonality?: RivalPersonality | null;
  bodyColor: string;
  trimColor: string;
  customLivery?: CustomLiveryData | null;
  carModel?: CarModelId;
  number: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  steerAngle: number;
  speed: number;
  isDrifting?: boolean;
  lap: number;
  trackT: number;
  rank: number;
  finished: boolean;
  finishTime: number;
  boostTimer: number;
  slowTimer: number;
  slowSourceName: string;
  shieldTimer: number;
  magnetTimer: number;
  magnetTargetId: string | null;
  spinTimer: number;
  hitFlashTimer: number;
  squashX: number;
  squashY: number;
  aiTelegraphTimer: number;
  aiTelegraphCard: CardId | null;
  activeCards: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
}

export interface MpProjectileSync {
  id: number;
  kind: 'fireball' | 'frost' | 'plasma';
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
}

export interface MpHazardSync {
  id: number;
  kind: 'oil' | 'mine';
  x: number;
  y: number;
  radius: number;
  life: number;
}

export interface MpRaceState {
  seq: number;
  countdownTimer: number;
  raceElapsed: number;
  weather?: WeatherCondition;
  incomingWeather?: WeatherCondition | null;
  cars: MpCarSync[];
  projectiles: MpProjectileSync[];
  hazards: MpHazardSync[];
}

export type SimulationEvent =
  | { type: 'countdown'; step: number }
  | { type: 'ability_cast'; carId: string; cardId: CardId; targetId?: string; hits?: number; x: number; y: number; fromX?: number; fromY?: number }
  | { type: 'emp_ring'; x: number; y: number; maxR: number }
  | { type: 'projectile_hit'; kind: 'fireball' | 'frost' | 'plasma'; ownerId: string; targetId: string; blocked: boolean; x: number; y: number }
  | { type: 'projectile_fizzle'; kind: 'fireball' | 'frost' | 'plasma'; x: number; y: number }
  | { type: 'oil_hit'; targetId: string; blocked: boolean; x: number; y: number }
  | { type: 'mine_hit'; ownerId: string; targetId: string; blocked: boolean; x: number; y: number }
  | { type: 'collision_bump'; carA: string; carB: string; x: number; y: number }
  | { type: 'lap_complete'; carId: string; lapNumber: number; isPerfect: boolean }
  | { type: 'car_finish'; carId: string; rank: number }
  | { type: 'weather_change'; weather: WeatherCondition };

export interface MpDraftPayload {
  roundIndex: number;
  totalRounds: number;
  mapId: MapId;
  choices: CardDef[];
  ownedActives: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
  deadlineMs: number;
}


