import type { CompiledTrack, WeatherCondition } from './types.ts';

export interface WeatherInfo {
  id: WeatherCondition;
  label: string;
  effectLabel: string;
  gripFactor: number;
  windForce: number;
  accentHex: string;
  weight: number;
}

export interface TrackPuddle {
  x: number;
  y: number;
  radius: number;
  angle: number;
}

export const WEATHER_EFFECTS: Record<WeatherCondition, WeatherInfo> = {
  CLEAR: {
    id: 'CLEAR',
    label: 'Clear Sky',
    effectLabel: '100% Grip · Sunlit',
    gripFactor: 1.0,
    windForce: 0,
    accentHex: '#facc15',
    weight: 32,
  },
  RAIN: {
    id: 'RAIN',
    label: 'Rain',
    effectLabel: '72% Grip · Puddles',
    gripFactor: 0.72,
    windForce: 10,
    accentHex: '#38bdf8',
    weight: 26,
  },
  NIGHT: {
    id: 'NIGHT',
    label: 'Night',
    effectLabel: '94% Grip · Headlights',
    gripFactor: 0.94,
    windForce: 0,
    accentHex: '#818cf8',
    weight: 18,
  },
  FOG: {
    id: 'FOG',
    label: 'Dense Fog',
    effectLabel: '88% Grip · Mist Banks',
    gripFactor: 0.88,
    windForce: 0,
    accentHex: '#cbd5e1',
    weight: 12,
  },
  STORM: {
    id: 'STORM',
    label: 'Night Storm',
    effectLabel: '68% Grip · Gusts & Lightning',
    gripFactor: 0.68,
    windForce: 28,
    accentHex: '#a855f7',
    weight: 12,
  },
};

const WEATHER_ORDER: WeatherCondition[] = ['CLEAR', 'RAIN', 'NIGHT', 'FOG', 'STORM'];

const WEATHER_TRANSITIONS: Record<WeatherCondition, WeatherCondition[]> = {
  CLEAR: ['RAIN', 'FOG'],
  RAIN: ['STORM', 'CLEAR', 'FOG'],
  NIGHT: ['STORM', 'FOG'],
  FOG: ['RAIN', 'CLEAR'],
  STORM: ['RAIN', 'NIGHT'],
};

export function rollRandomWeather(): WeatherCondition {
  const total = WEATHER_ORDER.reduce((acc, id) => acc + WEATHER_EFFECTS[id].weight, 0);
  let r = Math.random() * total;
  for (const id of WEATHER_ORDER) {
    r -= WEATHER_EFFECTS[id].weight;
    if (r <= 0) return id;
  }
  return 'CLEAR';
}

export function rollNextWeather(current: WeatherCondition): WeatherCondition {
  const pool = WEATHER_TRANSITIONS[current] ?? WEATHER_ORDER;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getTrackPuddles(track: CompiledTrack): TrackPuddle[] {
  const samples = track.samples;
  const n = samples.length;
  if (n < 20) return [];

  const roadHalf = track.map.roadWidth * 0.42;
  const fractions = [0.14, 0.31, 0.48, 0.64, 0.81, 0.92];
  const offsets = [0.32, -0.28, 0.18, -0.35, 0.25, -0.18];

  return fractions.map((frac, idx) => {
    const sIdx = Math.floor(frac * n) % n;
    const s = samples[sIdx];
    const lat = offsets[idx % offsets.length] * roadHalf;
    return {
      x: s.x + s.nx * lat,
      y: s.y + s.ny * lat,
      radius: 26 + (idx % 3) * 6,
      angle: Math.atan2(s.ty, s.tx),
    };
  });
}
