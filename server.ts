import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { CARDS, generateDraftChoices } from './src/game/cards.ts';
import { MAP_ORDER } from './src/game/maps.ts';
import { MP_BOT_TEMPLATES } from './src/game/rivals.ts';
import { DEFAULT_INPUT, RaceSimulation, type SimRacerConfig } from './src/game/simulation.ts';
import { rollRandomWeather } from './src/game/weather.ts';
import {
  computeLiverySummaryColors,
  sanitizeCustomLivery,
} from './src/game/customLivery.ts';
import { getDailyChallengeForDate, getUtcDateKey } from './src/game/dailyChallenge.ts';
import { isValidCarModelId } from './src/game/garage.ts';
import {
  ALL_LIVERIES,
  CAR_LIVERIES,
  type AbilityCastRecord,
  type CardDef,
  type CardId,
  type CarModelId,
  type CarStanding,
  type CustomLiveryData,
  type DailyLeaderboardEntry,
  type GameMode,
  type InputState,
  type MapId,
  type OwnedCard,
  type PartyMatchMode,
  type PublicRoomSummary,
  type RivalPersonality,
  type RoomPhase,
  type RoomSnapshot,
  type TeamSide,
} from './src/game/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOMS = 80;
const MAX_PLAYERS_PER_ROOM = 4;
const DRAFT_TIMEOUT_MS = 22_000;
const POST_FIRST_FINISH_GRACE_MS = 15_000;
const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

interface ServerPlayer {
  id: string;
  sessionToken: string;
  name: string;
  bodyColor: string;
  trimColor: string;
  customLivery: CustomLiveryData | null;
  carModel: CarModelId;
  number: string;
  ready: boolean;
  isHost: boolean;
  team: TeamSide | null;
  connected: boolean;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
  ws: WebSocket | null;
  totalPoints: number;
  ownedActives: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
  draftChoices: CardDef[];
  pickedCardForRound: boolean;
  heldInput: {
    accelerate: boolean;
    brake: boolean;
    left: boolean;
    right: boolean;
    drift: boolean;
    autoGas: boolean;
    easyAssist: boolean;
  };
  queuedSlots: [boolean, boolean, boolean];
  queuedAny: boolean;
}

interface GameRoom {
  code: string;
  phase: RoomPhase;
  mode: GameMode;
  matchMode: PartyMatchMode;
  mapId: MapId;
  roundIndex: number;
  fillAiBots: boolean;
  hostId: string;
  players: ServerPlayer[];
  botIds: string[];
  botPoints: Record<string, number>;
  draftDeadlineMs: number | null;
  draftTimer: ReturnType<typeof setTimeout> | null;
  sim: RaceSimulation | null;
  simInterval: ReturnType<typeof setInterval> | null;
  finishGraceTimer: ReturnType<typeof setTimeout> | null;
  raceEnded: boolean;
  standings: CarStanding[];
  abilityLogs?: AbilityCastRecord[];
  lastTickMs: number;
  broadcastCounter: number;
  createdAt: number;
}

interface WsMeta {
  roomCode: string | null;
  playerId: string | null;
}

const rooms = new Map<string, GameRoom>();
const socketMeta = new WeakMap<WebSocket, WsMeta>();
const ownerUnlockAttempts = new Map<string, { count: number; resetAt: number }>();

function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Driver';
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'Driver';
}

function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9]{4}$/.test(code) ? code : null;
}

function resolveLivery(
  liveryId: unknown,
  rawCustomLivery?: unknown
): { bodyColor: string; trimColor: string; customLivery: CustomLiveryData | null } {
  if (liveryId === 'custom') {
    const custom = sanitizeCustomLivery(rawCustomLivery);
    if (custom) {
      const summary = computeLiverySummaryColors(custom);
      return {
        bodyColor: summary.bodyColor,
        trimColor: summary.trimColor,
        customLivery: custom,
      };
    }
  }
  if (typeof liveryId === 'string') {
    const found = ALL_LIVERIES.find((l) => l.id === liveryId);
    if (found) {
      return { bodyColor: found.bodyColor, trimColor: found.trimColor, customLivery: null };
    }
  }
  return {
    bodyColor: CAR_LIVERIES[0].bodyColor,
    trimColor: CAR_LIVERIES[0].trimColor,
    customLivery: null,
  };
}

const DAILY_LEADERBOARD_PATH = path.resolve(process.cwd(), '.daily_leaderboard.json');
let dailyLeaderboards: Record<string, DailyLeaderboardEntry[]> = {};

function loadDailyLeaderboards(): void {
  try {
    if (fs.existsSync(DAILY_LEADERBOARD_PATH)) {
      const raw = fs.readFileSync(DAILY_LEADERBOARD_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        dailyLeaderboards = parsed as Record<string, DailyLeaderboardEntry[]>;
      }
    }
  } catch {
    dailyLeaderboards = {};
  }
}

function saveDailyLeaderboards(): void {
  try {
    // Keep only recent 7 days to keep file compact
    const keys = Object.keys(dailyLeaderboards).sort().slice(-7);
    const trimmed: Record<string, DailyLeaderboardEntry[]> = {};
    for (const k of keys) trimmed[k] = dailyLeaderboards[k];
    dailyLeaderboards = trimmed;
    fs.writeFileSync(DAILY_LEADERBOARD_PATH, JSON.stringify(trimmed), 'utf8');
  } catch {
    // Ignore persistence write failures
  }
}

