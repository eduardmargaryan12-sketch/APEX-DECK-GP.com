import { Award, Check, Lock, RotateCcw, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import type { AchievementStoreState } from '../game/types';

interface AchievementsModalProps {
  store: AchievementStoreState;
  onClose: () => void;
  onReset: () => void;
}

export function AchievementsModal({ store, onClose, onReset }: AchievementsModalProps) {
  const unlockedCount = Object.keys(store.unlocked).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1017]/90 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-auto rounded-2xl bg-slate-900 border border-slate-700 p-6 animate-pop-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="text-xs font-medium text-emerald-400 mb-0.5 font-mono-num">
              {unlockedCount} / {ACHIEVEMENTS.length} Unlocked
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic text-white">
              Driver Milestones
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close achievements"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Totals Strip */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800">
            <div className="text-[11px] text-slate-400">Total Laps</div>
            <div className="font-mono-num text-xl font-bold text-white">{store.stats.totalLaps}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800">
            <div className="text-[11px] text-slate-400">Perfect Laps</div>
            <div className="font-mono-num text-xl font-bold text-emerald-400">
              {store.stats.perfectLaps}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/75 border border-slate-800">
            <div className="text-[11px] text-slate-400">Race Wins</div>
            <div className="font-mono-num text-xl font-bold text-amber-400">
              {store.stats.totalWins}
            </div>
          </div>
        </div>

        {/* Achievements List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[52vh] overflow-y-auto pr-1 mb-5">
          {ACHIEVEMENTS.map((ach) => {
            const unlockedAt = store.unlocked[ach.id];
            const isUnlocked = Boolean(unlockedAt);
            const currentVal = ach.statKey ? store.stats[ach.statKey] : 0;
            const targetVal = ach.target ?? 1;
            const progressPct = isUnlocked
              ? 100
              : ach.target
              ? Math.min(100, Math.round((currentVal / targetVal) * 100))
              : 0;

            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between p-4 rounded-xl border transition-colors ${
                  isUnlocked
                    ? 'bg-slate-800/80 border-slate-600'
                    : 'bg-slate-950/60 border-slate-800/80 opacity-85'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0"
                    style={{ color: isUnlocked ? ach.accentHex : '#64748b' }}
                  >
                    {isUnlocked ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-bold text-white truncate">
                        {ach.isSecret && !isUnlocked ? 'Secret Achievement' : ach.title}
                      </h3>
                      {isUnlocked && (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-label="Unlocked" />
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      {ach.isSecret && !isUnlocked
                        ? 'Hidden challenge. Unlock it to reveal its secret.'
                        : ach.description}
                    </p>
                  </div>
                </div>

                {ach.target && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400 mb-1">
                      <span>Progress</span>
                      <span>
                        {Math.min(currentVal, targetVal)} / {targetVal}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: isUnlocked ? ach.accentHex : '#475569',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Milestones</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
