import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Menu,
  Pencil,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { getMove } from '../data/moves';
import { TYPE_COLORS } from '../data/typeChart';
import { BIOME_LABELS, calculateCp } from '../utils/gameMath';
import { soundFx } from '../utils/soundFx';
import { PokemonPortrait } from './PokemonPortrait';
import { ThreePokemonStage } from './ThreePokemonStage';
import type { AppLanguage, BagItems, OwnedPokemon, PokemonType } from '../types/game';

interface PokemonGoDetailViewProps {
  pokemon: OwnedPokemon;
  candies: Record<string, number>;
  stardust: number;
  bag: BagItems;
  isBuddy: boolean;
  canTransfer: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  evolvingBanner: string | null;
  onPrev: () => void;
  onNext: () => void;
  onPowerUp: (pkmId: string) => void;
  onEvolve: (pkmId: string, targetSpeciesId: number, candyCost: number) => void;
  onHeal: (pkmId: string, potionType: 'potion' | 'superPotion' | 'hyperPotion' | 'revive') => void;
  onToggleFavorite: (pkmId: string) => void;
  onSetBuddy: (pkmId: string) => void;
  onRename?: (pkmId: string, nickname: string) => void;
  onTransfer: (pkmId: string) => void;
  onClose: () => void;
  lang: AppLanguage;
}

// Authentic Pokémon GO elemental sky gradients matching each of the 18 primary types
const TYPE_SKY_GRADIENTS: Record<PokemonType, string> = {
  Fire: 'linear-gradient(180deg, #b91c1c 0%, #ea580c 42%, #fb923c 82%, #fed7aa 100%)',
  Water: 'linear-gradient(180deg, #0369a1 0%, #0ea5e9 46%, #38bdf8 82%, #bae6fd 100%)',
  Grass: 'linear-gradient(180deg, #15803d 0%, #22c55e 48%, #4ade80 84%, #bbf7d0 100%)',
  Electric: 'linear-gradient(180deg, #b45309 0%, #eab308 46%, #facc15 82%, #fef08a 100%)',
  Psychic: 'linear-gradient(180deg, #6b21a8 0%, #a855f7 45%, #e879f9 84%, #f5d0fe 100%)',
  Ice: 'linear-gradient(180deg, #0284c7 0%, #22d3ee 48%, #67e8f9 84%, #cffafe 100%)',
  Dragon: 'linear-gradient(180deg, #312e81 0%, #4f46e5 46%, #38bdf8 85%, #c7d2fe 100%)',
  Dark: 'linear-gradient(180deg, #0f172a 0%, #1e293b 48%, #334155 84%, #64748b 100%)',
  Fairy: 'linear-gradient(180deg, #be185d 0%, #ec4899 45%, #f472b6 82%, #fbcfe8 100%)',
  Ghost: 'linear-gradient(180deg, #1e1b4b 0%, #4c1d95 48%, #7c3aed 84%, #c4b5fd 100%)',
  Fighting: 'linear-gradient(180deg, #7f1d1d 0%, #c2410c 46%, #ea580c 84%, #fed7aa 100%)',
  Poison: 'linear-gradient(180deg, #581c87 0%, #7e22ce 46%, #a855f7 84%, #e9d5ff 100%)',
  Ground: 'linear-gradient(180deg, #92400e 0%, #d97706 48%, #f59e0b 84%, #fde68a 100%)',
  Rock: 'linear-gradient(180deg, #57534e 0%, #a16207 48%, #ca8a04 84%, #fef08a 100%)',
  Flying: 'linear-gradient(180deg, #0284c7 0%, #38bdf8 46%, #7dd3fc 84%, #e0f2fe 100%)',
  Bug: 'linear-gradient(180deg, #3f6212 0%, #65a30d 48%, #84cc16 84%, #d9f99d 100%)',
  Steel: 'linear-gradient(180deg, #334155 0%, #64748b 48%, #94a3b8 84%, #e2e8f0 100%)',
  Normal: 'linear-gradient(180deg, #0f766e 0%, #2dd4bf 46%, #5eead4 84%, #ccfbf1 100%)',
};

// Genderless Kanto + Johto + Hoenn + Sinnoh + Unova + Alola + Event species
const GENDERLESS_IDS = new Set([
  81, 82, 100, 101, 120, 121, 132, 137, 144, 145, 146, 150, 151,
  201, 233, 243, 244, 245, 249, 250, 251,
  292, 337, 338, 343, 344, 374, 375, 376, 377, 378, 379, 382, 383, 384, 385, 386,
  436, 437, 462, 474, 479, 480, 481, 482, 483, 484, 486, 487, 489, 490, 491, 492, 493,
  494, 599, 600, 601, 615, 622, 623, 638, 639, 640, 643, 644, 646, 647, 648, 649,
  772, 773, 774, 781, 785, 786, 787, 788, 789, 790, 791, 792, 793, 794, 795, 796,
  797, 798, 799, 800, 801, 802, 803, 804, 805, 806, 807, 808, 809,
  1500,
]);