loadDailyLeaderboards();

function getDailyLeaderboard(dateKey: string): DailyLeaderboardEntry[] {
  const list = dailyLeaderboards[dateKey] ?? [];
  return [...list].sort((a, b) => a.finishTime - b.finishTime).slice(0, 20);
}

function isValidMapId(raw: unknown): raw is MapId {
  return typeof raw === 'string' && (MAP_ORDER as string[]).includes(raw);
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function sendJson(ws: WebSocket | null, payload: unknown): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function broadcastRoom(room: GameRoom, payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const p of room.players) {
    if (p.connected && p.ws && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(encoded);
    }
  }
}

function getAllowedMatchModes(humanCount: number): PartyMatchMode[] {
  if (humanCount <= 1) return ['1v1', '2v2', 'FFA'];
  if (humanCount === 2) return ['1v1', '2v2'];
  if (humanCount === 3) return ['FFA', '2v2', '3v3'];
  return ['FFA', '2v2', '4v4'];
}

function isValidMatchMode(raw: unknown): raw is PartyMatchMode {
  return raw === '1v1' || raw === '2v2' || raw === '3v3' || raw === '4v4' || raw === 'FFA';
}

function reconcileRoomMatchModeAndTeams(room: GameRoom): void {
  const humanCount = room.players.length;
  const allowed = getAllowedMatchModes(humanCount);

  if (!allowed.includes(room.matchMode)) {
    if (humanCount === 2) {
      room.matchMode = room.matchMode === 'FFA' ? '1v1' : '2v2';
    } else if (humanCount === 3) {
      room.matchMode = room.matchMode === '1v1' ? 'FFA' : room.matchMode === '4v4' ? '3v3' : 'FFA';
    } else if (humanCount >= 4) {
      room.matchMode = room.matchMode === '1v1' ? 'FFA' : room.matchMode === '3v3' ? '4v4' : 'FFA';
    } else {
      room.matchMode =
        room.matchMode === '3v3' || room.matchMode === '4v4' ? '2v2' : 'FFA';
    }
  }

  if (room.matchMode === '1v1') {
    room.fillAiBots = humanCount < 2;
    for (const p of room.players) p.team = null;
  } else if (room.matchMode === '3v3' || room.matchMode === '4v4') {
    room.fillAiBots = true;
    for (const p of room.players) p.team = 'BLUE';
  } else if (room.matchMode === '2v2') {
    room.fillAiBots = humanCount < 4;
    if (humanCount <= 2) {
      for (const p of room.players) p.team = 'BLUE';
    } else {
      let blueCount = 0;
      let redCount = 0;
      const unassigned: ServerPlayer[] = [];
      for (const p of room.players) {
        if (p.team === 'BLUE' && blueCount < 2) {
          blueCount++;
        } else if (p.team === 'RED' && redCount < 2) {
          redCount++;
        } else {
          p.team = null;
          unassigned.push(p);
        }
      }
      for (const p of unassigned) {
        if (blueCount < 2) {
          p.team = 'BLUE';
          blueCount++;
        } else {
          p.team = 'RED';
          redCount++;
        }
      }
    }
  } else {
    // FFA
    if (humanCount <= 1) room.fillAiBots = true;
    for (const p of room.players) p.team = null;
  }
}

interface ComputedAiBot {
  id: string;
  name: string;
  bodyColor: string;
  trimColor: string;
  number: string;
  skill: number;
  personality: RivalPersonality;
  team: TeamSide | null;
}

function computeRoomAiBots(room: GameRoom): ComputedAiBot[] {
  const humanCount = room.players.length;
  const usedColors = new Set(room.players.map((p) => p.bodyColor));
  const preferredPool = MP_BOT_TEMPLATES.filter((b) => !usedColors.has(b.bodyColor));
  const pickTemplate = (idx: number) =>
    preferredPool[idx] ?? MP_BOT_TEMPLATES[idx % MP_BOT_TEMPLATES.length];

  const bots: ComputedAiBot[] = [];
  const pushBot = (idx: number, team: TeamSide | null) => {
    const tpl = pickTemplate(idx);
    bots.push({
      id: `ai_${idx + 1}`,
      name: tpl.name,
      bodyColor: tpl.bodyColor,
      trimColor: tpl.trimColor,
      number: tpl.number,
      skill: tpl.skill,
      personality: tpl.personality,
      team,
    });
  };

  if (room.matchMode === '1v1') {
    const needed = Math.max(0, 2 - humanCount);
    for (let i = 0; i < needed; i++) pushBot(i, null);
  } else if (room.matchMode === '2v2') {
    const blueHumans = room.players.filter((p) => p.team === 'BLUE').length;
    const redHumans = room.players.filter((p) => p.team === 'RED').length;
    const blueBots = Math.max(0, 2 - blueHumans);
    const redBots = Math.max(0, 2 - redHumans);
    let idx = 0;
    for (let i = 0; i < blueBots; i++) pushBot(idx++, 'BLUE');
    for (let i = 0; i < redBots; i++) pushBot(idx++, 'RED');
  } else if (room.matchMode === '3v3') {
    for (let i = 0; i < 3; i++) pushBot(i, 'RED');
  } else if (room.matchMode === '4v4') {
    for (let i = 0; i < 4; i++) pushBot(i, 'RED');
  } else if (room.fillAiBots && humanCount < MAX_PLAYERS_PER_ROOM) {
    const needed = MAX_PLAYERS_PER_ROOM - humanCount;
    for (let i = 0; i < needed; i++) pushBot(i, null);
  }

  return bots;
}

