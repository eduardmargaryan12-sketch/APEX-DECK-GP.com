import { useEffect, useState } from 'react';
import { CARDS } from '../game/cards';
import type { CardDef, CardId, OwnedCard, TrackMap } from '../game/types';
import { CardArtwork } from './CardArtwork';
import { CardIcon } from './CardIcon';

interface CardDraftModalProps {
  roundNumber: number;
  totalRounds: number;
  nextMap: TrackMap;
  choices: CardDef[];
  ownedActives: OwnedCard[];
  passiveLevels: Partial<Record<CardId, number>>;
  onPickCard: (cardId: CardId, replaceSlotIndex?: number) => void;
  draftDeadlineMs?: number | null;
  mpPickedCount?: number;
  mpTotalHumans?: number;
  mpHasPicked?: boolean;
}

export function CardDraftModal({
  roundNumber,
  totalRounds,
  nextMap,
  choices,
  ownedActives,
  passiveLevels,
  onPickCard,
  draftDeadlineMs,
  mpPickedCount,
  mpTotalHumans,
  mpHasPicked,
}: CardDraftModalProps) {
  const [pendingReplaceCard, setPendingReplaceCard] = useState<CardId | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!draftDeadlineMs) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((draftDeadlineMs - Date.now()) / 1000)));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [draftDeadlineMs]);

  const handleSelect = (card: CardDef) => {
    if (card.kind === 'ACTIVE') {
      const existingIdx = ownedActives.findIndex((c) => c.id === card.id);
      if (existingIdx !== -1 || ownedActives.length < 3) {
        onPickCard(card.id);
      } else {
        setPendingReplaceCard(card.id);
      }
    } else {
      onPickCard(card.id);
    }
  };

  useEffect(() => {
    if (mpHasPicked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (pendingReplaceCard) {
        if (e.key === '1' && ownedActives[0]) onPickCard(pendingReplaceCard, 0);
        if (e.key === '2' && ownedActives[1]) onPickCard(pendingReplaceCard, 1);
        if (e.key === '3' && ownedActives[2]) onPickCard(pendingReplaceCard, 2);
        if (e.key === 'Escape') setPendingReplaceCard(null);
        return;
      }
      if (e.key === '1' && choices[0]) handleSelect(choices[0]);
      if (e.key === '2' && choices[1]) handleSelect(choices[1]);
      if (e.key === '3' && choices[2]) handleSelect(choices[2]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const passiveEntries = (Object.entries(passiveLevels) as Array<[CardId, number]>).filter(
    ([, lvl]) => lvl > 0
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/90 p-4 sm:p-8 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto animate-pop-in">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-3 text-xs font-medium text-emerald-400 tracking-wide mb-1">
            <span>
              Round {roundNumber} of {totalRounds} · {nextMap.name}
            </span>
            {secondsLeft !== null && (
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono-num font-bold text-amber-300">
                {secondsLeft}s
              </span>
            )}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold italic tracking-tight text-white">
            {mpHasPicked ? 'Card Locked In!' : 'Choose Your Round Ability Card'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {mpHasPicked
              ? `Waiting for other drivers to pick (${mpPickedCount ?? 1}/${mpTotalHumans ?? 1})...`
              : `Select 1 card for your racing deck (${nextMap.subtitle})`}
          </p>
        </div>

        {mpHasPicked ? (
          <div className="rounded-2xl bg-slate-900/95 border border-emerald-500/40 p-8 max-w-md mx-auto text-center mb-6">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 font-mono-num text-xl font-extrabold">
              {mpPickedCount ?? 1}/{mpTotalHumans ?? 1}
            </div>
            <div className="text-base font-bold text-white mb-1">
              Ready on the Starting Grid
            </div>
            <div className="text-xs text-slate-400">
              Race starts automatically once all players pick{secondsLeft !== null ? ` or in ${secondsLeft}s` : ''}.
            </div>
          </div>
        ) : pendingReplaceCard ? (
          <div className="rounded-2xl bg-slate-900 border border-slate-700 p-6 max-w-xl mx-auto">
            <h3 className="font-display text-2xl font-bold text-white mb-1">
              Active Slots Full — Replace Which Slot?
            </h3>
            <p className="text-sm text-slate-400 mb-4">
              Equipping <span className="text-white font-semibold">{CARDS[pendingReplaceCard].name}</span>. Choose an existing active card to replace:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              {ownedActives.map((owned, idx) => {
                const def = CARDS[owned.id];
                return (
                  <button
                    key={owned.id}
                    type="button"
                    onClick={() => onPickCard(pendingReplaceCard, idx)}
                    className="overflow-hidden flex flex-col items-start rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-left transition-colors cursor-pointer"
                  >
                    <div className="relative w-full aspect-[4/3] overflow-hidden bg-slate-900">
                      <CardArtwork cardId={owned.id} className="w-full h-full" />
                    </div>
                    <div className="p-3 w-full">
                      <div className="text-[11px] font-mono-num text-slate-400">Slot {idx + 1}</div>
                      <div className="font-semibold text-sm text-white truncate">{def.name}</div>
                      <div className="text-xs text-slate-400">Level {owned.level}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setPendingReplaceCard(null)}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Back to Card Choices
            </button>
          </div>
        ) : (
          /* 3 Draft Cards */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {choices.map((card, index) => {
              const ownedActive = ownedActives.find((c) => c.id === card.id);
              const ownedPassiveLvl = passiveLevels[card.id] ?? 0;
              const currentLevel = ownedActive ? ownedActive.level : ownedPassiveLvl;
              const isUpgrade = currentLevel > 0;

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelect(card)}
                  className="group relative overflow-hidden flex flex-col justify-between text-left rounded-2xl bg-slate-900/95 border border-slate-700/80 hover:border-emerald-400 hover:-translate-y-1 transition-all duration-150 cursor-pointer"
                >
                  <div>
                    {/* 4:3 Card Artwork */}
                    <div className="relative w-full aspect-[4/3] overflow-hidden bg-slate-950">
                      <CardArtwork
                        cardId={card.id}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-200"
                        iconClassName="w-12 h-12"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/15 to-transparent" />
                      <div className="absolute top-3 left-3 flex items-center justify-center w-8 h-8 rounded-lg bg-[#0b1017]/80 border border-slate-700/80" style={{ color: card.accentHex }}>
                        <CardIcon cardId={card.id} className="w-4 h-4" />
                      </div>
                      <span className="absolute top-3 right-3 font-mono-num text-xs font-semibold text-slate-200 bg-[#0b1017]/80 px-2 py-1 rounded-md border border-slate-700/70">
                        Key {index + 1}
                      </span>
                    </div>

                    <div className="px-5 pt-2">
                      <div className="text-xs text-slate-400 mb-0.5">
                        {card.shortTag}
                        {card.cooldown > 0 ? ` · ${card.cooldown.toFixed(1)}s CD` : ''}
                      </div>

                      <h3 className="font-display text-2xl font-bold text-white group-hover:text-emerald-300 transition-colors">
                        {card.name}
                      </h3>

                      {isUpgrade && (
                        <div className="mt-0.5 text-xs font-semibold text-amber-400">
                          Upgrade: Lv.{currentLevel} → Lv.{currentLevel + 1}
                        </div>
                      )}

                      <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                        {isUpgrade ? card.upgradeNote : card.description}
                      </p>
                    </div>
                  </div>

                  <div className="mx-5 mt-4 mb-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-semibold">
                    <span style={{ color: card.accentHex }}>
                      {isUpgrade ? 'Upgrade Card' : card.kind === 'ACTIVE' ? 'Equip Active Card' : 'Add Passive Upgrade'}
                    </span>
                    <span className="text-slate-400 group-hover:text-white transition-colors">
                      Select →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Current Deck Summary */}
        {(ownedActives.length > 0 || passiveEntries.length > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400 pt-2 border-t border-slate-800/80">
            <span className="text-slate-500 font-medium">Current Deck:</span>
            {ownedActives.map((c, idx) => (
              <span key={c.id} className="inline-flex items-center gap-1.5 text-slate-200">
                <span style={{ color: CARDS[c.id].accentHex }}>
                  <CardIcon cardId={c.id} className="w-3.5 h-3.5" />
                </span>
                <span>
                  [{idx + 1}] {CARDS[c.id].name} Lv.{c.level}
                </span>
              </span>
            ))}
            {passiveEntries.map(([id, lvl]) => (
              <span key={id} className="inline-flex items-center gap-1.5 text-slate-300">
                <span style={{ color: CARDS[id].accentHex }}>
                  <CardIcon cardId={id} className="w-3.5 h-3.5" />
                </span>
                <span>
                  {CARDS[id].name} Lv.{lvl}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