// Crisp circular elemental type emblem (1-to-1 Pokémon GO style)
const TypeCircleIcon: React.FC<{ type: PokemonType; size?: number }> = ({ type, size = 28 }) => {
  const color = TYPE_COLORS[type].hex;
  return (
    <span
      style={{ width: size, height: size, backgroundColor: color }}
      className="inline-flex items-center justify-center rounded-full text-white shadow-sm shrink-0"
      aria-label={type}
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="currentColor">
        {type === 'Fire' ? (
          <path d="M12 2C12 2 7 7.2 7 12.2a5 5 0 0 0 10 0c0-2-.8-3.8-1.9-5.1-.1 1.6-1 2.7-2.1 2.9 0-2.6-.9-5.5-1-8Z" />
        ) : type === 'Water' ? (
          <path d="M12 2.5C12 2.5 6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11.5-6-11.5Z" />
        ) : type === 'Grass' ? (
          <path d="M19 4C12 4 6 8.5 5 16.5c-.1.9.7 1.6 1.6 1.5C14.5 17 19 11 19 4Zm-9.8 11.2c1.6-2.2 4-4.2 6.6-5.7-2.3 1.9-4.2 4.1-5.5 6.4l-1.1-.7Z" />
        ) : type === 'Electric' ? (
          <path d="M13.5 2 5 13.5h6l-1.5 8.5L19 10.5h-6L13.5 2Z" />
        ) : type === 'Psychic' ? (
          <path d="M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
        ) : type === 'Dark' ? (
          <path d="M15.5 4.2A7.8 7.8 0 1 0 19.8 16 6.2 6.2 0 0 1 15.5 4.2Z" />
        ) : type === 'Steel' ? (
          <path d="M12 3 4.2 7.5v9L12 21l7.8-4.5v-9L12 3Zm0 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z" />
        ) : type === 'Fairy' ? (
          <path d="m12 2 2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2Z" />
        ) : type === 'Ice' ? (
          <path d="M11 2h2v20h-2V2ZM3.3 7.5l1-1.7 17.4 10-1 1.7-17.4-10Zm17.4-1.7 1 1.7-17.4 10-1-1.7 17.4-10Z" />
        ) : type === 'Dragon' ? (
          <path d="M18 4c-3.5 0-6.2 1.8-7.5 4.2L6 6l1.5 4.8C5.5 13 5 16.5 7 19c2.5 2 6.8 2 9.5-.5 2-2 2.5-5 1.5-7.5-.7 2-2.2 3.2-4 3.2-1.5 0-2.6-1-2.6-2.4 0-1.6 1.5-2.8 3.6-2.8H19L18 4Z" />
        ) : type === 'Flying' ? (
          <path d="M21 6c-4.5.3-8.5 2-11.5 5.2L4 9l3.5 5.2L4 19c4.8-.6 9.5-2.8 13-6.5 1.7-1.8 3.1-4 4-6.5Z" />
        ) : type === 'Ghost' ? (
          <path d="M12 3a7 7 0 0 0-7 7v9l2.5-2 2.2 2 2.3-2 2.3 2 2.2-2L19 19v-9a7 7 0 0 0-7-7Zm-2.5 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
        ) : type === 'Rock' ? (
          <path d="M12 3 4 9l2.5 11h11L20 9l-8-6Z" />
        ) : type === 'Ground' ? (
          <path d="M2 18h20l-5-10-4 6-3-4-8 8Z" />
        ) : type === 'Poison' ? (
          <path d="M12 3a6 6 0 0 0-6 6c0 2.6 1.6 4.8 4 5.6V19a2 2 0 1 0 4 0v-4.4c2.4-.8 4-3 4-5.6a6 6 0 0 0-6-6Z" />
        ) : type === 'Fighting' ? (
          <path d="M7 11V7a2 2 0 0 1 4 0v2h1V6a2 2 0 0 1 4 0v3h1V8a2 2 0 0 1 4 0v7a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6v-4h1Z" />
        ) : type === 'Bug' ? (
          <path d="M12 5a4 4 0 0 0-4 4v5a4 4 0 0 0 8 0V9a4 4 0 0 0-4-4Zm-7 5h2v2H5v-2Zm12 0h2v2h-2v-2Zm-11 4h2v2H6v-2Zm10 0h2v2h-2v-2Z" />
        ) : (
          <circle cx="12" cy="12" r="6" />
        )}
      </svg>
    </span>
  );
};

// Iconic Pokémon GO 2-tone Species Candy Orb SVG
const SpeciesCandyOrb: React.FC<{ primary: string; secondary: string; size?: number }> = ({
  primary,
  secondary,
  size = 22,
}) => (
  <svg viewBox="0 0 28 28" width={size} height={size} className="shrink-0 drop-shadow-sm">
    <circle cx="14" cy="14" r="12" fill={primary} stroke="#ffffff" strokeWidth="1.5" />
    <path d="M4.5 18 Q14 9 23.5 14 Q21 24 14 25.5 Q7 25 4.5 18 Z" fill={secondary} opacity="0.88" />
    <ellipse cx="10" cy="9" rx="3.4" ry="2" fill="#ffffff" opacity="0.6" transform="rotate(-24 10 9)" />
  </svg>
);

// Iconic Pokémon GO Stardust Crystal Icon SVG
const StardustIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className="shrink-0">
    <path
      d="M12 2 L14.8 9.2 L22 12 L14.8 14.8 L12 22 L9.2 14.8 L2 12 L9.2 9.2 Z"
      fill="url(#stardustGrad)"
    />
    <defs>
      <linearGradient id="stardustGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#c084fc" />
        <stop offset="55%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#2dd4bf" />
      </linearGradient>
    </defs>
  </svg>
);