function buildPublicRoomList(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.phase === 'LOBBY') {
      const host = room.players.find((p) => p.id === room.hostId);
      list.push({
        code: room.code,
        hostName: host?.name ?? 'Host',
        mode: room.mode,
        matchMode: room.matchMode,
        mapId: room.mapId,
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS_PER_ROOM,
        phase: room.phase,
      });
    }
  }
  return list.slice(0, 12);
}

function buildRoomSnapshot(room: GameRoom): RoomSnapshot {
  const totalRounds = room.mode === 'CHAMPIONSHIP' ? MAP_ORDER.length : 1;
  const playersOut = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    bodyColor: p.bodyColor,
    trimColor: p.trimColor,
    customLivery: p.customLivery,
    carModel: p.carModel,
    number: p.number,
    ready: p.ready,
    isHost: p.isHost,
    isBot: false,
    rivalPersonality: null as RivalPersonality | null,
    connected: p.connected,
    totalPoints: p.totalPoints,
    pickedCard: p.pickedCardForRound,
    team: p.team,
  }));

  const bots = computeRoomAiBots(room);
  for (const bot of bots) {
    playersOut.push({
      id: bot.id,
      name: `${bot.name} (Bot)`,
      bodyColor: bot.bodyColor,
      trimColor: bot.trimColor,
      customLivery: null,
      carModel: 'apex_gt',
      number: bot.number,
      ready: true,
      isHost: false,
      isBot: true,
      rivalPersonality: bot.personality,
      connected: true,
      totalPoints: room.botPoints[bot.id] ?? 0,
      pickedCard: true,
      team: bot.team,
    });
  }

  return {
    code: room.code,
    phase: room.phase,
    mode: room.mode,
    matchMode: room.matchMode,
    mapId: room.mode === 'CHAMPIONSHIP' ? MAP_ORDER[room.roundIndex] : room.mapId,
    roundIndex: room.roundIndex,
    totalRounds,
    fillAiBots: room.fillAiBots,
    hostId: room.hostId,
    players: playersOut,
    draftDeadlineMs: room.draftDeadlineMs,
    standings: room.standings,
    abilityLogs: room.abilityLogs,
  };
}

function emitRoomState(room: GameRoom): void {
  broadcastRoom(room, { type: 'room:state', room: buildRoomSnapshot(room) });
}

function clearRoomTimers(room: GameRoom): void {
  if (room.draftTimer) {
    clearTimeout(room.draftTimer);
    room.draftTimer = null;
  }
  if (room.simInterval) {
    clearInterval(room.simInterval);
    room.simInterval = null;
  }
  if (room.finishGraceTimer) {
    clearTimeout(room.finishGraceTimer);
    room.finishGraceTimer = null;
  }
}

function destroyRoomIfEmpty(room: GameRoom): boolean {
  const anyConnected = room.players.some((p) => p.connected);
  if (room.players.length === 0 || (!anyConnected && room.phase === 'LOBBY')) {
    clearRoomTimers(room);
    for (const p of room.players) {
      if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    }
    rooms.delete(room.code);
    return true;
  }
  return false;
}

function ensureHostAssigned(room: GameRoom): void {
  const currentHost = room.players.find((p) => p.id === room.hostId);
  if (currentHost && currentHost.connected) return;
  const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
  if (!nextHost) return;
  for (const p of room.players) {
    p.isHost = p.id === nextHost.id;
  }
  room.hostId = nextHost.id;
  nextHost.ready = true;
}

function startCardDraft(room: GameRoom): void {
  clearRoomTimers(room);
  room.phase = 'CARD_DRAFT';
  room.standings = [];
  room.draftDeadlineMs = Date.now() + DRAFT_TIMEOUT_MS;
  const activeMap: MapId =
    room.mode === 'CHAMPIONSHIP' ? MAP_ORDER[room.roundIndex] : room.mapId;
  const totalRounds = room.mode === 'CHAMPIONSHIP' ? MAP_ORDER.length : 1;

  for (const p of room.players) {
    p.pickedCardForRound = false;
    p.draftChoices = generateDraftChoices(room.roundIndex, p.ownedActives, p.passiveLevels);
    sendJson(p.ws, {
      type: 'room:draft',
      draft: {
        roundIndex: room.roundIndex,
        totalRounds,
        mapId: activeMap,
        choices: p.draftChoices,
        ownedActives: p.ownedActives.map((c) => ({ ...c })),
        passiveLevels: { ...p.passiveLevels },
        deadlineMs: room.draftDeadlineMs,
      },
    });
  }

  emitRoomState(room);

  room.draftTimer = setTimeout(() => {
    // Auto-pick first available card for anyone who didn't finish drafting
    for (const p of room.players) {
      if (!p.pickedCardForRound) {
        const fallback = p.draftChoices[0] ?? CARDS.boost;
        applyPlayerCardPick(p, fallback.id, p.ownedActives.length >= 3 ? 0 : undefined);
      }
    }
    startMultiplayerRace(room);
  }, DRAFT_TIMEOUT_MS);
}

