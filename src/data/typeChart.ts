import type { PokemonType } from '../types/game';

export const TYPE_COLORS: Record<PokemonType, { bg: string; text: string; hex: string; he: string }> = {
  Normal: { bg: 'bg-stone-500/20', text: 'text-stone-200', hex: '#A8A77A', he: 'רגיל' },
  Fire: { bg: 'bg-orange-500/20', text: 'text-orange-300', hex: '#EE8130', he: 'אש' },
  Water: { bg: 'bg-sky-500/20', text: 'text-sky-300', hex: '#6390F0', he: 'מים' },
  Grass: { bg: 'bg-emerald-500/20', text: 'text-emerald-300', hex: '#7AC74C', he: 'עשב' },
  Electric: { bg: 'bg-amber-400/20', text: 'text-amber-200', hex: '#F7D02C', he: 'חשמל' },
  Ice: { bg: 'bg-cyan-400/20', text: 'text-cyan-200', hex: '#96D9D6', he: 'קרח' },
  Fighting: { bg: 'bg-red-700/25', text: 'text-red-300', hex: '#C22E28', he: 'לחימה' },
  Poison: { bg: 'bg-purple-600/25', text: 'text-purple-300', hex: '#A33EA1', he: 'רעל' },
  Ground: { bg: 'bg-yellow-700/25', text: 'text-yellow-300', hex: '#E2BF65', he: 'אדמה' },
  Flying: { bg: 'bg-indigo-400/25', text: 'text-indigo-200', hex: '#A98FF3', he: 'מעופף' },
  Psychic: { bg: 'bg-pink-500/25', text: 'text-pink-300', hex: '#F95587', he: 'על-חושי' },
  Bug: { bg: 'bg-lime-600/25', text: 'text-lime-300', hex: '#A6B91A', he: 'חרק' },
  Rock: { bg: 'bg-amber-700/25', text: 'text-amber-300', hex: '#B6A136', he: 'סלע' },
  Ghost: { bg: 'bg-violet-700/30', text: 'text-violet-300', hex: '#735797', he: 'רוח' },
  Dragon: { bg: 'bg-indigo-600/30', text: 'text-indigo-300', hex: '#6F35FC', he: 'דרקון' },
  Fairy: { bg: 'bg-rose-400/25', text: 'text-rose-200', hex: '#D685AD', he: 'פיה' },
  Dark: { bg: 'bg-neutral-800/70', text: 'text-amber-200', hex: '#705746', he: 'אופל' },
  Steel: { bg: 'bg-slate-400/25', text: 'text-slate-200', hex: '#B7B7CE', he: 'מתכת' },
};

// Pokémon GO effectiveness multipliers: Super Effective = 1.6, Not Very Effective = 0.625, Immune = 0.39
const SUPER_EFFECTIVE: Record<PokemonType, PokemonType[]> = {
  Normal: [],
  Fire: ['Grass', 'Ice', 'Bug', 'Steel'],
  Water: ['Fire', 'Ground', 'Rock'],
  Grass: ['Water', 'Ground', 'Rock'],
  Electric: ['Water', 'Flying'],
  Ice: ['Grass', 'Ground', 'Flying', 'Dragon'],
  Fighting: ['Normal', 'Ice', 'Rock', 'Dark', 'Steel'],
  Poison: ['Grass', 'Fairy'],
  Ground: ['Fire', 'Electric', 'Poison', 'Rock', 'Steel'],
  Flying: ['Grass', 'Fighting', 'Bug'],
  Psychic: ['Fighting', 'Poison'],
  Bug: ['Grass', 'Psychic', 'Dark'],
  Rock: ['Fire', 'Ice', 'Flying', 'Bug'],
  Ghost: ['Psychic', 'Ghost'],
  Dragon: ['Dragon'],
  Fairy: ['Fighting', 'Dragon', 'Dark'],
  Dark: ['Psychic', 'Ghost'],
  Steel: ['Ice', 'Rock', 'Fairy'],
};

const NOT_EFFECTIVE: Record<PokemonType, PokemonType[]> = {
  Normal: ['Rock', 'Steel'],
  Fire: ['Fire', 'Water', 'Rock', 'Dragon'],
  Water: ['Water', 'Grass', 'Dragon'],
  Grass: ['Fire', 'Grass', 'Poison', 'Flying', 'Bug', 'Dragon', 'Steel'],
  Electric: ['Grass', 'Electric', 'Dragon'],
  Ice: ['Fire', 'Water', 'Ice', 'Steel'],
  Fighting: ['Poison', 'Flying', 'Psychic', 'Bug', 'Fairy'],
  Poison: ['Poison', 'Ground', 'Rock', 'Ghost'],
  Ground: ['Grass', 'Bug'],
  Flying: ['Electric', 'Rock', 'Steel'],
  Psychic: ['Psychic', 'Steel'],
  Bug: ['Fire', 'Fighting', 'Poison', 'Flying', 'Ghost', 'Steel', 'Fairy'],
  Rock: ['Fighting', 'Ground', 'Steel'],
  Ghost: ['Dark'],
  Dragon: ['Steel'],
  Fairy: ['Fire', 'Poison', 'Steel'],
  Dark: ['Fighting', 'Dark', 'Fairy'],
  Steel: ['Fire', 'Water', 'Electric', 'Steel'],
};

const IMMUNE: Partial<Record<PokemonType, PokemonType[]>> = {
  Normal: ['Ghost'],
  Electric: ['Ground'],
  Fighting: ['Ghost'],
  Poison: ['Steel'],
  Ground: ['Flying'],
  Psychic: ['Dark'],
  Ghost: ['Normal'],
  Dragon: ['Fairy'],
};

export function getTypeEffectiveness(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  let mult = 1.0;
  for (const def of defenderTypes) {
    if (IMMUNE[moveType]?.includes(def)) {
      mult *= 0.39;
    } else if (SUPER_EFFECTIVE[moveType]?.includes(def)) {
      mult *= 1.6;
    } else if (NOT_EFFECTIVE[moveType]?.includes(def)) {
      mult *= 0.625;
    }
  }
  return mult;
}

export function getEffectivenessLabel(mult: number, lang: 'he' | 'en'): string | null {
  if (mult >= 1.5) return lang === 'he' ? 'יעיל במיוחד!' : 'Super Effective!';
  if (mult <= 0.7) return lang === 'he' ? 'לא יעיל במיוחד' : 'Not Very Effective';
  return null;
}
