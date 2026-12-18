import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  CloudFog,
  CloudLightning,
  CloudRain,
  Lock,
  Moon,
  Play,
  RefreshCw,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { CARDS } from '../game/cards';
import { DAILY_REWARDS } from '../game/dailyChallenge';
import { TRACK_MAPS, getCompiledTrack } from '../game/maps';
import type {
  CardId,
  DailyChallengeDef,
  DailyLeaderboardEntry,
  DailyStoreState,
} from '../game/types';
import { WEATHER_EFFECTS } from '../game/weather';
import { CardArtwork } from './CardArtwork';

interface DailyChallengeModalProps {
  challenge: DailyChallengeDef;
  leaderboard: DailyLeaderboardEntry[];
  loadingLeaderboard: boolean;
  dailyStore: DailyStoreState;
  equippedLiveryId: string;
  onSelectLivery: (liveryId: string) => void;
  onRefreshLeaderboard: () => void;
  onStartRace: () => void;
  onClose: () => void;
}

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function formatResetRemaining(resetsAtUtc: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((resetsAtUtc - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function DailyChallengeModal({
  challenge,
  leaderboard,
  loadingLeaderboard,
  dailyStore,
  equippedLiveryId,
  onSelectLivery,
  onRefreshLeaderboard,
  onStartRace,
  onClose,
}: DailyChallengeModalProps) {
  const [rightTab, setRightTab] = useState<'LEADERBOARD' | 'REWARDS'>('LEADERBOARD');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const map = TRACK_MAPS[challenge.mapId];
  const compiled = useMemo(() => getCompiledTrack(challenge.mapId), [challenge.mapId]);
  const polyPoints = useMemo(
    () =>
      compiled.minimapPoints
        .map((p) => `${(p.x * 130).toFixed(1)},${(p.y * 92).toFixed(1)}`)
        .join(' '),
    [compiled]
  );

  const weatherInfo = WEATHER_EFFECTS[challenge.weather];
  const WeatherIcon =
    challenge.weather === 'RAIN'
      ? CloudRain
      : challenge.weather === 'NIGHT'
        ? Moon
        : challenge.weather === 'FOG'
          ? CloudFog
          : challenge.weather === 'STORM'
            ? CloudLightning
            : Sun;

  const passiveEntries = Object.entries(challenge.fixedPassives) as Array<[CardId, number]>;
  const myBestToday = dailyStore.bestTimeByDate[challenge.dateKey];
  const unlockedCount = dailyStore.unlockedRewards.length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/90 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 animate-pop-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-medium mb-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Daily Challenge · {challenge.dateKey} UTC</span>
              <span className="text-slate-500">·</span>
              <span className="inline-flex items-center gap-1 text-slate-300 font-mono-num">
                <Clock className="w-3 h-3 text-slate-400" />
                Resets in {formatResetRemaining(challenge.resetsAtUtc, nowMs)}
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic text-white">
              {challenge.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
            aria-label="Close Daily Challenge"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-column body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 py-5">
          {/* Left: Track, Weather, Target & Fixed Deck */}
          <div className="lg:col-span-7 space-y-4">
            {/* Circuit & Conditions */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-950/75 border border-slate-800">
              <svg viewBox="0 0 130 92" className="w-28 h-20 shrink-0" aria-hidden="true">
                <polygon
                  points={polyPoints}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold text-white truncate">{map.name}</div>
                <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono-num">{map.laps} Laps</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <WeatherIcon className="w-3.5 h-3.5" style={{ color: weatherInfo.accentHex }} />
                    <span>{weatherInfo.label}</span>
                  </span>
                  <span>·</span>
                  <span className={challenge.difficulty === 'HARD' ? 'text-rose-400 font-semibold' : 'text-sky-400 font-semibold'}>
                    {challenge.difficulty === 'HARD' ? 'Hard AI' : 'Normal AI'}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <div>
                    <span className="text-slate-400">Gold Target: </span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {formatTime(challenge.targetTimeSec)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Your Best: </span>
                    <span className="font-mono-num font-bold text-emerald-400">
                      {myBestToday !== undefined ? formatTime(myBestToday) : 'Not set'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Fixed Ability Deck */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300">
                  Fixed Daily Loadout (Everyone races with these exact cards)
                </span>
                <span className="text-[11px] font-mono-num text-slate-400">
                  3 Actives · {passiveEntries.length} Passive
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {challenge.fixedActives.map((owned, idx) => {
                  const def = CARDS[owned.id];
                  return (
                    <div
                      key={owned.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800"
                    >
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-800 shrink-0">
                        <CardArtwork
                          cardId={owned.id}
                          className="w-full h-full"
                          iconClassName="w-5 h-5"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{def.name}</span>
                          <span className="text-[11px] font-mono-num font-semibold text-emerald-400 shrink-0">
                            Lv.{owned.level}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          Slot {idx + 1} · {def.shortTag}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {passiveEntries.map(([cid, lvl]) => {
                  const def = CARDS[cid];
                  return (
                    <div
                      key={cid}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800"
                    >
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-800 shrink-0">
                        <CardArtwork
                          cardId={cid}
                          className="w-full h-full"
                          iconClassName="w-5 h-5"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{def.name}</span>
                          <span className="text-[11px] font-mono-num font-semibold text-amber-300 shrink-0">
                            Lv.{lvl}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          Passive · {def.shortTag}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Leaderboard & Unique Rewards */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setRightTab('LEADERBOARD')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rightTab === 'LEADERBOARD'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Leaderboard ({leaderboard.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('REWARDS')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rightTab === 'REWARDS'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Rewards ({unlockedCount}/{DAILY_REWARDS.length})
                </button>
              </div>

              {rightTab === 'LEADERBOARD' && (
                <button
                  type="button"
                  onClick={onRefreshLeaderboard}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer shrink-0"
                  title="Refresh Leaderboard"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingLeaderboard ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
            </div>

            {rightTab === 'LEADERBOARD' ? (
              <div className="flex-1 rounded-xl bg-slate-950/75 border border-slate-800 overflow-hidden min-h-[240px] flex flex-col">
                <div className="grid grid-cols-12 gap-2 px-3.5 py-2 text-[11px] font-semibold text-slate-400 border-b border-slate-800">
                  <div className="col-span-2">Pos</div>
                  <div className="col-span-5">Driver</div>
                  <div className="col-span-3 text-right">Time</div>
                  <div className="col-span-2 text-right">Fin</div>
                </div>
                {leaderboard.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                    <Trophy className="w-7 h-7 text-slate-600 mb-2" />
                    <div className="text-xs font-semibold text-slate-300">
                      No times posted yet today
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Complete today&apos;s challenge to claim #1 on the leaderboard.
                    </div>
                  </div>
                ) : (
                  <div className="overflow-y-auto max-h-[260px]">
                    {leaderboard.map((entry, idx) => {
                      const isMe = entry.playerId === dailyStore.playerId;
                      return (
                        <div
                          key={entry.playerId}
                          className={`grid grid-cols-12 gap-2 px-3.5 py-2.5 text-xs items-center border-b last:border-b-0 border-slate-800/60 ${
                            isMe ? 'bg-emerald-500/12 text-white font-semibold' : 'text-slate-300'
                          }`}
                        >
                          <div className="col-span-2 font-mono-num font-bold">
                            #{idx + 1}
                          </div>
                          <div className="col-span-5 flex items-center gap-2 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: entry.bodyColor }}
                            />
                            <span className="truncate">{entry.playerName}</span>
                          </div>
                          <div className="col-span-3 text-right font-mono-num text-emerald-400 font-bold">
                            {formatTime(entry.finishTime)}
                          </div>
                          <div className="col-span-2 text-right font-mono-num text-slate-400">
                            P{entry.raceRank}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 space-y-2 overflow-y-auto max-h-[296px] pr-0.5">
                {DAILY_REWARDS.map((reward) => {
                  const unlocked = dailyStore.unlockedRewards.includes(reward.id);
                  const equipped = equippedLiveryId === reward.liveryId;
                  return (
                    <div
                      key={reward.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        unlocked
                          ? 'bg-slate-950/80 border-slate-700'
                          : 'bg-slate-950/45 border-slate-800/70 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Livery paint swatch */}
                        <div
                          className="w-9 h-9 rounded-lg border border-slate-600 shrink-0 flex items-center justify-center relative overflow-hidden"
                          style={{ backgroundColor: reward.bodyColor }}
                        >
                          <div
                            className="w-3 h-full"
                            style={{ backgroundColor: reward.trimColor }}
                          />
                          {!unlocked && (
                            <div className="absolute inset-0 bg-slate-950/65 flex items-center justify-center">
                              <Lock className="w-3.5 h-3.5 text-slate-300" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {reward.liveryLabel} · {reward.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {reward.requirement}
                          </div>
                        </div>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectLivery(reward.liveryId)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          {equipped && <Check className="w-3 h-3" />}
                          <span>{equipped ? 'Equipped' : 'Equip'}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500 shrink-0">
                          Locked
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <div className="text-xs text-slate-400 font-mono-num">
            Dailies Completed: {dailyStore.completedDates.length} · Rewards Unlocked:{' '}
            {unlockedCount}/{DAILY_REWARDS.length}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={onStartRace}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display text-lg font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Race Daily Challenge</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
