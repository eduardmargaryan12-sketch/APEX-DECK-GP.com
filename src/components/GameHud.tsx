import { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Gauge,
  Keyboard,
  Moon,
  Music,
  Pause,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CARDS, getEffectiveCooldown } from '../game/cards';
import { getCompiledTrack } from '../game/maps';
import type { ControlMode, HudSnapshot, MapId } from '../game/types';
import { WEATHER_EFFECTS } from '../game/weather';
import { CardArtwork } from './CardArtwork';

export interface TouchControlCallbacks {
  setSteerLeft: (pressed: boolean) => void;
  setSteerRight: (pressed: boolean) => void;
  setAccelerate: (pressed: boolean) => void;
  setBrake: (pressed: boolean) => void;
  setDrift: (pressed: boolean) => void;
  triggerSlot: (slotIndex: number) => void;
}

interface GameHudProps {
  hud: HudSnapshot;
  mapId: MapId;
  roundLabel: string;
  roomCode?: string | null;
  finishedRank?: number | null;
  showTouchControls: boolean;
  controlMode: ControlMode;
  onCycleControlMode: () => void;
  autoGas: boolean;
  onToggleAutoGas: () => void;
  easyAssist: boolean;
  onToggleEasyAssist: () => void;
  muted: boolean;
  onToggleMute: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onPause: () => void;
  touchCallbacks: TouchControlCallbacks;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function ordinal(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

export function GameHud({
  hud,
  mapId,
  roundLabel,
  roomCode,
  finishedRank,
  showTouchControls,
  controlMode,
  onCycleControlMode,
  autoGas,
  onToggleAutoGas,
  easyAssist,
  onToggleEasyAssist,
  muted,
  onToggleMute,
  musicEnabled,
  onToggleMusic,
  onPause,
  touchCallbacks,
}: GameHudProps) {
  const compiled = getCompiledTrack(mapId);
  const polyPoints = compiled.minimapPoints
    .map((p) => `${(p.x * 116).toFixed(1)},${(p.y * 84).toFixed(1)}`)
    .join(' ');

  // Multi-touch pointer sets per virtual button so simultaneous touches never cancel each other
  const steerPointerId = useRef<number | null>(null);
  const [steerSide, setSteerSide] = useState<'left' | 'right' | null>(null);
  const gasPointers = useRef(new Set<number>());
  const brakePointers = useRef(new Set<number>());
  const driftPointers = useRef(new Set<number>());

  const updateRockerSteer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const mid = rect.width * 0.5;
    if (relX < mid) {
      touchCallbacks.setSteerLeft(true);
      touchCallbacks.setSteerRight(false);
      setSteerSide('left');
    } else {
      touchCallbacks.setSteerLeft(false);
      touchCallbacks.setSteerRight(true);
      setSteerSide('right');
    }
  };

  const releaseRockerSteer = () => {
    steerPointerId.current = null;
    touchCallbacks.setSteerLeft(false);
    touchCallbacks.setSteerRight(false);
    setSteerSide(null);
  };

  const bindHoldButton = (
    pointerSet: React.MutableRefObject<Set<number>>,
    setter: (v: boolean) => void
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      pointerSet.current.add(e.pointerId);
      setter(true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      pointerSet.current.delete(e.pointerId);
      if (pointerSet.current.size === 0) setter(false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      pointerSet.current.delete(e.pointerId);
      if (pointerSet.current.size === 0) setter(false);
    },
  });

  const hasteLvl = hud.passiveLevels.cooldown ?? 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Position, Lap, Speed */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline gap-3 px-3.5 py-2 rounded-xl bg-[#0b1017]/85 border border-slate-700/70">
            <div className="font-display text-3xl sm:text-4xl font-extrabold italic text-emerald-400 leading-none font-mono-num">
              {ordinal(hud.rank)}
              <span className="text-base sm:text-lg text-slate-400 font-normal not-italic">
                /{hud.totalCars}
              </span>
            </div>
            <div className="h-6 w-px bg-slate-700/80" />
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-white font-mono-num">
                Lap {hud.lap}/{hud.totalLaps}
                {roomCode ? ` · Room ${roomCode}` : ''}
              </span>
              <span className="text-[11px] text-slate-400 whitespace-nowrap">{roundLabel}</span>
            </div>
            <div className="hidden sm:block h-6 w-px bg-slate-700/80" />
            <div className="hidden sm:flex items-baseline gap-1 font-mono-num">
              <span className="text-lg font-bold text-slate-100">{hud.speedKmh}</span>
              <span className="text-[11px] text-slate-400">KM/H</span>
            </div>
          </div>

          {(() => {
            const w = WEATHER_EFFECTS[hud.weather ?? 'CLEAR'];
            const nextW = hud.incomingWeather ? WEATHER_EFFECTS[hud.incomingWeather] : null;
            const WeatherIcon =
              w.id === 'RAIN'
                ? CloudRain
                : w.id === 'NIGHT'
                  ? Moon
                  : w.id === 'FOG'
                    ? CloudFog
                    : w.id === 'STORM'
                      ? CloudLightning
                      : Sun;
            const NextIcon =
              nextW?.id === 'RAIN'
                ? CloudRain
                : nextW?.id === 'NIGHT'
                  ? Moon
                  : nextW?.id === 'FOG'
                    ? CloudFog
                    : nextW?.id === 'STORM'
                      ? CloudLightning
                      : Sun;
            return (
              <div className="flex flex-col gap-1 w-fit">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0b1017]/85 border border-slate-700/60 text-xs font-medium text-slate-200 w-fit">
                  <WeatherIcon className="w-3.5 h-3.5 shrink-0" style={{ color: w.accentHex }} />
                  <span>{w.label}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">{w.effectLabel}</span>
                </div>
                {nextW && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0b1017]/90 border border-amber-400/50 text-xs font-semibold text-amber-200 w-fit">
                    <NextIcon className="w-3.5 h-3.5 shrink-0" style={{ color: nextW.accentHex }} />
                    <span>Front Incoming</span>
                    <span className="text-slate-500">·</span>
                    <span>{nextW.label}</span>
                  </div>
                )}
              </div>
            );
          })()}

          {finishedRank && (
            <div className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-300 w-fit">
              Finished {ordinal(finishedRank)} · Waiting for other drivers...
            </div>
          )}

          {/* Active Car Status Line (non-hue-only explicit text) */}
          {(hud.statusEffects.boost > 0 ||
            hud.statusEffects.shield > 0 ||
            hud.statusEffects.slow > 0 ||
            hud.statusEffects.magnet > 0) && (
            <div className="flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-[#0b1017]/85 border border-slate-700/60 text-xs font-semibold w-fit">
              {hud.statusEffects.boost > 0 && (
                <span className="text-sky-400 font-mono-num">
                  NITRO {hud.statusEffects.boost.toFixed(1)}s
                </span>
              )}
              {hud.statusEffects.shield > 0 && (
                <span className="text-emerald-400 font-mono-num">
                  SHIELD {hud.statusEffects.shield.toFixed(1)}s
                </span>
              )}
              {hud.statusEffects.magnet > 0 && (
                <span className="text-pink-400 font-mono-num">
                  SLIPSTREAM {hud.statusEffects.magnet.toFixed(1)}s
                </span>
              )}
              {hud.statusEffects.slow > 0 && (
                <span className="text-orange-400 font-mono-num">
                  SLOWED {hud.statusEffects.slow.toFixed(1)}s
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Timer, Utility Buttons & Minimap */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <div className="px-3 py-2 rounded-xl bg-[#0b1017]/85 border border-slate-700/70 font-mono-num text-sm sm:text-base font-bold text-slate-100">
              {formatTime(hud.raceTime)}
            </div>

            <button
              type="button"
              onClick={onToggleAutoGas}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                autoGas
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                  : 'bg-[#0b1017]/85 border-slate-700/70 text-slate-300 hover:bg-slate-800'
              }`}
              title="Toggle Auto-Accelerate"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Auto-Gas</span>
            </button>

            <button
              type="button"
              onClick={onToggleEasyAssist}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                easyAssist
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-300'
                  : 'bg-[#0b1017]/85 border-slate-700/70 text-slate-300 hover:bg-slate-800'
              }`}
              title="Toggle Corner Steering Assist"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Assist</span>
            </button>

            <button
              type="button"
              onClick={onCycleControlMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0b1017]/85 border border-slate-700/70 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              title={`Controls: ${controlMode} (click to switch)`}
            >
              {showTouchControls ? (
                <Smartphone className="w-4 h-4 text-emerald-400" />
              ) : (
                <Keyboard className="w-4 h-4 text-sky-400" />
              )}
              <span className="hidden md:inline">
                {controlMode === 'AUTO' ? 'Auto' : controlMode === 'TOUCH' ? 'Touch' : 'Keys'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors cursor-pointer ${
                musicEnabled && !muted
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                  : 'bg-[#0b1017]/85 border-slate-700/70 text-slate-400 hover:bg-slate-800'
              }`}
              aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
              title={musicEnabled ? 'Music On' : 'Music Off'}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0b1017]/85 border border-slate-700/70 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute All Audio' : 'Mute All Audio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0b1017]/85 border border-slate-700/70 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Pause race"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Minimap */}
          <div className="hidden sm:block p-2 rounded-xl bg-[#0b1017]/80 border border-slate-700/70">
            <svg viewBox="0 0 116 84" className="w-28 h-20" aria-hidden="true">
              <polygon
                points={polyPoints}
                fill="none"
                stroke="#475569"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {hud.minimapCars.map((c) => (
                <circle
                  key={c.id}
                  cx={c.x * 116}
                  cy={c.y * 84}
                  r={c.isPlayer ? 4.2 : 3}
                  fill={c.color}
                  stroke="#0b1017"
                  strokeWidth="1.2"
                />
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Center Countdown & Action Banner */}
      <div className="my-auto flex flex-col items-center justify-center gap-3">
        {hud.countdown >= 0 && hud.countdownLabel && (
          <div
            key={hud.countdownLabel}
            className={`font-display text-7xl sm:text-8xl font-extrabold italic tracking-wider select-none ${
              hud.countdown === 0
                ? 'text-emerald-400 drop-shadow-[0_0_28px_rgba(52,211,153,0.75)] animate-countdown-go'
                : hud.countdown === 1
                  ? 'text-amber-300 drop-shadow-[0_4px_24px_rgba(251,191,36,0.5)] animate-countdown-tick'
                  : 'text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)] animate-countdown-tick'
            }`}
          >
            {hud.countdownLabel}
          </div>
        )}
        {hud.banner && (
          <div
            key={hud.banner.id}
            className="px-4 py-1.5 rounded-xl bg-[#0b1017]/90 border border-slate-700/80 text-sm font-bold tracking-wide animate-pop-in"
            style={{ color: hud.banner.accent }}
          >
            {hud.banner.text}
          </div>
        )}
      </div>

      {/* Bottom Controls Zone: PC Ability Bar OR Mobile Touch Controls */}
      {showTouchControls ? (
        <div className="flex items-end justify-between gap-2 pb-1 touch-surface pointer-events-auto">
          {/* Bottom-Left: Unified Slide-Steering Rocker Pad */}
          <div
            role="group"
            aria-label="Steering Pad"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              steerPointerId.current = e.pointerId;
              updateRockerSteer(e);
            }}
            onPointerMove={(e) => {
              if (steerPointerId.current === e.pointerId) {
                updateRockerSteer(e);
              }
            }}
            onPointerUp={(e) => {
              if (steerPointerId.current === e.pointerId) {
                releaseRockerSteer();
              }
            }}
            onPointerCancel={(e) => {
              if (steerPointerId.current === e.pointerId) {
                releaseRockerSteer();
              }
            }}
            className="grid grid-cols-2 w-[204px] h-[86px] rounded-2xl bg-[#0b1017]/85 border-2 border-slate-600/80 overflow-hidden touch-surface"
          >
            <div
              className={`flex flex-col items-center justify-center border-r border-slate-700/70 transition-colors ${
                steerSide === 'left' ? 'bg-emerald-500/35 text-emerald-300' : 'text-white'
              }`}
            >
              <ChevronLeft className="w-9 h-9" />
              <span className="text-[10px] font-bold tracking-wide opacity-80">LEFT</span>
            </div>
            <div
              className={`flex flex-col items-center justify-center transition-colors ${
                steerSide === 'right' ? 'bg-emerald-500/35 text-emerald-300' : 'text-white'
              }`}
            >
              <ChevronRight className="w-9 h-9" />
              <span className="text-[10px] font-bold tracking-wide opacity-80">RIGHT</span>
            </div>
          </div>

          {/* Bottom-Right: Ability Triggers + Pedals */}
          <div className="flex flex-col items-end gap-2.5">
            {/* Touch Ability Buttons */}
            {hud.activeCards.length > 0 && (
              <div className="flex items-center gap-2">
                {hud.activeCards.map((owned, idx) => {
                  const def = CARDS[owned.id];
                  const maxCd = getEffectiveCooldown(owned.id, owned.level, hasteLvl);
                  const ready = owned.cooldownRemaining <= 0;
                  const pct = ready ? 0 : Math.min(100, (owned.cooldownRemaining / maxCd) * 100);

                  return (
                    <button
                      key={owned.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        touchCallbacks.triggerSlot(idx);
                      }}
                      className={`relative overflow-hidden w-16 h-16 rounded-xl border-2 flex flex-col items-center justify-end p-1 touch-surface ${
                        ready
                          ? 'bg-slate-900 border-slate-300 active:scale-95'
                          : 'bg-slate-950 border-slate-700 opacity-75'
                      }`}
                      aria-label={`Use ${def.name}`}
                    >
                      <CardArtwork
                        cardId={owned.id}
                        className="absolute inset-0 w-full h-full"
                        iconClassName="w-6 h-6"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1017]/95 via-[#0b1017]/35 to-transparent" />
                      {!ready && (
                        <div
                          className="absolute bottom-0 left-0 right-0 bg-slate-950/80"
                          style={{ height: `${pct}%` }}
                        />
                      )}
                      <span
                        className="relative z-10 text-[10px] font-bold font-mono-num leading-none drop-shadow"
                        style={{ color: ready ? '#ffffff' : '#94a3b8' }}
                      >
                        {ready ? def.name.split(' ')[0] : `${owned.cooldownRemaining.toFixed(1)}s`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Pedals Row */}
            <div className="flex items-end gap-2.5">
              <button
                type="button"
                {...bindHoldButton(driftPointers, touchCallbacks.setDrift)}
                className="w-[68px] h-[62px] rounded-xl bg-[#0b1017]/85 active:bg-amber-500/40 border-2 border-slate-600/80 active:border-amber-400 text-xs font-bold text-amber-300 flex items-center justify-center touch-surface"
              >
                DRIFT
              </button>
              <button
                type="button"
                {...bindHoldButton(brakePointers, touchCallbacks.setBrake)}
                className="w-[74px] h-[68px] rounded-2xl bg-[#0b1017]/85 active:bg-rose-500/40 border-2 border-slate-600/80 active:border-rose-400 text-xs font-bold text-rose-300 flex items-center justify-center touch-surface"
              >
                BRAKE
              </button>
              {!autoGas && (
                <button
                  type="button"
                  {...bindHoldButton(gasPointers, touchCallbacks.setAccelerate)}
                  className="w-20 h-20 rounded-2xl bg-emerald-500/25 active:bg-emerald-500/55 border-2 border-emerald-400 text-sm font-extrabold text-emerald-300 flex items-center justify-center touch-surface"
                >
                  GAS
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* PC Bottom Ability Bar + Hint */
        <div className="flex items-end justify-between gap-4">
          <div className="hidden md:block text-xs text-slate-300/85 bg-[#0b1017]/75 px-3 py-1.5 rounded-lg border border-slate-800">
            {autoGas ? 'A/D or ←/→ Steer · Auto-Gas ON · Space / 1-3 Abilities · S/↓ Brake' : 'WASD / Arrows Drive · Space / 1-3 Abilities · Shift Drift · Esc Pause'}
          </div>

          <div className="mx-auto md:mx-0 flex items-center gap-2.5 pointer-events-auto">
            {hud.activeCards.map((owned, idx) => {
              const def = CARDS[owned.id];
              const maxCd = getEffectiveCooldown(owned.id, owned.level, hasteLvl);
              const ready = owned.cooldownRemaining <= 0;
              const pct = ready ? 0 : Math.min(100, (owned.cooldownRemaining / maxCd) * 100);

              return (
                <button
                  key={owned.id}
                  type="button"
                  onClick={() => touchCallbacks.triggerSlot(idx)}
                  className={`relative overflow-hidden flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer min-w-[138px] ${
                    ready
                      ? 'bg-[#0b1017]/90 border-slate-600 hover:border-emerald-400'
                      : 'bg-[#0b1017]/75 border-slate-800 opacity-80'
                  }`}
                >
                  {!ready && (
                    <div
                      className="absolute inset-y-0 left-0 bg-slate-700/35"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="relative z-10 w-11 h-9 rounded-lg overflow-hidden bg-slate-800 border border-slate-700/80 shrink-0">
                    <CardArtwork cardId={owned.id} className="w-full h-full" iconClassName="w-5 h-5" />
                  </div>
                  <div className="relative z-10 text-left">
                    <div className="text-xs font-bold text-white leading-tight whitespace-nowrap">
                      {def.name}
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-400">
                      {ready ? `Key ${idx + 1} · Ready` : `${owned.cooldownRemaining.toFixed(1)}s`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
