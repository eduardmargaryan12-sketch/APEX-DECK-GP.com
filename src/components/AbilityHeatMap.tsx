import { useEffect, useMemo, useRef, useState } from 'react';
import { CARDS } from '../game/cards';
import { getCompiledTrack } from '../game/maps';
import type { AbilityCastRecord, CardId, CarStanding, MapId } from '../game/types';

interface AbilityHeatMapProps {
  mapId: MapId;
  standings: CarStanding[];
  abilityLogs: AbilityCastRecord[];
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function sectorLabel(trackT: number): string {
  const s = Math.min(4, Math.max(1, Math.floor(trackT * 4) + 1));
  return `Sector ${s}`;
}

// Smooth thermal color ramp (alpha-weighted heat [0..255] -> RGBA)
const HEAT_LUT = (() => {
  const lut = new Uint8ClampedArray(256 * 4);
  const stops = [
    { t: 0.0, r: 14, g: 165, b: 233, a: 0 },
    { t: 0.22, r: 16, g: 185, b: 129, a: 125 },
    { t: 0.5, r: 234, g: 179, b: 8, a: 185 },
    { t: 0.78, r: 249, g: 115, b: 22, a: 225 },
    { t: 1.0, r: 239, g: 68, b: 68, a: 245 },
  ];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let s0 = stops[0];
    let s1 = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) {
      if (t >= stops[k].t && t <= stops[k + 1].t) {
        s0 = stops[k];
        s1 = stops[k + 1];
        break;
      }
    }
    const span = s1.t - s0.t || 1;
    const f = (t - s0.t) / span;
    lut[i * 4] = Math.round(s0.r + (s1.r - s0.r) * f);
    lut[i * 4 + 1] = Math.round(s0.g + (s1.g - s0.g) * f);
    lut[i * 4 + 2] = Math.round(s0.b + (s1.b - s0.b) * f);
    lut[i * 4 + 3] = Math.round(s0.a + (s1.a - s0.a) * f);
  }
  return lut;
})();