// Authentic Pokémon GO 3-Segment IV Bar (orange normally, crimson-pink when 15/15!)
const AppraisalStatBar: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const isMax = value >= 15;
  const pct = Math.max(0, Math.min(100, (value / 15) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs font-extrabold text-[#37595d]">
        <span>{label}</span>
        <span className={`font-mono-num ${isMax ? 'text-rose-500' : 'text-amber-600'}`}>
          {value} / 15
        </span>
      </div>
      <div className="relative h-3 rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isMax ? 'bg-gradient-to-r from-rose-500 to-pink-500' : 'bg-gradient-to-r from-amber-400 to-orange-500'
          }`}
          style={{ width: `${pct}%` }}
        />
        {/* Iconic Pokémon GO 3-segment divider ticks at 33.3% & 66.6% */}
        <div className="absolute inset-y-0 left-1/3 w-[2.5px] bg-white" />
        <div className="absolute inset-y-0 left-2/3 w-[2.5px] bg-white" />
      </div>
    </div>
  );
};

export const PokemonGoDetailView: React.FC<PokemonGoDetailViewProps> = ({
  pokemon,
  candies,
  stardust,
  bag,
  isBuddy,
  canTransfer,
  hasPrev,
  hasNext,
  evolvingBanner,
  onPrev,
  onNext,
  onPowerUp,
  onEvolve,
  onHeal,
  onToggleFavorite,
  onSetBuddy,
  onRename,
  onTransfer,
  onClose,
  lang,
}) => {
  const [showAppraisal, setShowAppraisal] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(pokemon.nickname ?? '');

  useEffect(() => {
    setEditingName(false);
    setDraftName(pokemon.nickname ?? '');
    setShowAppraisal(false);
    setShowActionMenu(false);
  }, [pokemon.id, pokemon.nickname]);

  const species = getSpecies(pokemon.speciesId);
  const candySpecies = getSpecies(species.candyFamilyId);
  const fastMove = getMove(pokemon.fastMoveId);
  const chargedMove = getMove(pokemon.chargedMoveId);
  const primaryType = species.types[0];

  const familyCandies = candies[String(species.candyFamilyId)] ?? 0;
  const powerUpDust = 200 + pokemon.level * 50;
  const powerUpCandy = 2;
  const canPowerUp = pokemon.level < 40 && stardust >= powerUpDust && familyCandies >= powerUpCandy;
  const nextCpPreview =
    pokemon.level < 40
      ? calculateCp(species, pokemon.level + 1, pokemon.ivAtk, pokemon.ivDef, pokemon.ivSta)
      : pokemon.cp;
  const cpGainDelta = Math.max(0, nextCpPreview - pokemon.cp);

  // Authentic Pokémon GO CP Arc calculation (level 1..40 mapped along a 180° semicircle)
  const arcPct = Math.max(0.04, Math.min(1, pokemon.level / 40));
  const arcRadius = 118;
  const arcCx = 140;
  const arcCy = 144;
  const arcLength = Math.PI * arcRadius;
  const arcAngle = Math.PI * (1 - arcPct);
  const dotX = arcCx + arcRadius * Math.cos(arcAngle);
  const dotY = arcCy - arcRadius * Math.sin(arcAngle);

  // Authentic Pokémon GO IV Star Appraisal calculation (0★ / 1★ / 2★ / 3★ / 4★ Perfect!)
  const ivSum = pokemon.ivAtk + pokemon.ivDef + pokemon.ivSta;
  const ivPct = Math.round((ivSum / 45) * 100);
  const ivStars = ivSum === 45 ? 4 : ivSum >= 37 ? 3 : ivSum >= 30 ? 2 : ivSum >= 23 ? 1 : 0;

  // Deterministic weight/height variation & gender based on pokemon.id
  const { weightKg, heightM, weightTag, heightTag, gender } = useMemo(() => {
    let h = 0;
    for (let i = 0; i < pokemon.id.length; i++) {
      h = (h * 31 + pokemon.id.charCodeAt(i)) % 10000;
    }
    const wMult = 0.78 + ((h % 45) / 100);
    const hMult = 0.84 + (((Math.floor(h / 47)) % 34) / 100);
    const wVal = Number((species.weightKg * wMult).toFixed(2));
    const hVal = Number((species.heightM * hMult).toFixed(2));
    const wTag = wMult >= 1.15 ? 'XL' : wMult <= 0.84 ? 'XS' : null;
    const hTag = hMult >= 1.12 ? 'XL' : hMult <= 0.88 ? 'XS' : null;
    const g: 'M' | 'F' | null = GENDERLESS_IDS.has(species.id) ? null : h % 2 === 0 ? 'M' : 'F';
    return { weightKg: wVal, heightM: hVal, weightTag: wTag, heightTag: hTag, gender: g };
  }, [pokemon.id, species.heightM, species.id, species.weightKg]);

  // Iconic Pokémon GO Charged Move energy bar segments (1, 2, or 3 blue bars)
  const chargedEnergyCost = Math.abs(chargedMove.energyDelta);
  const chargeSegments = chargedEnergyCost <= 40 ? 3 : chargedEnergyCost <= 60 ? 2 : 1;

  const caughtDateStr = useMemo(() => {
    try {
      return new Date(pokemon.caughtAt).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  }, [lang, pokemon.caughtAt]);

  const hpPct = Math.max(0, Math.min(100, (pokemon.hp / Math.max(1, pokemon.maxHp)) * 100));
  const displayName = pokemon.nickname?.trim() || species.name;

  const commitRename = () => {
    setEditingName(false);
    if (onRename) {
      onRename(pokemon.id, draftName.trim().slice(0, 24));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#eef7f6]">
      {/* Full Scrollable Real Pokémon GO Summary Sheet */}
      <div
        className="flex-1 overflow-y-auto overscroll-contain relative"
        style={{
          background:
            species.id === 1500
              ? 'linear-gradient(180deg, #1e1b4b 0%, #4c1d95 38%, #64748b 78%, #cbd5e1 100%)'
              : TYPE_SKY_GRADIENTS[primaryType],
        }}
      >
        {/* Subtle Elemental Atmospheric Background Motif (matching real Pokémon GO type skies!) */}
        <div className="pointer-events-none fixed inset-x-0 top-0 h-[460px] overflow-hidden opacity-30">
          <svg viewBox="0 0 400 320" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
            <circle cx="200" cy="195" r="150" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="6 10" />
            <circle cx="200" cy="195" r="195" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.55" />
            <circle cx="72" cy="76" r="36" fill="#ffffff" opacity="0.16" />
            <circle cx="332" cy="64" r="24" fill="#ffffff" opacity="0.18" />
            <circle cx="348" cy="175" r="42" fill="#ffffff" opacity="0.12" />
            <circle cx="52" cy="190" r="28" fill="#ffffff" opacity="0.12" />
          </svg>
        </div>

        {/* TOP BAR OVER SKY: Buddy Indicator + Iconic Centered CP + Iconic Favorite Star */}
        <div className="relative z-20 pt-safe px-4 pt-3 flex items-start justify-between max-w-xl mx-auto">
          {/* Left slot: Buddy badge / back arrow */}
          <div className="w-11 flex items-center justify-start">
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'he' ? 'חזרה' : 'Back'}
              className="w-11 h-11 rounded-full bg-black/15 hover:bg-black/25 text-white flex items-center justify-center active:scale-90 transition-transform"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          </div>

          {/* Center: Iconic Real Pokémon GO "CP 1234" Typography */}
          <div className="flex flex-col items-center pt-0.5" dir="ltr">
            <div className="flex items-baseline gap-1 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.28)]">
              <span className="text-sm font-extrabold tracking-wide opacity-90">CP</span>
              <span className="font-mono-num text-[34px] leading-none font-black tracking-tight tabular-nums">
                {pokemon.cp}
              </span>
            </div>
            {isBuddy && (
              <span className="mt-1 text-[11px] font-bold text-white/95 flex items-center gap-1 drop-shadow">
                <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-200" />
                <span>{lang === 'he' ? 'חבר הליכה' : 'Buddy'}</span>
              </span>
            )}
          </div>

          {/* Right slot: Iconic Pokémon GO Yellow Favorite Star */}
          <button
            type="button"
            onClick={() => onToggleFavorite(pokemon.id)}
            aria-label={lang === 'he' ? 'מועדף' : 'Favorite'}
            className="w-11 h-11 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center active:scale-90 transition-transform"
          >
            <Star
              className={`w-6 h-6 drop-shadow ${
                pokemon.isFavorite ? 'text-amber-300 fill-amber-300' : 'text-white/90'
              }`}
            />
          </button>
        </div>

        {/* HERO 3D STAGE + ICONIC WHITE SEMICIRCLE CP LEVEL ARC */}
        <div className="relative max-w-xl mx-auto h-[252px] sm:h-[272px] -mt-3 flex items-end justify-center">
          {/* Semicircle CP Level Progress Arc (SVG behind the 3D Pokémon!) */}
          <svg
            viewBox="0 0 280 156"
            className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 w-[290px] sm:w-[320px] h-auto z-0"
            aria-hidden="true"
          >
            {/* Track Arc */}
            <path
              d="M 22 144 A 118 118 0 0 1 258 144"
              fill="none"
              stroke="rgba(255,255,255,0.34)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Filled Level Progress Arc */}
            <path
              d="M 22 144 A 118 118 0 0 1 258 144"
              fill="none"
              stroke="#ffffff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${arcLength * arcPct} ${arcLength}`}
            />
            {/* Glowing Level Endpoint Dot */}
            <circle cx={dotX} cy={dotY} r="9" fill="#ffffff" opacity="0.32" />
            <circle cx={dotX} cy={dotY} r="5.2" fill="#ffffff" />
          </svg>

          {/* Shiny 3-star sparkle emblem floating beside the Pokémon */}
          {pokemon.isShiny && (
            <div
              className="pointer-events-none absolute top-10 left-8 z-20 flex items-center gap-1 text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.4)]"
              title="Shiny Pokémon"
            >
              <Sparkles className="w-6 h-6 text-amber-200 fill-amber-200/40" />
            </div>
          )}

          {/* Left / Right Swipe-Next Chevrons (browse collection seamlessly like Pokémon GO!) */}
          {hasPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label={lang === 'he' ? 'פוקימון קודם' : 'Previous Pokémon'}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/15 hover:bg-black/25 text-white flex items-center justify-center active:scale-90 transition-transform"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label={lang === 'he' ? 'פוקימון הבא' : 'Next Pokémon'}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/15 hover:bg-black/25 text-white flex items-center justify-center active:scale-90 transition-transform"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Interactive 360° 3D Pokémon standing seamlessly over the sky */}
          <div className="relative z-10 w-full h-full translate-y-4">
            <ThreePokemonStage
              mode="inspect"
              speciesId={pokemon.speciesId}
              isShiny={pokemon.isShiny}
              hidePedestal={true}
              onTapPokemon={() => soundFx.playPokemonCry(pokemon.speciesId)}
            />
          </div>

          {evolvingBanner && (
            <div className="absolute top-6 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-white text-teal-800 font-extrabold text-sm shadow-2xl border-2 border-emerald-400 whitespace-nowrap">
              {evolvingBanner}
            </div>
          )}
        </div>

        {/* ICONIC POKÉMON GO FLOATING CRISP WHITE SUMMARY CARD */}
        <div className="relative z-10 max-w-xl mx-auto px-2.5 pb-28">
          <div className="bg-white text-[#416468] rounded-[28px] shadow-[0_-6px_30px_rgba(15,23,42,0.16)] px-5 pt-7 pb-6 space-y-5">
            {/* 1. Name + Rename Pencil + Gender + Mint HP Bar */}
            <div className="text-center space-y-2">
              {editingName ? (
                <div className="flex items-center justify-center gap-2 max-w-xs mx-auto">
                  <input
                    type="text"
                    maxLength={24}
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setEditingName(false);
                    }}
                    placeholder={species.name}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-100 border border-teal-400 text-center text-base font-bold text-[#2f4f53] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitRename}
                    className="w-10 h-10 rounded-xl bg-teal-500 text-white flex items-center justify-center shrink-0"
                    aria-label={lang === 'he' ? 'שמור שם' : 'Save name'}
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-1.5 flex-wrap" dir="ltr">
                  <h2 className="font-display text-[26px] leading-tight font-extrabold text-[#365a5e] tracking-tight">
                    {displayName}
                  </h2>
                  {species.id === 1500 && (
                    <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-slate-700 to-purple-700 text-[10px] font-black uppercase tracking-wider text-cyan-200 shadow-sm">
                      ARMORED
                    </span>
                  )}
                  {gender && (
                    <span
                      className={`text-lg font-black ${
                        gender === 'M' ? 'text-sky-500' : 'text-rose-400'
                      }`}
                    >
                      {gender === 'M' ? '♂' : '♀'}
                    </span>
                  )}
                  {onRename && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(pokemon.nickname ?? species.name);
                        setEditingName(true);
                      }}
                      aria-label={lang === 'he' ? 'ערוך שם' : 'Edit nickname'}
                      className="w-8 h-8 rounded-full text-slate-400 hover:text-teal-600 hover:bg-teal-50 flex items-center justify-center transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {/* Iconic Mint-Green Pokémon GO HP Bar */}
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-48 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      hpPct > 50
                        ? 'bg-gradient-to-r from-[#5eead4] to-[#22c55e]'
                        : hpPct > 20
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="text-xs font-bold text-[#638488] font-mono-num tabular-nums" dir="ltr">
                  {pokemon.hp} / {pokemon.maxHp} HP
                </div>
              </div>

              {/* Inline Quick Heal / Revive when damaged */}
              {pokemon.hp < pokemon.maxHp && (
                <div className="pt-1 flex justify-center">
                  {pokemon.hp <= 0 ? (
                    <button
                      type="button"
                      disabled={bag.revive <= 0}
                      onClick={() => onHeal(pokemon.id, 'revive')}
                      className="h-9 px-4 rounded-full bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-xs shadow-sm"
                    >
                      {lang === 'he' ? `החייה (Revive · ${bag.revive})` : `Revive (${bag.revive})`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={bag.potion <= 0 && bag.superPotion <= 0 && bag.hyperPotion <= 0}
                      onClick={() =>
                        onHeal(
                          pokemon.id,
                          bag.potion > 0 ? 'potion' : bag.superPotion > 0 ? 'superPotion' : 'hyperPotion',
                        )
                      }
                      className="h-9 px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-white font-bold text-xs shadow-sm"
                    >
                      {lang === 'he'
                        ? `רפא HP (${bag.potion + bag.superPotion + bag.hyperPotion})`
                        : `Heal HP (${bag.potion + bag.superPotion + bag.hyperPotion})`}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 2. Iconic 3-Column Row: WEIGHT | TYPE(S) | HEIGHT */}
            <div className="grid grid-cols-3 items-center divide-x divide-[#e4efef] border-t border-b border-[#e4efef] py-3.5 text-center" dir="ltr">
              {/* Weight */}
              <div className="px-1">
                <div className="text-base font-extrabold text-[#365a5e] font-mono-num tabular-nums flex items-center justify-center gap-1">
                  <span>{weightKg}kg</span>
                  {weightTag && (
                    <span className="text-[10px] font-black text-sky-600">{weightTag}</span>
                  )}
                </div>
                <div className="text-[11px] font-semibold text-[#7a9a9e] mt-0.5">
                  {lang === 'he' ? 'משקל' : 'WEIGHT'}
                </div>
              </div>

              {/* Type Icon(s) & Names */}
              <div className="px-1 flex flex-col items-center">
                <div className="flex items-center justify-center gap-1.5">
                  {species.types.map((t) => (
                    <TypeCircleIcon key={t} type={t} size={26} />
                  ))}
                </div>
                <div className="text-[11px] font-semibold text-[#7a9a9e] mt-1 truncate max-w-full">
                  {species.types.map((t) => (lang === 'he' ? TYPE_COLORS[t].he : t)).join(' / ')}
                </div>
              </div>

              {/* Height */}
              <div className="px-1">
                <div className="text-base font-extrabold text-[#365a5e] font-mono-num tabular-nums flex items-center justify-center gap-1">
                  <span>{heightM}m</span>
                  {heightTag && (
                    <span className="text-[10px] font-black text-sky-600">{heightTag}</span>
                  )}
                </div>
                <div className="text-[11px] font-semibold text-[#7a9a9e] mt-0.5">
                  {lang === 'he' ? 'גובה' : 'HEIGHT'}
                </div>
              </div>
            </div>

            {/* 3. Iconic 2-Column Stardust & Species Candy Balance Strip */}
            <div className="grid grid-cols-2 items-center divide-x divide-[#e4efef] text-center py-1" dir="ltr">
              <div className="flex flex-col items-center px-2">
                <div className="flex items-center gap-1.5">
                  <StardustIcon size={18} />
                  <span className="text-lg font-extrabold text-[#365a5e] font-mono-num tabular-nums">
                    {stardust.toLocaleString()}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#7a9a9e] mt-0.5">
                  {lang === 'he' ? 'אבק כוכבים' : 'STARDUST'}
                </span>
              </div>

              <div className="flex flex-col items-center px-2">
                <div className="flex items-center gap-1.5">
                  <SpeciesCandyOrb
                    primary={candySpecies.primaryColor}
                    secondary={candySpecies.secondaryColor}
                    size={20}
                  />
                  <span className="text-lg font-extrabold text-[#365a5e] font-mono-num tabular-nums">
                    {familyCandies}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-[#7a9a9e] mt-0.5 truncate max-w-full">
                  {lang === 'he'
                    ? `ממתקי ${candySpecies.name}`
                    : `${candySpecies.name.toUpperCase()} CANDY`}
                </span>
              </div>
            </div>

            {/* 4. Iconic Pokémon GO POWER UP + EVOLVE Action Rows */}
            <div className="space-y-2.5 pt-1">
              {/* POWER UP ROW */}
              <div className="flex items-center justify-between gap-3 bg-[#f4fbfa] rounded-2xl p-2 border border-[#dff0ee]">
                <button
                  type="button"
                  disabled={!canPowerUp}
                  onClick={() => {
                    soundFx.playSpinStop();
                    onPowerUp(pokemon.id);
                  }}
                  className={`flex-1 h-12 rounded-full font-extrabold text-sm tracking-wide transition-transform active:scale-[0.97] px-4 flex items-center justify-center gap-1.5 ${
                    canPowerUp
                      ? 'bg-gradient-to-r from-[#a3e635] via-[#34d399] to-[#14b8a6] text-white shadow-[0_3px_12px_rgba(20,184,166,0.35)]'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <span>
                    {pokemon.level >= 40
                      ? lang === 'he' ? 'רמה מקסימלית' : 'MAX LEVEL'
                      : lang === 'he' ? 'חזק (POWER UP)' : 'POWER UP'}
                  </span>
                  {canPowerUp && cpGainDelta > 0 && (
                    <span className="text-xs font-mono-num opacity-95" dir="ltr">
                      (+{cpGainDelta})
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-3 px-2 shrink-0" dir="ltr">
                  <div className="flex items-center gap-1">
                    <StardustIcon size={16} />
                    <span
                      className={`text-sm font-extrabold font-mono-num tabular-nums ${
                        stardust >= powerUpDust ? 'text-[#365a5e]' : 'text-rose-500'
                      }`}
                    >
                      {powerUpDust}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <SpeciesCandyOrb
                      primary={candySpecies.primaryColor}
                      secondary={candySpecies.secondaryColor}
                      size={17}
                    />
                    <span
                      className={`text-sm font-extrabold font-mono-num tabular-nums ${
                        familyCandies >= powerUpCandy ? 'text-[#365a5e]' : 'text-rose-500'
                      }`}
                    >
                      {powerUpCandy}
                    </span>
                  </div>
                </div>
              </div>

              {/* EVOLVE ROW(S) */}
              {species.evolvesTo &&
                species.evolvesTo.map((evo) => {
                  const target = getSpecies(evo.speciesId);
                  const canEvolve = familyCandies >= evo.candyCost;
                  return (
                    <div
                      key={evo.speciesId}
                      className="flex items-center justify-between gap-3 bg-[#f4fbfa] rounded-2xl p-2 border border-[#dff0ee]"
                    >
                      <button
                        type="button"
                        disabled={!canEvolve}
                        onClick={() => onEvolve(pokemon.id, evo.speciesId, evo.candyCost)}
                        className={`flex-1 h-12 rounded-full font-extrabold text-sm tracking-wide transition-transform active:scale-[0.97] px-4 flex items-center justify-center gap-2 ${
                          canEvolve
                            ? 'bg-gradient-to-r from-[#84cc16] via-[#22c55e] to-[#0d9488] text-white shadow-[0_3px_12px_rgba(16,185,129,0.35)]'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <PokemonPortrait speciesId={target.id} size={26} isShiny={pokemon.isShiny} />
                        <span className="truncate">
                          {lang === 'he' ? `פתח ל-${target.name}` : `EVOLVE · ${target.name}`}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 px-2.5 shrink-0" dir="ltr">
                        <SpeciesCandyOrb
                          primary={candySpecies.primaryColor}
                          secondary={candySpecies.secondaryColor}
                          size={18}
                        />
                        <span
                          className={`text-sm font-extrabold font-mono-num tabular-nums ${
                            canEvolve ? 'text-[#365a5e]' : 'text-rose-500'
                          }`}
                        >
                          {evo.candyCost}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* 5. Iconic Pokémon GO Moveset Section (Type Circle + Move Name + Blue Charge Bars + Power) */}
            <div className="border-t border-[#e4efef] pt-4 space-y-3.5" dir="ltr">
              {/* Fast Attack */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TypeCircleIcon type={fastMove.type} size={30} />
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#365a5e] truncate">
                      {fastMove.name}
                    </div>
                    <div className="text-[11px] font-medium text-[#7a9a9e]">
                      {lang === 'he' ? 'מתקפה מהירה' : 'Fast Attack'} ·{' '}
                      {lang === 'he' ? TYPE_COLORS[fastMove.type].he : fastMove.type}
                    </div>
                  </div>
                </div>
                <div className="text-lg font-extrabold text-[#365a5e] font-mono-num tabular-nums shrink-0">
                  {fastMove.power}
                </div>
              </div>

              {/* Charged Attack + Iconic Blue Energy Bars */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <TypeCircleIcon type={chargedMove.type} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-[#365a5e] truncate">
                      {chargedMove.name}
                    </div>
                    {/* Iconic Sky-Blue Segmented Charge Bars */}
                    <div className="mt-1 flex items-center gap-1 max-w-[148px]">
                      {Array.from({ length: chargeSegments }).map((_, idx) => (
                        <span
                          key={idx}
                          className="flex-1 h-2 rounded-full bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9]"
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="text-lg font-extrabold text-[#365a5e] font-mono-num tabular-nums shrink-0">
                  {chargedMove.power}
                </div>
              </div>
            </div>

            {/* 6. 1-Tap Appraisal Summary Row (Opens full 3-Bar Pokémon GO Appraisal Overlay!) */}
            <button
              type="button"
              onClick={() => setShowAppraisal(true)}
              className="w-full border-t border-[#e4efef] pt-3.5 flex items-center justify-between gap-3 text-start hover:opacity-80 transition-opacity"
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs shadow-sm ${
                    ivStars === 4
                      ? 'bg-rose-500 text-white'
                      : ivStars >= 3
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {ivStars === 4 ? '4★' : `${ivStars}★`}
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#365a5e]">
                    {lang === 'he' ? 'הערכת פוקימון (Appraise IVs)' : 'Appraise Pokémon (IVs)'}
                  </div>
                  <div className="text-xs font-mono-num text-[#7a9a9e]" dir="ltr">
                    ATK {pokemon.ivAtk} · DEF {pokemon.ivDef} · HP {pokemon.ivSta} ({ivPct}%)
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-teal-600 shrink-0">
                {lang === 'he' ? 'צפה' : 'Inspect'}
              </span>
            </button>

            {/* 7. Authentic Pokémon GO Caught Date & Biome Footer */}
            <div className="border-t border-[#e4efef] pt-3.5 flex items-center justify-center gap-2 text-xs font-semibold text-[#7a9a9e]">
              <svg viewBox="0 0 24 24" width="16" height="16" className="shrink-0">
                <circle cx="12" cy="12" r="10" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
                <path d="M2 12 A10 10 0 0 1 22 12 Z" fill="#ef4444" />
                <line x1="2" y1="12" x2="22" y2="12" stroke="#475569" strokeWidth="2" />
                <circle cx="12" cy="12" r="3" fill="#ffffff" stroke="#475569" strokeWidth="1.8" />
              </svg>
              <span>
                {lang === 'he'
                  ? `נתפס בתאריך ${caughtDateStr} · ${BIOME_LABELS[pokemon.caughtBiome]?.he ?? pokemon.caughtBiome}`
                  : `Caught ${caughtDateStr} · ${BIOME_LABELS[pokemon.caughtBiome]?.en ?? pokemon.caughtBiome}`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ICONIC POKÉMON GO FLOATING BOTTOM CONTROLS (Center Circular X + Right Circular Menu) */}
      <div className="pointer-events-none fixed bottom-0 inset-x-0 pb-safe pb-4 px-5 flex items-center justify-between max-w-xl mx-auto z-30">
        <div className="w-12" />

        {/* Center Iconic Circular Teal Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'he' ? 'סגור' : 'Close'}
          className="pointer-events-auto w-14 h-14 rounded-full bg-[#1b7a78] hover:bg-[#156563] text-white border-[3px] border-[#a7f3d0] shadow-[0_6px_20px_rgba(0,0,0,0.3)] flex items-center justify-center active:scale-90 transition-transform"
        >
          <X className="w-7 h-7" />
        </button>

        {/* Right Iconic Circular ≡ Action Menu Trigger */}
        <button
          type="button"
          onClick={() => setShowActionMenu((v) => !v)}
          aria-label={lang === 'he' ? 'תפריט פעולות' : 'Pokémon actions'}
          className="pointer-events-auto w-12 h-12 rounded-full bg-white hover:bg-teal-50 text-[#1b7a78] border-2 border-[#a7f3d0] shadow-[0_6px_18px_rgba(0,0,0,0.22)] flex items-center justify-center active:scale-90 transition-transform"
        >
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Iconic Pokémon GO Floating Action Pop-up Menu (Appraise / Buddy / Favorite / Transfer) */}
      {showActionMenu && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/45 flex items-end justify-end p-5 pb-24"
          onClick={() => setShowActionMenu(false)}
        >
          <div
            className="flex flex-col items-end gap-3 max-w-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setShowActionMenu(false);
                setShowAppraisal(true);
              }}
              className="flex items-center gap-3 active:scale-95 transition-transform"
            >
              <span className="text-sm font-extrabold text-white drop-shadow">
                {lang === 'he' ? 'הערכה (Appraise)' : 'Appraise'}
              </span>
              <span className="w-12 h-12 rounded-full bg-white text-amber-500 border-2 border-amber-300 shadow-lg flex items-center justify-center">
                <Star className="w-5 h-5 fill-amber-400" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSetBuddy(pokemon.id);
                setShowActionMenu(false);
              }}
              className="flex items-center gap-3 active:scale-95 transition-transform"
            >
              <span className="text-sm font-extrabold text-white drop-shadow">
                {isBuddy
                  ? lang === 'he' ? 'חבר הליכה פעיל ✓' : 'Current Buddy ✓'
                  : lang === 'he' ? 'בחר כחבר הליכה' : 'Set as Buddy'}
              </span>
              <span className="w-12 h-12 rounded-full bg-white text-rose-500 border-2 border-rose-200 shadow-lg flex items-center justify-center">
                <Heart className={`w-5 h-5 ${isBuddy ? 'fill-rose-500' : ''}`} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleFavorite(pokemon.id);
                setShowActionMenu(false);
              }}
              className="flex items-center gap-3 active:scale-95 transition-transform"
            >
              <span className="text-sm font-extrabold text-white drop-shadow">
                {pokemon.isFavorite
                  ? lang === 'he' ? 'הסר ממועדפים' : 'Unfavorite'
                  : lang === 'he' ? 'סמן כמועדף' : 'Favorite'}
              </span>
              <span className="w-12 h-12 rounded-full bg-white text-amber-400 border-2 border-amber-200 shadow-lg flex items-center justify-center">
                <Star className={`w-5 h-5 ${pokemon.isFavorite ? 'fill-amber-400' : ''}`} />
              </span>
            </button>

            {canTransfer && !pokemon.isFavorite && (
              <button
                type="button"
                onClick={() => {
                  setShowActionMenu(false);
                  onTransfer(pokemon.id);
                }}
                className="flex items-center gap-3 active:scale-95 transition-transform"
              >
                <span className="text-sm font-extrabold text-white drop-shadow">
                  {lang === 'he' ? 'העבר לפרופסור (+2 ממתקים)' : 'Transfer (+2 Candy)'}
                </span>
                <span className="w-12 h-12 rounded-full bg-white text-rose-600 border-2 border-rose-300 shadow-lg flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ICONIC POKÉMON GO 3-BAR IV APPRAISAL OVERLAY */}
      {showAppraisal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 flex items-end justify-center p-4 pb-8"
          onClick={() => setShowAppraisal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl space-y-4 text-[#365a5e]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-4">
              {/* Iconic Pokémon GO Circular Star Rating Stamp */}
              <div
                className={`w-20 h-20 rounded-full shrink-0 border-4 flex flex-col items-center justify-center shadow-md ${
                  ivStars === 4
                    ? 'bg-gradient-to-br from-rose-500 to-pink-500 border-rose-200 text-white'
                    : ivStars >= 3
                      ? 'bg-gradient-to-br from-amber-300 to-orange-400 border-amber-100 text-amber-950'
                      : 'bg-gradient-to-br from-slate-100 to-teal-50 border-teal-200 text-teal-800'
                }`}
              >
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`w-4 h-4 ${
                        n <= Math.min(3, ivStars)
                          ? ivStars === 4
                            ? 'fill-white text-white'
                            : 'fill-amber-900 text-amber-900'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm font-black font-mono-num mt-0.5">{ivPct}%</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-teal-600 uppercase">
                  {lang === 'he' ? 'הערכת מנהיג הקבוצה' : 'Team Leader Appraisal'}
                </div>
                <h3 className="font-display text-lg font-extrabold text-[#2f4f53] truncate">
                  {displayName} · #{String(species.id).padStart(3, '0')}
                </h3>
                <p className="text-xs text-[#638488] leading-snug mt-0.5">
                  {ivStars === 4
                    ? lang === 'he'
                      ? 'מושלם 100%! הפוקימון הזה הוא פלא נדיר!'
                      : 'Perfect 100% IV! This Pokémon is an absolute wonder!'
                    : ivStars === 3
                      ? lang === 'he'
                        ? 'פוקימון חזק ומרשים מאוד לקרבות ול-Raids!'
                        : 'A breathtaking Pokémon with top-tier battle stats!'
                      : ivStars === 2
                        ? lang === 'he'
                          ? 'פוקימון טוב שיעזור לך בקרבות המכון.'
                          : 'A solid Pokémon that can hold its own in battle.'
                        : lang === 'he'
                          ? 'יש לו עוד פוטנציאל להשתפר באימונים.'
                          : 'Room for improvement, keep catching more!'}
                </p>
              </div>
            </div>

            {/* The 3 Iconic Pokémon GO Segmented Orange/Crimson IV Bars */}
            <div className="space-y-3 pt-1" dir="ltr">
              <AppraisalStatBar label={lang === 'he' ? 'התקפה · Attack' : 'Attack'} value={pokemon.ivAtk} />
              <AppraisalStatBar label={lang === 'he' ? 'הגנה · Defense' : 'Defense'} value={pokemon.ivDef} />
              <AppraisalStatBar label={lang === 'he' ? 'חיים · HP' : 'HP'} value={pokemon.ivSta} />
            </div>

            <button
              type="button"
              onClick={() => setShowAppraisal(false)}
              className="w-full h-11 rounded-full bg-gradient-to-r from-[#34d399] to-[#14b8a6] text-white font-extrabold text-sm shadow-md active:scale-[0.98] transition-transform"
            >
              {lang === 'he' ? 'אישור' : 'OK'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
