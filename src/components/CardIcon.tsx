import type { CardId } from '../game/types';

interface CardIconProps {
  cardId: CardId;
  className?: string;
}

export function CardIcon({ cardId, className = 'w-6 h-6' }: CardIconProps) {
  switch (cardId) {
    case 'fireball':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 2C12 2 18 7.2 18 12.8C18 16.4 15.3 19.5 12 20C8.7 19.5 6 16.4 6 12.8C6 10.1 7.6 7.5 9.2 5.8C9.1 7.7 10.3 9 11.4 9.2C10.9 6.6 12 2 12 2Z"
            fill="currentColor"
            fillOpacity="0.9"
          />
          <circle cx="12" cy="14" r="2.6" fill="#FEF08A" />
        </svg>
      );
    case 'boost':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'frost':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17M9 4.5L12 7L15 4.5M9 19.5L12 17L15 19.5M4.5 10.5L7.5 12L4.5 13.5M19.5 10.5L16.5 12L19.5 13.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 2.5L4.5 5.8V11.8C4.5 16.7 7.7 20.9 12 22C16.3 20.9 19.5 16.7 19.5 11.8V5.8L12 2.5Z"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M9 12L11.2 14.2L15.5 9.8"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'emp':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" fill="currentColor" />
          <circle cx="12" cy="12" r="6.8" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 2.5" />
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.65" />
        </svg>
      );
    case 'oil':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3C12 3 6.5 10.2 6.5 14.2C6.5 17.4 8.9 20 12 20C15.1 20 17.5 17.4 17.5 14.2C17.5 10.2 12 3 12 3Z"
            fill="currentColor"
          />
          <path
            d="M10 14.5C10 15.9 10.9 17 12 17"
            stroke="#0F172A"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'magnet':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 4V12C6 15.3 8.7 18 12 18C15.3 18 18 15.3 18 12V4"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path d="M4.5 7.5H7.5M16.5 7.5H19.5" stroke="#0F172A" strokeWidth="2" />
        </svg>
      );
    case 'grip':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="3" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
          <path d="M12 3.5V9M12 15V20.5M3.5 12H9M15 12H20.5" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'turbo':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
          <path
            d="M12 12L17 7M12 12L7 8M12 12L17 17M12 12L7 16"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'cooldown':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 12A8 8 0 1 1 17.6 6.3"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M20 4V8.5H15.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 8.5V12.5L14.8 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'plasma':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 9L14 9L19 6M4 15L14 15L19 18"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="6" r="2" fill="currentColor" />
          <circle cx="19" cy="18" r="2" fill="currentColor" />
        </svg>
      );
    case 'mines':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <path
            d="M12 3V6M12 18V21M3 12H6M18 12H21M5.6 5.6L7.8 7.8M16.2 16.2L18.4 18.4M18.4 5.6L16.2 7.8M7.8 16.2L5.6 18.4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'warp':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 6L11 12L5 18M12 6L18 12L12 18"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M19 5V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.6" />
        </svg>
      );
    case 'overdrive':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 16.5A8.5 8.5 0 1 1 19.5 16.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M12 13L17 8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="13" r="2" fill="currentColor" />
        </svg>
      );
    case 'aerobrake':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 8H15C17.5 8 19 6.5 19 5M3 12H19M3 16H14C16.5 16 18 17.5 18 19"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'bounty':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L14.5 8.5L20.5 9.2L16 13.4L17.2 19.5L12 16.5L6.8 19.5L8 13.4L3.5 9.2L9.5 8.5L12 3Z"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