function applyPlayerCardPick(
  player: ServerPlayer,
  cardId: CardId,
  replaceSlotIndex?: number
): void {
  const def = CARDS[cardId];
  if (!def) return;

  let nextActives = player.ownedActives.map((c) => ({ ...c, cooldownRemaining: 0 }));
  const nextPassives = { ...player.passiveLevels };

  if (def.kind === 'ACTIVE') {
    const existingIdx = nextActives.findIndex((c) => c.id === cardId);
    if (existingIdx !== -1) {
      nextActives[existingIdx] = {
        ...nextActives[existingIdx],
        level: Math.min(3, nextActives[existingIdx].level + 1),
      };
    } else if (
      typeof replaceSlotIndex === 'number' &&
      Number.isInteger(replaceSlotIndex) &&
      replaceSlotIndex >= 0 &&
      replaceSlotIndex < nextActives.length
    ) {
      nextActives[replaceSlotIndex] = { id: cardId, level: 1, cooldownRemaining: 0 };
    } else if (nextActives.length < 3) {
      nextActives = [...nextActives, { id: cardId, level: 1, cooldownRemaining: 0 }];
    } else {
      nextActives[0] = { id: cardId, level: 1, cooldownRemaining: 0 };
    }
  } else {
    nextPassives[cardId] = Math.min(3, (nextPassives[cardId] ?? 0) + 1);
  }

  player.ownedActives = nextActives;
  player.passiveLevels = nextPassives;
  player.pickedCardForRound = true;
}

function startMultiplayerRace(room: GameRoom): void {
  clearRoomTimers(room);
  room.phase = 'RACING';
  room.draftDeadlineMs = null;
  room.raceEnded = false;
  room.standings = [];
  room.abilityLogs = [];

  const activeMap: MapId =
    room.mode === 'CHAMPIONSHIP' ? MAP_ORDER[room.roundIndex] : room.mapId;

  const racers: SimRacerConfig[] = room.players.map((p) => {
    p.heldInput = {
      accelerate: false,
      brake: false,
      left: false,
      right: false,
      drift: false,
      autoGas: false,
      easyAssist: true,
    };
    p.queuedSlots = [false, false, false];
    p.queuedAny = false;
    return {
      id: p.id,
      name: p.name,
      isPlayer: false,
      isBot: !p.connected,
      team: p.team,
      bodyColor: p.bodyColor,
      trimColor: p.trimColor,
      customLivery: p.customLivery,
      carModel: p.carModel,
      number: p.number,
      aiSkill: 0.93,
      activeCards: p.ownedActives,
      passiveLevels: p.passiveLevels,
    };
  });

  const bots = computeRoomAiBots(room);
  room.botIds = bots.map((b) => b.id);
  for (const bot of bots) {
    racers.push({
      id: bot.id,
      name: bot.name,
      isPlayer: false,
      isBot: true,
      team: bot.team,
      rivalPersonality: bot.personality,
      bodyColor: bot.bodyColor,
      trimColor: bot.trimColor,
      number: bot.number,
      aiSkill: bot.skill,
      activeCards: [],
      passiveLevels: {},
    });
  }

  const prevPoints: Record<string, number> = { ...room.botPoints };
  for (const p of room.players) {
    prevPoints[p.id] = p.totalPoints;
  }

  const weather = rollRandomWeather();
  room.sim = new RaceSimulation(activeMap, racers, prevPoints, false, 'NORMAL', weather);
  room.lastTickMs = Date.now();
  room.broadcastCounter = 0;

  emitRoomState(room);
  broadcastRoom(room, {
    type: 'race:start',
    mapId: activeMap,
    state: room.sim.serializeState(),
  });

  room.simInterval = setInterval(() => {
    tickRoomRace(room);
  }, 1000 / 60);
}

function finalizeRoomRace(room: GameRoom): void {
  if (!room.sim || room.raceEnded) return;
  room.raceEnded = true;
  clearRoomTimers(room);

  const standings = room.sim.computeFinalStandings();
  const abilityLogs = room.sim.computeAbilityLogs();
  room.standings = standings;
  room.abilityLogs = abilityLogs;

  for (const row of standings) {
    const human = room.players.find((p) => p.id === row.id);
    if (human) {
      human.totalPoints = row.totalPoints;
    } else if (room.botIds.includes(row.id)) {
      room.botPoints[row.id] = row.totalPoints;
    }
  }

  const isFinalRound =
    room.mode === 'CHAMPIONSHIP' && room.roundIndex >= MAP_ORDER.length - 1;
  room.phase = isFinalRound ? 'CHAMPIONSHIP_OVER' : 'ROUND_SUMMARY';

  broadcastRoom(room, {
    type: 'race:finished',
    standings,
    abilityLogs,
    room: buildRoomSnapshot(room),
  });
}

