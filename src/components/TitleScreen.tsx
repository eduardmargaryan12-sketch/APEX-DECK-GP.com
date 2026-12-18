import { Volume2, VolumeX, Music, Smartphone, Keyboard, Play, Award, Users, Calendar, Palette, Car, Coins } from 'lucide-react';
import { MAP_ORDER, TRACK_MAPS, getCompiledTrack } from '../game/maps';
import type { ControlMode, GameMode, MapId } from '../game/types';

interface TitleScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  selectedMap: MapId;
  onSelectMap: (mapId: MapId) => void;
  controlMode: ControlMode;
  onCycleControlMode: () => void;
  muted: boolean;
  onToggleMute: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  unlockedCount: number;
  totalAchievements: number;
  onOpenAchievements: () => void;
  onOpenDailyChallenge: () => void;
  dailyCompletedToday: boolean;
  driverName: string;
  liveryColor: string;
  credits: number;
  equippedCarName: string;
  onOpenGarage: () => void;
  onOpenProfile: () => void;
  onOpenMultiplayer: () => void;
  onStart: () => void;
}

export function TitleScreen({
  selectedMode,
  onSelectMode,
  selectedMap,
  onSelectMap,
  controlMode,
  onCycleControlMode,
  muted,
  onToggleMute,
  musicEnabled,
  onToggleMusic,
  unlockedCount,
  totalAchievements,
  onOpenAchievements,
  onOpenDailyChallenge,
  dailyCompletedToday,
  driverName,
  liveryColor,
  credits,
  equippedCarName,
  onOpenGarage,
  onOpenProfile,
  onOpenMultiplayer,
  onStart,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#0b1017]/95 via-[#0b1017]/80 to-[#0b1017]/40 p-5 sm:p-10 overflow-y-auto">
      {/* Top utility row */}
      <div className="flex items-center justify-between gap-4">
        <div className="text-xs font-medium tracking-wide text-slate-400">
          5 Circuits · 16 Ability Cards · 20 Cars · PC & Mobile
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGarage}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/90 border border-amber-400/50 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Open Custom Car Garage (Cosmetic Cars)"
          >
            <Car className="w-4 h-4 text-amber-400" />
            <span>Garage</span>
            <span className="text-slate-500">·</span>
            <span className="max-w-[92px] truncate text-slate-300 hidden sm:inline">
              {equippedCarName}
            </span>
            <span className="text-slate-500 hidden sm:inline">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300 font-mono-num font-bold">
              <Coins className="w-3.5 h-3.5" />
              {credits.toLocaleString()} CR
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Edit Driver Profile & Pixel-Art Car Livery"
          >
            <span
              className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
              style={{ backgroundColor: liveryColor }}
            />
            <Palette className="w-3.5 h-3.5 text-emerald-400" />
            <span className="max-w-[110px] truncate">{driverName}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAchievements}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono-num"
          >
            <Award className="w-4 h-4 text-amber-400" />
            <span>
              Milestones {unlockedCount}/{totalAchievements}
            </span>
          </button>

          <button
            type="button"
            onClick={onCycleControlMode}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Switch between Auto, Touch, and Keyboard controls"
          >
            {controlMode === 'TOUCH' ? (
              <Smartphone className="w-4 h-4 text-emerald-400" />
            ) : (
              <Keyboard className="w-4 h-4 text-sky-400" />
            )}
            <span>Controls: {controlMode === 'AUTO' ? 'Auto' : controlMode === 'TOUCH' ? 'Mobile Touch' : 'PC Keyboard'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              musicEnabled && !muted
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-slate-900/80 border-slate-700/80 text-slate-400 hover:bg-slate-800'
            }`}
            aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
            title={musicEnabled ? 'Music On' : 'Music Off'}
          >
            <Music className="w-4 h-4" />
            <span className="hidden sm:inline">{musicEnabled ? 'Music On' : 'Music Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-900/80 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute All Audio' : 'Mute All Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Main focal lockup & mode/map selection */}
      <div className="my-auto py-6 max-w-2xl">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="mb-5">
          <svg
            viewBox="0 0 460 88"
            className="w-full max-w-[420px] h-auto"
            role="img"
            aria-label="Apex Deck GP"
          >
            <defs>
              <linearGradient id="apexTitleGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="72%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#34D399" />
              </linearGradient>
            </defs>
            {/* Checkered speed flag accent */}
            <rect x="2" y="14" width="12" height="12" fill="#10B981" />
            <rect x="14" y="14" width="12" height="12" fill="#F8FAFC" />
            <rect x="2" y="26" width="12" height="12" fill="#F8FAFC" />
            <rect x="14" y="26" width="12" height="12" fill="#10B981" />
            <rect x="2" y="38" width="12" height="12" fill="#10B981" />
            <rect x="14" y="38" width="12" height="12" fill="#F8FAFC" />
            <text
              x="40"
              y="54"
              fill="url(#apexTitleGrad)"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="54"
              letterSpacing="1.5"
            >
              APEX DECK GP
            </text>
            <path d="M40 66H340L328 73H40V66Z" fill="#10B981" />
            <path d="M348 66H410L398 73H348V66Z" fill="#F97316" />
          </svg>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-lg leading-relaxed">
            Draft ability cards like Fireball, Nitro Boost, Frost Shard, and Energy Shield each round to outdrive rivals across five distinct circuits.
          </p>
        </div>

        {/* Mode Segmented Toggle */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900/90 border border-slate-700/70 mb-5">
          <button
            type="button"
            onClick={() => onSelectMode('CHAMPIONSHIP')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedMode === 'CHAMPIONSHIP'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            5-Round Grand Prix
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('QUICK_RACE')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedMode === 'QUICK_RACE'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Single Map Race
          </button>
        </div>

        {/* 5 Maps Strip */}
        <div className="mb-6">
          <div className="text-xs font-medium text-slate-400 mb-2">
            {selectedMode === 'CHAMPIONSHIP'
              ? 'Championship Circuit Order (Draft a new card before every round)'
              : 'Select Circuit'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {MAP_ORDER.map((id, idx) => {
              const map = TRACK_MAPS[id];
              const compiled = getCompiledTrack(id);
              const isSelected = selectedMode === 'CHAMPIONSHIP' ? idx === 0 : selectedMap === id;
              const polyPoints = compiled.minimapPoints
                .map((p) => `${(p.x * 100).toFixed(1)},${(p.y * 74).toFixed(1)}`)
                .join(' ');

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectMap(id);
                    if (selectedMode === 'CHAMPIONSHIP' && idx !== 0) {
                      onSelectMode('QUICK_RACE');
                    }
                  }}
                  className={`group text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-800/95 border-emerald-400/90'
                      : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <svg viewBox="0 0 100 74" className="w-full h-12 mb-1.5" aria-hidden="true">
                    <polygon
                      points={polyPoints}
                      fill="none"
                      stroke={isSelected ? '#34d399' : '#64748b'}
                      strokeWidth="5"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="text-xs font-semibold text-slate-100 truncate">{map.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {selectedMode === 'CHAMPIONSHIP' ? `Round ${idx + 1}` : `${map.laps} Laps`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA */}
        <div className="flex flex-wrap items-center gap-3.5">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-display text-xl font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>
              {selectedMode === 'CHAMPIONSHIP'
                ? 'Start Solo Grand Prix'
                : `Race ${TRACK_MAPS[selectedMap].name}`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 font-display text-xl font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap"
          >
            <Users className="w-5 h-5" />
            <span>Online Multiplayer</span>
          </button>

          <button
            type="button"
            onClick={onOpenDailyChallenge}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display text-xl font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap"
          >
            <Calendar className="w-5 h-5" />
            <span>{dailyCompletedToday ? 'Daily Challenge (Done)' : 'Daily Challenge'}</span>
          </button>

          <span className="text-xs text-slate-400">Press Enter or Space for Solo</span>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-xs text-slate-400 border-t border-slate-800/80 pt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>PC: WASD / Arrows Drive</span>
        <span aria-hidden="true">·</span>
        <span>Space / 1-3 Use Ability Cards</span>
        <span aria-hidden="true">·</span>
        <span>Shift Drift</span>
        <span aria-hidden="true">·</span>
        <span>Esc Pause</span>
        <span aria-hidden="true">·</span>
        <span className="text-emerald-400">Mobile: On-Screen Steering, Pedals & Ability Pads</span>
      </div>
    </div>
  );
}
