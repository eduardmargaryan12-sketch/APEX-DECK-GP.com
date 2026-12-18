import { useState } from 'react';
import { Trophy, RotateCcw, Play, ArrowRight, Home, Flame, ListOrdered, Calendar, Coins, Sparkles } from 'lucide-react';
import type { CarModelDef } from '../game/garage';
import { RIVAL_PROFILES } from '../game/rivals';
import type { AbilityCastRecord, CarStanding, DailyRewardDef, GameMode, TrackMap } from '../game/types';
import { AbilityHeatMap } from './AbilityHeatMap';

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

interface PauseModalProps {
  mapName: string;
  isMultiplayer?: boolean;
  onResume: () => void;
  onRestartRound: () => void;
  onQuitToTitle: () => void;
}

export function PauseModal({
  mapName,
  isMultiplayer,
  onResume,
  onRestartRound,
  onQuitToTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/80 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6 animate-pop-in">
        <div className="text-xs font-medium text-slate-400 mb-1">{mapName}</div>
        <h2 className="font-display text-3xl font-extrabold italic text-white mb-5">
          {isMultiplayer ? 'Race Menu' : 'Race Paused'}
        </h2>
        {isMultiplayer && (
          <p className="text-xs text-slate-400 -mt-3 mb-4">
            Live multiplayer race continues in the background.
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isMultiplayer ? 'Back to Race' : 'Resume Race'}</span>
          </button>
          {!isMultiplayer && (
            <button
              type="button"
              onClick={onRestartRound}
              className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium border border-slate-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Circuit</span>
            </button>
          )}
          <button
            type="button"
            onClick={onQuitToTitle}
            className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 font-medium border border-slate-800 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{isMultiplayer ? 'Leave Room' : 'Main Menu'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export interface DailyResultSummaryMeta {
  leaderboardRank: number | null;
  targetTimeSec: number;
  newlyUnlocked: DailyRewardDef[];
  isNewBest: boolean;
}

interface RoundSummaryModalProps {
  mode: GameMode;
  roundNumber: number;
  totalRounds: number;
  map: TrackMap;
  standings: CarStanding[];
  abilityLogs: AbilityCastRecord[];
  dailyMeta?: DailyResultSummaryMeta | null;
  creditsEarned?: number;
  totalCredits?: number;
  newlyUnlockedCars?: CarModelDef[];
  isMultiplayer?: boolean;
  isHost?: boolean;
  onNextRound: () => void;
  onReplay: () => void;
  onOpenDailyLeaderboard?: () => void;
  onQuitToTitle: () => void;
}

export function RoundSummaryModal({
  mode,
  roundNumber,
  totalRounds,
  map,
  standings,
  abilityLogs,
  dailyMeta,
  creditsEarned,
  totalCredits,
  newlyUnlockedCars = [],
  isMultiplayer,
  isHost = true,
  onNextRound,
  onReplay,
  onOpenDailyLeaderboard,
  onQuitToTitle,
}: RoundSummaryModalProps) {
  const [activeTab, setActiveTab] = useState<'STANDINGS' | 'HEATMAP'>('STANDINGS');
  const playerRow = standings.find((s) => s.isPlayer);
  const playerWon = playerRow?.rank === 1;
  const isChampionship = mode === 'CHAMPIONSHIP';
  const isDaily = mode === 'DAILY_CHALLENGE';
  const hasTeams = standings.some((s) => s.team === 'BLUE' || s.team === 'RED');
  const blueRoundPts = standings
    .filter((s) => s.team === 'BLUE')
    .reduce((acc, s) => acc + s.roundPoints, 0);
  const redRoundPts = standings
    .filter((s) => s.team === 'RED')
    .reduce((acc, s) => acc + s.roundPoints, 0);
  const teamHeadline =
    blueRoundPts === redRoundPts
      ? 'Team Draw!'
      : blueRoundPts > redRoundPts
        ? 'Blue Team Victory!'
        : 'Red Team Victory!';

  // Sort overall championship standings by totalPoints when in championship mode
  const overallSorted = [...standings].sort((a, b) => b.totalPoints - a.totalPoints);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/90 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-auto rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 animate-pop-in">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <div className="text-xs font-medium text-emerald-400 mb-0.5">
              {isDaily
                ? `Daily Challenge Complete · ${map.name}`
                : isChampionship
                  ? `Round ${roundNumber} of ${totalRounds} Complete · ${map.name}`
                  : `Single Race Complete · ${map.name}`}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic text-white">
              {hasTeams
                ? teamHeadline
                : playerWon
                  ? '1st Place Victory!'
                  : `Finished #${playerRow?.rank ?? standings.length}`}
            </h2>
          </div>
          {(playerWon || (hasTeams && playerRow?.team && (playerRow.team === 'BLUE' ? blueRoundPts >= redRoundPts : redRoundPts >= blueRoundPts))) && (
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
          )}
        </div>

        {typeof creditsEarned === 'number' && creditsEarned > 0 && (
          <div className="mb-4 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 flex items-center justify-between gap-2 text-xs font-mono-num">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>+{creditsEarned} CR Earned for Custom Garage</span>
            </span>
            {typeof totalCredits === 'number' && (
              <span className="text-slate-300 font-semibold">
                Balance: {totalCredits.toLocaleString()} CR
              </span>
            )}
          </div>
        )}

        {newlyUnlockedCars.length > 0 && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-purple-500/15 border border-purple-400/45 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-purple-200">
              <Sparkles className="w-4 h-4 text-purple-300" />
              <span>Secret Garage Car Unlocked!</span>
            </span>
            <div className="flex flex-wrap items-center gap-2 font-semibold text-white">
              {newlyUnlockedCars.map((c) => (
                <span
                  key={c.id}
                  className="px-2 py-0.5 rounded-md bg-slate-900 border"
                  style={{ borderColor: c.accentHex }}
                >
                  {c.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Post-Race View Switcher */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-800 mb-4">
          <button
            type="button"
            onClick={() => setActiveTab('STANDINGS')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'STANDINGS'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Race Results</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('HEATMAP')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'HEATMAP'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Strategy Heat Map</span>
            <span className="font-mono-num opacity-75">({abilityLogs.length})</span>
          </button>
        </div>

        {activeTab === 'HEATMAP' ? (
          <div className="mb-5">
            <AbilityHeatMap mapId={map.id} standings={standings} abilityLogs={abilityLogs} />
          </div>
        ) : (
          <>

        {/* Daily Challenge Target, Rank & Rewards Strip */}
        {isDaily && dailyMeta && playerRow && (
          <div className="mb-4 p-3.5 rounded-xl bg-slate-950/80 border border-amber-400/35 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-amber-300 font-mono-num">
                  Finish {formatTime(playerRow.finishTime)}
                </span>
                <span className="text-slate-500">·</span>
                <span
                  className={
                    playerRow.finishTime <= dailyMeta.targetTimeSec
                      ? 'text-emerald-400 font-semibold'
                      : 'text-slate-300'
                  }
                >
                  {playerRow.finishTime <= dailyMeta.targetTimeSec
                    ? `Beat Gold Target (${formatTime(dailyMeta.targetTimeSec)})`
                    : `+${(playerRow.finishTime - dailyMeta.targetTimeSec).toFixed(1)}s off Gold (${formatTime(dailyMeta.targetTimeSec)})`}
                </span>
              </div>
              <div className="font-mono-num font-bold text-white">
                {dailyMeta.leaderboardRank
                  ? `Leaderboard #${dailyMeta.leaderboardRank}`
                  : 'Score Recorded'}
              </div>
            </div>
            {dailyMeta.newlyUnlocked.length > 0 && (
              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs text-emerald-300 font-semibold">
                <span>New Reward Unlocked:</span>
                {dailyMeta.newlyUnlocked.map((r) => (
                  <span key={r.id} className="inline-flex items-center gap-1.5 text-white">
                    <span
                      className="w-2.5 h-2.5 rounded-sm inline-block border border-slate-500"
                      style={{ backgroundColor: r.bodyColor }}
                    />
                    {r.liveryLabel} ({r.title})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Team Score Comparison */}
        {hasTeams && (
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center justify-between ${
                blueRoundPts >= redRoundPts
                  ? 'bg-sky-500/15 border-sky-400/60'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <span className="text-xs font-bold text-sky-300">BLUE TEAM</span>
              <span className="font-mono-num text-lg font-extrabold text-white">
                {blueRoundPts} pts
              </span>
            </div>
            <div
              className={`px-4 py-2.5 rounded-xl border flex items-center justify-between ${
                redRoundPts > blueRoundPts
                  ? 'bg-rose-500/15 border-rose-400/60'
                  : 'bg-slate-950/60 border-slate-800'
              }`}
            >
              <span className="text-xs font-bold text-rose-300">RED TEAM</span>
              <span className="font-mono-num text-lg font-extrabold text-white">
                {redRoundPts} pts
              </span>
            </div>
          </div>
        )}

        {/* Race Results Table */}
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 overflow-hidden mb-5">
          <div className="grid grid-cols-12 gap-2 px-4 py-2 text-[11px] font-semibold text-slate-400 border-b border-slate-800">
            <div className="col-span-2">Pos</div>
            <div className="col-span-5">Driver</div>
            <div className="col-span-3 text-right">Time</div>
            <div className="col-span-2 text-right">{isChampionship || hasTeams ? 'Pts' : 'Gap'}</div>
          </div>
          {standings.map((row) => (
            <div
              key={row.id}
              className={`grid grid-cols-12 gap-2 px-4 py-2.5 text-sm items-center border-b last:border-b-0 border-slate-800/60 ${
                row.isPlayer ? 'bg-emerald-500/10 text-white font-semibold' : 'text-slate-300'
              }`}
            >
              <div className="col-span-2 font-mono-num font-bold">#{row.rank}</div>
              <div className="col-span-5 flex items-center gap-2 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: row.bodyColor }}
                />
                <span className="truncate">{row.name}</span>
                {row.rivalPersonality && (
                  <span
                    className="text-[11px] font-medium shrink-0"
                    style={{ color: RIVAL_PROFILES[row.rivalPersonality].accentHex }}
                  >
                    · {RIVAL_PROFILES[row.rivalPersonality].label}
                  </span>
                )}
                {row.team && (
                  <span
                    className={`text-[10px] font-bold font-mono-num shrink-0 ${
                      row.team === 'BLUE' ? 'text-sky-400' : 'text-rose-400'
                    }`}
                  >
                    {row.team}
                  </span>
                )}
              </div>
              <div className="col-span-3 text-right font-mono-num text-xs text-slate-300">
                {formatTime(row.finishTime)}
              </div>
              <div className="col-span-2 text-right font-mono-num text-xs text-emerald-400">
                {isChampionship || hasTeams
                  ? `+${row.roundPoints}`
                  : row.rank === 1
                    ? 'Lead'
                    : `+${(row.finishTime - standings[0].finishTime).toFixed(1)}s`}
              </div>
            </div>
          ))}
        </div>

        {/* Championship Standings Strip */}
        {isChampionship && (
          <div className="mb-5">
            <div className="text-xs font-medium text-slate-400 mb-2">
              Grand Prix Standings after Round {roundNumber}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {overallSorted.map((s, idx) => (
                <div
                  key={s.id}
                  className={`p-2.5 rounded-xl border text-center ${
                    s.isPlayer
                      ? 'bg-emerald-500/10 border-emerald-500/50'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    #{idx + 1}
                    {s.team ? ` · ${s.team}` : ''}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{s.name}</div>
                  <div className="text-sm font-bold font-mono-num text-emerald-400">{s.totalPoints} pts</div>
                </div>
              ))}
            </div>
          </div>
        )}
          </>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onQuitToTitle}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            {isMultiplayer ? 'Leave Room' : 'Main Menu'}
          </button>
          {isMultiplayer && !isHost ? (
            <div className="px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300">
              Waiting for Host to start next race...
            </div>
          ) : (
            <>
              {isDaily && onOpenDailyLeaderboard && (
                <button
                  type="button"
                  onClick={onOpenDailyLeaderboard}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Daily Leaderboard</span>
                </button>
              )}
              {!isChampionship && (
                <button
                  type="button"
                  onClick={onReplay}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isDaily ? 'Retry Daily' : 'Play Again'}</span>
                </button>
              )}
              {isChampionship && (
                <button
                  type="button"
                  onClick={onNextRound}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
                >
                  <span>Next Round: Draft Card</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface ChampionshipOverModalProps {
  map: TrackMap;
  standings: CarStanding[];
  abilityLogs: AbilityCastRecord[];
  creditsEarned?: number;
  totalCredits?: number;
  newlyUnlockedCars?: CarModelDef[];
  isMultiplayer?: boolean;
  isHost?: boolean;
  onPlayAgain: () => void;
  onQuitToTitle: () => void;
}

export function ChampionshipOverModal({
  map,
  standings,
  abilityLogs,
  creditsEarned,
  totalCredits,
  newlyUnlockedCars = [],
  isMultiplayer,
  isHost = true,
  onPlayAgain,
  onQuitToTitle,
}: ChampionshipOverModalProps) {
  const [activeTab, setActiveTab] = useState<'STANDINGS' | 'HEATMAP'>('STANDINGS');
  const sorted = [...standings].sort((a, b) => b.totalPoints - a.totalPoints);
  const champion = sorted[0];
  const player = sorted.find((s) => s.isPlayer);
  const playerRank = sorted.findIndex((s) => s.isPlayer) + 1;
  const hasTeams = standings.some((s) => s.team === 'BLUE' || s.team === 'RED');
  const blueTotalPts = standings
    .filter((s) => s.team === 'BLUE')
    .reduce((acc, s) => acc + s.totalPoints, 0);
  const redTotalPts = standings
    .filter((s) => s.team === 'RED')
    .reduce((acc, s) => acc + s.totalPoints, 0);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/92 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-auto rounded-2xl bg-slate-900 border border-slate-700 p-6 sm:p-7 animate-pop-in">
        <div className="text-center">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="text-xs font-medium text-emerald-400 mb-1">
            5-Map Grand Prix Complete
          </div>
          <h2 className="font-display text-4xl font-extrabold italic text-white mb-2">
            {hasTeams
              ? blueTotalPts === redTotalPts
                ? 'Team Grand Prix Tie!'
                : blueTotalPts > redTotalPts
                  ? 'Blue Team Wins the Cup!'
                  : 'Red Team Wins the Cup!'
              : champion.isPlayer
                ? 'Grand Prix Champion!'
                : `${champion.name} Wins the Cup`}
          </h2>
          <p className="text-sm text-slate-400 mb-3">
            {hasTeams
              ? `Blue Team ${blueTotalPts} pts · Red Team ${redTotalPts} pts — You placed #${playerRank} individually.`
              : `You finished #${playerRank} overall with ${player?.totalPoints ?? 0} championship points across all 5 circuits.`}
          </p>

          {typeof creditsEarned === 'number' && creditsEarned > 0 && (
            <div className="mb-4 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 flex items-center justify-center gap-3 text-xs font-mono-num">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>+{creditsEarned} CR Earned</span>
              </span>
              {typeof totalCredits === 'number' && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-200 font-semibold">
                    Garage Balance: {totalCredits.toLocaleString()} CR
                  </span>
                </>
              )}
            </div>
          )}

          {newlyUnlockedCars.length > 0 && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-purple-500/15 border border-purple-400/45 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-purple-200">
                <Sparkles className="w-4 h-4 text-purple-300" />
                <span>Secret Garage Car Unlocked!</span>
              </span>
              {newlyUnlockedCars.map((c) => (
                <span
                  key={c.id}
                  className="px-2 py-0.5 rounded-md bg-slate-900 border font-semibold text-white"
                  style={{ borderColor: c.accentHex }}
                >
                  {c.name}
                </span>
              ))}
            </div>
          )}

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-800 mb-4">
            <button
              type="button"
              onClick={() => setActiveTab('STANDINGS')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'STANDINGS'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Final Podium</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('HEATMAP')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'HEATMAP'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Finale Heat Map · {map.name}</span>
              <span className="font-mono-num opacity-75">({abilityLogs.length})</span>
            </button>
          </div>
        </div>

        {activeTab === 'HEATMAP' ? (
          <div className="mb-6">
            <AbilityHeatMap mapId={map.id} standings={standings} abilityLogs={abilityLogs} />
          </div>
        ) : (
          <div className="rounded-xl bg-slate-950/75 border border-slate-800 overflow-hidden mb-6 text-left">
          {sorted.map((row, idx) => (
            <div
              key={row.id}
              className={`flex items-center justify-between px-4 py-3 border-b last:border-b-0 border-slate-800/60 ${
                row.isPlayer ? 'bg-emerald-500/10 text-white font-semibold' : 'text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono-num font-bold text-slate-400 w-6">#{idx + 1}</span>
                <span
                  className="w-3 h-3 rounded-sm shrink-0"
                  style={{ backgroundColor: row.bodyColor }}
                />
                <span>{row.name}</span>
                {row.team && (
                  <span
                    className={`text-[10px] font-bold font-mono-num ${
                      row.team === 'BLUE' ? 'text-sky-400' : 'text-rose-400'
                    }`}
                  >
                    {row.team}
                  </span>
                )}
              </div>
              <span className="font-mono-num font-bold text-emerald-400">{row.totalPoints} pts</span>
            </div>
          ))}
        </div>
        )}

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onQuitToTitle}
            className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer"
          >
            {isMultiplayer ? 'Leave Room' : 'Main Menu'}
          </button>
          {isMultiplayer && !isHost ? (
            <div className="px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300">
              Waiting for Host to start new Grand Prix...
            </div>
          ) : (
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