function tickRoomRace(room: GameRoom): void {
  if (!room.sim || room.raceEnded) return;

  const now = Date.now();
  const dt = Math.min(Math.max((now - room.lastTickMs) / 1000, 0.004), 0.05);
  room.lastTickMs = now;

  const inputsById: Record<string, InputState> = {};
  for (const p of room.players) {
    if (!p.connected) {
      room.sim.setBotControl(p.id, true);
      continue;
    }
    room.sim.setBotControl(p.id, false);
    inputsById[p.id] = {
      ...p.heldInput,
      useSlotJustPressed: [
        p.queuedSlots[0],
        p.queuedSlots[1],
        p.queuedSlots[2],
      ],
      useAnyJustPressed: p.queuedAny,
    };
    p.queuedSlots = [false, false, false];
    p.queuedAny = false;
  }

  const events = room.sim.step(dt, inputsById);
  if (events.length > 0) {
    broadcastRoom(room, { type: 'race:events', events });
  }

  room.broadcastCounter += 1;
  if (room.broadcastCounter >= 3) {
    room.broadcastCounter = 0;
    broadcastRoom(room, {
      type: 'race:state',
      state: room.sim.serializeState(),
    });
  }

  // Check if all connected human players have crossed the finish line
  const connectedHumans = room.players.filter((p) => p.connected);
  if (connectedHumans.length === 0) {
    finalizeRoomRace(room);
    return;
  }

  const finishedHumans = connectedHumans.filter((p) => {
    const car = room.sim!.cars.find((c) => c.id === p.id);
    return car?.finished ?? false;
  });

  if (finishedHumans.length === connectedHumans.length) {
    // Small delay so the final finisher crosses cleanly
    setTimeout(() => finalizeRoomRace(room), 550);
    room.raceEnded = true;
    if (room.simInterval) {
      clearInterval(room.simInterval);
      room.simInterval = null;
    }
    if (room.finishGraceTimer) {
      clearTimeout(room.finishGraceTimer);
      room.finishGraceTimer = null;
    }
    // Temporarily flip back so finalizeRoomRace executes once cleanly
    room.raceEnded = false;
  } else if (finishedHumans.length > 0 && !room.finishGraceTimer) {
    room.finishGraceTimer = setTimeout(() => {
      finalizeRoomRace(room);
    }, POST_FIRST_FINISH_GRACE_MS);
  }
}

function handleRemovePlayerFromRoom(room: GameRoom, playerId: string): void {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return;
  const [removed] = room.players.splice(idx, 1);
  if (removed.disconnectTimer) clearTimeout(removed.disconnectTimer);

  if (destroyRoomIfEmpty(room)) return;
  ensureHostAssigned(room);
  reconcileRoomMatchModeAndTeams(room);

  // Check if remaining humans already finished picking during draft
  if (room.phase === 'CARD_DRAFT' && room.players.every((p) => p.pickedCardForRound)) {
    startMultiplayerRace(room);
    return;
  }

  emitRoomState(room);
}