export function AbilityHeatMap({ mapId, standings, abilityLogs }: AbilityHeatMapProps) {
  const compiled = useMemo(() => getCompiledTrack(mapId), [mapId]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [driverFilter, setDriverFilter] = useState<'ALL' | 'PLAYER' | string>('ALL');
  const [cardFilter, setCardFilter] = useState<'ALL' | CardId>('ALL');
  const [lapFilter, setLapFilter] = useState<'ALL' | number>('ALL');
  const [showPins, setShowPins] = useState(true);
  const [selectedCast, setSelectedCast] = useState<AbilityCastRecord | null>(null);

  const usedCards = useMemo(() => {
    const counts = new Map<CardId, number>();
    for (const entry of abilityLogs) {
      counts.set(entry.cardId, (counts.get(entry.cardId) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [abilityLogs]);

  const filteredLogs = useMemo(() => {
    return abilityLogs.filter((entry) => {
      if (driverFilter === 'PLAYER' && !entry.isPlayer) return false;
      if (driverFilter !== 'ALL' && driverFilter !== 'PLAYER' && entry.carId !== driverFilter) {
        return false;
      }
      if (cardFilter !== 'ALL' && entry.cardId !== cardFilter) return false;
      if (lapFilter !== 'ALL' && entry.lap !== lapFilter) return false;
      return true;
    });
  }, [abilityLogs, cardFilter, driverFilter, lapFilter]);

  // Strategy metrics computed directly from filtered logs
  const insights = useMemo(() => {
    const sectorCounts = [0, 0, 0, 0];
    const lapCounts: number[] = Array.from({ length: compiled.map.laps }, () => 0);
    const cardCounts = new Map<CardId, number>();
    let playerCasts = 0;

    for (const entry of filteredLogs) {
      const sIdx = Math.min(3, Math.max(0, Math.floor(entry.trackT * 4)));
      sectorCounts[sIdx] += 1;
      const lIdx = Math.min(compiled.map.laps - 1, Math.max(0, entry.lap - 1));
      lapCounts[lIdx] += 1;
      cardCounts.set(entry.cardId, (cardCounts.get(entry.cardId) ?? 0) + 1);
      if (entry.isPlayer) playerCasts += 1;
    }

    let hotSectorIdx = 0;
    let hotSectorCount = 0;
    sectorCounts.forEach((cnt, idx) => {
      if (cnt > hotSectorCount) {
        hotSectorCount = cnt;
        hotSectorIdx = idx;
      }
    });

    let topCardId: CardId | null = null;
    let topCardCount = 0;
    for (const [cid, cnt] of cardCounts.entries()) {
      if (cnt > topCardCount) {
        topCardCount = cnt;
        topCardId = cid;
      }
    }

    return {
      totalCasts: filteredLogs.length,
      playerCasts,
      hotSector: hotSectorCount > 0 ? `Sector ${hotSectorIdx + 1}` : 'None',
      hotSectorCount,
      topCardName: topCardId ? CARDS[topCardId].name : 'None',
      topCardColor: topCardId ? CARDS[topCardId].accentHex : '#94a3b8',
      topCardCount,
      lapCounts,
      sectorCounts,
    };
  }, [compiled.map.laps, filteredLogs]);

  // Clear selected pin if no longer in filtered list
  useEffect(() => {
    if (selectedCast && !filteredLogs.includes(selectedCast)) {
      setSelectedCast(null);
    }
  }, [filteredLogs, selectedCast]);

  // Draw circuit + Gaussian heat map + pins
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 780;
    const H = 570;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const { map, samples } = compiled;
    const sx = W / map.worldWidth;
    const sy = H / map.worldHeight;

    // 1. Tactical dark background & subtle reference grid
    ctx.fillStyle = '#090e16';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 65; x < W; x += 65) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 57; y < H; y += 57) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const traceRoad = () => {
      ctx.beginPath();
      ctx.moveTo(samples[0].x * sx, samples[0].y * sy);
      for (let i = 1; i < samples.length; i += 2) {
        ctx.lineTo(samples[i].x * sx, samples[i].y * sy);
      }
      ctx.closePath();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer shoulder / guard outline
    traceRoad();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = map.roadWidth * sx + 14;
    ctx.stroke();

    // Road curb rim
    traceRoad();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = map.roadWidth * sx + 4;
    ctx.stroke();

    // Main dark asphalt surface (high contrast for thermal heat map)
    traceRoad();
    ctx.strokeStyle = '#151d2b';
    ctx.lineWidth = map.roadWidth * sx;
    ctx.stroke();

    // Ice patches on Glacier Pass
    if (map.iceZones.length > 0) {
      for (const zone of map.iceZones) {
        const startIdx = Math.floor(zone.tStart * samples.length);
        const endIdx = Math.floor(zone.tEnd * samples.length);
        ctx.beginPath();
        for (let i = startIdx; i <= endIdx; i++) {
          const s = samples[i % samples.length];
          const px = s.x * sx;
          const py = s.y * sy;
          if (i === startIdx) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = map.roadWidth * sx * 0.85;
        ctx.stroke();
      }
    }

    // Center racing guide line
    traceRoad();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Sector dividers (S1..S4) + labels near outer edge
    for (let sec = 0; sec < 4; sec++) {
      const idx = Math.floor((sec / 4) * samples.length) % samples.length;
      const s = samples[idx];
      const px = s.x * sx;
      const py = s.y * sy;
      const halfW = map.roadWidth * sx * 0.56;

      if (sec === 0) {
        // Start/Finish line highlight
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px - s.nx * halfW, py - s.ny * halfW);
        ctx.lineTo(px + s.nx * halfW, py + s.ny * halfW);
        ctx.stroke();

        // Forward race direction arrow just past start line
        const arrowX = px + s.tx * 24;
        const arrowY = py + s.ty * 24;
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.moveTo(arrowX + s.tx * 8, arrowY + s.ty * 8);
        ctx.lineTo(arrowX - s.tx * 5 + s.nx * 5, arrowY - s.ty * 5 + s.ny * 5);
        ctx.lineTo(arrowX - s.tx * 5 - s.nx * 5, arrowY - s.ty * 5 - s.ny * 5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px - s.nx * halfW, py - s.ny * halfW);
        ctx.lineTo(px + s.nx * halfW, py + s.ny * halfW);
        ctx.stroke();
      }

      // Sector label offset safely away from track
      const labelOff = map.roadWidth * sx * 0.85 + 10;
      const lx = Math.max(26, Math.min(W - 26, px + s.nx * labelOff));
      const ly = Math.max(16, Math.min(H - 12, py + s.ny * labelOff));
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = sec === 0 ? '#34d399' : '#64748b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sec === 0 ? 'S1 · START' : `S${sec + 1}`, lx, ly);
    }

    // 2. Render Gaussian thermal density layer via offscreen buffer
    if (filteredLogs.length > 0) {
      const heatCanvas = document.createElement('canvas');
      heatCanvas.width = W;
      heatCanvas.height = H;
      const hCtx = heatCanvas.getContext('2d')!;

      const radius = filteredLogs.length > 18 ? 38 : 44;
      const baseIntensity = filteredLogs.length <= 4 ? 0.65 : filteredLogs.length <= 12 ? 0.5 : 0.38;

      for (const entry of filteredLogs) {
        const cx = entry.x * sx;
        const cy = entry.y * sy;
        const grad = hCtx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(0, 0, 0, ${baseIntensity})`);
        grad.addColorStop(0.45, `rgba(0, 0, 0, ${baseIntensity * 0.55})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        hCtx.fillStyle = grad;
        hCtx.beginPath();
        hCtx.arc(cx, cy, radius, 0, Math.PI * 2);
        hCtx.fill();
      }

      const img = hCtx.getImageData(0, 0, W, H);
      const data = img.data;
      for (let i = 0; i < data.length; i += 4) {
        const alphaVal = data[i + 3];
        if (alphaVal > 2) {
          const lutIdx = alphaVal * 4;
          data[i] = HEAT_LUT[lutIdx];
          data[i + 1] = HEAT_LUT[lutIdx + 1];
          data[i + 2] = HEAT_LUT[lutIdx + 2];
          data[i + 3] = HEAT_LUT[lutIdx + 3];
        } else {
          data[i + 3] = 0;
        }
      }
      hCtx.putImageData(img, 0, 0);
      ctx.drawImage(heatCanvas, 0, 0);
    }

    // 3. Draw crisp card-colored pins on top if enabled
    if (showPins) {
      for (const entry of filteredLogs) {
        const cx = entry.x * sx;
        const cy = entry.y * sy;
        const cardColor = CARDS[entry.cardId]?.accentHex ?? '#f8fafc';
        const isSelected = selectedCast === entry;

        ctx.beginPath();
        ctx.arc(cx, cy, isSelected ? 7.5 : entry.isPlayer ? 5.2 : 4, 0, Math.PI * 2);
        ctx.fillStyle = cardColor;
        ctx.fill();
        ctx.lineWidth = isSelected ? 2.5 : entry.isPlayer ? 1.8 : 1.2;
        ctx.strokeStyle = isSelected ? '#ffffff' : entry.isPlayer ? '#f8fafc' : '#0b1017';
        ctx.stroke();
      }
    }

    ctx.restore();
  }, [compiled, filteredLogs, selectedCast, showPins]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || filteredLogs.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * compiled.map.worldWidth;
    const clickY = ((e.clientY - rect.top) / rect.height) * compiled.map.worldHeight;

    let closest: AbilityCastRecord | null = null;
    let bestDist = 135;
    for (const entry of filteredLogs) {
      const d = Math.hypot(entry.x - clickX, entry.y - clickY);
      if (d < bestDist) {
        bestDist = d;
        closest = entry;
      }
    }
    setSelectedCast(closest);
  };

  return (
    <div className="space-y-4">
      {/* Interactive Filter Row */}
      <div className="flex flex-col gap-2.5">
        {/* Driver Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 mr-1">Driver</span>
          <button
            type="button"
            onClick={() => setDriverFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              driverFilter === 'ALL'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All Racers
          </button>
          <button
            type="button"
            onClick={() => setDriverFilter('PLAYER')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              driverFilter === 'PLAYER'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            You Only
          </button>
          {standings
            .filter((s) => !s.isPlayer)
            .map((racer) => (
              <button
                key={racer.id}
                type="button"
                onClick={() => setDriverFilter(racer.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  driverFilter === racer.id
                    ? 'bg-slate-100 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: racer.bodyColor }}
                />
                <span>{racer.name}</span>
              </button>
            ))}
        </div>

        {/* Ability & Lap Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Card</span>
            <button
              type="button"
              onClick={() => setCardFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                cardFilter === 'ALL'
                  ? 'bg-slate-100 text-slate-950 font-semibold'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
              }`}
            >
              All ({abilityLogs.length})
            </button>
            {usedCards.map(([cid, count]) => {
              const def = CARDS[cid];
              const active = cardFilter === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setCardFilter(cid)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: def.accentHex }}
                  />
                  <span>{def.name.split(' ')[0]}</span>
                  <span className="font-mono-num opacity-75">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {(['ALL', 1, 2, 3] as const).map((lap) => (
              <button
                key={String(lap)}
                type="button"
                onClick={() => setLapFilter(lap)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lapFilter === lap
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {lap === 'ALL' ? 'All Laps' : `L${lap}`}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowPins((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showPins
                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-800/70 border border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {showPins ? 'Pins On' : 'Pins Off'}
            </button>
          </div>
        </div>
      </div>

      {/* Heat Map Track Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#090e16]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block w-full aspect-[26/19] cursor-crosshair"
        />

        {/* Empty filter state */}
        {filteredLogs.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090e16]/75 px-6 text-center pointer-events-none">
            <div className="text-sm font-semibold text-slate-200">
              No ability casts recorded for this selection
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {abilityLogs.length === 0
                ? 'Active ability cards cast during a race appear here.'
                : 'Switch driver, card, or lap filters above to inspect other plays.'}
            </div>
          </div>
        )}

        {/* Selected Cast Inspector Bar (bottom overlay) */}
        {selectedCast && (
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-[#0b1017]/95 border border-slate-700 text-xs">
            <div className="flex items-center gap-2 text-slate-200">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: CARDS[selectedCast.cardId].accentHex }}
              />
              <span className="font-bold text-white">{CARDS[selectedCast.cardId].name}</span>
              <span className="text-slate-500">·</span>
              <span>{selectedCast.isPlayer ? 'You' : selectedCast.carName}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-slate-300">
                Lap {selectedCast.lap} · {sectorLabel(selectedCast.trackT)} ·{' '}
                {formatTime(selectedCast.raceTime)}
              </span>
              {selectedCast.cardId === 'emp' && typeof selectedCast.hits === 'number' && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono-num text-amber-300">
                    {selectedCast.hits} hit{selectedCast.hits === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedCast(null)}
              className="text-slate-400 hover:text-white font-medium cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Heat Intensity Legend & Tap Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span>Cast Density</span>
          <span>Low</span>
          <div
            className="w-28 h-2 rounded-sm"
            style={{
              background:
                'linear-gradient(90deg, #0ea5e9 0%, #10b981 30%, #eab308 60%, #f97316 82%, #ef4444 100%)',
            }}
          />
          <span>Hot Zone</span>
        </div>
        <span>Tap any pin on the track to inspect timing and sector</span>
      </div>

      {/* Strategy Breakdown Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 border-t border-slate-800/80">
        <div>
          <div className="text-[11px] text-slate-400">Total Casts</div>
          <div className="text-base font-bold font-mono-num text-white">
            {insights.totalCasts}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-num">
            You {insights.playerCasts} · Rivals {insights.totalCasts - insights.playerCasts}
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-400">Peak Hot Zone</div>
          <div className="text-base font-bold text-amber-300">{insights.hotSector}</div>
          <div className="text-[11px] text-slate-400 font-mono-num">
            {insights.hotSectorCount} cast{insights.hotSectorCount === 1 ? '' : 's'}
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-400">Top Card</div>
          <div
            className="text-base font-bold truncate"
            style={{ color: insights.topCardColor }}
          >
            {insights.topCardName}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-num">
            {insights.topCardCount} use{insights.topCardCount === 1 ? '' : 's'}
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-400">Lap Tempo</div>
          <div className="text-sm font-bold font-mono-num text-slate-100 mt-0.5">
            {insights.lapCounts.map((c, idx) => `L${idx + 1}: ${c}`).join(' · ')}
          </div>
          <div className="text-[11px] text-slate-400 font-mono-num">
            {insights.sectorCounts.map((c, idx) => `S${idx + 1}:${c}`).join(' ')}
          </div>
        </div>
      </div>
    </div>
  );
}
