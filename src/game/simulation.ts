import { getEffectiveCooldown } from './cards.ts';
import { findClosestSample, getCompiledTrack, isOnIceZone } from './maps.ts';
import { RIVAL_PROFILES } from './rivals.ts';
import type {
  AbilityCastRecord,
  AiDifficulty,
  CardId,
  CarModelId,
  CarStanding,
  CarState,
  CompiledTrack,
  CustomLiveryData,
  InputState,
  MapId,
  MpRaceState,
  OwnedCard,
  Projectile,
  RivalPersonality,
  SimulationEvent,
  TeamSide,
  TrackHazard,
  WeatherCondition,
} from './types.ts';
import {
  WEATHER_EFFECTS,
  getTrackPuddles,
  rollNextWeather,
  type TrackPuddle,
} from './weather.ts';

export interface SimRacerConfig {
  id: string;
  name: string;
  isPlayer: boolean;
  isBot: boolean;
  team?: TeamSide | null;
  bodyColor: string;
  trimColor: string;
  customLivery?: CustomLiveryData | null;
  carModel?: CarModelId;
  rivalPersonality?: RivalPersonality | null;
  number: string;
  aiSkill: number;
  activeCards: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
}

function isOwnerCar(car: Pick<CarState, 'carModel'>): boolean {
  return car.carModel === 'owner_car';
}

export const DEFAULT_INPUT: InputState = {
  accelerate: false,
  brake: false,
  left: false,
  right: false,
  drift: false,
  autoGas: false,
  easyAssist: true,
  useSlotJustPressed: [false, false, false],
  useAnyJustPressed: false,
};

export class RaceSimulation {
  public track: CompiledTrack;
  public cars: CarState[] = [];
  public projectiles: Projectile[] = [];
  public hazards: TrackHazard[] = [];
  public countdownTimer: number;
  public raceElapsed = 0;
  public attractMode: boolean;
  public weather: WeatherCondition;
  public incomingWeather: WeatherCondition | null = null;

  private puddles: TrackPuddle[] = [];
  private weatherShiftTriggerTime: number | null = null;
  private queuedNextWeather: WeatherCondition | null = null;
  private weatherHasShifted = false;
  private lastCountdownStep: number;
  private nextEntityId = 1;
  private previousPoints: Record<string, number> = {};
  private lapFaultByCar = new Map<string, boolean>();
  private botOverrideIds = new Set<string>();
  private difficulty: AiDifficulty;
  private seq = 0;
  private abilityLogs: AbilityCastRecord[] = [];

  constructor(
    mapId: MapId,
    racers: SimRacerConfig[],
    previousPoints: Record<string, number>,
    isAttract = false,
    difficulty: AiDifficulty = 'NORMAL',
    weather: WeatherCondition = 'CLEAR'
  ) {
    this.track = getCompiledTrack(mapId);
    this.puddles = getTrackPuddles(this.track);
    this.attractMode = isAttract;
    this.difficulty = difficulty;
    this.weather = weather;
    if (!isAttract && Math.random() < 0.72) {
      this.weatherShiftTriggerTime = 16 + Math.random() * 10;
      this.queuedNextWeather = rollNextWeather(weather);
    }
    this.previousPoints = { ...previousPoints };
    this.countdownTimer = isAttract ? -0.1 : 3.1;
    this.lastCountdownStep = isAttract ? -1 : 4;

    const samples = this.track.samples;
    const n = samples.length;
    const roadHalf = this.track.map.roadWidth * 0.45;
    const aiAbilityPool: CardId[] = [
      'fireball',
      'boost',
      'frost',
      'shield',
      'oil',
      'emp',
      'plasma',
      'mines',
      'warp',
      'overdrive',
    ];
    const fallbackPersonalities: RivalPersonality[] = ['AGGRESSIVE', 'DEFENSIVE', 'STRATEGIC'];
    const aiCardLvl = difficulty === 'HARD' ? 2 : 1;
    const initialCdBase = difficulty === 'EASY' ? 5.5 : difficulty === 'HARD' ? 1.5 : 2.0;

    this.cars = racers.map((cfg, gridIdx) => {
      const row = Math.floor(gridIdx / 2);
      const lane = gridIdx % 2 === 0 ? -roadHalf * 0.45 : roadHalf * 0.45;
      const backSamples = 5 + row * 5;
      const sIdx = (n - backSamples + n * 2) % n;
      const s = samples[sIdx];
      const angle = Math.atan2(s.ty, s.tx);

      if (cfg.isBot) {
        this.botOverrideIds.add(cfg.id);
      }

      const personality: RivalPersonality | null = cfg.isBot
        ? (cfg.rivalPersonality ?? fallbackPersonalities[gridIdx % fallbackPersonalities.length])
        : null;
      const profile = personality ? RIVAL_PROFILES[personality] : null;

      const cards: OwnedCard[] = !cfg.isBot
        ? cfg.activeCards.map((c) => ({ ...c, cooldownRemaining: 0 }))
        : cfg.activeCards.length > 0
          ? cfg.activeCards.map((c) => ({ ...c, cooldownRemaining: initialCdBase + gridIdx }))
          : profile
            ? profile.activeDeck
                .slice(0, difficulty === 'HARD' ? 3 : 2)
                .map((cardId, cIdx) => ({
                  id: cardId,
                  level: aiCardLvl,
                  cooldownRemaining: initialCdBase + cIdx * 1.5 + gridIdx * 0.8,
                }))
            : [
                {
                  id: aiAbilityPool[(gridIdx * 2) % aiAbilityPool.length],
                  level: aiCardLvl,
                  cooldownRemaining: initialCdBase + gridIdx,
                },
                {
                  id: aiAbilityPool[(gridIdx * 2 + 1) % aiAbilityPool.length],
                  level: aiCardLvl,
                  cooldownRemaining: initialCdBase + 2 + gridIdx,
                },
              ];

      const botPassives: Partial<Record<CardId, number>> = { ...cfg.passiveLevels };
      if (cfg.isBot && profile && difficulty === 'HARD' && !botPassives[profile.passiveCard]) {
        botPassives[profile.passiveCard] = 1;
      }

      return {
        id: cfg.id,
        name: cfg.name,
        isPlayer: cfg.isPlayer,
        team: cfg.team ?? null,
        bodyColor: cfg.bodyColor,
        trimColor: cfg.trimColor,
        customLivery: cfg.customLivery ?? null,
        carModel: cfg.carModel ?? 'apex_gt',
        number: cfg.number,
        x: s.x + s.nx * lane,
        y: s.y + s.ny * lane,
        vx: 0,
        vy: 0,
        angle,
        steerAngle: 0,
        speed: 0,
        isDrifting: false,
        sampleIndex: sIdx,
        trackT: s.t,
        lap: 1,
        maxSectorReached: 0,
        totalProgress: -0.05 + gridIdx * 0.005,
        finished: false,
        finishTime: 0,
        rank: Math.max(1, racers.length - gridIdx),
        boostTimer: 0,
        boostPower: 1,
        slowTimer: 0,
        slowFactor: 1,
        slowSourceName: '',
        shieldTimer: 0,
        magnetTimer: 0,
        magnetTargetId: null,
        spinTimer: 0,
        hitFlashTimer: 0,
        squashX: 1,
        squashY: 1,
        rivalPersonality: personality,
        aiLaneOffset:
          (gridIdx % 2 === 0 ? -1 : 1) *
          roadHalf *
          0.25 *
          (profile ? profile.laneAggression : 1),
        aiSkill: cfg.aiSkill,
        aiAbilityCooldown: 4.5 + gridIdx * 1.4,
        aiTelegraphTimer: 0,
        aiTelegraphCard: null,
        activeCards: cards,
        passiveLevels: botPassives,
      };
    });
  }