function handleClientMessage(ws: WebSocket, raw: string): void {
  let msg: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    msg = parsed as Record<string, unknown>;
  } catch {
    return;
  }

  const meta = socketMeta.get(ws) ?? { roomCode: null, playerId: null };
  const type = typeof msg.type === 'string' ? msg.type : '';

  if (type === 'rooms:list') {
    sendJson(ws, { type: 'rooms:list', rooms: buildPublicRoomList() });
    return;
  }

  if (type === 'room:create') {
    if (rooms.size >= MAX_ROOMS) {
      sendJson(ws, { type: 'error', message: 'Server room limit reached. Try joining an open room.' });
      return;
    }
    if (meta.roomCode) {
      const oldRoom = rooms.get(meta.roomCode);
      if (oldRoom && meta.playerId) handleRemovePlayerFromRoom(oldRoom, meta.playerId);
    }

    const code = generateRoomCode();
    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const livery = resolveLivery(msg.liveryId, msg.customLivery);
    const mode: GameMode = msg.mode === 'QUICK_RACE' ? 'QUICK_RACE' : 'CHAMPIONSHIP';
    const mapId: MapId = isValidMapId(msg.mapId) ? msg.mapId : 'sunstone';
    const fillAiBots = typeof msg.fillAiBots === 'boolean' ? msg.fillAiBots : true;
    const matchMode: PartyMatchMode = isValidMatchMode(msg.matchMode)
      ? msg.matchMode
      : fillAiBots
        ? 'FFA'
        : '1v1';

    const hostPlayer: ServerPlayer = {
      id: playerId,
      sessionToken,
      name: sanitizePlayerName(msg.playerName),
      bodyColor: livery.bodyColor,
      trimColor: livery.trimColor,
      customLivery: livery.customLivery,
      carModel: isValidCarModelId(msg.carModel) ? msg.carModel : 'apex_gt',
      number: '01',
      ready: true,
      isHost: true,
      team: null,
      connected: true,
      disconnectTimer: null,
      ws,
      totalPoints: 0,
      ownedActives: [],
      passiveLevels: {},
      draftChoices: [],
      pickedCardForRound: false,
      heldInput: {
        accelerate: false,
        brake: false,
        left: false,
        right: false,
        drift: false,
        autoGas: false,
        easyAssist: true,
      },
      queuedSlots: [false, false, false],
      queuedAny: false,
    };

    const room: GameRoom = {
      code,
      phase: 'LOBBY',
      mode,
      matchMode,
      mapId,
      roundIndex: 0,
      fillAiBots,
      hostId: playerId,
      players: [hostPlayer],
      botIds: [],
      botPoints: {},
      draftDeadlineMs: null,
      draftTimer: null,
      sim: null,
      simInterval: null,
      finishGraceTimer: null,
      raceEnded: false,
      standings: [],
      lastTickMs: Date.now(),
      broadcastCounter: 0,
      createdAt: Date.now(),
    };

    reconcileRoomMatchModeAndTeams(room);
    rooms.set(code, room);
    socketMeta.set(ws, { roomCode: code, playerId });

    sendJson(ws, {
      type: 'room:joined',
      playerId,
      sessionToken,
      room: buildRoomSnapshot(room),
    });
    return;
  }

  if (type === 'room:join') {
    const code = sanitizeRoomCode(msg.code);
    if (!code) {
      sendJson(ws, { type: 'error', message: 'Enter a valid 4-character room code.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'error', message: `Room ${code} was not found.` });
      return;
    }

    // Check session reclaim for reconnecting player
    if (typeof msg.sessionToken === 'string' && typeof msg.playerId === 'string') {
      const existing = room.players.find(
        (p) => p.id === msg.playerId && p.sessionToken === msg.sessionToken
      );
      if (existing) {
        if (existing.disconnectTimer) {
          clearTimeout(existing.disconnectTimer);
          existing.disconnectTimer = null;
        }
        existing.connected = true;
        existing.ws = ws;
        socketMeta.set(ws, { roomCode: room.code, playerId: existing.id });
        sendJson(ws, {
          type: 'room:joined',
          playerId: existing.id,
          sessionToken: existing.sessionToken,
          room: buildRoomSnapshot(room),
        });
        if (room.phase === 'RACING' && room.sim) {
          sendJson(ws, {
            type: 'race:start',
            mapId: room.mode === 'CHAMPIONSHIP' ? MAP_ORDER[room.roundIndex] : room.mapId,
            state: room.sim.serializeState(),
          });
        } else if (room.phase === 'CARD_DRAFT' && !existing.pickedCardForRound) {
          const activeMap: MapId =
            room.mode === 'CHAMPIONSHIP' ? MAP_ORDER[room.roundIndex] : room.mapId;
          sendJson(ws, {
            type: 'room:draft',
            draft: {
              roundIndex: room.roundIndex,
              totalRounds: room.mode === 'CHAMPIONSHIP' ? MAP_ORDER.length : 1,
              mapId: activeMap,
              choices: existing.draftChoices,
              ownedActives: existing.ownedActives,
              passiveLevels: existing.passiveLevels,
              deadlineMs: room.draftDeadlineMs ?? Date.now() + 10_000,
            },
          });
        }
        emitRoomState(room);
        return;
      }
    }

    if (room.phase !== 'LOBBY') {
      sendJson(ws, { type: 'error', message: `Room ${code} is already racing.` });
      return;
    }
    if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
      sendJson(ws, { type: 'error', message: `Room ${code} is full (4/4 players).` });
      return;
    }

    if (meta.roomCode && meta.playerId) {
      const oldRoom = rooms.get(meta.roomCode);
      if (oldRoom) handleRemovePlayerFromRoom(oldRoom, meta.playerId);
    }

    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const livery = resolveLivery(msg.liveryId, msg.customLivery);
    const numStr = String(room.players.length + 1).padStart(2, '0');

    const guest: ServerPlayer = {
      id: playerId,
      sessionToken,
      name: sanitizePlayerName(msg.playerName),
      bodyColor: livery.bodyColor,
      trimColor: livery.trimColor,
      customLivery: livery.customLivery,
      carModel: isValidCarModelId(msg.carModel) ? msg.carModel : 'apex_gt',
      number: numStr,
      ready: false,
      isHost: false,
      team: null,
      connected: true,
      disconnectTimer: null,
      ws,
      totalPoints: 0,
      ownedActives: [],
      passiveLevels: {},
      draftChoices: [],
      pickedCardForRound: false,
      heldInput: {
        accelerate: false,
        brake: false,
        left: false,
        right: false,
        drift: false,
        autoGas: false,
        easyAssist: true,
      },
      queuedSlots: [false, false, false],
      queuedAny: false,
    };

    room.players.push(guest);
    reconcileRoomMatchModeAndTeams(room);
    socketMeta.set(ws, { roomCode: room.code, playerId });

    sendJson(ws, {
      type: 'room:joined',
      playerId,
      sessionToken,
      room: buildRoomSnapshot(room),
    });
    emitRoomState(room);
    return;
  }

  // Subsequent messages require active room membership
  if (!meta.roomCode || !meta.playerId) return;
  const room = rooms.get(meta.roomCode);
  if (!room) return;
  const player = room.players.find((p) => p.id === meta.playerId);
  if (!player) return;

  if (type === 'room:leave') {
    socketMeta.set(ws, { roomCode: null, playerId: null });
    handleRemovePlayerFromRoom(room, player.id);
    return;
  }

  if (type === 'room:ready' && room.phase === 'LOBBY') {
    player.ready = typeof msg.ready === 'boolean' ? msg.ready : !player.ready;
    emitRoomState(room);
    return;
  }

  if (type === 'room:profile' && room.phase === 'LOBBY') {
    if (typeof msg.playerName === 'string') {
      player.name = sanitizePlayerName(msg.playerName);
    }
    if (typeof msg.liveryId === 'string') {
      const liv = resolveLivery(msg.liveryId, msg.customLivery);
      player.bodyColor = liv.bodyColor;
      player.trimColor = liv.trimColor;
      player.customLivery = liv.customLivery;
    }
    if (isValidCarModelId(msg.carModel)) {
      player.carModel = msg.carModel;
    }
    emitRoomState(room);
    return;
  }

  if (type === 'room:settings' && room.phase === 'LOBBY' && player.isHost && room.hostId === player.id) {
    if (msg.mode === 'CHAMPIONSHIP' || msg.mode === 'QUICK_RACE') {
      room.mode = msg.mode;
    }
    if (isValidMapId(msg.mapId)) {
      room.mapId = msg.mapId;
    }
    if (isValidMatchMode(msg.matchMode)) {
      const allowed = getAllowedMatchModes(room.players.length);
      if (allowed.includes(msg.matchMode)) {
        room.matchMode = msg.matchMode;
        if (msg.matchMode === 'FFA') {
          room.fillAiBots = room.players.length <= 1;
        }
      }
    }
    if (typeof msg.fillAiBots === 'boolean' && room.matchMode === 'FFA') {
      room.fillAiBots = msg.fillAiBots;
    }
    reconcileRoomMatchModeAndTeams(room);
    emitRoomState(room);
    return;
  }

  if (type === 'room:set_team' && room.phase === 'LOBBY' && player.isHost && room.hostId === player.id) {
    if (room.matchMode !== '2v2' || room.players.length < 3) return;
    const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : '';
    const desiredTeam: TeamSide | null =
      msg.team === 'BLUE' || msg.team === 'RED' ? msg.team : null;
    if (!desiredTeam) return;
    const target = room.players.find((p) => p.id === targetId);
    if (!target || target.team === desiredTeam) return;

    const currentOnDesired = room.players.filter((p) => p.team === desiredTeam);
    if (currentOnDesired.length >= 2) {
      const swapCandidate = currentOnDesired.find((p) => p.id !== target.id);
      if (swapCandidate) {
        swapCandidate.team = target.team ?? (desiredTeam === 'BLUE' ? 'RED' : 'BLUE');
      }
    }
    target.team = desiredTeam;
    reconcileRoomMatchModeAndTeams(room);
    emitRoomState(room);
    return;
  }

  if (type === 'room:kick' && player.isHost && room.hostId === player.id && room.phase !== 'RACING') {
    const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : '';
    if (!targetId || targetId === player.id) return;
    const target = room.players.find((p) => p.id === targetId);
    if (!target) return;

    if (target.ws) {
      socketMeta.set(target.ws, { roomCode: null, playerId: null });
      sendJson(target.ws, {
        type: 'room:kicked',
        message: 'You were kicked from the party by the host.',
      });
    }
    handleRemovePlayerFromRoom(room, target.id);
    return;
  }

  if (type === 'room:start' && room.phase === 'LOBBY' && player.isHost && room.hostId === player.id) {
    reconcileRoomMatchModeAndTeams(room);
    const totalCars = room.players.length + computeRoomAiBots(room).length;
    if (totalCars < 2) {
      sendJson(ws, { type: 'error', message: 'Need at least 2 cars to start the race.' });
      return;
    }
    room.roundIndex = 0;
    room.botPoints = {};
    for (const p of room.players) {
      p.totalPoints = 0;
      p.ownedActives = [];
      p.passiveLevels = {};
    }
    startCardDraft(room);
    return;
  }

  if (type === 'draft:pick' && room.phase === 'CARD_DRAFT') {
    if (player.pickedCardForRound) return;
    const rawCardId = msg.cardId;
    if (typeof rawCardId !== 'string') return;
    const isOffered = player.draftChoices.some((c) => c.id === rawCardId);
    if (!isOffered) return;

    const replaceSlot =
      typeof msg.replaceSlotIndex === 'number' && Number.isInteger(msg.replaceSlotIndex)
        ? msg.replaceSlotIndex
        : undefined;

    applyPlayerCardPick(player, rawCardId as CardId, replaceSlot);
    emitRoomState(room);

    if (room.players.every((p) => p.pickedCardForRound)) {
      startMultiplayerRace(room);
    }
    return;
  }

  if (type === 'race:input' && room.phase === 'RACING') {
    const input = msg.input as Partial<InputState> | undefined;
    if (!input || typeof input !== 'object') return;
    player.heldInput = {
      accelerate: Boolean(input.accelerate),
      brake: Boolean(input.brake),
      left: Boolean(input.left),
      right: Boolean(input.right),
      drift: Boolean(input.drift),
      autoGas: Boolean(input.autoGas),
      easyAssist: input.easyAssist !== false,
    };
    if (Array.isArray(input.useSlotJustPressed)) {
      if (input.useSlotJustPressed[0]) player.queuedSlots[0] = true;
      if (input.useSlotJustPressed[1]) player.queuedSlots[1] = true;
      if (input.useSlotJustPressed[2]) player.queuedSlots[2] = true;
    }
    if (input.useAnyJustPressed) {
      player.queuedAny = true;
    }
    return;
  }

  if (type === 'room:next_round' && player.isHost) {
    if (room.phase === 'ROUND_SUMMARY') {
      if (room.mode === 'CHAMPIONSHIP') {
        room.roundIndex += 1;
        startCardDraft(room);
      } else {
        startMultiplayerRace(room);
      }
    } else if (room.phase === 'CHAMPIONSHIP_OVER') {
      room.roundIndex = 0;
      room.botPoints = {};
      for (const p of room.players) {
        p.totalPoints = 0;
        p.ownedActives = [];
        p.passiveLevels = {};
      }
      startCardDraft(room);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));
  const server = http.createServer(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.post('/api/owner/unlock', (req, res) => {
    const ownerSecret = process.env.OWNER_UNLOCK_SECRET;
    if (!ownerSecret || ownerSecret.length < 32) {
      res.status(503).json({ error: 'Owner unlock is not configured on this server.' });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    const submittedSecret = typeof body?.secret === 'string' ? body.secret : '';
    if (!submittedSecret || submittedSecret.length > 256) {
      res.status(400).json({ error: 'Enter the owner secret to continue.' });
      return;
    }

    const now = Date.now();
    const ip = req.ip || 'unknown';
    const previous = ownerUnlockAttempts.get(ip);
    const attempts =
      previous && previous.resetAt > now ? previous : { count: 0, resetAt: now + 15 * 60_000 };
    if (attempts.count >= 8) {
      res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
      return;
    }

    const submittedDigest = crypto.createHash('sha256').update(submittedSecret).digest();
    const ownerDigest = crypto.createHash('sha256').update(ownerSecret).digest();
    if (!crypto.timingSafeEqual(submittedDigest, ownerDigest)) {
      attempts.count += 1;
      ownerUnlockAttempts.set(ip, attempts);
      res.status(401).json({ error: 'Owner secret was not accepted.' });
      return;
    }

    ownerUnlockAttempts.delete(ip);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ authorized: true });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: buildPublicRoomList() });
  });

  app.get('/api/daily-challenge', (_req, res) => {
    const dateKey = getUtcDateKey();
    const challenge = getDailyChallengeForDate(dateKey);
    res.json({
      challenge,
      leaderboard: getDailyLeaderboard(dateKey),
    });
  });

  app.post('/api/daily-challenge/submit', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    const todayKey = getUtcDateKey();
    if (!body || body.dateKey !== todayKey) {
      res.status(400).json({ error: 'Challenge date expired or invalid.' });
      return;
    }

    const finishTime = Number(body.finishTime);
    const raceRank = Number(body.raceRank);
    if (
      !Number.isFinite(finishTime) ||
      finishTime < 12 ||
      finishTime > 600 ||
      !Number.isInteger(raceRank) ||
      raceRank < 1 ||
      raceRank > 4
    ) {
      res.status(400).json({ error: 'Invalid race result metrics.' });
      return;
    }

    const rawPlayerId = typeof body.playerId === 'string' ? body.playerId.trim().slice(0, 32) : '';
    const playerId = rawPlayerId || `anon_${crypto.randomBytes(4).toString('hex')}`;
    const playerName = sanitizePlayerName(body.playerName);
    const rawColor = typeof body.bodyColor === 'string' ? body.bodyColor.trim() : '';
    const bodyColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#10b981';

    const list = [...(dailyLeaderboards[todayKey] ?? [])];
    const existingIdx = list.findIndex((e) => e.playerId === playerId);
    const roundedTime = Math.round(finishTime * 100) / 100;

    if (existingIdx !== -1) {
      const prev = list[existingIdx];
      list[existingIdx] = {
        playerId,
        playerName,
        bodyColor,
        finishTime: Math.min(prev.finishTime, roundedTime),
        raceRank: roundedTime <= prev.finishTime ? raceRank : prev.raceRank,
        submittedAt: Date.now(),
      };
    } else {
      list.push({
        playerId,
        playerName,
        bodyColor,
        finishTime: roundedTime,
        raceRank,
        submittedAt: Date.now(),
      });
    }

    list.sort((a, b) => a.finishTime - b.finishTime);
    dailyLeaderboards[todayKey] = list.slice(0, 50);
    saveDailyLeaderboards();

    const sortedTop = getDailyLeaderboard(todayKey);
    const boardIdx = list.findIndex((e) => e.playerId === playerId);

    res.json({
      challenge: getDailyChallengeForDate(todayKey),
      leaderboard: sortedTop,
      playerRank: boardIdx !== -1 ? boardIdx + 1 : null,
    });
  });

  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { roomCode: null, playerId: null });

    ws.on('message', (data) => {
      handleClientMessage(ws, data.toString());
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta?.roomCode || !meta.playerId) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.find((p) => p.id === meta.playerId);
      if (!player) return;

      player.connected = false;
      player.ws = null;

      if (room.phase === 'LOBBY') {
        handleRemovePlayerFromRoom(room, player.id);
      } else {
        ensureHostAssigned(room);
        emitRoomState(room);
        player.disconnectTimer = setTimeout(() => {
          handleRemovePlayerFromRoom(room, player.id);
        }, 30_000);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Apex Deck GP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
