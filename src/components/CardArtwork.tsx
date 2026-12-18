import { useState } from 'react';
import { CARDS } from '../game/cards';
import type { CardId } from '../game/types';
import { CardIcon } from './CardIcon';

interface CardArtworkProps {
  cardId: CardId;
  className?: string;
  iconClassName?: string;
}

export function CardArtwork({
  cardId,
  className = 'w-full h-full',
  iconClassName = 'w-8 h-8',
}: CardArtworkProps) {
  const [failed, setFailed] = useState(false);
  const card = CARDS[cardId];

  if (failed || !card.imageUrl) {
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center bg-slate-950 ${className}`}
        style={{
          color: card.accentHex,
          backgroundImage: `radial-gradient(circle at 50% 45%, ${card.accentHex}38 0%, #0f172a 55%, #020617 100%)`,
        }}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `repeating-linear-gradient(-35deg, ${card.accentHex}33 0px, ${card.accentHex}33 2px, transparent 2px, transparent 14px)`,
          }}
        />
        <div
          className="relative flex items-center justify-center rounded-full p-2.5 border border-white/10 bg-slate-950/55 shadow-lg"
          style={{ boxShadow: `0 0 24px ${card.accentHex}40` }}
        >
          <CardIcon cardId={cardId} className={iconClassName} />
        </div>
      </div>
    );
  }

  return (
    <img
      src={card.imageUrl}
      alt={card.name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