  public setBotControl(carId: string, isBot: boolean): void {
    if (isBot) this.botOverrideIds.add(carId);
    else this.botOverrideIds.delete(carId);
  }

  public isBotControlled(carId: string): boolean {
    return this.botOverrideIds.has(carId);
  }

  public step(dt: number, inputsByCarId: Record<string, InputState>): SimulationEvent[] {
    const events: SimulationEvent[] = [];

    if (!this.attractMode && this.countdownTimer > -0.7) {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);
      if (step !== this.lastCountdownStep && step >= 0 && step <= 3) {
        this.lastCountdownStep = step;
        events.push({ type: 'countdown', step });
      }
    }

    const canDrive = this.attractMode || this.countdownTimer <= 0;
    if (canDrive) {
      this.raceElapsed += dt;
      if (
        !this.attractMode &&
        !this.weatherHasShifted &&
        this.weatherShiftTriggerTime !== null &&
        this.queuedNextWeather
      ) {
        if (this.raceElapsed >= this.weatherShiftTriggerTime) {
          this.weather = this.queuedNextWeather;
          this.incomingWeather = null;
          this.weatherHasShifted = true;
          events.push({ type: 'weather_change', weather: this.weather });
        } else if (
          !this.incomingWeather &&
          this.raceElapsed >= this.weatherShiftTriggerTime - 4.5
        ) {
          this.incomingWeather = this.queuedNextWeather;
        }
      }
    }

    for (const car of this.cars) {
      const input = inputsByCarId[car.id] ?? DEFAULT_INPUT;
      this.updateCar(car, dt, canDrive, input, events);
    }

    this.resolveCarCollisions(events);
    this.updateProjectiles(dt, events);
    this.updateHazards(dt, events);

    const sorted = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    sorted.forEach((c, idx) => {
      c.rank = idx + 1;
    });

