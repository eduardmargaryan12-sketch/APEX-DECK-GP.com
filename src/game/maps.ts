import type { CompiledTrack, MapId, SplineSample, TrackMap, TrackProp, Vec2 } from './types';

export const MAP_ORDER: MapId[] = [
  'sunstone',
  'dune_canyon',
  'glacier_pass',
  'harbor_docks',
  'timber_ridge',
];

export const TRACK_MAPS: Record<MapId, TrackMap> = {
  sunstone: {
    id: 'sunstone',
    name: 'Sunstone Circuit',
    subtitle: 'Grand Prix Speedway · Sweeping Curves & Chicane',
    laps: 3,
    roadWidth: 168,
    worldWidth: 2600,
    worldHeight: 1900,
    difficultyLabel: 'Round 1',
    theme: {
      groundColor: '#3f6b3a',
      groundDetailColor: '#345930',
      asphaltColor: '#2a303a',
      asphaltEdgeColor: '#1f242c',
      curbColorA: '#dc2626',
      curbColorB: '#f8fafc',
      centerLineColor: 'rgba(248, 250, 252, 0.35)',
      guardColor: '#cbd5e1',
    },
    controlPoints: [
      { x: 920, y: 1480 },
      { x: 1680, y: 1480 },
      { x: 2140, y: 1320 },
      { x: 2220, y: 860 },
      { x: 1960, y: 440 },
      { x: 1480, y: 380 },
      { x: 1260, y: 660 },
      { x: 960, y: 420 },
      { x: 500, y: 460 },
      { x: 360, y: 920 },
      { x: 460, y: 1360 },
    ],
    iceZones: [],
    props: [
      { kind: 'grandstand', x: 1300, y: 1710, angle: 0, scale: 1.2 },
      { kind: 'grandstand', x: 1300, y: 1245, angle: Math.PI, scale: 1.0 },
      { kind: 'tree_palm', x: 750, y: 1700, angle: 0.4, scale: 1.1 },
      { kind: 'tree_palm', x: 1850, y: 1690, angle: 1.2, scale: 1.0 },
      { kind: 'tree_palm', x: 2420, y: 1120, angle: 0.8, scale: 1.15 },
      { kind: 'tree_palm', x: 2380, y: 620, angle: 2.1, scale: 1.0 },
      { kind: 'tree_palm', x: 1740, y: 210, angle: 0.3, scale: 1.1 },
      { kind: 'tree_palm', x: 1260, y: 240, angle: 1.5, scale: 1.0 },
      { kind: 'tree_palm', x: 720, y: 230, angle: 2.7, scale: 1.1 },
      { kind: 'tree_palm', x: 160, y: 650, angle: 0.9, scale: 1.15 },
      { kind: 'tree_palm', x: 180, y: 1220, angle: 1.9, scale: 1.05 },
      { kind: 'tree_palm', x: 980, y: 1020, angle: 0.5, scale: 1.05 },
      { kind: 'tree_palm', x: 1580, y: 960, angle: 2.0, scale: 1.15 },
      { kind: 'pond', x: 1300, y: 1000, angle: 0.2, scale: 1.2 },
    ],
  },

  dune_canyon: {
    id: 'dune_canyon',
    name: 'Dune Canyon',
    subtitle: 'Red Rock Switchbacks · High-Speed Valley Straight',
    laps: 3,
    roadWidth: 160,
    worldWidth: 2600,
    worldHeight: 1900,
    difficultyLabel: 'Round 2',
    theme: {
      groundColor: '#c98a55',
      groundDetailColor: '#b57644',
      asphaltColor: '#363230',
      asphaltEdgeColor: '#262322',
      curbColorA: '#eab308',
      curbColorB: '#1e293b',
      centerLineColor: 'rgba(253, 224, 71, 0.38)',
      guardColor: '#a87148',
    },
    controlPoints: [
      { x: 860, y: 1520 },
      { x: 1720, y: 1520 },
      { x: 2220, y: 1360 },
      { x: 2180, y: 920 },
      { x: 1720, y: 840 },
      { x: 2160, y: 520 },
      { x: 1840, y: 290 },
      { x: 1180, y: 360 },
      { x: 920, y: 740 },
      { x: 540, y: 540 },
      { x: 340, y: 900 },
      { x: 420, y: 1380 },
    ],
    iceZones: [],
    props: [
      { kind: 'rock', x: 1280, y: 1140, angle: 0.3, scale: 1.5 },
      { kind: 'rock', x: 1420, y: 1060, angle: 1.4, scale: 1.2 },
      { kind: 'rock', x: 2420, y: 1120, angle: 0.8, scale: 1.6 },
      { kind: 'rock', x: 2400, y: 380, angle: 2.1, scale: 1.4 },
      { kind: 'rock', x: 1500, y: 140, angle: 0.2, scale: 1.3 },
      { kind: 'rock', x: 750, y: 220, angle: 1.7, scale: 1.5 },
      { kind: 'rock', x: 160, y: 580, angle: 0.6, scale: 1.4 },
      { kind: 'rock', x: 160, y: 1260, angle: 2.4, scale: 1.6 },
      { kind: 'cactus', x: 640, y: 1710, angle: 0, scale: 1.1 },
      { kind: 'cactus', x: 1980, y: 1700, angle: 0.5, scale: 1.2 },
      { kind: 'cactus', x: 1080, y: 1040, angle: 1.1, scale: 1.0 },
      { kind: 'cactus', x: 1860, y: 1160, angle: 0.3, scale: 1.1 },
      { kind: 'cactus', x: 740, y: 1060, angle: 2.0, scale: 1.15 },
      { kind: 'grandstand', x: 1290, y: 1730, angle: 0, scale: 1.1 },
    ],
  },

  glacier_pass: {
    id: 'glacier_pass',
    name: 'Glacier Pass',
    subtitle: 'Alpine Snowfield · Slick Ice Patches',
    laps: 3,
    roadWidth: 160,
    worldWidth: 2600,
    worldHeight: 1900,
    difficultyLabel: 'Round 3',
    theme: {
      groundColor: '#dbeafe',
      groundDetailColor: '#bfdbfe',
      asphaltColor: '#334155',
      asphaltEdgeColor: '#1e293b',
      curbColorA: '#0284c7',
      curbColorB: '#f8fafc',
      centerLineColor: 'rgba(224, 242, 254, 0.45)',
      guardColor: '#94a3b8',
    },
    controlPoints: [
      { x: 860, y: 1490 },
      { x: 1660, y: 1490 },
      { x: 2140, y: 1320 },
      { x: 2240, y: 840 },
      { x: 1940, y: 420 },
      { x: 1480, y: 340 },
      { x: 1220, y: 560 },
      { x: 960, y: 330 },
      { x: 520, y: 380 },
      { x: 350, y: 740 },
      { x: 640, y: 1020 },
      { x: 390, y: 1340 },
    ],
    iceZones: [
      { tStart: 0.24, tEnd: 0.35 },
      { tStart: 0.66, tEnd: 0.77 },
    ],
    props: [
      { kind: 'tree_pine', x: 700, y: 1700, angle: 0.2, scale: 1.2 },
      { kind: 'tree_pine', x: 1880, y: 1690, angle: 1.1, scale: 1.15 },
      { kind: 'tree_pine', x: 2430, y: 1060, angle: 0.5, scale: 1.3 },
      { kind: 'tree_pine', x: 2360, y: 520, angle: 2.0, scale: 1.15 },
      { kind: 'tree_pine', x: 1720, y: 160, angle: 0.8, scale: 1.2 },
      { kind: 'tree_pine', x: 740, y: 170, angle: 1.6, scale: 1.25 },
      { kind: 'tree_pine', x: 170, y: 520, angle: 0.3, scale: 1.3 },
      { kind: 'tree_pine', x: 180, y: 1460, angle: 2.2, scale: 1.2 },
      { kind: 'snowbank', x: 1320, y: 980, angle: 0.4, scale: 1.5 },
      { kind: 'snowbank', x: 1680, y: 960, angle: 1.3, scale: 1.2 },
      { kind: 'snowbank', x: 920, y: 1020, angle: 2.1, scale: 1.3 },
      { kind: 'grandstand', x: 1260, y: 1720, angle: 0, scale: 1.1 },
    ],
  },

  harbor_docks: {
    id: 'harbor_docks',
    name: 'Harbor Docks',
    subtitle: 'Shipping Pier · Tight 90° Port Turns',
    laps: 3,
    roadWidth: 164,
    worldWidth: 2600,
    worldHeight: 1900,
    difficultyLabel: 'Round 4',
    theme: {
      groundColor: '#475569',
      groundDetailColor: '#334155',
      asphaltColor: '#1e293b',
      asphaltEdgeColor: '#0f172a',
      curbColorA: '#f59e0b',
      curbColorB: '#111827',
      centerLineColor: 'rgba(248, 250, 252, 0.35)',
      guardColor: '#fbbf24',
      waterColor: '#0c4a6e',
    },
    controlPoints: [
      { x: 780, y: 1500 },
      { x: 1820, y: 1500 },
      { x: 2200, y: 1380 },
      { x: 2220, y: 880 },
      { x: 2140, y: 400 },
      { x: 1620, y: 360 },
      { x: 1440, y: 740 },
      { x: 1040, y: 740 },
      { x: 920, y: 380 },
      { x: 420, y: 400 },
      { x: 380, y: 940 },
      { x: 440, y: 1400 },
    ],
    iceZones: [],
    props: [
      { kind: 'container', x: 1240, y: 1120, angle: 0, scale: 1.2, color: '#dc2626' },
      { kind: 'container', x: 1240, y: 1210, angle: 0, scale: 1.2, color: '#0284c7' },
      { kind: 'container', x: 1560, y: 1150, angle: 0.1, scale: 1.2, color: '#d97706' },
      { kind: 'container', x: 640, y: 1040, angle: Math.PI / 2, scale: 1.2, color: '#0d9488' },
      { kind: 'container', x: 1820, y: 980, angle: 0, scale: 1.2, color: '#dc2626' },
      { kind: 'container', x: 1240, y: 200, angle: 0, scale: 1.1, color: '#0284c7' },
      { kind: 'crane', x: 1960, y: 1700, angle: -0.4, scale: 1.25 },
      { kind: 'crane', x: 660, y: 1700, angle: 0.4, scale: 1.25 },
      { kind: 'crane', x: 2420, y: 650, angle: 1.6, scale: 1.2 },
      { kind: 'grandstand', x: 1300, y: 1720, angle: 0, scale: 1.15 },
    ],
  },

  timber_ridge: {
    id: 'timber_ridge',
    name: 'Timber Ridge',
    subtitle: 'Mountain Forest Finale · Technical Rally Bends',
    laps: 3,
    roadWidth: 156,
    worldWidth: 2600,
    worldHeight: 1900,
    difficultyLabel: 'Round 5',
    theme: {
      groundColor: '#24472c',
      groundDetailColor: '#1b3621',
      asphaltColor: '#27272a',
      asphaltEdgeColor: '#18181b',
      curbColorA: '#f97316',
      curbColorB: '#fef3c7',
      centerLineColor: 'rgba(253, 186, 116, 0.42)',
      guardColor: '#92400e',
    },
    controlPoints: [
      { x: 840, y: 1500 },
      { x: 1760, y: 1500 },
      { x: 2220, y: 1320 },
      { x: 2180, y: 820 },
      { x: 1760, y: 900 },
      { x: 1620, y: 540 },
      { x: 2040, y: 350 },
      { x: 1340, y: 280 },
      { x: 880, y: 460 },
      { x: 680, y: 860 },
      { x: 380, y: 620 },
      { x: 360, y: 1220 },
    ],
    iceZones: [],
    props: [
      { kind: 'tree_pine', x: 660, y: 1700, angle: 0.2, scale: 1.25 },
      { kind: 'tree_pine', x: 1960, y: 1700, angle: 1.1, scale: 1.2 },
      { kind: 'tree_pine', x: 2430, y: 1080, angle: 0.6, scale: 1.3 },
      { kind: 'tree_pine', x: 2400, y: 540, angle: 1.8, scale: 1.2 },
      { kind: 'tree_pine', x: 1740, y: 140, angle: 0.5, scale: 1.15 },
      { kind: 'tree_pine', x: 960, y: 170, angle: 1.4, scale: 1.25 },
      { kind: 'tree_pine', x: 220, y: 380, angle: 0.9, scale: 1.3 },
      { kind: 'tree_pine', x: 150, y: 920, angle: 2.1, scale: 1.25 },
      { kind: 'tree_pine', x: 190, y: 1500, angle: 0.4, scale: 1.2 },
      { kind: 'tree_pine', x: 1120, y: 980, angle: 1.3, scale: 1.3 },
      { kind: 'tree_pine', x: 1260, y: 1160, angle: 0.7, scale: 1.15 },
      { kind: 'pond', x: 1360, y: 760, angle: -0.3, scale: 1.15 },
      { kind: 'rock', x: 1920, y: 630, angle: 0.5, scale: 1.2 },
      { kind: 'grandstand', x: 1300, y: 1720, angle: 0, scale: 1.15 },
    ],
  },
};

function catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

const compiledCache = new Map<MapId, CompiledTrack>();

export function getCompiledTrack(mapId: MapId): CompiledTrack {
  const cached = compiledCache.get(mapId);
  if (cached) return cached;

  const map = TRACK_MAPS[mapId];
  const pts = map.controlPoints;
  const n = pts.length;
  const stepsPerSegment = 56;
  const rawPoints: Vec2[] = [];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < stepsPerSegment; s++) {
      rawPoints.push(catmullRom(p0, p1, p2, p3, s / stepsPerSegment));
    }
  }

  // Compute cumulative arc length and tangents/normals
  const totalSamples = rawPoints.length;
  const samples: SplineSample[] = [];
  let accumDist = 0;

  for (let i = 0; i < totalSamples; i++) {
    const prev = rawPoints[(i - 1 + totalSamples) % totalSamples];
    const curr = rawPoints[i];
    const next = rawPoints[(i + 1) % totalSamples];

    if (i > 0) {
      accumDist += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    }

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    // Right-hand normal
    const nx = -ty;
    const ny = tx;

    samples.push({
      x: curr.x,
      y: curr.y,
      tx,
      ty,
      nx,
      ny,
      dist: accumDist,
      t: i / totalSamples,
    });
  }

  const closingDist = Math.hypot(
    rawPoints[0].x - rawPoints[totalSamples - 1].x,
    rawPoints[0].y - rawPoints[totalSamples - 1].y
  );
  const totalLength = accumDist + closingDist;

  // Normalized minimap points (every 4th sample)
  const minimapPoints: Vec2[] = [];
  for (let i = 0; i < totalSamples; i += 4) {
    minimapPoints.push({
      x: samples[i].x / map.worldWidth,
      y: samples[i].y / map.worldHeight,
    });
  }

  // Filter out any prop that accidentally intrudes too close to the road
  const safeMinDist = map.roadWidth * 0.72 + 44;
  const safeProps: TrackProp[] = map.props.filter((prop) => {
    for (let i = 0; i < samples.length; i += 4) {
      const d = Math.hypot(prop.x - samples[i].x, prop.y - samples[i].y);
      if (d < safeMinDist) return false;
    }
    return true;
  });

  const compiled: CompiledTrack = {
    map: { ...map, props: safeProps },
    samples,
    totalLength,
    minimapPoints,
  };

  compiledCache.set(mapId, compiled);
  return compiled;
}

