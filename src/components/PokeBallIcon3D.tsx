import React from 'react';
import type { BallType } from '../types/game';

interface PokeBallIcon3DProps {
  ballType: BallType;
  size?: number;
  className?: string;
}

/**
 * Glossy 3D-shaded spherical Poké Ball emblem (Poké, Great, Ultra, Master, Premier)
 * for ball selectors, inventory, and HUD indicators.
 */
export const PokeBallIcon3D: React.FC<PokeBallIcon3DProps> = ({
  ballType,
  size = 24,
  className = '',
}) => {
  const topColors: Record<BallType, [string, string]> = {
    pokeball: ['#ff5555', '#b91c1c'],
    greatball: ['#3b82f6', '#1d4ed8'],
    ultraball: ['#334155', '#09090b'],
    masterball: ['#a855f7', '#581c87'],
    premierball: ['#ffffff', '#cbd5e1'],
  };
  const [cLight, cDark] = topColors[ballType];
  const uid = `pb_${ballType}_${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={`shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}_top`} cx="35%" cy="25%" r="72%">
          <stop offset="0%" stopColor={cLight} />
          <stop offset="100%" stopColor={cDark} />
        </radialGradient>
        <radialGradient id={`${uid}_bot`} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </radialGradient>
        <clipPath id={`${uid}_clip`}>
          <circle cx="20" cy="20" r="17" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${uid}_clip)`}>
        {/* Top dome */}
        <rect x="0" y="0" width="40" height="20" fill={`url(#${uid}_top)`} />
        {/* Bottom dome */}
        <rect x="0" y="20" width="40" height="20" fill={`url(#${uid}_bot)`} />

        {/* Great Ball crimson side fins */}
        {ballType === 'greatball' && (
          <>
            <path d="M4 9 L14 14 L12 18 L2 14 Z" fill="#ef4444" />
            <path d="M36 9 L26 14 L28 18 L38 14 Z" fill="#ef4444" />
          </>
        )}

        {/* Ultra Ball golden H band */}
        {ballType === 'ultraball' && (
          <>
            <path d="M10 3 L14 3 L14 18 L10 18 Z" fill="#facc15" />
            <path d="M26 3 L30 3 L30 18 L26 18 Z" fill="#facc15" />
            <rect x="10" y="7" width="20" height="4" fill="#facc15" />
          </>
        )}

        {/* Master Ball magenta bumps + white M */}
        {ballType === 'masterball' && (
          <>
            <circle cx="9.5" cy="11" r="4.5" fill="#ec4899" />
            <circle cx="30.5" cy="11" r="4.5" fill="#ec4899" />
            <path
              d="M15.5 14.5 L15.5 7.5 L20 12 L24.5 7.5 L24.5 14.5"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Equatorial band */}
        <rect
          x="0"
          y="17.5"
          width="40"
          height="5"
          fill={ballType === 'premierball' ? '#ef4444' : '#0f172a'}
        />

        {/* Specular 3D gloss highlight */}
        <ellipse cx="14" cy="11" rx="6" ry="3.2" fill="#ffffff" fillOpacity="0.34" transform="rotate(-24 14 11)" />
      </g>

      {/* Outer metallic rim */}
      <circle cx="20" cy="20" r="17" fill="none" stroke="#0f172a" strokeWidth="1.8" />

      {/* Center 3D release button */}
      <circle
        cx="20"
        cy="20"
        r="5.6"
        fill={ballType === 'premierball' ? '#ef4444' : '#0f172a'}
      />
      <circle cx="20" cy="20" r="3.6" fill="#f8fafc" />
      <circle cx="20" cy="20" r="1.9" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="0.6" />
    </svg>
  );
};