    this.seq += 1;
    return events;
  }

  private updateCar(
    car: CarState,
    dt: number,
    canDrive: boolean,
    input: InputState,
    events: SimulationEvent[]
  ): void {
    const ownerCar = isOwnerCar(car);
    const aerobrakeLvl = car.passiveLevels.aerobrake ?? 0;
    const bountyLvl = car.passiveLevels.bounty ?? 0;

    if (car.boostTimer > 0) car.boostTimer = Math.max(0, car.boostTimer - dt);
    if (ownerCar) {
      car.slowTimer = 0;
      car.slowFactor = 1;
      car.spinTimer = 0;
    }
    if (car.slowTimer > 0) {
      const slowDecay = 1 + aerobrakeLvl * 0.35;
      car.slowTimer = Math.max(0, car.slowTimer - dt * slowDecay);
      if (car.slowTimer === 0) car.slowFactor = 1;
    }
    if (car.shieldTimer > 0) car.shieldTimer = Math.max(0, car.shieldTimer - dt);
    if (car.magnetTimer > 0) car.magnetTimer = Math.max(0, car.magnetTimer - dt);
    if (car.spinTimer > 0) car.spinTimer = Math.max(0, car.spinTimer - dt);
    if (car.hitFlashTimer > 0) car.hitFlashTimer = Math.max(0, car.hitFlashTimer - dt);

    car.squashX += (1 - car.squashX) * Math.min(1, dt * 12);
    car.squashY += (1 - car.squashY) * Math.min(1, dt * 12);

    for (const card of car.activeCards) {
      if (card.cooldownRemaining > 0) {
        card.cooldownRemaining = Math.max(0, card.cooldownRemaining - dt);
      }
    }

    const closest = findClosestSample(this.track.samples, car.x, car.y, car.sampleIndex);
    const prevT = car.trackT;
    car.sampleIndex = closest.index;
    car.trackT = closest.sample.t;

    const onIce = isOnIceZone(this.track, car.trackT);
    const roadHalf = this.track.map.roadWidth * 0.5;
    const isOffRoad = Math.abs(closest.signedOffset) > roadHalf + 4;
    if (!this.attractMode && canDrive && Math.abs(closest.signedOffset) > roadHalf + 12) {
      this.lapFaultByCar.set(car.id, true);
    }

    const sector = Math.min(3, Math.floor(car.trackT * 4));
    if (sector === car.maxSectorReached + 1) {
      car.maxSectorReached = sector;
    }
    if (prevT > 0.8 && car.trackT < 0.2 && car.maxSectorReached >= 2) {
      car.maxSectorReached = 0;
      if (!car.finished) {
        const completedLapNumber = car.lap;
        if (!this.attractMode) {
          const isPerfect = !(this.lapFaultByCar.get(car.id) ?? false);
          this.lapFaultByCar.set(car.id, false);
          events.push({
            type: 'lap_complete',
            carId: car.id,
            lapNumber: completedLapNumber,
            isPerfect,
          });
        }
        car.lap += 1;
        if (car.lap > this.track.map.laps) {
          car.finished = true;
          car.finishTime = this.raceElapsed;
          events.push({
            type: 'car_finish',
            carId: car.id,
            rank: car.rank,
          });
        }
      }
    }

    car.totalProgress = car.lap - 1 + car.trackT;

    let throttle = 0;
    let steer = 0;
    let drifting = false;
    const isHumanDriving = !this.attractMode && !this.botOverrideIds.has(car.id) && !car.finished;

    if (canDrive) {
      if (isHumanDriving) {
        const manualThrottle = (input.accelerate ? 1 : 0) - (input.brake ? 0.75 : 0);
        throttle =
          input.autoGas && !input.brake && !input.accelerate ? 1 : manualThrottle;
        steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        drifting = input.drift;

        if (input.easyAssist && car.speed > 75) {
          const samples = this.track.samples;
          const lookSample = samples[(car.sampleIndex + 10) % samples.length];
          const desiredAngle = Math.atan2(lookSample.y - car.y, lookSample.x - car.x);
          let angleDiff = desiredAngle - car.angle;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

          const edgeRatio = Math.min(1, Math.abs(closest.signedOffset) / (roadHalf * 0.95));
          if (steer === 0) {
            const assistStrength = 0.24 + edgeRatio * 0.34;
            steer = Math.max(-0.55, Math.min(0.55, angleDiff * assistStrength * 2.2));
          } else if (Math.sign(steer) === Math.sign(angleDiff)) {
            steer = Math.max(-1, Math.min(1, steer * 1.15));
          }
        }

        for (let i = 0; i < 3; i++) {
          if (input.useSlotJustPressed[i] && car.activeCards[i]) {
            this.triggerAbility(car, i, events);
          }
        }
        if (input.useAnyJustPressed) {
          const readyIdx = car.activeCards.findIndex((c) => c.cooldownRemaining <= 0);
          if (readyIdx !== -1) this.triggerAbility(car, readyIdx, events);
        }
      } else {
        const aiOut = this.computeAiDriving(car, dt, events);
        throttle = aiOut.throttle;
        steer = aiOut.steer;
        drifting = aiOut.drift;
      }
    }

    const turboLvl = car.passiveLevels.turbo ?? 0;
    const gripLvl = car.passiveLevels.grip ?? 0;

    if (bountyLvl > 0 && ((drifting && car.speed > 140) || car.boostTimer > 0)) {
      const extraCd = dt * (0.65 * bountyLvl);
      for (const card of car.activeCards) {
        if (card.cooldownRemaining > 0) {
          card.cooldownRemaining = Math.max(0, card.cooldownRemaining - extraCd);
        }
      }
    }

    let maxSpeed = ownerCar ? 1200 : 465 * (1 + turboLvl * 0.09);
    let accelForce = ownerCar ? 1800 : 580 * (1 + turboLvl * 0.14);

    if (aerobrakeLvl > 0) {
      const fxDraft = Math.cos(car.angle);
      const fyDraft = Math.sin(car.angle);
      const hasDraftTarget = this.cars.some((other) => {
        if (other.id === car.id) return false;
        const dx = other.x - car.x;
        const dy = other.y - car.y;
        const d = Math.hypot(dx, dy);
        if (d < 35 || d > 420) return false;
        const dot = (dx / d) * fxDraft + (dy / d) * fyDraft;
        return dot > 0.55;
      });
      if (hasDraftTarget) {
        maxSpeed *= 1 + 0.09 + aerobrakeLvl * 0.05;
        accelForce *= 1.18;
      }
    }

    if (this.botOverrideIds.has(car.id)) {
      const humans = this.cars.filter((c) => !this.botOverrideIds.has(c.id));
      const refCar = humans[0] ?? this.cars[0];
      const gap = refCar ? refCar.totalProgress - car.totalProgress : 0;

      const skillScale =
        this.difficulty === 'EASY' ? 0.85 : this.difficulty === 'HARD' ? 1.09 : 1.0;
      const rubberMin =
        this.difficulty === 'EASY' ? -0.07 : this.difficulty === 'HARD' ? -0.01 : -0.04;
      const rubberMax =
        this.difficulty === 'EASY' ? 0.02 : this.difficulty === 'HARD' ? 0.13 : 0.08;

      const rubberBand = Math.max(rubberMin, Math.min(rubberMax, gap * 0.25));
      maxSpeed *= car.aiSkill * skillScale + rubberBand;
    }

    if (car.boostTimer > 0) {
      maxSpeed *= car.boostPower;
      accelForce *= 1.65;
    }

    if (car.magnetTimer > 0 && car.magnetTargetId) {
      maxSpeed *= 1.28;
      accelForce *= 1.4;
    }

    if (car.slowTimer > 0 && !ownerCar) {
      maxSpeed *= car.slowFactor;
    }

    if (isOffRoad && !ownerCar) {
      const offRoadPenalty = Math.min(0.95, 0.72 + gripLvl * 0.08);
      maxSpeed *= offRoadPenalty;
    }

    if (car.spinTimer > 0) {
      steer += Math.sin(this.raceElapsed * 20) * 0.65;
    }

    const speedMag = Math.hypot(car.vx, car.vy);
    const targetWheelAngle = steer * 0.45;
    car.steerAngle += (targetWheelAngle - car.steerAngle) * Math.min(1, dt * 16);

    const turnRateBase = 3.65 * (1 + gripLvl * 0.12) * (drifting ? 1.28 : 1.0);
    const speedTurnFactor = Math.min(1, Math.max(0.35, speedMag / 75));
    const forwardSign =
      car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle) >= -20 ? 1 : -1;

    car.angle += steer * turnRateBase * speedTurnFactor * forwardSign * dt;

    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rx = -fy;
    const ry = fx;

    if (throttle > 0) {
      car.vx += fx * accelForce * throttle * dt;
      car.vy += fy * accelForce * throttle * dt;
    } else if (throttle < 0) {
      car.vx += fx * accelForce * 0.85 * throttle * dt;
      car.vy += fy * accelForce * 0.85 * throttle * dt;
    }

    if (car.magnetTimer > 0 && car.magnetTargetId) {
      const target = this.cars.find((c) => c.id === car.magnetTargetId);
      if (target) {
        const dx = target.x - car.x;
        const dy = target.y - car.y;
        const d = Math.hypot(dx, dy) || 1;
        car.vx += (dx / d) * 340 * dt;
        car.vy += (dy / d) * 340 * dt;
      }
    }

    const inPuddle =
      (this.weather === 'RAIN' || this.weather === 'STORM') &&
      this.puddles.some((p) => Math.hypot(car.x - p.x, car.y - p.y) < p.radius + 13);

    if (inPuddle && !ownerCar) {
      maxSpeed *= Math.min(0.97, 0.91 + gripLvl * 0.02);
    }

    const windForce = WEATHER_EFFECTS[this.weather]?.windForce ?? 0;
    if (!ownerCar && canDrive && windForce > 0 && car.speed > 65) {
      const gust = Math.sin(this.raceElapsed * 1.15) * 0.72 + Math.cos(this.raceElapsed * 2.35) * 0.28;
      const windPush = gust * windForce * (1 - gripLvl * 0.14) * dt;
      car.vx += closest.sample.nx * windPush;
      car.vy += closest.sample.ny * windPush;
    }

    const vForward = car.vx * fx + car.vy * fy;
    const vLateral = car.vx * rx + car.vy * ry;

    const weatherGrip = ownerCar ? 1 : WEATHER_EFFECTS[this.weather]?.gripFactor ?? 1;
    let lateralGrip = 11.8 * (1 + gripLvl * 0.16) * weatherGrip;
    if (drifting) lateralGrip *= 0.5;
    if (!ownerCar && onIce) lateralGrip *= 0.42;
    if (!ownerCar && inPuddle) lateralGrip *= Math.min(0.86, 0.58 + gripLvl * 0.08);
    if (car.spinTimer > 0) lateralGrip *= 0.45;

    const dampedLateral = vLateral * Math.exp(-lateralGrip * dt);
    const rollingDrag =
      throttle === 0 ? 1.85 : isOffRoad && !ownerCar ? 1.2 : 0.42;
    let dampedForward = vForward * Math.exp(-rollingDrag * dt);

    if (dampedForward > maxSpeed) {
      dampedForward += (maxSpeed - dampedForward) * Math.min(1, dt * 6);
    }
    if (dampedForward < -180) dampedForward = -180;

    car.vx = fx * dampedForward + rx * dampedLateral;
    car.vy = fy * dampedForward + ry * dampedLateral;
    car.speed = Math.hypot(car.vx, car.vy);
    car.isDrifting =
      canDrive &&
      drifting &&
      car.speed > 55 &&
      (Math.abs(steer) > 0.05 || Math.abs(car.steerAngle) > 0.04 || Math.abs(vLateral) > 45);

    car.x += car.vx * dt;
    car.y += car.vy * dt;

    const postClosest = findClosestSample(this.track.samples, car.x, car.y, car.sampleIndex);
    const wallLimit = roadHalf + 42;
    if (Math.abs(postClosest.signedOffset) > wallLimit) {
      const sign = Math.sign(postClosest.signedOffset);
      const excess = Math.abs(postClosest.signedOffset) - wallLimit;
      car.x -= postClosest.sample.nx * sign * excess;
      car.y -= postClosest.sample.ny * sign * excess;

      const vn = car.vx * postClosest.sample.nx + car.vy * postClosest.sample.ny;
      if (vn * sign > 0 && !ownerCar) {
        car.vx -= postClosest.sample.nx * vn * 1.1;
        car.vy -= postClosest.sample.ny * vn * 1.1;
        car.vx *= 0.96;
        car.vy *= 0.96;
      }
      const trackAngle = Math.atan2(postClosest.sample.ty, postClosest.sample.tx);
      let wallAngleDiff = trackAngle - car.angle;
      while (wallAngleDiff > Math.PI) wallAngleDiff -= Math.PI * 2;
      while (wallAngleDiff < -Math.PI) wallAngleDiff += Math.PI * 2;
      car.angle += wallAngleDiff * Math.min(1, dt * 6);
    }
  }

  private computeAiDriving(
    car: CarState,
    dt: number,
    events: SimulationEvent[]
  ): { throttle: number; steer: number; drift: boolean } {
    const samples = this.track.samples;
    const n = samples.length;
    const lookaheadSteps = 16;
    const targetSample = samples[(car.sampleIndex + lookaheadSteps) % n];

    const tx = targetSample.x + targetSample.nx * car.aiLaneOffset;
    const ty = targetSample.y + targetSample.ny * car.aiLaneOffset;

    const desiredAngle = Math.atan2(ty - car.y, tx - car.x);
    let angleDiff = desiredAngle - car.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleDiff * 2.2));
    const drift = Math.abs(angleDiff) > 0.68 && car.speed > 280;
    const throttle = Math.abs(angleDiff) > 1.15 && car.speed > 260 ? 0.4 : 1;

    if (car.aiTelegraphTimer > 0) {
      car.aiTelegraphTimer -= dt;
      if (car.aiTelegraphTimer <= 0 && car.aiTelegraphCard) {
        const idx = car.activeCards.findIndex((c) => c.id === car.aiTelegraphCard);
        if (idx !== -1) this.triggerAbility(car, idx, events);
        car.aiTelegraphCard = null;
      }
    } else if (!car.finished) {
      car.aiAbilityCooldown -= dt;
      if (car.aiAbilityCooldown <= 0 && car.activeCards.length > 0) {
        const ready = car.activeCards.filter((c) => c.cooldownRemaining <= 0);
        const personality = car.rivalPersonality ?? 'AGGRESSIVE';
        const profile = RIVAL_PROFILES[personality];

        if (ready.length > 0) {
          const chosen = this.chooseAiAbilityCard(car, ready, angleDiff);
          if (chosen) {
            car.aiTelegraphCard = chosen.id;
            car.aiTelegraphTimer = profile.telegraphDuration;
            const baseCd =
              this.difficulty === 'EASY' ? 7.5 : this.difficulty === 'HARD' ? 2.8 : 4.5;
            const spreadCd =
              this.difficulty === 'EASY' ? 4.0 : this.difficulty === 'HARD' ? 2.2 : 3.5;
            car.aiAbilityCooldown =
              (baseCd + Math.random() * spreadCd) * profile.cooldownMultiplier;
          } else {
            // Hold card briefly until a tactical window opens
            car.aiAbilityCooldown = 1.05;
          }
        } else {
          car.aiAbilityCooldown = 1.2;
        }
      }
    }

    return { throttle, steer, drift };
  }

  private chooseAiAbilityCard(
    car: CarState,
    ready: OwnedCard[],
    angleDiff: number
  ): OwnedCard | null {
    const personality = car.rivalPersonality ?? 'AGGRESSIVE';
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);

    const enemies = this.cars.filter((other) => other.id !== car.id && !this.isTeammate(car, other));
    let hasEnemyAheadCone = false;
    let hasEnemyCloseAhead = false;
    let empTargetsInRange = 0;
    let hasCloseBehind = false;
    let hasMagnetTarget = false;

    for (const other of enemies) {
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const d = Math.hypot(dx, dy);
      const dot = (dx / (d || 1)) * fx + (dy / (d || 1)) * fy;
      if (d < 620 && dot > 0.32) hasEnemyAheadCone = true;
      if (d < 340 && other.totalProgress > car.totalProgress) hasEnemyCloseAhead = true;
      if (d <= 245) empTargetsInRange++;
      if (d < 290 && car.totalProgress > other.totalProgress && car.totalProgress - other.totalProgress < 0.16) {
        hasCloseBehind = true;
      }
      if (d > 110 && d < 560 && other.totalProgress > car.totalProgress) {
        hasMagnetTarget = true;
      }
    }

    let incomingThreat = false;
    for (const p of this.projectiles) {
      if (p.ownerId === car.id) continue;
      const owner = this.cars.find((c) => c.id === p.ownerId);
      if (owner && this.isTeammate(car, owner)) continue;
      const dx = car.x - p.x;
      const dy = car.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 320) {
        const pSpeed = Math.hypot(p.vx, p.vy) || 1;
        const dot = (dx / (d || 1)) * (p.vx / pSpeed) + (dy / (d || 1)) * (p.vy / pSpeed);
        if (dot > 0.4) {
          incomingThreat = true;
          break;
        }
      }
    }

    const findReady = (id: CardId) => ready.find((c) => c.id === id) ?? null;
    const isStraight = Math.abs(angleDiff) < 0.24;
    const isCorner = Math.abs(angleDiff) > 0.34;

    if (personality === 'AGGRESSIVE') {
      if (empTargetsInRange >= 1) {
        const emp = findReady('emp');
        if (emp) return emp;
      }
      if (hasEnemyAheadCone) {
        const shot = findReady('plasma') ?? findReady('fireball') ?? findReady('frost');
        if (shot) return shot;
      }
      if (hasMagnetTarget) {
        const mag = findReady('magnet');
        if (mag) return mag;
      }
      if (isStraight || hasEnemyCloseAhead || car.slowTimer > 0) {
        const surge = findReady('overdrive') ?? findReady('boost') ?? findReady('warp');
        if (surge) return surge;
      }
      // Fallback: keep pressure high
      return findReady('boost') ?? findReady('plasma') ?? findReady('fireball') ?? ready[0] ?? null;
    }

    if (personality === 'DEFENSIVE') {
      if (incomingThreat || empTargetsInRange >= 1 || car.slowTimer > 0) {
        const shield = findReady('shield') ?? findReady('overdrive');
        if (shield) return shield;
      }
      if (hasCloseBehind || (isCorner && enemies.some((e) => Math.hypot(e.x - car.x, e.y - car.y) < 380))) {
        const trap = findReady('mines') ?? findReady('oil');
        if (trap) return trap;
      }
      if (hasEnemyAheadCone) {
        const frost = findReady('frost') ?? findReady('plasma') ?? findReady('fireball');
        if (frost) return frost;
      }
      if (car.slowTimer > 0 || isStraight) {
        const boost = findReady('overdrive') ?? findReady('boost');
        if (boost) return boost;
      }
      return findReady('shield') ?? findReady('mines') ?? findReady('oil') ?? null;
    }

    // STRATEGIC: waits for high-value windows rather than wasting cooldowns
    if (car.slowTimer > 0) {
      const cleanse = findReady('overdrive') ?? findReady('warp');
      if (cleanse) return cleanse;
    }
    if (hasMagnetTarget) {
      const mag = findReady('magnet');
      if (mag) return mag;
    }
    if (empTargetsInRange >= 2 || (empTargetsInRange === 1 && isCorner)) {
      const emp = findReady('emp');
      if (emp) return emp;
    }
    if (isStraight && car.rank > 1) {
      const surge = findReady('warp') ?? findReady('overdrive') ?? findReady('boost');
      if (surge) return surge;
    }
    if (hasCloseBehind && isCorner) {
      const trap = findReady('mines') ?? findReady('oil');
      if (trap) return trap;
    }
    if (hasEnemyAheadCone && isStraight) {
      const shot = findReady('plasma') ?? findReady('fireball') ?? findReady('frost');
      if (shot) return shot;
    }
    if (isStraight) {
      return findReady('overdrive') ?? findReady('boost') ?? findReady('warp');
    }
    return null;
  }

  private isTeammate(a: CarState, b: CarState): boolean {
    return Boolean(a.team && b.team && a.team === b.team);
  }

  public triggerAbility(car: CarState, slotIndex: number, events: SimulationEvent[]): void {
    const owned = car.activeCards[slotIndex];
    if (!owned || owned.cooldownRemaining > 0) return;

    const hasteLvl = car.passiveLevels.cooldown ?? 0;
    owned.cooldownRemaining = getEffectiveCooldown(owned.id, owned.level, hasteLvl);
    const lvl = owned.level;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    let recordedHits: number | undefined;

    switch (owned.id) {
      case 'fireball': {
        let targetId: string | null = null;
        let bestDist = 720;
        for (const other of this.cars) {
          if (other.id === car.id || this.isTeammate(car, other)) continue;
          const dx = other.x - car.x;
          const dy = other.y - car.y;
          const d = Math.hypot(dx, dy);
          const dot = (dx / (d || 1)) * fx + (dy / (d || 1)) * fy;
          if (d < bestDist && dot > 0.45) {
            bestDist = d;
            targetId = other.id;
          }
        }
        const speed = 780 + (lvl - 1) * 70;
        this.projectiles.push({
          id: this.nextEntityId++,
          kind: 'fireball',
          ownerId: car.id,
          ownerColor: car.bodyColor,
          x: car.x + fx * 30,
          y: car.y + fy * 30,
          vx: fx * speed,
          vy: fy * speed,
          angle: car.angle,
          radius: 14,
          life: 2.3,
          powerLevel: lvl,
          targetId,
        });
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'fireball', x: car.x, y: car.y });
        break;
      }

      case 'boost': {
        car.boostTimer = 2.3 + (lvl - 1) * 0.4;
        car.boostPower = 1.46 + (lvl - 1) * 0.08;
        car.vx += fx * 150;
        car.vy += fy * 150;
        car.squashX = 1.22;
        car.squashY = 0.84;
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'boost', x: car.x, y: car.y });
        break;
      }

      case 'frost': {
        let targetId: string | null = null;
        let bestDist = 700;
        for (const other of this.cars) {
          if (other.id === car.id || this.isTeammate(car, other)) continue;
          const dx = other.x - car.x;
          const dy = other.y - car.y;
          const d = Math.hypot(dx, dy);
          const dot = (dx / (d || 1)) * fx + (dy / (d || 1)) * fy;
          if (d < bestDist && dot > 0.45) {
            bestDist = d;
            targetId = other.id;
          }
        }
        const speed = 820 + (lvl - 1) * 60;
        this.projectiles.push({
          id: this.nextEntityId++,
          kind: 'frost',
          ownerId: car.id,
          ownerColor: car.bodyColor,
          x: car.x + fx * 30,
          y: car.y + fy * 30,
          vx: fx * speed,
          vy: fy * speed,
          angle: car.angle,
          radius: 13 + (lvl - 1) * 2,
          life: 2.2,
          powerLevel: lvl,
          targetId,
        });
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'frost', x: car.x, y: car.y });
        break;
      }

      case 'shield': {
        car.shieldTimer = 3.6 + (lvl - 1) * 0.8;
        car.slowTimer = 0;
        car.slowFactor = 1;
        car.spinTimer = 0;
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'shield', x: car.x, y: car.y });
        break;
      }

      case 'emp': {
        const radius = 240 + (lvl - 1) * 45;
        events.push({ type: 'emp_ring', x: car.x, y: car.y, maxR: radius });
        let hits = 0;
        for (const other of this.cars) {
          if (other.id === car.id || this.isTeammate(car, other)) continue;
          const d = Math.hypot(other.x - car.x, other.y - car.y);
          if (d <= radius && !isOwnerCar(other)) {
            if (other.shieldTimer > 0) {
              events.push({
                type: 'projectile_hit',
                kind: 'frost',
                ownerId: car.id,
                targetId: other.id,
                blocked: true,
                x: other.x,
                y: other.y,
              });
            } else {
              other.slowTimer = 2.2 + (lvl - 1) * 0.5;
              other.slowFactor = 0.55;
              other.slowSourceName = 'EMP';
              other.hitFlashTimer = 0.25;
              this.lapFaultByCar.set(other.id, true);
              hits++;
              events.push({
                type: 'ability_cast',
                carId: car.id,
                cardId: 'emp',
                targetId: other.id,
                x: other.x,
                y: other.y,
              });
            }
          }
        }
        recordedHits = hits;
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'emp', hits, x: car.x, y: car.y });
        break;
      }

      case 'oil': {
        const maxLife = 10 + (lvl - 1) * 2.5;
        this.hazards.push({
          id: this.nextEntityId++,
          kind: 'oil',
          ownerId: car.id,
          x: car.x - fx * 34,
          y: car.y - fy * 34,
          radius: 26 + (lvl - 1) * 5,
          life: maxLife,
          maxLife,
        });
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'oil', x: car.x, y: car.y });
        break;
      }

      case 'magnet': {
        let bestTarget: CarState | null = null;
        let bestDist = 600;
        for (const other of this.cars) {
          if (other.id === car.id || this.isTeammate(car, other) || isOwnerCar(other)) continue;
          if (other.totalProgress > car.totalProgress) {
            const d = Math.hypot(other.x - car.x, other.y - car.y);
            if (d < bestDist) {
              bestDist = d;
              bestTarget = other;
            }
          }
        }
        if (bestTarget) {
          car.magnetTimer = 2.0 + (lvl - 1) * 0.5;
          car.magnetTargetId = bestTarget.id;
          if (bestTarget.shieldTimer <= 0 && !isOwnerCar(bestTarget)) {
            bestTarget.slowTimer = Math.max(bestTarget.slowTimer, 1.5);
            bestTarget.slowFactor = Math.min(bestTarget.slowFactor, 0.84);
            bestTarget.slowSourceName = 'Magnet';
          }
          events.push({
            type: 'ability_cast',
            carId: car.id,
            cardId: 'magnet',
            targetId: bestTarget.id,
            x: car.x,
            y: car.y,
          });
        } else {
          car.boostTimer = Math.max(car.boostTimer, 1.3);
          car.boostPower = 1.25;
          events.push({ type: 'ability_cast', carId: car.id, cardId: 'magnet', x: car.x, y: car.y });
        }
        break;
      }

      case 'plasma': {
        let targetId: string | null = null;
        let bestDist = 760;
        for (const other of this.cars) {
          if (other.id === car.id || this.isTeammate(car, other)) continue;
          const dx = other.x - car.x;
          const dy = other.y - car.y;
          const d = Math.hypot(dx, dy);
          const dot = (dx / (d || 1)) * fx + (dy / (d || 1)) * fy;
          if (d < bestDist && dot > 0.5) {
            bestDist = d;
            targetId = other.id;
          }
        }
        const speed = 940 + (lvl - 1) * 90;
        for (const spread of [-0.075, 0.075]) {
          const boltAngle = car.angle + spread;
          const bfx = Math.cos(boltAngle);
          const bfy = Math.sin(boltAngle);
          this.projectiles.push({
            id: this.nextEntityId++,
            kind: 'plasma',
            ownerId: car.id,
            ownerColor: car.bodyColor,
            x: car.x + bfx * 28,
            y: car.y + bfy * 28,
            vx: bfx * speed,
            vy: bfy * speed,
            angle: boltAngle,
            radius: 10 + (lvl - 1) * 2,
            life: 1.65,
            powerLevel: lvl,
            targetId,
          });
        }
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'plasma', x: car.x, y: car.y });
        break;
      }

      case 'mines': {
        const rx = -fy;
        const ry = fx;
        const maxLife = 16 + (lvl - 1) * 3;
        const offsets = lvl >= 2 ? [-22, 0, 22] : [-18, 18];
        for (const latOff of offsets) {
          this.hazards.push({
            id: this.nextEntityId++,
            kind: 'mine',
            ownerId: car.id,
            x: car.x - fx * 34 + rx * latOff,
            y: car.y - fy * 34 + ry * latOff,
            radius: 17 + (lvl - 1) * 3,
            life: maxLife,
            maxLife,
          });
        }
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'mines', x: car.x, y: car.y });
        break;
      }

      case 'warp': {
        const samples = this.track.samples;
        const n = samples.length;
        const warpDist = 210 + (lvl - 1) * 45;
        let idx = car.sampleIndex;
        let traveled = 0;
        while (traveled < warpDist) {
          const cur = samples[idx];
          const nextIdx = (idx + 1) % n;
          // Stop safely right before start/finish line so lap counting triggers cleanly
          if (idx > n * 0.85 && nextIdx < n * 0.15) {
            break;
          }
          const nxt = samples[nextIdx];
          traveled += Math.hypot(nxt.x - cur.x, nxt.y - cur.y);
          idx = nextIdx;
        }
        const dest = samples[idx];
        const curClosest = findClosestSample(samples, car.x, car.y, car.sampleIndex);
        const roadHalf = this.track.map.roadWidth * 0.4;
        const clampedLat = Math.max(-roadHalf, Math.min(roadHalf, curClosest.signedOffset));
        const fromX = car.x;
        const fromY = car.y;

        car.x = dest.x + dest.nx * clampedLat;
        car.y = dest.y + dest.ny * clampedLat;
        car.sampleIndex = idx;
        car.trackT = dest.t;
        car.angle = Math.atan2(dest.ty, dest.tx);
        const warpSpeed = Math.max(car.speed, 385);
        car.vx = dest.tx * warpSpeed;
        car.vy = dest.ty * warpSpeed;
        car.slowTimer = 0;
        car.slowFactor = 1;
        car.spinTimer = 0;
        car.boostTimer = Math.max(car.boostTimer, 0.7 + (lvl - 1) * 0.25);
        car.boostPower = Math.max(car.boostPower, 1.25);
        car.squashX = 1.28;
        car.squashY = 0.78;
        events.push({
          type: 'ability_cast',
          carId: car.id,
          cardId: 'warp',
          x: car.x,
          y: car.y,
          fromX,
          fromY,
        });
        break;
      }

      case 'overdrive': {
        car.slowTimer = 0;
        car.slowFactor = 1;
        car.spinTimer = 0;
        car.boostTimer = Math.max(car.boostTimer, 2.6 + (lvl - 1) * 0.6);
        car.boostPower = Math.max(car.boostPower, 1.34 + (lvl - 1) * 0.06);
        car.shieldTimer = Math.max(car.shieldTimer, 1.4 + (lvl - 1) * 0.35);
        car.vx += fx * 130;
        car.vy += fy * 130;
        car.squashX = 1.2;
        car.squashY = 0.85;
        events.push({ type: 'ability_cast', carId: car.id, cardId: 'overdrive', x: car.x, y: car.y });
        break;
      }
    }

    if (!this.attractMode) {
      this.abilityLogs.push({
        carId: car.id,
        carName: car.name,
        bodyColor: car.bodyColor,
        isPlayer: car.isPlayer,
        cardId: owned.id,
        x: Math.round(car.x),
        y: Math.round(car.y),
        trackT: Math.round(car.trackT * 1000) / 1000,
        lap: Math.min(this.track.map.laps, Math.max(1, car.lap)),
        raceTime: Math.round(this.raceElapsed * 10) / 10,
        hits: recordedHits,
      });
    }
  }

  private updateProjectiles(dt: number, events: SimulationEvent[]): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.targetId) {
        const target = this.cars.find((c) => c.id === p.targetId);
        if (target) {
          const speed = Math.hypot(p.vx, p.vy);
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          let diff = desired - p.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.angle += Math.max(-2.8 * dt, Math.min(2.8 * dt, diff));
          p.vx = Math.cos(p.angle) * speed;
          p.vy = Math.sin(p.angle) * speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const closest = findClosestSample(this.track.samples, p.x, p.y);
      if (Math.abs(closest.signedOffset) > this.track.map.roadWidth * 0.5 + 48) {
        events.push({ type: 'projectile_fizzle', kind: p.kind, x: p.x, y: p.y });
        this.projectiles.splice(i, 1);
        continue;
      }

      let hitCar: CarState | null = null;
      const ownerCar = this.cars.find((c) => c.id === p.ownerId);
      for (const car of this.cars) {
        if (isOwnerCar(car)) continue;
        if (car.id === p.ownerId || (ownerCar && this.isTeammate(ownerCar, car))) continue;
        const d = Math.hypot(car.x - p.x, car.y - p.y);
        if (d < p.radius + 20) {
          hitCar = car;
          break;
        }
      }

      if (hitCar) {
        if (hitCar.shieldTimer > 0) {
          events.push({
            type: 'projectile_hit',
            kind: p.kind,
            ownerId: p.ownerId,
            targetId: hitCar.id,
            blocked: true,
            x: hitCar.x,
            y: hitCar.y,
          });
        } else {
          const isFire = p.kind === 'fireball';
          const isPlasma = p.kind === 'plasma';
          hitCar.slowTimer =
            (isFire ? 2.6 : isPlasma ? 2.0 : 2.5) + (p.powerLevel - 1) * (isPlasma ? 0.45 : 0.6);
          hitCar.slowFactor = isFire ? 0.45 : isPlasma ? 0.52 : 0.5;
          hitCar.slowSourceName = isFire ? 'Fireball' : isPlasma ? 'Plasma' : 'Frost';
          if (p.kind === 'frost') hitCar.spinTimer = 0.7;
          hitCar.hitFlashTimer = 0.28;
          hitCar.squashX = 0.82;
          hitCar.squashY = 1.2;
          hitCar.vx *= isPlasma ? 0.72 : 0.65;
          hitCar.vy *= isPlasma ? 0.72 : 0.65;
          this.lapFaultByCar.set(hitCar.id, true);

          events.push({
            type: 'projectile_hit',
            kind: p.kind,
            ownerId: p.ownerId,
            targetId: hitCar.id,
            blocked: false,
            x: hitCar.x,
            y: hitCar.y,
          });
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateHazards(dt: number, events: SimulationEvent[]): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }

      const ownerCar = this.cars.find((c) => c.id === h.ownerId);
      for (const car of this.cars) {
        if (isOwnerCar(car)) continue;
        if (car.id === h.ownerId && h.life > h.maxLife - 1.2) continue;
        if (ownerCar && car.id !== h.ownerId && this.isTeammate(ownerCar, car)) continue;
        const d = Math.hypot(car.x - h.x, car.y - h.y);
        if (d < h.radius + 16) {
          if (h.kind === 'mine') {
            if (car.shieldTimer > 0) {
              events.push({
                type: 'mine_hit',
                ownerId: h.ownerId,
                targetId: car.id,
                blocked: true,
                x: car.x,
                y: car.y,
              });
            } else {
              car.slowTimer = 2.4;
              car.slowFactor = 0.42;
              car.slowSourceName = 'Mine';
              car.spinTimer = 1.0;
              car.hitFlashTimer = 0.3;
              car.squashX = 0.78;
              car.squashY = 1.24;
              car.vx *= 0.52;
              car.vy *= 0.52;
              this.lapFaultByCar.set(car.id, true);
              events.push({
                type: 'mine_hit',
                ownerId: h.ownerId,
                targetId: car.id,
                blocked: false,
                x: car.x,
                y: car.y,
              });
            }
          } else {
            if (car.shieldTimer > 0) {
              events.push({ type: 'oil_hit', targetId: car.id, blocked: true, x: car.x, y: car.y });
            } else {
              car.slowTimer = 2.0;
              car.slowFactor = 0.5;
              car.slowSourceName = 'Oil';
              car.spinTimer = 0.85;
              car.hitFlashTimer = 0.22;
              this.lapFaultByCar.set(car.id, true);
              events.push({ type: 'oil_hit', targetId: car.id, blocked: false, x: car.x, y: car.y });
            }
          }
          this.hazards.splice(i, 1);
          break;
        }
      }
    }
  }

  private resolveCarCollisions(events: SimulationEvent[]): void {
    const minDist = 34;
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const relVx = b.vx - a.vx;
          const relVy = b.vy - a.vy;
          const sepVel = relVx * nx + relVy * ny;
          if (sepVel < 0) {
            const impulse = -sepVel * 0.65;
            const aShieldBoost = a.shieldTimer > 0 ? 1.7 : 1;
            const bShieldBoost = b.shieldTimer > 0 ? 1.7 : 1;
            if (!isOwnerCar(a)) {
              a.vx -= nx * impulse * bShieldBoost;
              a.vy -= ny * impulse * bShieldBoost;
            }
            if (!isOwnerCar(b)) {
              b.vx += nx * impulse * aShieldBoost;
              b.vy += ny * impulse * aShieldBoost;
            }

            if (Math.abs(sepVel) > 90) {
              events.push({
                type: 'collision_bump',
                carA: a.id,
                carB: b.id,
                x: (a.x + b.x) * 0.5,
                y: (a.y + b.y) * 0.5,
              });
            }
          }
        }
      }
    }
  }

  public computeFinalStandings(localPlayerId?: string): CarStanding[] {
    const sorted = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });

    const pointsTable =
      this.cars.length > 4 ? [10, 8, 6, 5, 4, 3, 2, 1] : [10, 6, 4, 2];
    const totalLaps = this.track.map.laps;

    return sorted.map((car, idx) => {
      let finishTime = car.finishTime;
      if (!car.finished) {
        const remainingProgress = Math.max(0.02, totalLaps - car.totalProgress);
        const estSecondsLeft =
          (remainingProgress * this.track.totalLength) / Math.max(240, car.speed || 320);
        finishTime = this.raceElapsed + estSecondsLeft;
      }
      const roundPoints = pointsTable[idx] ?? 1;
      const prev = this.previousPoints[car.id] ?? 0;
      return {
        id: car.id,
        name: car.name,
        isPlayer: localPlayerId ? car.id === localPlayerId : car.isPlayer,
        team: car.team ?? null,
        rivalPersonality: car.rivalPersonality ?? null,
        bodyColor: car.bodyColor,
        number: car.number,
        rank: idx + 1,
        finishTime,
        roundPoints,
        totalPoints: prev + roundPoints,
      };
    });
  }

  public computeAbilityLogs(localPlayerId?: string): AbilityCastRecord[] {
    return this.abilityLogs.map((entry) => ({
      ...entry,
      isPlayer: localPlayerId ? entry.carId === localPlayerId : entry.isPlayer,
    }));
  }

  public serializeState(): MpRaceState {
    return {
      seq: this.seq,
      countdownTimer: this.countdownTimer,
      raceElapsed: this.raceElapsed,
      weather: this.weather,
      incomingWeather: this.incomingWeather,
      cars: this.cars.map((c) => ({
        id: c.id,
        name: c.name,
        isBot: this.botOverrideIds.has(c.id),
        team: c.team ?? null,
        rivalPersonality: c.rivalPersonality ?? null,
        bodyColor: c.bodyColor,
        trimColor: c.trimColor,
        customLivery: c.customLivery ?? null,
        carModel: c.carModel ?? 'apex_gt',
        number: c.number,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        vx: Math.round(c.vx * 10) / 10,
        vy: Math.round(c.vy * 10) / 10,
        angle: Math.round(c.angle * 1000) / 1000,
        steerAngle: Math.round(c.steerAngle * 100) / 100,
        speed: Math.round(c.speed),
        isDrifting: c.isDrifting,
        lap: c.lap,
        trackT: Math.round(c.trackT * 1000) / 1000,
        rank: c.rank,
        finished: c.finished,
        finishTime: Math.round(c.finishTime * 100) / 100,
        boostTimer: Math.round(c.boostTimer * 100) / 100,
        slowTimer: Math.round(c.slowTimer * 100) / 100,
        slowSourceName: c.slowSourceName,
        shieldTimer: Math.round(c.shieldTimer * 100) / 100,
        magnetTimer: Math.round(c.magnetTimer * 100) / 100,
        magnetTargetId: c.magnetTargetId,
        spinTimer: Math.round(c.spinTimer * 100) / 100,
        hitFlashTimer: Math.round(c.hitFlashTimer * 100) / 100,
        squashX: Math.round(c.squashX * 100) / 100,
        squashY: Math.round(c.squashY * 100) / 100,
        aiTelegraphTimer: Math.round(c.aiTelegraphTimer * 100) / 100,
        aiTelegraphCard: c.aiTelegraphCard,
        activeCards: c.activeCards.map((card) => ({
          id: card.id,
          level: card.level,
          cooldownRemaining: Math.round(card.cooldownRemaining * 100) / 100,
        })),
        passiveLevels: c.passiveLevels,
      })),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        kind: p.kind,
        ownerId: p.ownerId,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx * 10) / 10,
        vy: Math.round(p.vy * 10) / 10,
        angle: Math.round(p.angle * 1000) / 1000,
        radius: p.radius,
      })),
      hazards: this.hazards.map((h) => ({
        id: h.id,
        kind: h.kind,
        x: Math.round(h.x * 10) / 10,
        y: Math.round(h.y * 10) / 10,
        radius: h.radius,
        life: Math.round(h.life * 10) / 10,
      })),
    };
  }
}