export function findClosestSample(
  samples: SplineSample[],
  x: number,
  y: number,
  hintIndex?: number
): { index: number; dist: number; signedOffset: number; sample: SplineSample } {
  const len = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined) {
    // Search local window first
    const windowRadius = 48;
    for (let offset = -windowRadius; offset <= windowRadius; offset++) {
      const idx = (hintIndex + offset + len) % len;
      const s = samples[idx];
      const dx = x - s.x;
      const dy = y - s.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    // If very far from hint, fall back to full search
    if (bestDistSq > 360 * 360) {
      for (let i = 0; i < len; i += 2) {
        const s = samples[i];
        const dx = x - s.x;
        const dy = y - s.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }
  } else {
    for (let i = 0; i < len; i++) {
      const s = samples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
  }

  const sample = samples[bestIdx];
  const dx = x - sample.x;
  const dy = y - sample.y;
  const signedOffset = dx * sample.nx + dy * sample.ny;
  return {
    index: bestIdx,
    dist: Math.sqrt(bestDistSq),
    signedOffset,
    sample,
  };
}

export function isOnIceZone(track: CompiledTrack, t: number): boolean {
  for (const zone of track.map.iceZones) {
    if (t >= zone.tStart && t <= zone.tEnd) return true;
  }
  return false;
}
