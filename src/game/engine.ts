import { CARDS } from './cards';
import { drawCarChassis } from './carRenderer';
import { SoundEngine } from './audio';
import { findClosestSample, getCompiledTrack, isOnIceZone } from './maps';
import { SOLO_RIVAL_ROSTER } from './rivals';
import { RaceSimulation, type SimRacerConfig } from './simulation';
import { WEATHER_EFFECTS, getTrackPuddles, rollRandomWeather, type TrackPuddle } from './weather';
import {
  type AbilityCastRecord,
  type ActiveBanner,
  type AiDifficulty,
  type CardId,
  type CarModelId,
  type CarStanding,
  type CarState,
  type CompiledTrack,
  type CustomLiveryData,
  type HudSnapshot,
  type InputState,
  type MapId,
  type MpCarSync,
  type MpRaceState,
  type OwnedCard,
  type Particle,
  type Projectile,
  type SimulationEvent,
  type SkidMark,
  type TrackHazard,
  type TrackProp,
  type WeatherCondition,
} from './types';

const PLAYER_PROFILE = {
  id: 'player',
  name: 'You',
  bodyColor: '#10b981',
  trimColor: '#d1fae5',
  number: '01',
};

const staticTrackCanvasCache = new Map<MapId, HTMLCanvasElement>();

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawProp(ctx: CanvasRenderingContext2D, prop: TrackProp) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  ctx.scale(prop.scale, prop.scale);

  switch (prop.kind) {
    case 'tree_palm': {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.ellipse(10, 12, 36, 30, 0.2, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 7);
        ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
        ctx.beginPath();
        ctx.ellipse(19, 0, 22, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(17, -1, 14, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(-1.5, -1.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tree_pine': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.arc(9, 11, 33, 0, Math.PI * 2);
      ctx.fill();

      const layers = [
        { r: 32, color: '#0f3f24', stroke: '#052e16' },
        { r: 24, color: '#14532d', stroke: '#0f3f24' },
        { r: 16, color: '#15803d', stroke: '#14532d' },
        { r: 9, color: '#22c55e', stroke: '#16a34a' },
      ];
      for (const layer of layers) {
        ctx.fillStyle = layer.color;
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI * 2) / 10;
          const rad = i % 2 === 0 ? layer.r : layer.r * 0.68;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'rock': {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(9, 10, 36, 26, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(-30, -10);
      ctx.lineTo(-8, -28);
      ctx.lineTo(26, -18);
      ctx.lineTo(34, 8);
      ctx.lineTo(10, 26);
      ctx.lineTo(-26, 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#c2410c';
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.lineTo(-4, -22);
      ctx.lineTo(18, -12);
      ctx.lineTo(12, 10);
      ctx.lineTo(-16, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(2, -16);
      ctx.lineTo(10, -4);
      ctx.lineTo(-6, -1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'cactus': {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.arc(6, 7, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-13, 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(-2, -2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'snowbank': {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(5, 6, 44, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.ellipse(0, 0, 42, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-6, -4, 24, 11, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pond': {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 102, 64, 0, 0, Math.PI * 2);
      ctx.fill();
      const grad = ctx.createRadialGradient(-10, -8, 12, 0, 0, 92);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.55, '#0284c7');
      grad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 92, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-22, -12, 24, 0.3, 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, 14, 16, 3.3, 5.0);
      ctx.stroke();
      break;
    }
    case 'grandstand': {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      drawRoundedRect(ctx, -118, -32, 248, 76, 8);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, -122, -38, 244, 72, 8);
      ctx.fill();

      const rowColors = ['#ef4444', '#f8fafc', '#3b82f6', '#f59e0b'];
      for (let r = 0; r < 4; r++) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(-112, -30 + r * 14, 224, 10);
        // Crowd dots
        for (let c = -104; c <= 104; c += 12) {
          ctx.fillStyle = rowColors[(Math.abs(c) + r) % rowColors.length];
          ctx.beginPath();
          ctx.arc(c, -25 + r * 14, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Canopy roof bar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(-118, -36, 236, 16);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -122, -38, 244, 72, 8);
      ctx.stroke();
      break;
    }
    case 'container': {
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(-53, -19, 116, 48);
      ctx.fillStyle = prop.color || '#dc2626';
      ctx.fillRect(-56, -24, 112, 44);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(-56, -24, 112, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.lineWidth = 2;
      for (let x = -46; x <= 46; x += 11) {
        ctx.beginPath();
        ctx.moveTo(x, -24);
        ctx.lineTo(x, 20);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.strokeRect(-56, -24, 112, 44);
      break;
    }
    case 'crane': {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-12, -12, 154, 28);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-16, -16, 34, 34);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(10, -8, 128, 16);
      // Truss crossbeams
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -16, 34, 34);
      ctx.strokeRect(10, -8, 128, 16);
      for (let x = 22; x < 130; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, -8);
        ctx.lineTo(x + 11, 8);
        ctx.lineTo(x + 22, -8);
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

function getStaticTrackCanvas(compiled: CompiledTrack): HTMLCanvasElement {
  const cached = staticTrackCanvasCache.get(compiled.map.id);
  if (cached) return cached;

  const { map, samples } = compiled;
  const canvas = document.createElement('canvas');
  canvas.width = map.worldWidth;
  canvas.height = map.worldHeight;
  const ctx = canvas.getContext('2d')!;

  // 1. Ground fill & biome mowing/terrain pattern
  ctx.fillStyle = map.theme.groundColor;
  ctx.fillRect(0, 0, map.worldWidth, map.worldHeight);

  if (map.id === 'sunstone') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let x = 0; x < map.worldWidth; x += 120) {
      ctx.fillRect(x, 0, 60, map.worldHeight);
    }
  } else if (map.id === 'harbor_docks') {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 2;
    for (let y = 100; y < map.worldHeight - 100; y += 36) {
      ctx.beginPath();
      ctx.moveTo(95, y);
      ctx.lineTo(map.worldWidth - 95, y);
      ctx.stroke();
    }
  }

  // Harbor outer water frame with wave highlights
  if (map.theme.waterColor) {
    ctx.fillStyle = map.theme.waterColor;
    ctx.fillRect(0, 0, map.worldWidth, 95);
    ctx.fillRect(0, map.worldHeight - 95, map.worldWidth, 95);
    ctx.fillRect(0, 0, 95, map.worldHeight);
    ctx.fillRect(map.worldWidth - 95, 0, 95, map.worldHeight);

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      const wx = ((i * 173) % (map.worldWidth - 60)) + 30;
      const wy = i % 2 === 0 ? 45 + (i % 5) * 6 : map.worldHeight - 45 - (i % 5) * 6;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 18, wy - 5, wx + 36, wy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 7;
    ctx.strokeRect(95, 95, map.worldWidth - 190, map.worldHeight - 190);
  }

  // Ground texture patches for natural depth
  ctx.fillStyle = map.theme.groundDetailColor;
  for (let i = 0; i < 85; i++) {
    const px = ((i * 397) % (map.worldWidth - 200)) + 100;
    const py = ((i * 613) % (map.worldHeight - 200)) + 100;
    const rx = 48 + (i % 5) * 24;
    const ry = 32 + ((i + 2) % 4) * 18;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, (i * 0.7) % Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y);
    }
    ctx.closePath();
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 2. Outer verge / runoff shoulder
  tracePath();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = map.roadWidth + 58;
  ctx.stroke();

  tracePath();
  ctx.strokeStyle = map.theme.guardColor;
  ctx.lineWidth = map.roadWidth + 46;
  ctx.stroke();

  // 3. Alternating painted curbs along outer road edge
  const curbSegmentSamples = 5;
  for (let i = 0; i < samples.length; i += curbSegmentSamples) {
    const s0 = samples[i];
    const s1 = samples[(i + curbSegmentSamples) % samples.length];
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.strokeStyle =
      Math.floor(i / curbSegmentSamples) % 2 === 0 ? map.theme.curbColorA : map.theme.curbColorB;
    ctx.lineWidth = map.roadWidth + 24;
    ctx.stroke();
  }

  // 4. Asphalt outer edge shadow & crisp white track boundary lines
  tracePath();
  ctx.strokeStyle = map.theme.asphaltEdgeColor;
  ctx.lineWidth = map.roadWidth + 8;
  ctx.stroke();

  tracePath();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = map.roadWidth + 2;
  ctx.stroke();

  // 5. Main asphalt road
  tracePath();
  ctx.strokeStyle = map.theme.asphaltColor;
  ctx.lineWidth = map.roadWidth - 4;
  ctx.stroke();

  // Subtle racing line rubber wear along center groove
  tracePath();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.lineWidth = map.roadWidth * 0.42;
  ctx.stroke();

  // Fine asphalt grain speckles along road samples
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    for (let k = -2; k <= 2; k++) {
      const off = ((i * 37 + k * 53) % Math.floor(map.roadWidth * 0.78)) - map.roadWidth * 0.39;
      ctx.fillRect(s.x + s.nx * off, s.y + s.ny * off, 2.5, 2.5);
    }
  }

  // 6. Ice zones (for Glacier Pass)
  if (map.iceZones.length > 0) {
    for (const zone of map.iceZones) {
      const startIdx = Math.floor(zone.tStart * samples.length);
      const endIdx = Math.floor(zone.tEnd * samples.length);
      ctx.beginPath();
      for (let i = startIdx; i <= endIdx; i++) {
        const s = samples[i % samples.length];
        if (i === startIdx) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.46)';
      ctx.lineWidth = map.roadWidth - 16;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(240, 249, 255, 0.7)';
      ctx.lineWidth = 4;
      ctx.setLineDash([18, 22]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 7. Dashed center lane line
  tracePath();
  ctx.strokeStyle = map.theme.centerLineColor;
  ctx.lineWidth = 3.5;
  ctx.setLineDash([28, 30]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 8. Start / Finish Checkered Line & Overhead Gantry Bridge
  const start = samples[0];
  const angle = Math.atan2(start.ty, start.tx);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(angle);
  const halfW = map.roadWidth * 0.48;
  const cols = 2;
  const rows = 12;
  const cellH = (halfW * 2) / rows;
  const cellW = 14;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(-cellW + c * cellW, -halfW + r * cellH, cellW, cellH);
    }
  }
  // Start grid boxes behind line
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  for (let g = 0; g < 4; g++) {
    const gx = -56 - Math.floor(g / 2) * 58;
    const gy = g % 2 === 0 ? -halfW * 0.46 : halfW * 0.46;
    ctx.beginPath();
    ctx.moveTo(gx + 22, gy - 14);
    ctx.lineTo(gx + 22, gy + 14);
    ctx.moveTo(gx + 22, gy - 14);
    ctx.lineTo(gx + 4, gy - 14);
    ctx.moveTo(gx + 22, gy + 14);
    ctx.lineTo(gx + 4, gy + 14);
    ctx.stroke();
  }
  // Gantry tower pillars + bridge shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(6, -halfW - 14, 18, (halfW + 14) * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-8, -halfW - 18, 16, 14);
  ctx.fillRect(-8, halfW + 4, 16, 14);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-6, -halfW - 10, 12, (halfW + 10) * 2);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(-3, -halfW, 6, halfW * 2);
  ctx.restore();

  // 9. Static scenery props
  for (const prop of map.props) {
    drawProp(ctx, prop);
  }

  staticTrackCanvasCache.set(compiled.map.id, canvas);
  return canvas;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRaceFinished: (
    standings: CarStanding[],
    abilityLogs: AbilityCastRecord[],
    weather: WeatherCondition
  ) => void;
  onPlayerLapCompleted?: (info: { lapNumber: number; isPerfect: boolean }) => void;
  onPlayerFireballHit?: () => void;
  onPlayerShieldBlock?: () => void;
}

export class RacingEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private track!: CompiledTrack;
  private staticCanvas!: HTMLCanvasElement;
  private sim: RaceSimulation | null = null;
  private cars: CarState[] = [];
  private projectiles: Projectile[] = [];
  private hazards: TrackHazard[] = [];
  private particles: Particle[] = [];
  private skidMarks: SkidMark[] = [];
  private nextEntityId = 1;

  private rafId: number | null = null;
  private lastTime = 0;
  private paused = false;
  private attractMode = true;
  private multiplayerMode = false;
  private localPlayerId = 'player';
  private mpTargets = new Map<string, MpCarSync>();
  private mpPrevPositions = new Map<string, { x: number; y: number }>();

  private raceActive = false;
  private raceCompleted = false;

  private weather: WeatherCondition = 'CLEAR';
  private incomingWeather: WeatherCondition | null = null;
  private trackPuddles: TrackPuddle[] = [];
  private trackBeacons: Array<{ x: number; y: number; phase: number }> = [];
  private lightningBolts: Array<Array<Array<{ x: number; y: number }>>> = [];
  private visualTime = 0;
  private lightningAlpha = 0;
  private nextLightningDelay = 3.5;
  private lightCanvas: HTMLCanvasElement | null = null;

  private countdownTimer = 3.2;
  private raceElapsed = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private empPulseRings: Array<{ x: number; y: number; r: number; maxR: number; alpha: number }> = [];
  private activeBanner: ActiveBanner | null = null;

  private camX = 1300;
  private camY = 950;
  private camZoom = 1;

  private hudSyncAccumulator = 0;
  private inputRef: () => InputState;

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundEngine,
    inputRef: () => InputState,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sound = sound;
    this.inputRef = inputRef;
    this.callbacks = callbacks;

    for (let i = 0; i < 240; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        endSize: 0,
        color: '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 1,
      });
    }
  }

  public getWeather(): WeatherCondition {
    return this.weather;
  }

  public startAttractMode(mapId: MapId = 'sunstone'): void {
    this.setupLocalRace(mapId, [], {}, {}, true, 'NORMAL');
    this.ensureLoop();
  }

  public startRace(
    mapId: MapId,
    playerActives: OwnedCard[],
    playerPassives: Partial<Record<CardId, number>>,
    championshipPoints: Record<string, number>,
    difficulty: AiDifficulty = 'NORMAL',
    weather?: WeatherCondition,
    playerLivery?: {
      bodyColor: string;
      trimColor: string;
      customLivery?: CustomLiveryData | null;
      carModel?: CarModelId;
      name?: string;
    }
  ): void {
    this.setupLocalRace(
      mapId,
      playerActives,
      playerPassives,
      championshipPoints,
      false,
      difficulty,
      weather,
      playerLivery
    );
    this.ensureLoop();
  }

  public startMultiplayerRace(
    mapId: MapId,
    localPlayerId: string,
    initialState: MpRaceState
  ): void {
    this.track = getCompiledTrack(mapId);
    this.staticCanvas = getStaticTrackCanvas(this.track);
    this.buildTrackWeatherFeatures();
    this.sim = null;
    this.attractMode = false;
    this.multiplayerMode = true;
    this.localPlayerId = localPlayerId;
    this.paused = false;
    this.raceActive = true;
    this.raceCompleted = false;
    this.mpTargets.clear();
    this.mpPrevPositions.clear();

    this.weather = initialState.weather ?? 'CLEAR';
    this.incomingWeather = initialState.incomingWeather ?? null;
    this.lightningAlpha = 0;
    this.lightningBolts = [];
    this.nextLightningDelay = 3.2;
    this.countdownTimer = initialState.countdownTimer;
    this.raceElapsed = initialState.raceElapsed;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.skidMarks = [];
    this.empPulseRings = [];
    this.activeBanner = null;
    if (this.weather !== 'CLEAR') {
      const wInfo = WEATHER_EFFECTS[this.weather];
      this.showBanner(`${wInfo.label} · ${wInfo.effectLabel}`, wInfo.accentHex);
    }
    for (const p of this.particles) p.active = false;

    this.cars = initialState.cars.map((sc) => {
      this.mpTargets.set(sc.id, sc);
      this.mpPrevPositions.set(sc.id, { x: sc.x, y: sc.y });
      return {
        id: sc.id,
        name: sc.name,
        isPlayer: sc.id === localPlayerId,
        team: sc.team ?? null,
        rivalPersonality: sc.rivalPersonality ?? null,
        bodyColor: sc.bodyColor,
        trimColor: sc.trimColor,
        customLivery: sc.customLivery ?? null,
        carModel: sc.carModel ?? 'apex_gt',
        number: sc.number,
        x: sc.x,
        y: sc.y,
        vx: sc.vx,
        vy: sc.vy,
        angle: sc.angle,
        steerAngle: sc.steerAngle,
        speed: sc.speed,
        isDrifting: Boolean(sc.isDrifting),
        sampleIndex: 0,
        trackT: sc.trackT,
        lap: sc.lap,
        maxSectorReached: 0,
        totalProgress: sc.lap - 1 + sc.trackT,
        finished: sc.finished,
        finishTime: sc.finishTime,
        rank: sc.rank,
        boostTimer: sc.boostTimer,
        boostPower: 1,
        slowTimer: sc.slowTimer,
        slowFactor: 1,
        slowSourceName: sc.slowSourceName,
        shieldTimer: sc.shieldTimer,
        magnetTimer: sc.magnetTimer,
        magnetTargetId: sc.magnetTargetId,
        spinTimer: sc.spinTimer,
        hitFlashTimer: sc.hitFlashTimer,
        squashX: sc.squashX,
        squashY: sc.squashY,
        aiLaneOffset: 0,
        aiSkill: 0.94,
        aiAbilityCooldown: 4,
        aiTelegraphTimer: sc.aiTelegraphTimer,
        aiTelegraphCard: sc.aiTelegraphCard,
        activeCards: sc.activeCards.map((c) => ({ ...c })),
        passiveLevels: { ...sc.passiveLevels },
      };
    });

    this.syncMpProjectilesAndHazards(initialState);

    const focus = this.getFocusCar();
    this.camX = focus.x;
    this.camY = focus.y;
    this.sound.startEngine();
    this.pushHud();
    this.ensureLoop();
  }

  public applyMultiplayerState(state: MpRaceState): void {
    if (!this.multiplayerMode) return;
    this.countdownTimer = state.countdownTimer;
    this.raceElapsed = state.raceElapsed;
    if (state.weather) this.weather = state.weather;
    this.incomingWeather = state.incomingWeather ?? null;

    for (const sc of state.cars) {
      this.mpTargets.set(sc.id, sc);
      const car = this.cars.find((c) => c.id === sc.id);
      if (car) {
        car.isPlayer = sc.id === this.localPlayerId;
        car.team = sc.team ?? null;
        car.rivalPersonality = sc.rivalPersonality ?? null;
        car.bodyColor = sc.bodyColor;
        car.trimColor = sc.trimColor;
        car.customLivery = sc.customLivery ?? null;
        car.carModel = sc.carModel ?? 'apex_gt';
        car.vx = sc.vx;
        car.vy = sc.vy;
        car.steerAngle = sc.steerAngle;
        car.speed = sc.speed;
        car.isDrifting = Boolean(sc.isDrifting);
        car.lap = sc.lap;
        car.trackT = sc.trackT;
        car.rank = sc.rank;
        car.finished = sc.finished;
        car.finishTime = sc.finishTime;
        car.boostTimer = sc.boostTimer;
        car.slowTimer = sc.slowTimer;
        car.slowSourceName = sc.slowSourceName;
        car.shieldTimer = sc.shieldTimer;
        car.magnetTimer = sc.magnetTimer;
        car.magnetTargetId = sc.magnetTargetId;
        car.spinTimer = sc.spinTimer;
        car.hitFlashTimer = sc.hitFlashTimer;
        car.aiTelegraphTimer = sc.aiTelegraphTimer;
        car.aiTelegraphCard = sc.aiTelegraphCard;
        car.activeCards = sc.activeCards.map((c) => ({ ...c }));
        car.passiveLevels = { ...sc.passiveLevels };
      }
    }

    this.syncMpProjectilesAndHazards(state);
  }

  public applyMultiplayerEvents(events: SimulationEvent[]): void {
    if (!this.multiplayerMode) return;
    this.processSimEvents(events);
  }

  public finishMultiplayerRace(): void {
    this.raceCompleted = true;
    this.sound.updateEngine(0, false, false);
    const player = this.getFocusCar();
    if (player) {
      this.sound.playFinish(player.rank === 1);
    }
  }

  private syncMpProjectilesAndHazards(state: MpRaceState): void {
    this.projectiles = state.projectiles.map((p) => {
      const owner = this.cars.find((c) => c.id === p.ownerId);
      return {
        id: p.id,
        kind: p.kind,
        ownerId: p.ownerId,
        ownerColor: owner?.bodyColor ?? '#ffffff',
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        angle: p.angle,
        radius: p.radius,
        life: 1,
        powerLevel: 1,
        targetId: null,
      };
    });

    this.hazards = state.hazards.map((h) => ({
      id: h.id,
      kind: h.kind,
      ownerId: '',
      x: h.x,
      y: h.y,
      radius: h.radius,
      life: h.life,
      maxLife: 10,
    }));
  }

  private setupLocalRace(
    mapId: MapId,
    playerActives: OwnedCard[],
    playerPassives: Partial<Record<CardId, number>>,
    championshipPoints: Record<string, number>,
    isAttract: boolean,
    difficulty: AiDifficulty = 'NORMAL',
    weather?: WeatherCondition,
    playerLivery?: {
      bodyColor: string;
      trimColor: string;
      customLivery?: CustomLiveryData | null;
      carModel?: CarModelId;
      name?: string;
    }
  ): void {
    this.track = getCompiledTrack(mapId);
    this.staticCanvas = getStaticTrackCanvas(this.track);
    this.buildTrackWeatherFeatures();
    this.attractMode = isAttract;
    this.multiplayerMode = false;
    this.localPlayerId = PLAYER_PROFILE.id;
    this.mpTargets.clear();
    this.mpPrevPositions.clear();
    this.paused = false;
    this.raceActive = true;
    this.raceCompleted = false;

    const chosenWeather: WeatherCondition = isAttract
      ? 'CLEAR'
      : (weather ?? rollRandomWeather());
    this.weather = chosenWeather;
    this.incomingWeather = null;
    this.lightningAlpha = 0;
    this.lightningBolts = [];
    this.nextLightningDelay = 3.2;

    this.countdownTimer = isAttract ? -0.1 : 3.1;
    this.raceElapsed = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.projectiles = [];
    this.hazards = [];
    this.skidMarks = [];
    this.empPulseRings = [];
    this.activeBanner = null;
    for (const p of this.particles) p.active = false;

    const racers: SimRacerConfig[] = [
      {
        ...PLAYER_PROFILE,
        name: !isAttract && playerLivery?.name ? playerLivery.name : PLAYER_PROFILE.name,
        bodyColor: !isAttract && playerLivery ? playerLivery.bodyColor : PLAYER_PROFILE.bodyColor,
        trimColor: !isAttract && playerLivery ? playerLivery.trimColor : PLAYER_PROFILE.trimColor,
        customLivery: !isAttract && playerLivery ? (playerLivery.customLivery ?? null) : null,
        carModel: !isAttract && playerLivery ? (playerLivery.carModel ?? 'apex_gt') : 'apex_gt',
        isPlayer: true,
        isBot: isAttract,
        rivalPersonality: isAttract ? 'AGGRESSIVE' : null,
        aiSkill: 0.94,
        activeCards: playerActives,
        passiveLevels: playerPassives,
      },
      {
        ...SOLO_RIVAL_ROSTER[2],
        isPlayer: false,
        isBot: true,
        rivalPersonality: SOLO_RIVAL_ROSTER[2].personality,
        aiSkill: SOLO_RIVAL_ROSTER[2].skill,
        activeCards: [],
        passiveLevels: {},
      },
      {
        ...SOLO_RIVAL_ROSTER[1],
        isPlayer: false,
        isBot: true,
        rivalPersonality: SOLO_RIVAL_ROSTER[1].personality,
        aiSkill: SOLO_RIVAL_ROSTER[1].skill,
        activeCards: [],
        passiveLevels: {},
      },
      {
        ...SOLO_RIVAL_ROSTER[0],
        isPlayer: false,
        isBot: true,
        rivalPersonality: SOLO_RIVAL_ROSTER[0].personality,
        aiSkill: SOLO_RIVAL_ROSTER[0].skill,
        activeCards: [],
        passiveLevels: {},
      },
    ];

    this.sim = new RaceSimulation(
      mapId,
      racers,
      championshipPoints,
      isAttract,
      difficulty,
      chosenWeather
    );
    this.cars = this.sim.cars;
    this.projectiles = this.sim.projectiles;
    this.hazards = this.sim.hazards;

    const focus = this.getFocusCar();
    this.camX = focus.x;
    this.camY = focus.y;

    if (!isAttract) {
      if (chosenWeather !== 'CLEAR') {
        const wInfo = WEATHER_EFFECTS[chosenWeather];
        this.showBanner(`${wInfo.label} · ${wInfo.effectLabel}`, wInfo.accentHex);
      }
      this.sound.startEngine();
      this.pushHud();
    } else {
      this.sound.stopEngine();
    }
  }

  private buildTrackWeatherFeatures(): void {
    this.trackPuddles = getTrackPuddles(this.track);
    const samples = this.track.samples;
    const beacons: Array<{ x: number; y: number; phase: number }> = [];
    const offsetDist = this.track.map.roadWidth * 0.5 + 16;
    const step = Math.max(10, Math.floor(samples.length / 26));
    for (let i = 0; i < samples.length; i += step) {
      const s = samples[i];
      const side = (Math.floor(i / step) % 2 === 0 ? 1 : -1);
      beacons.push({
        x: s.x + s.nx * offsetDist * side,
        y: s.y + s.ny * offsetDist * side,
        phase: (i * 0.43) % (Math.PI * 2),
      });
    }
    this.trackBeacons = beacons;
  }

  private createLightningBolt(): Array<Array<{ x: number; y: number }>> {
    const startX = 0.14 + Math.random() * 0.72;
    const main: Array<{ x: number; y: number }> = [{ x: startX, y: -0.02 }];
    const branches: Array<Array<{ x: number; y: number }>> = [main];
    let cx = startX;
    let cy = -0.02;
    const steps = 9;
    for (let i = 1; i <= steps; i++) {
      cx += (Math.random() - 0.5) * 0.085;
      cy = (i / steps) * (0.48 + Math.random() * 0.18);
      main.push({ x: cx, y: cy });
      if (i >= 2 && i <= 6 && Math.random() < 0.55) {
        const sub: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];
        let bx = cx;
        let by = cy;
        const dir = Math.random() < 0.5 ? -1 : 1;
        for (let b = 0; b < 3; b++) {
          bx += dir * (0.025 + Math.random() * 0.04);
          by += 0.05 + Math.random() * 0.055;
          sub.push({ x: bx, y: by });
        }
        branches.push(sub);
      }
    }
    return branches;
  }

  private getFocusCar(): CarState {
    return this.cars.find((c) => c.id === this.localPlayerId) ?? this.cars[0];
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.sound.updateEngine(0, false, false);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sound.stopEngine();
  }

  private ensureLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.resizeCanvasIfNeeded();
      if ((!this.paused || this.multiplayerMode) && this.raceActive) {
        this.update(dt);
      }
      this.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private resizeCanvasIfNeeded(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(parent.clientWidth * dpr);
    const h = Math.floor(parent.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private showBanner(text: string, accent: string): void {
    if (this.attractMode) return;
    this.activeBanner = {
      id: this.nextEntityId++,
      text,
      accent,
      ttl: 2.1,
    };
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    endSize: number,
    color: string,
    maxLife: number,
    alpha = 0.9
  ): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.endSize = endSize;
        p.color = color;
        p.alpha = alpha;
        p.life = maxLife;
        p.maxLife = maxLife;
        return;
      }
    }
  }

  private processSimEvents(events: SimulationEvent[]): void {
    for (const evt of events) {
      switch (evt.type) {
        case 'countdown':
          if (!this.attractMode) {
            this.sound.playCountdown(evt.step === 0);
          }
          break;

        case 'emp_ring':
          this.empPulseRings.push({ x: evt.x, y: evt.y, r: 24, maxR: evt.maxR, alpha: 1 });
          break;

        case 'projectile_fizzle':
          this.spawnBurst(
            evt.x,
            evt.y,
            evt.kind === 'fireball' ? '#f97316' : evt.kind === 'plasma' ? '#f43f5e' : '#38bdf8',
            12
          );
          break;

        case 'collision_bump':
          this.spawnBurst(evt.x, evt.y, '#fde047', 6);
          if (!this.attractMode && (evt.carA === this.localPlayerId || evt.carB === this.localPlayerId)) {
            this.shakeTimer = Math.max(this.shakeTimer, 0.12);
            this.shakeIntensity = Math.max(this.shakeIntensity, 4);
          }
          break;

        case 'lap_complete':
          if (!this.attractMode && evt.carId === this.localPlayerId) {
            this.callbacks.onPlayerLapCompleted?.({
              lapNumber: evt.lapNumber,
              isPerfect: evt.isPerfect,
            });
            if (evt.lapNumber < this.track.map.laps) {
              this.sound.playLapComplete();
              this.showBanner(`Lap ${evt.lapNumber + 1} of ${this.track.map.laps}`, '#10b981');
            }
          }
          break;

        case 'car_finish':
          if (this.multiplayerMode && evt.carId === this.localPlayerId && !this.raceCompleted) {
            this.sound.playFinish(evt.rank === 1);
            this.showBanner(`Finished #${evt.rank}!`, '#10b981');
          }
          break;

        case 'ability_cast': {
          const isMe = evt.carId === this.localPlayerId;
          if (evt.cardId === 'emp' && evt.targetId) {
            this.spawnBurst(evt.x, evt.y, '#eab308', 14);
            break;
          }
          if (evt.cardId === 'warp') {
            if (evt.fromX !== undefined && evt.fromY !== undefined) {
              this.spawnBurst(evt.fromX, evt.fromY, '#a855f7', 16);
            }
            this.spawnBurst(evt.x, evt.y, '#c084fc', 18);
          } else if (evt.cardId === 'overdrive') {
            this.spawnBurst(evt.x, evt.y, '#14b8a6', 14);
          }
          if (this.attractMode || !isMe) break;
          if (evt.cardId === 'fireball') {
            this.sound.playFireballCast();
            this.showBanner('Fireball Launched!', '#f97316');
          } else if (evt.cardId === 'boost') {
            this.sound.playBoost();
            this.showBanner('Nitro Boost!', '#0ea5e9');
          } else if (evt.cardId === 'frost') {
            this.sound.playFrost();
            this.showBanner('Frost Shard Fired!', '#38bdf8');
          } else if (evt.cardId === 'shield') {
            this.sound.playShield();
            this.showBanner('Energy Shield Active', '#10b981');
          } else if (evt.cardId === 'emp') {
            this.sound.playEmp();
            const hits = evt.hits ?? 0;
            this.showBanner(
              hits > 0 ? `EMP Zapped ${hits} Rival${hits > 1 ? 's' : ''}!` : 'Shockwave EMP!',
              '#eab308'
            );
          } else if (evt.cardId === 'oil') {
            this.sound.playOil();
            this.showBanner('Oil Slick Dropped', '#94a3b8');
          } else if (evt.cardId === 'magnet') {
            this.sound.playBoost();
            const target = evt.targetId ? this.cars.find((c) => c.id === evt.targetId) : null;
            this.showBanner(
              target ? `Slipstream Locked: ${target.name}` : 'Slipstream Surge!',
              '#ec4899'
            );
          } else if (evt.cardId === 'plasma') {
            this.sound.playPlasma();
            this.showBanner('Plasma Twin-Shot!', '#f43f5e');
          } else if (evt.cardId === 'mines') {
            this.sound.playMineDrop();
            this.showBanner('Proximity Mines Armed!', '#fb7185');
          } else if (evt.cardId === 'warp') {
            this.sound.playWarp();
            this.showBanner('Phase Blink!', '#a855f7');
          } else if (evt.cardId === 'overdrive') {
            this.sound.playOverdrive();
            this.showBanner('Apex Overdrive!', '#14b8a6');
          }
          break;
        }

        case 'projectile_hit': {
          if (evt.blocked) {
            this.spawnBurst(evt.x, evt.y, '#10b981', 16);
            if (!this.attractMode && evt.targetId === this.localPlayerId) {
              this.sound.playShield();
              this.showBanner('Shield Blocked Attack!', '#10b981');
              this.callbacks.onPlayerShieldBlock?.();
            }
          } else {
            const isFire = evt.kind === 'fireball';
            const isPlasma = evt.kind === 'plasma';
            const burstColor = isFire ? '#f97316' : isPlasma ? '#f43f5e' : '#38bdf8';
            const hitLabel = isFire ? 'Fireball' : isPlasma ? 'Plasma' : 'Frost';
            this.spawnBurst(evt.x, evt.y, burstColor, 22);
            if (this.attractMode) break;
            if (isFire) this.sound.playFireballHit();
            else if (isPlasma) this.sound.playPlasma();
            else this.sound.playFrost();

            const target = this.cars.find((c) => c.id === evt.targetId);
            const owner = this.cars.find((c) => c.id === evt.ownerId);
            if (evt.targetId === this.localPlayerId || evt.ownerId === this.localPlayerId) {
              this.hitstopTimer = 0.035;
              this.shakeTimer = 0.26;
              this.shakeIntensity = 9;
            }
            if (evt.ownerId === this.localPlayerId) {
              if (isFire) this.callbacks.onPlayerFireballHit?.();
              this.showBanner(
                `${hitLabel} Hit ${target?.name ?? 'Rival'}!`,
                burstColor
              );
            } else if (evt.targetId === this.localPlayerId) {
              this.showBanner(
                `Hit by ${owner?.name ?? 'Rival'}'s ${hitLabel}!`,
                '#ef4444'
              );
            }
          }
          break;
        }

        case 'oil_hit': {
          if (evt.blocked) {
            this.spawnBurst(evt.x, evt.y, '#10b981', 10);
            if (!this.attractMode && evt.targetId === this.localPlayerId) {
              this.callbacks.onPlayerShieldBlock?.();
            }
          } else {
            this.spawnBurst(evt.x, evt.y, '#475569', 14);
            if (!this.attractMode && evt.targetId === this.localPlayerId) {
              this.sound.playOil();
              this.showBanner('Slipped on Oil Slick!', '#94a3b8');
            }
          }
          break;
        }

        case 'mine_hit': {
          if (evt.blocked) {
            this.spawnBurst(evt.x, evt.y, '#10b981', 14);
            if (!this.attractMode && evt.targetId === this.localPlayerId) {
              this.sound.playShield();
              this.showBanner('Shield Absorbed Mine Blast!', '#10b981');
              this.callbacks.onPlayerShieldBlock?.();
            }
          } else {
            this.spawnBurst(evt.x, evt.y, '#fb7185', 24);
            this.spawnBurst(evt.x, evt.y, '#fde047', 12);
            if (this.attractMode) break;
            this.sound.playMineBlast();
            if (evt.targetId === this.localPlayerId || evt.ownerId === this.localPlayerId) {
              this.hitstopTimer = 0.03;
              this.shakeTimer = 0.24;
              this.shakeIntensity = 8;
            }
            const target = this.cars.find((c) => c.id === evt.targetId);
            if (evt.ownerId === this.localPlayerId && evt.targetId !== this.localPlayerId) {
              this.showBanner(`Mine Blasted ${target?.name ?? 'Rival'}!`, '#fb7185');
            } else if (evt.targetId === this.localPlayerId) {
              this.showBanner('Hit Proximity Mine!', '#ef4444');
            }
          }
          break;
        }

        case 'weather_change': {
          this.weather = evt.weather;
          this.incomingWeather = null;
          if (!this.attractMode) {
            this.sound.playWeatherShift();
            const wInfo = WEATHER_EFFECTS[evt.weather];
            this.showBanner(`Weather Shift · ${wInfo.label}`, wInfo.accentHex);
          }
          break;
        }
      }
    }
  }

  private spawnCarVisualEffects(
    car: CarState,
    prevX: number,
    prevY: number,
    prevAngle: number
  ): void {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rx = -fy;
    const ry = fx;
    const onIce = isOnIceZone(this.track, car.trackT);

    if (car.boostTimer > 0 && Math.random() < 0.85) {
      const bx = car.x - fx * 24 + (Math.random() - 0.5) * 8;
      const by = car.y - fy * 24 + (Math.random() - 0.5) * 8;
      this.spawnParticle(
        bx,
        by,
        -fx * 120 + (Math.random() - 0.5) * 40,
        -fy * 120 + (Math.random() - 0.5) * 40,
        9,
        2,
        Math.random() < 0.5 ? '#38bdf8' : '#f97316',
        0.28
      );
    }

    const input = this.inputRef();
    const localDriftTurn =
      car.isPlayer &&
      !this.attractMode &&
      this.countdownTimer <= 0 &&
      input.drift &&
      car.speed > 55 &&
      (input.left || input.right || Math.abs(car.steerAngle) > 0.04);
    const isDriftTurning = Boolean(car.isDrifting || localDriftTurn);

    const vLateral = car.vx * rx + car.vy * ry;
    const isHeavySlip = (Math.abs(vLateral) > 85 || onIce) && car.speed > 120;
    const moveDist = Math.hypot(car.x - prevX, car.y - prevY);

    if ((isDriftTurning || isHeavySlip) && moveDist > 0.25) {
      const prevFx = Math.cos(prevAngle);
      const prevFy = Math.sin(prevAngle);
      const prevRx = -prevFy;
      const prevRy = prevFx;
      const rearDist = 14.5;
      const isWet = this.weather === 'RAIN' || this.weather === 'STORM';
      const skidColor = onIce ? '#e0f2fe' : isWet ? '#0f172a' : '#090d14';
      const skidAlpha = onIce
        ? 0.38
        : isDriftTurning
          ? isWet
            ? 0.44
            : 0.62
          : 0.48;
      const skidWidth = isDriftTurning ? 5.6 : 4.8;

      for (const side of [-12.5, 12.5]) {
        const rearX1 = prevX - prevFx * rearDist + prevRx * side;
        const rearY1 = prevY - prevFy * rearDist + prevRy * side;
        const rearX2 = car.x - fx * rearDist + rx * side;
        const rearY2 = car.y - fy * rearDist + ry * side;
        this.skidMarks.push({
          x1: rearX1,
          y1: rearY1,
          x2: rearX2,
          y2: rearY2,
          alpha: skidAlpha,
          color: skidColor,
          width: skidWidth,
        });
      }

      if (isDriftTurning || Math.random() < 0.5) {
        const smokeChance = isDriftTurning ? 0.78 : 1;
        if (Math.random() < smokeChance) {
          const smokeSide = Math.random() < 0.5 ? -12.5 : 12.5;
          this.spawnParticle(
            car.x - fx * 16 + rx * smokeSide,
            car.y - fy * 16 + ry * smokeSide,
            -fx * 28 + (Math.random() - 0.5) * 34,
            -fy * 28 + (Math.random() - 0.5) * 34,
            isDriftTurning ? 5.5 : 5,
            isDriftTurning ? 14 : 12,
            onIce
              ? '#e0f2fe'
              : isWet
                ? 'rgba(186, 230, 253, 0.65)'
                : 'rgba(226, 232, 240, 0.58)',
            isDriftTurning ? 0.4 : 0.36,
            isDriftTurning ? 0.5 : 0.45
          );
        }
      }
    }

    if ((this.weather === 'RAIN' || this.weather === 'STORM') && car.speed > 130 && Math.random() < 0.65) {
      for (const side of [-9, 9]) {
        this.spawnParticle(
          car.x - fx * 19 + rx * side,
          car.y - fy * 19 + ry * side,
          -fx * 55 + (Math.random() - 0.5) * 45,
          -fy * 55 + (Math.random() - 0.5) * 45,
          3.5,
          7,
          'rgba(186, 230, 253, 0.75)',
          0.26,
          0.55
        );
      }
    }

    if (
      (this.weather === 'RAIN' || this.weather === 'STORM') &&
      car.speed > 95 &&
      this.trackPuddles.some((p) => Math.hypot(car.x - p.x, car.y - p.y) < p.radius + 12) &&
      Math.random() < 0.88
    ) {
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1;
        this.spawnParticle(
          car.x - fx * 6 + rx * side * 12,
          car.y - fy * 6 + ry * side * 12,
          rx * side * (55 + Math.random() * 60) - fx * 30,
          ry * side * (55 + Math.random() * 60) - fy * 30,
          4.5,
          9.5,
          s === 0 ? '#bae6fd' : '#38bdf8',
          0.3,
          0.7
        );
      }
    }

    if (car.slowTimer > 0 && Math.random() < 0.35) {
      this.spawnParticle(
        car.x + (Math.random() - 0.5) * 18,
        car.y + (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 20,
        -25,
        6,
        11,
        car.slowSourceName === 'Frost' ? '#7dd3fc' : '#fb923c',
        0.45,
        0.65
      );
    }
  }

  private update(dt: number): void {
    this.visualTime += dt;
    if (this.weather === 'STORM') {
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.4);
        if (this.lightningAlpha === 0) this.lightningBolts = [];
      }
      this.nextLightningDelay -= dt;
      if (this.nextLightningDelay <= 0) {
        this.lightningAlpha = 0.72;
        this.lightningBolts = [this.createLightningBolt()];
        this.nextLightningDelay = 4.2 + Math.random() * 6.2;
        if (!this.attractMode && this.countdownTimer <= 0.5) {
          this.sound.playThunder();
        }
      }
    } else if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 3);
      if (this.lightningAlpha === 0) this.lightningBolts = [];
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.activeBanner) {
      this.activeBanner.ttl -= dt;
      if (this.activeBanner.ttl <= 0) this.activeBanner = null;
    }

    if (this.multiplayerMode) {
      // Advance authoritative targets forward by velocity & smoothly blend cars at 60fps
      for (const car of this.cars) {
        const prevX = car.x;
        const prevY = car.y;
        const prevAngle = car.angle;
        const target = this.mpTargets.get(car.id);
        if (target) {
          target.x += target.vx * dt;
          target.y += target.vy * dt;
          const distErr = Math.hypot(target.x - car.x, target.y - car.y);
          if (distErr > 160) {
            car.x = target.x;
            car.y = target.y;
            car.angle = target.angle;
          } else {
            const blend = Math.min(1, dt * 16);
            car.x += (target.x - car.x) * blend;
            car.y += (target.y - car.y) * blend;
            let aDiff = target.angle - car.angle;
            while (aDiff > Math.PI) aDiff -= Math.PI * 2;
            while (aDiff < -Math.PI) aDiff += Math.PI * 2;
            car.angle += aDiff * blend;
          }
          car.squashX += (target.squashX - car.squashX) * Math.min(1, dt * 12);
          car.squashY += (target.squashY - car.squashY) * Math.min(1, dt * 12);
        }
        this.spawnCarVisualEffects(car, prevX, prevY, prevAngle);
      }

      for (const p of this.projectiles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (Math.random() < 0.9) {
          this.spawnParticle(
            p.x + (Math.random() - 0.5) * 8,
            p.y + (Math.random() - 0.5) * 8,
            -p.vx * 0.15 + (Math.random() - 0.5) * 40,
            -p.vy * 0.15 + (Math.random() - 0.5) * 40,
            p.kind === 'fireball' ? 10 : p.kind === 'plasma' ? 7 : 8,
            2,
            p.kind === 'fireball'
              ? Math.random() < 0.5
                ? '#f97316'
                : '#facc15'
              : p.kind === 'plasma'
                ? Math.random() < 0.5
                  ? '#f43f5e'
                  : '#fda4af'
                : '#7dd3fc',
            0.28
          );
        }
      }
    } else if (this.sim) {
      const prevPositions = this.cars.map((c) => ({ x: c.x, y: c.y, angle: c.angle }));
      const input = this.inputRef();
      const events = this.sim.step(dt, { [this.localPlayerId]: input });
      this.countdownTimer = this.sim.countdownTimer;
      this.raceElapsed = this.sim.raceElapsed;
      this.weather = this.sim.weather;
      this.incomingWeather = this.sim.incomingWeather;
      this.cars = this.sim.cars;
      this.projectiles = this.sim.projectiles;
      this.hazards = this.sim.hazards;

      this.processSimEvents(events);
      for (let i = 0; i < this.cars.length; i++) {
        this.spawnCarVisualEffects(
          this.cars[i],
          prevPositions[i].x,
          prevPositions[i].y,
          prevPositions[i].angle
        );
      }

      for (const p of this.projectiles) {
        if (Math.random() < 0.9) {
          this.spawnParticle(
            p.x + (Math.random() - 0.5) * 8,
            p.y + (Math.random() - 0.5) * 8,
            -p.vx * 0.15 + (Math.random() - 0.5) * 40,
            -p.vy * 0.15 + (Math.random() - 0.5) * 40,
            p.kind === 'fireball' ? 10 : p.kind === 'plasma' ? 7 : 8,
            2,
            p.kind === 'fireball'
              ? Math.random() < 0.5
                ? '#f97316'
                : '#facc15'
              : p.kind === 'plasma'
                ? Math.random() < 0.5
                  ? '#f43f5e'
                  : '#fda4af'
                : '#7dd3fc',
            0.28
          );
        }
      }
    }

    // Update EMP pulse rings
    for (let i = this.empPulseRings.length - 1; i >= 0; i--) {
      const ring = this.empPulseRings[i];
      ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 11);
      ring.alpha -= dt * 2.2;
      if (ring.alpha <= 0) this.empPulseRings.splice(i, 1);
    }

    // Update particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    // Fade skid marks
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].alpha -= dt * 0.075;
      if (this.skidMarks[i].alpha <= 0.02) {
        this.skidMarks.splice(i, 1);
      }
    }
    if (this.skidMarks.length > 900) {
      this.skidMarks.splice(0, this.skidMarks.length - 900);
    }

    // Camera follow focus car
    const targetCar = this.getFocusCar();
    if (!targetCar) return;
    const leadX = targetCar.x + Math.cos(targetCar.angle) * Math.min(130, targetCar.speed * 0.25);
    const leadY = targetCar.y + Math.sin(targetCar.angle) * Math.min(130, targetCar.speed * 0.25);
    this.camX += (leadX - this.camX) * Math.min(1, dt * 6.5);
    this.camY += (leadY - this.camY) * Math.min(1, dt * 6.5);

    const speedRatio = targetCar.speed / 460;
    const desiredZoom = this.attractMode ? 0.74 : Math.max(0.73, 0.88 - speedRatio * 0.12);
    this.camZoom += (desiredZoom - this.camZoom) * Math.min(1, dt * 3.5);

    const canDrive = this.attractMode || this.countdownTimer <= 0;
    if (!this.attractMode && !this.raceCompleted) {
      this.sound.updateEngine(speedRatio, targetCar.boostTimer > 0, canDrive);
    }

    if (!this.multiplayerMode && !this.attractMode && !this.raceCompleted && targetCar.finished && this.sim) {
      this.raceCompleted = true;
      this.sound.updateEngine(0, false, false);
      this.sound.playFinish(targetCar.rank === 1);
      const standings = this.sim.computeFinalStandings(this.localPlayerId);
      const abilityLogs = this.sim.computeAbilityLogs(this.localPlayerId);
      const raceWeather = this.weather;
      setTimeout(() => {
        this.callbacks.onRaceFinished(standings, abilityLogs, raceWeather);
      }, 650);
    }

    if (!this.attractMode) {
      this.hudSyncAccumulator += dt;
      if (this.hudSyncAccumulator >= 0.065) {
        this.hudSyncAccumulator = 0;
        this.pushHud();
      }
    }
  }

  private pushHud(): void {
    const player = this.getFocusCar();
    if (!player) return;

    const cStep = Math.ceil(this.countdownTimer);
    let countdownLabel = '';
    if (this.countdownTimer > 0) {
      countdownLabel = String(Math.min(3, Math.max(1, cStep)));
    } else if (this.countdownTimer > -0.65) {
      countdownLabel = 'GO!';
    }

    const input = this.inputRef();

    this.callbacks.onHudUpdate({
      countdown: this.countdownTimer > 0 ? cStep : this.countdownTimer > -0.65 ? 0 : -1,
      countdownLabel,
      raceTime: this.raceElapsed,
      rank: player.rank,
      totalCars: this.cars.length,
      lap: Math.min(player.lap, this.track.map.laps),
      totalLaps: this.track.map.laps,
      speedKmh: Math.round(player.speed * 0.42),
      activeCards: player.activeCards.map((c) => ({ ...c })),
      passiveLevels: { ...player.passiveLevels },
      statusEffects: {
        boost: Math.max(0, player.boostTimer),
        shield: Math.max(0, player.shieldTimer),
        slow: Math.max(0, player.slowTimer),
        magnet: Math.max(0, player.magnetTimer),
      },
      minimapCars: this.cars.map((c) => ({
        id: c.id,
        isPlayer: c.isPlayer,
        x: c.x / this.track.map.worldWidth,
        y: c.y / this.track.map.worldHeight,
        color: c.bodyColor,
      })),
      banner: this.activeBanner ? { ...this.activeBanner } : null,
      isDrifting: Boolean(player.isDrifting),
      weather: this.weather,
      incomingWeather: this.incomingWeather,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 190;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        6 + Math.random() * 6,
        1,
        color,
        0.32 + Math.random() * 0.25
      );
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw === 0 || ch === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewW = cw / dpr;
    const viewH = ch / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear with map ground color
    ctx.fillStyle = this.track.map.theme.groundColor;
    ctx.fillRect(0, 0, viewW, viewH);

    // Camera transform with shake (nested save keeps outer DPR scale active for screen-space weather/HUD overlays)
    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.26);
      shakeX = (Math.random() - 0.5) * mag * 2;
      shakeY = (Math.random() - 0.5) * mag * 2;
    }

    ctx.translate(viewW * 0.5 + shakeX, viewH * 0.5 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Draw static pre-rendered track & scenery
    ctx.drawImage(this.staticCanvas, 0, 0);

    // 2. Skid marks
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < this.skidMarks.length; i++) {
      const s = this.skidMarks[i];
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = s.alpha;
      ctx.lineWidth = s.width ?? 5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.restore();

    // 2.5 Reflective rain puddles & raindrop ripples during Rain / Storm
    if (this.weather === 'RAIN' || this.weather === 'STORM') {
      for (let i = 0; i < this.trackPuddles.length; i++) {
        const p = this.trackPuddles[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        const puddleGrad = ctx.createRadialGradient(-4, -3, 3, 0, 0, p.radius);
        puddleGrad.addColorStop(0, 'rgba(125, 211, 252, 0.28)');
        puddleGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.22)');
        puddleGrad.addColorStop(1, 'rgba(14, 116, 144, 0.08)');
        ctx.fillStyle = puddleGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius, p.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.4;
        const ripplePhase = (this.visualTime * 1.4 + i * 0.37) % 1;
        const rr = 4 + ripplePhase * (p.radius * 0.72);
        ctx.globalAlpha = (1 - ripplePhase) * 0.55;
        ctx.beginPath();
        ctx.ellipse(2, -1, rr, rr * 0.68, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2.75 Trackside safety beacons during Night / Storm
    if (this.weather === 'NIGHT' || this.weather === 'STORM') {
      for (let i = 0; i < this.trackBeacons.length; i++) {
        const b = this.trackBeacons[i];
        const pulse = 0.68 + 0.32 * Math.sin(this.visualTime * 3.2 + b.phase);
        ctx.save();
        ctx.fillStyle = i % 2 === 0 ? `rgba(251, 191, 36, ${0.85 * pulse})` : `rgba(56, 189, 248, ${0.85 * pulse})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Track hazards (Oil slicks & Proximity Mines)
    for (const h of this.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.globalAlpha = Math.min(1, h.life);
      if (h.kind === 'mine') {
        const pulse = 0.55 + 0.45 * Math.sin(this.visualTime * 11 + h.id);
        ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
        ctx.beginPath();
        ctx.arc(0, 0, h.radius + 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const rr = k % 2 === 0 ? 11.5 : 8.5;
          const mx = Math.cos(a) * rr;
          const my = Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(mx, my);
          else ctx.lineTo(mx, my);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = `rgba(251, 113, 133, ${pulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(0, 0, h.radius, h.radius * 0.78, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-3, -2, h.radius * 0.6, h.radius * 0.42, 0.3, 0.2, 2.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. EMP rings
    for (const ring of this.empPulseRings) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.globalAlpha = Math.max(0, ring.alpha);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Magnet tether lines
    for (const car of this.cars) {
      if (car.magnetTimer > 0 && car.magnetTargetId) {
        const target = this.cars.find((c) => c.id === car.magnetTargetId);
        if (target) {
          ctx.save();
          ctx.strokeStyle = '#ec4899';
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(car.x, car.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 6. Cars
    for (const car of this.cars) {
      this.drawCar(ctx, car);
    }

    // 7. Projectiles (Fireball, Frost, Plasma)
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.kind === 'fireball') {
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 1.9);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f97316');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(2, 0, p.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'plasma') {
        const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, p.radius * 2);
        grad.addColorStop(0, '#fff1f2');
        grad.addColorStop(0.45, '#f43f5e');
        grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff1f2';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.6, 0);
        ctx.lineTo(-p.radius * 1.2, -3.5);
        ctx.lineTo(-p.radius * 1.2, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.radius * 1.3, 0);
        ctx.lineTo(-p.radius * 0.9, -p.radius * 0.65);
        ctx.lineTo(-p.radius * 0.5, 0);
        ctx.lineTo(-p.radius * 0.9, p.radius * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const ratio = p.life / p.maxLife;
      const r = p.endSize + (p.size - p.endSize) * ratio;
      ctx.globalAlpha = p.alpha * ratio;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Weather atmospheric lighting, fog & precipitation effects (drawn in full CSS-pixel viewport under DPR scale)
    if (!this.attractMode) {
      this.renderWeatherEffects(ctx, viewW, viewH, shakeX, shakeY);
    }

    // Screen-edge nitro speed streaks when boosting
    const player = this.getFocusCar();
    if (!this.attractMode && player && player.boostTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 2;
      const cx = viewW * 0.5;
      const cy = viewH * 0.5;
      for (let i = 0; i < 14; i++) {
        const a = ((i * Math.PI * 2) / 14) + ((this.raceElapsed * 4) % 0.4);
        const r1 = Math.min(viewW, viewH) * 0.42;
        const r2 = Math.max(viewW, viewH) * 0.72;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private renderWeatherEffects(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    shakeX = 0,
    shakeY = 0
  ): void {
    // 0. Clear Sky warm golden sunbeam sheen
    if (this.weather === 'CLEAR') {
      ctx.save();
      const sunGrad = ctx.createRadialGradient(
        viewW * 0.12,
        viewH * 0.08,
        10,
        viewW * 0.12,
        viewH * 0.08,
        Math.max(viewW, viewH) * 0.55
      );
      sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
      sunGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.05)');
      sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, viewW + 1, viewH + 1);
      ctx.restore();
      return;
    }

    // 1. Night / Storm darkness veil with headlight cones, taillights & trackside beacons
    if (this.weather === 'NIGHT' || this.weather === 'STORM') {
      if (!this.lightCanvas) {
        this.lightCanvas = document.createElement('canvas');
      }
      const lc = this.lightCanvas;
      const lw = Math.max(1, Math.ceil(viewW));
      const lh = Math.max(1, Math.ceil(viewH));
      if (lc.width !== lw || lc.height !== lh) {
        lc.width = lw;
        lc.height = lh;
      }
      const lctx = lc.getContext('2d');
      if (lctx) {
        lctx.save();
        lctx.globalCompositeOperation = 'source-over';
        lctx.clearRect(0, 0, lw, lh);
        const baseDarkness = this.weather === 'NIGHT' ? 0.74 : 0.66;
        const effectiveDarkness = Math.max(0.16, baseDarkness - this.lightningAlpha * 0.68);
        lctx.fillStyle = `rgba(5, 9, 22, ${effectiveDarkness.toFixed(2)})`;
        lctx.fillRect(0, 0, lw, lh);

        lctx.globalCompositeOperation = 'destination-out';
        lctx.translate(viewW * 0.5 + shakeX, viewH * 0.5 + shakeY);
        lctx.scale(this.camZoom, this.camZoom);
        lctx.translate(-this.camX, -this.camY);

        for (const b of this.trackBeacons) {
          const bGrad = lctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 76);
          bGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
          bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lctx.fillStyle = bGrad;
          lctx.beginPath();
          lctx.arc(b.x, b.y, 76, 0, Math.PI * 2);
          lctx.fill();
        }

        for (const car of this.cars) {
          const haloR = car.id === this.localPlayerId ? 140 : 100;
          const halo = lctx.createRadialGradient(car.x, car.y, 18, car.x, car.y, haloR);
          halo.addColorStop(0, 'rgba(0, 0, 0, 1)');
          halo.addColorStop(0.55, 'rgba(0, 0, 0, 0.65)');
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lctx.fillStyle = halo;
          lctx.beginPath();
          lctx.arc(car.x, car.y, haloR, 0, Math.PI * 2);
          lctx.fill();

          // Warm long forward headlight cone + rear taillight cutout
          lctx.save();
          lctx.translate(car.x, car.y);
          lctx.rotate(car.angle);
          const coneLen = car.id === this.localPlayerId ? 355 : 255;
          const coneSpread = car.id === this.localPlayerId ? 120 : 88;
          const coneGrad = lctx.createLinearGradient(14, 0, coneLen, 0);
          coneGrad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
          coneGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.75)');
          coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lctx.fillStyle = coneGrad;
          lctx.beginPath();
          lctx.moveTo(14, -14);
          lctx.lineTo(coneLen, -coneSpread);
          lctx.lineTo(coneLen, coneSpread);
          lctx.lineTo(14, 14);
          lctx.closePath();
          lctx.fill();

          const tailGrad = lctx.createRadialGradient(-30, 0, 4, -30, 0, 56);
          tailGrad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
          tailGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lctx.fillStyle = tailGrad;
          lctx.beginPath();
          lctx.arc(-30, 0, 56, 0, Math.PI * 2);
          lctx.fill();
          lctx.restore();
        }

        for (const p of this.projectiles) {
          const pGrad = lctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 95);
          pGrad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
          pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lctx.fillStyle = pGrad;
          lctx.beginPath();
          lctx.arc(p.x, p.y, 95, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.restore();

        ctx.drawImage(lc, 0, 0, lw, lh);
      }
    }

    // 2. Dense Fog radial visibility falloff + multi-layered drifting mist banks
    if (this.weather === 'FOG') {
      const player = this.getFocusCar();
      const px = player
        ? viewW * 0.5 + shakeX + (player.x - this.camX) * this.camZoom
        : viewW * 0.5;
      const py = player
        ? viewH * 0.5 + shakeY + (player.y - this.camY) * this.camZoom
        : viewH * 0.5;
      const innerR = Math.min(viewW, viewH) * 0.21;
      const outerR = Math.max(viewW, viewH) * 0.58;
      const fogGrad = ctx.createRadialGradient(px, py, innerR, px, py, outerR);
      fogGrad.addColorStop(0, 'rgba(203, 213, 225, 0.04)');
      fogGrad.addColorStop(0.46, 'rgba(203, 213, 225, 0.35)');
      fogGrad.addColorStop(1, 'rgba(226, 232, 240, 0.72)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, viewW + 1, viewH + 1);

      ctx.save();
      for (let i = 0; i < 6; i++) {
        const driftX = ((this.visualTime * (18 + i * 5) + i * 240) % (viewW + 460)) - 230;
        const driftY = ((i * 0.18 + 0.12) % 0.85) * viewH + Math.sin(this.visualTime * 0.4 + i) * 28;
        const puffR = 160 + (i % 3) * 55;
        const distToPlayer = Math.hypot(driftX - px, driftY - py);
        const fadeNearCar = Math.min(1, Math.max(0.22, (distToPlayer - 70) / 210));
        const puffGrad = ctx.createRadialGradient(driftX, driftY, 12, driftX, driftY, puffR);
        puffGrad.addColorStop(0, `rgba(226, 232, 240, ${(0.24 * fadeNearCar).toFixed(2)})`);
        puffGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = puffGrad;
        ctx.beginPath();
        ctx.arc(driftX, driftY, puffR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Dual-depth slanted Rain / Storm streaks + splash rings
    if (this.weather === 'RAIN' || this.weather === 'STORM') {
      const isStorm = this.weather === 'STORM';
      const windTilt = isStorm
        ? -14 + Math.sin(this.visualTime * 1.15) * 6
        : -8;
      const t = this.visualTime * (isStorm ? 1320 : 1080);

      // Far fine droplets
      ctx.save();
      const farCount = isStorm ? 85 : 55;
      ctx.strokeStyle = isStorm ? 'rgba(186, 230, 253, 0.22)' : 'rgba(186, 230, 253, 0.18)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i < farCount; i++) {
        const seedX = (i * 193.7) % viewW;
        const seedY = (i * 97.3) % viewH;
        const rx = (((seedX - t * 0.24) % viewW) + viewW) % viewW;
        const ry = (seedY + t * 0.78) % viewH;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + windTilt * 0.65, ry + 18);
      }
      ctx.stroke();

      // Near heavier streaks
      const nearCount = isStorm ? 65 : 40;
      ctx.strokeStyle = isStorm ? 'rgba(224, 242, 254, 0.42)' : 'rgba(186, 230, 253, 0.30)';
      ctx.lineWidth = isStorm ? 1.9 : 1.4;
      ctx.beginPath();
      for (let i = 0; i < nearCount; i++) {
        const seedX = (i * 271.3 + 47) % viewW;
        const seedY = (i * 139.9 + 19) % viewH;
        const rx = (((seedX - t * 0.36) % viewW) + viewW) % viewW;
        const ry = (seedY + t) % viewH;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + windTilt, ry + 30);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Storm forked lightning bolts & sky flash
    if (this.weather === 'STORM' && this.lightningAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(224, 242, 254, ${(this.lightningAlpha * 0.36).toFixed(2)})`;
      ctx.fillRect(0, 0, viewW + 1, viewH + 1);

      for (const bolt of this.lightningBolts) {
        for (let bIdx = 0; bIdx < bolt.length; bIdx++) {
          const pts = bolt[bIdx];
          if (pts.length < 2) continue;
          ctx.strokeStyle =
            bIdx === 0
              ? `rgba(240, 249, 255, ${Math.min(1, this.lightningAlpha * 1.4).toFixed(2)})`
              : `rgba(186, 230, 253, ${Math.min(0.85, this.lightningAlpha * 1.1).toFixed(2)})`;
          ctx.lineWidth = bIdx === 0 ? 3.2 : 1.6;
          ctx.shadowColor = '#7dd3fc';
          ctx.shadowBlur = bIdx === 0 ? 18 : 8;
          ctx.beginPath();
          ctx.moveTo(pts[0].x * viewW, pts[0].y * viewH);
          for (let p = 1; p < pts.length; p++) {
            ctx.lineTo(pts[p].x * viewW, pts[p].y * viewH);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawCar(ctx: CanvasRenderingContext2D, car: CarState): void {
    ctx.save();
    ctx.translate(car.x, car.y);

    // AI windup telegraph ring before firing an ability
    if (!car.isPlayer && car.aiTelegraphTimer > 0 && car.aiTelegraphCard) {
      const cardDef = CARDS[car.aiTelegraphCard];
      ctx.save();
      ctx.strokeStyle = cardDef.accentHex;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 34 + Math.sin(this.raceElapsed * 18) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(car.angle);
    ctx.scale(car.squashX, car.squashY);

    // Forward headlight glow beams onto asphalt (brighter & longer during Night/Storm)
    const isDark = this.weather === 'NIGHT' || this.weather === 'STORM';
    const beamLen = isDark ? 150 : 92;
    const beamSpread = isDark ? 42 : 28;
    const beamGrad = ctx.createLinearGradient(18, 0, beamLen, 0);
    beamGrad.addColorStop(0, isDark ? 'rgba(254, 249, 195, 0.48)' : 'rgba(254, 249, 195, 0.22)');
    beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(20, -10);
    ctx.lineTo(beamLen, -beamSpread);
    ctx.lineTo(beamLen, beamSpread);
    ctx.lineTo(20, 10);
    ctx.closePath();
    ctx.fill();

    drawCarChassis(ctx, {
      carModel: car.carModel ?? 'apex_gt',
      bodyColor: car.bodyColor,
      trimColor: car.trimColor,
      customLivery: car.customLivery,
      number: car.number,
      steerAngle: car.steerAngle,
      hitFlash: car.hitFlashTimer > 0,
      isDark,
      boostTimer: car.boostTimer,
      slowTimer: car.slowTimer,
      slowSourceName: car.slowSourceName,
      raceElapsed: this.raceElapsed,
    });

    ctx.restore();

    // Animated rotating Energy Shield dome
    if (car.shieldTimer > 0) {
      ctx.save();
      ctx.rotate(this.raceElapsed * 2.5);
      ctx.strokeStyle = '#10b981';
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 31;
        const py = Math.sin(a) * 31;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Compact label above car (hidden in attract mode for clean backdrop)
    if (!this.attractMode) {
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(11, 16, 23, 0.85)';
      const baseLabel = car.isPlayer ? 'YOU' : car.name;
      const label =
        car.team === 'BLUE'
          ? `[B] ${baseLabel}`
          : car.team === 'RED'
            ? `[R] ${baseLabel}`
            : baseLabel;
      const w = ctx.measureText(label).width + 12;
      drawRoundedRect(ctx, -w / 2, -37, w, 16, 4);
      ctx.fill();
      if (car.team) {
        ctx.strokeStyle = car.team === 'BLUE' ? '#38bdf8' : '#f87171';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      ctx.fillStyle = car.isPlayer
        ? '#34d399'
        : car.team === 'BLUE'
          ? '#7dd3fc'
          : car.team === 'RED'
            ? '#fca5a5'
            : '#f1f5f9';
      ctx.fillText(label, 0, -25);
    }

    ctx.restore();
  }
}
