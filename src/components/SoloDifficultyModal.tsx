import { useEffect, useState } from 'react';
import { ArrowLeft, Flame, Gauge, ShieldCheck } from 'lucide-react';
import { CARDS } from '../game/cards';
import { RIVAL_PROFILES, SOLO_RIVAL_ROSTER } from '../game/rivals';
import type { AiDifficulty, GameMode, TrackMap } from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';

interface SoloDifficultyModalProps {
  mode: GameMode;
  firstMap: TrackMap;
  onSelectDifficulty: (difficulty: AiDifficulty) => void;
  onBack: () => void;
}

const DIFFICULTY_OPTIONS: Array<{
  id: AiDifficulty;
  title: string;
  tag: string;
  accentHex: string;
  imageUrl: string;
  description: string;
  specs: string[];
}> = [
  {
    id: 'EASY',
    title: 'Easy',
    tag: 'Relaxed Pace',
    accentHex: '#10B981',
    imageUrl: '/src/assets/images/difficulty_easy_1795613233242.jpg',
    description:
      'Slower rival top speed, forgiving catch-up pacing, and longer gaps between incoming ability attacks.',
    specs: ['~80% Rival Pace', 'Lv.1 Rival Cards', 'Light Ability Attacks'],
  },
  {
    id: 'NORMAL',
    title: 'Normal',
    tag: 'Balanced Grand Prix',
    accentHex: '#0EA5E9',
    imageUrl: '/src/assets/images/difficulty_normal_1795613233267.jpg',
    description:
      'Standard arcade championship tuning with competitive pack racing and balanced ability card cooldowns.',
    specs: ['~94% Rival Pace', 'Lv.1 Rival Cards', 'Standard Cooldowns'],
  },
  {
    id: 'HARD',
    title: 'Hard',
    tag: 'Pro Championship',
    accentHex: '#F97316',
    imageUrl: '/src/assets/images/difficulty_hard_1795613234243.jpg',
    description:
      'High-speed pro rivals with upgraded Level 2 ability cards, tighter drafting, and frequent attacks.',
    specs: ['~105% Rival Pace', 'Lv.2 Rival Cards', 'Rapid Ability Cooldowns'],
  },
];

function DifficultyIcon({ id, className }: { id: AiDifficulty; className?: string }) {
  if (id === 'EASY') return <ShieldCheck className={className} />;
  if (id === 'NORMAL') return <Gauge className={className} />;
  return <Flame className={className} />;
}

function DifficultyArtwork({
  id,
  title,
  accentHex,
  imageUrl,
}: {
  id: AiDifficulty;
  title: string;
  accentHex: string;
  imageUrl: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !imageUrl) {
    return (
      <div
        className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950"
        style={{ color: accentHex }}
      >
        <DifficultyIcon id={id} className="w-12 h-12" />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={`${title} solo difficulty mode`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
    />
  );
}

export function SoloDifficultyModal({
  mode,
  firstMap,
  onSelectDifficulty,
  onBack,
}: SoloDifficultyModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1') onSelectDifficulty('EASY');
      if (e.key === '2') onSelectDifficulty('NORMAL');
      if (e.key === '3') onSelectDifficulty('HARD');
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack, onSelectDifficulty]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/90 p-4 sm:p-8 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto animate-pop-in">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="text-xs font-medium text-emerald-400 tracking-wide mb-1">
            {mode === 'CHAMPIONSHIP' ? '5-Round Solo Grand Prix' : 'Solo Single Map Race'} ·{' '}
            {firstMap.name}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic tracking-tight text-white">
            Select AI Difficulty
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Choose your solo challenge level before drafting your first ability card
          </p>
        </div>

        {/* 3 Difficulty Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {DIFFICULTY_OPTIONS.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectDifficulty(opt.id)}
              className="group relative overflow-hidden flex flex-col justify-between text-left rounded-2xl bg-slate-900/95 border border-slate-700/85 hover:border-emerald-400 hover:-translate-y-1 transition-all duration-150 cursor-pointer"
            >
              <div>
                {/* 4:3 Difficulty Artwork */}
                <div className="relative w-full aspect-[4/3] overflow-hidden bg-slate-950">
                  <DifficultyArtwork
                    id={opt.id}
                    title={opt.title}
                    accentHex={opt.accentHex}
                    imageUrl={opt.imageUrl}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/15 to-transparent" />
                  <div
                    className="absolute top-3 left-3 flex items-center justify-center w-8 h-8 rounded-lg bg-[#0b1017]/80 border border-slate-700/80"
                    style={{ color: opt.accentHex }}
                  >
                    <DifficultyIcon id={opt.id} className="w-4 h-4" />
                  </div>
                  <span className="absolute top-3 right-3 font-mono-num text-xs font-semibold text-slate-200 bg-[#0b1017]/80 px-2 py-1 rounded-md border border-slate-700/70">
                    Key {idx + 1}
                  </span>
                </div>

                <div className="px-5 pt-2">
                  <div className="text-xs font-semibold mb-0.5" style={{ color: opt.accentHex }}>
                    {opt.tag}
                  </div>
                  <h3 className="font-display text-3xl font-extrabold italic text-white group-hover:text-emerald-300 transition-colors mb-2">
                    {opt.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed mb-4">
                    {opt.description}
                  </p>

                  <div className="space-y-1 pt-3 border-t border-slate-800/80">
                    {opt.specs.map((spec) => (
                      <div key={spec} className="text-xs font-mono-num text-slate-400">
                        · {spec}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mx-5 mt-4 mb-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-bold">
                <span style={{ color: opt.accentHex }}>Start {opt.title} Mode</span>
                <span className="text-slate-400 group-hover:text-white transition-colors">
                  Select →
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Rival Profiles Strip */}
        <div className="mb-6 rounded-2xl bg-slate-900/90 border border-slate-800 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="text-xs font-semibold text-slate-200">
              AI Rival Profiles on the Grid
            </div>
            <div className="text-[11px] text-slate-400">
              Each rival chooses ability cards based on their driving personality
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {SOLO_RIVAL_ROSTER.map((rival) => {
              const profile = RIVAL_PROFILES[rival.personality];
              return (
                <div
                  key={rival.id}
                  className="p-3 rounded-xl bg-slate-950/75 border border-slate-800/90 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg overflow-hidden border border-slate-800 bg-[#0f172a] shrink-0">
                      <CarPreviewCanvas
                        bodyColor={rival.bodyColor}
                        trimColor={rival.trimColor}
                        carNumber={rival.number}
                        width={62}
                        height={34}
                        scale={1.1}
                        showAsphalt={false}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-white truncate">
                          {rival.name}
                        </span>
                        <span className="text-[11px] font-mono-num text-slate-500">
                          #{rival.number}
                        </span>
                      </div>
                      <div
                        className="text-xs font-semibold"
                        style={{ color: profile.accentHex }}
                      >
                        {profile.label} · {profile.roleTitle}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {profile.summary}
                  </p>
                  <div className="text-[11px] text-slate-500 pt-1.5 border-t border-slate-800/80">
                    Deck:{' '}
                    <span className="text-slate-300">
                      {profile.activeDeck.map((cid) => CARDS[cid].name).join(' · ')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Back button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Title Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
}
