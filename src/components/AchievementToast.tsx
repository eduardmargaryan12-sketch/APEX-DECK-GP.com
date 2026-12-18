import { Award, Sparkles } from 'lucide-react';
import type { CarModelDef } from '../game/garage';
import type { AchievementDef } from '../game/types';

export type UnlockToastItem =
  | { kind: 'ACHIEVEMENT'; achievement: AchievementDef }
  | { kind: 'CAR'; car: CarModelDef };

interface AchievementToastProps {
  toast: UnlockToastItem | null;
}

export function AchievementToast({ toast }: AchievementToastProps) {
  if (!toast) return null;

  const isCar = toast.kind === 'CAR';
  const accentHex = isCar ? toast.car.accentHex : toast.achievement.accentHex;
  const key = isCar ? `car-${toast.car.id}` : `ach-${toast.achievement.id}`;
  const eyebrow = isCar
    ? toast.car.isSecret
      ? 'Secret Car Unlocked!'
      : 'Garage Car Unlocked'
    : 'Achievement Unlocked';
  const title = isCar ? toast.car.name : toast.achievement.title;
  const subtitle = isCar
    ? `${toast.car.category} · ${toast.car.secretUnlockLabel ?? 'Available in Garage'}`
    : toast.achievement.description;

  return (
    <div
      key={key}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none w-[calc(100%-2rem)] max-w-sm"
      role="status"
      aria-live="polite"
    >
      <div
        className="flex items-center gap-3.5 px-4 py-3 rounded-xl bg-[#0b1017]/95 border shadow-lg animate-pop-in"
        style={{ borderColor: accentHex }}
      >
        <div
          className="w-10 h-10 rounded-lg bg-slate-800/90 border border-slate-700 flex items-center justify-center shrink-0"
          style={{ color: accentHex }}
        >
          {isCar ? <Sparkles className="w-5 h-5" /> : <Award className="w-5 h-5" />}
        </div>
        <div className="min-w-0">
          <div
            className="text-[11px] font-bold tracking-wide"
            style={{ color: accentHex }}
          >
            {eyebrow}
          </div>
          <div className="font-display text-xl font-bold text-white leading-tight truncate">
            {title}
          </div>
          <div className="text-xs text-slate-300 truncate">{subtitle}</div>
        </div>
      </div>
    </div>
  );
}
