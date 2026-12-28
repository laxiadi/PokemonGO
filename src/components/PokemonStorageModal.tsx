import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Star, X } from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { soundFx } from '../utils/soundFx';
import { PokemonGoDetailView } from './PokemonGoDetailView';
import { PokemonPortrait } from './PokemonPortrait';
import type { AppLanguage, BagItems, OwnedPokemon } from '../types/game';

interface PokemonStorageModalProps {
  pokemonList: OwnedPokemon[];
  candies: Record<string, number>;
  stardust: number;
  bag: BagItems;
  buddyId: string | null;
  initialSelectedId?: string | null;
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

export const PokemonStorageModal: React.FC<PokemonStorageModalProps> = ({
  pokemonList,
  candies,
  stardust,
  bag,
  buddyId,
  initialSelectedId = null,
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
  const [sortBy, setSortBy] = useState<'cp' | 'recent' | 'id'>('cp');
  const [shinyOnly, setShinyOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [evolvingBanner, setEvolvingBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const shinyCount = useMemo(() => pokemonList.filter((p) => p.isShiny).length, [pokemonList]);

  const sorted = useMemo(() => {
    const arr = shinyOnly ? pokemonList.filter((p) => p.isShiny) : [...pokemonList];
    if (sortBy === 'cp') arr.sort((a, b) => b.cp - a.cp);
    else if (sortBy === 'recent') arr.sort((a, b) => b.caughtAt - a.caughtAt);
    else arr.sort((a, b) => a.speciesId - b.speciesId);
    return arr;
  }, [pokemonList, sortBy, shinyOnly]);

  const selected = pokemonList.find((p) => p.id === selectedId) ?? null;
  const selectedIndex = useMemo(
    () => (selectedId ? sorted.findIndex((p) => p.id === selectedId) : -1),
    [selectedId, sorted],
  );

  const handleEvolveClick = (pkmId: string, targetId: number, cost: number) => {
    const nextSp = getSpecies(targetId);
    const isSelectedShiny = Boolean(selected?.isShiny);
    soundFx.playEvolve();
    if (isSelectedShiny) {
      window.setTimeout(() => soundFx.playShinySparkle(), 350);
    }
    setEvolvingBanner(
      lang === 'he'
        ? isSelectedShiny
          ? `✨ התפתח בהצלחה ל-${nextSp.name} שייני!`
          : `התפתח בהצלחה ל-${nextSp.name}!`
        : isSelectedShiny
          ? `✨ Evolved into Shiny ${nextSp.name}!`
          : `Evolved into ${nextSp.name}!`,
    );
    onEvolve(pkmId, targetId, cost);
    window.setTimeout(() => setEvolvingBanner(null), 2600);
  };

  if (selected) {
    return (
      <PokemonGoDetailView
        pokemon={selected}
        candies={candies}
        stardust={stardust}
        bag={bag}
        isBuddy={buddyId === selected.id}
        canTransfer={pokemonList.length > 1}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < sorted.length - 1}
        evolvingBanner={evolvingBanner}
        onPrev={() => {
          if (selectedIndex > 0) setSelectedId(sorted[selectedIndex - 1].id);
        }}
        onNext={() => {
          if (selectedIndex >= 0 && selectedIndex < sorted.length - 1) {
            setSelectedId(sorted[selectedIndex + 1].id);
          }
        }}
        onPowerUp={onPowerUp}
        onEvolve={handleEvolveClick}
        onHeal={onHeal}
        onToggleFavorite={onToggleFavorite}
        onSetBuddy={onSetBuddy}
        onRename={onRename}
        onTransfer={(id) => {
          onTransfer(id);
          setSelectedId(null);
        }}
        onClose={() => setSelectedId(null)}
        lang={lang}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Header */}
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            {lang === 'he' ? 'הפוקימונים שלי' : 'My Pokémon'}
          </h2>
          <div className="text-xs font-mono-num text-amber-300">
            {pokemonList.length} · {stardust.toLocaleString()} {lang === 'he' ? 'אבק כוכבים' : 'Stardust'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-slate-900/70 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setShinyOnly((v) => !v)}
          className={`h-8 px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
            shinyOnly
              ? 'bg-amber-400 text-slate-950 border-amber-200 shadow'
              : 'bg-amber-500/10 border-amber-400/35 text-amber-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {lang === 'he' ? `שיינים (${shinyCount})` : `Shinies (${shinyCount})`}
          </span>
        </button>
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
          {(['cp', 'recent', 'id'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSortBy(s)}
              className={`px-3 h-8 rounded-lg text-xs font-semibold ${
                sortBy === s ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              {s === 'cp' ? 'CP' : s === 'recent' ? (lang === 'he' ? 'אחרונים' : 'Recent') : '#ID'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 pb-safe">
        {sorted.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400">
            {lang === 'he'
              ? 'עדיין לא תפסת שייני — חפש פוקימונים נוצצים בזהב על המפה!'
              : 'No Shinies caught yet — look for golden sparkling Pokémon on the 3D map!'}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 max-w-5xl mx-auto">
            {sorted.map((pkm) => {
              const sp = getSpecies(pkm.speciesId);
              return (
                <button
                  key={pkm.id}
                  type="button"
                  onClick={() => setSelectedId(pkm.id)}
                  className={`p-3 rounded-2xl border flex flex-col items-center text-center relative transition-colors ${
                    pkm.isShiny
                      ? 'bg-gradient-to-b from-amber-500/15 to-slate-900 border-amber-400/70 hover:border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.18)]'
                      : 'bg-slate-900 border-white/10 hover:border-emerald-400/60'
                  }`}
                >
                  {pkm.isShiny && (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 absolute top-2.5 left-2.5" />
                  )}
                  {pkm.isFavorite && (
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 absolute top-2.5 right-2.5" />
                  )}
                  <div className="text-xs font-mono-num font-bold text-emerald-300" dir="ltr">
                    CP {pkm.cp}
                  </div>
                  <PokemonPortrait speciesId={pkm.speciesId} size={56} isShiny={pkm.isShiny} className="my-1" />
                  <div className="text-sm font-bold text-white truncate max-w-full" dir="ltr">
                    {pkm.nickname?.trim() || sp.name}
                  </div>
                  <div className="mt-1.5 w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${Math.max(0, (pkm.hp / Math.max(1, pkm.maxHp)) * 100)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
