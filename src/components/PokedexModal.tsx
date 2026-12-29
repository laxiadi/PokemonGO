import React, { useMemo, useState } from 'react';
import { ArrowRight, Info, Search, Sparkles, Volume2, X } from 'lucide-react';
import { POKEMON_737, getEvolutionChain, getGeneration, getSpecies } from '../data/pokemon151';
import { getMove } from '../data/moves';
import { TYPE_COLORS } from '../data/typeChart';
import { BIOME_LABELS } from '../utils/gameMath';
import { soundFx } from '../utils/soundFx';
import { PokemonPortrait } from './PokemonPortrait';
import { ThreePokemonStage } from './ThreePokemonStage';
import type { AppLanguage, PokemonType } from '../types/game';

interface PokedexModalProps {
  caughtSpeciesIds: number[];
  seenSpeciesIds: number[];
  shinySpeciesIds: number[];
  onClose: () => void;
  lang: AppLanguage;
}

const ALL_TYPES: PokemonType[] = [
  'Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison',
  'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy',
];

export const PokedexModal: React.FC<PokedexModalProps> = ({
  caughtSpeciesIds,
  seenSpeciesIds,
  shinySpeciesIds,
  onClose,
  lang,
}) => {
  const [search, setSearch] = useState('');
  const [genFilter, setGenFilter] = useState<'all' | 1 | 2 | 3 | 4 | 5 | 7>('all');
  const [typeFilter, setTypeFilter] = useState<PokemonType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'caught' | 'shiny' | 'missing'>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [previewShiny, setPreviewShiny] = useState(false);

  const caughtSet = useMemo(() => new Set(caughtSpeciesIds.filter((id) => id <= 809)), [caughtSpeciesIds]);
  const seenSet = useMemo(() => new Set(seenSpeciesIds.filter((id) => id <= 809)), [seenSpeciesIds]);
  const shinySet = useMemo(() => new Set(shinySpeciesIds.filter((id) => id <= 809)), [shinySpeciesIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return POKEMON_737.filter((sp) => {
      if (genFilter !== 'all' && getGeneration(sp.id) !== genFilter) return false;
      if (typeFilter !== 'ALL' && !sp.types.includes(typeFilter)) return false;
      if (statusFilter === 'caught' && !caughtSet.has(sp.id)) return false;
      if (statusFilter === 'shiny' && !shinySet.has(sp.id)) return false;
      if (statusFilter === 'missing' && caughtSet.has(sp.id)) return false;
      if (q) {
        const num = String(sp.id).padStart(3, '0');
        return sp.name.toLowerCase().includes(q) || num.includes(q) || String(sp.id) === q;
      }
      return true;
    });
  }, [search, genFilter, typeFilter, statusFilter, caughtSet, shinySet]);

  const selectedSpecies = selectedId ? getSpecies(selectedId) : null;
  const evoChain = selectedId ? getEvolutionChain(selectedId) : [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Header */}
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            {lang === 'he' ? 'פוקידע עולמי (דורות 1–5 + 7 · 737)' : 'Global Pokédex (Gen 1–5 & 7 · 737)'}
          </h2>
          <div className="text-xs font-mono-num flex items-center gap-2 flex-wrap">
            <span className="text-emerald-300">
              {lang === 'he'
                ? `נתפסו ${caughtSet.size} / 737 · נראו ${seenSet.size}`
                : `Caught ${caughtSet.size} / 737 · Seen ${seenSet.size}`}
            </span>
            <span className="text-amber-300 font-bold">
              · ✨ {shinySet.size} {lang === 'he' ? 'שיינים' : 'Shiny'}
            </span>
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

      {/* Detail 3D Inspector or 151 Grid */}
      {selectedSpecies ? (
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="px-4 py-2.5 bg-slate-900/70 border-b border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="h-9 px-3 rounded-xl bg-slate-800 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <ArrowRight className="w-4 h-4" />
              <span>{lang === 'he' ? 'חזרה לכל ה-737' : 'Back to 737 List'}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !previewShiny;
                  setPreviewShiny(next);
                  if (next) soundFx.playShinySparkle();
                }}
                className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  previewShiny
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>{previewShiny ? (lang === 'he' ? 'שייני פעיל ✨' : 'Shiny ON ✨') : (lang === 'he' ? 'הצג שייני' : 'Shiny Form')}</span>
              </button>
              <button
                type="button"
                onClick={() => soundFx.playPokemonCry(selectedSpecies.id)}
                className="h-9 px-3 rounded-xl bg-sky-500/20 border border-sky-400/30 text-sky-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" />
                <span>{lang === 'he' ? 'קול' : 'Cry'}</span>
              </button>
            </div>
          </div>

          {/* 360° Three.js Model Viewer (Normal & Shiny!) */}
          <div className="h-72 sm:h-80 w-full bg-gradient-to-b from-slate-900 to-slate-950 relative shrink-0">
            <ThreePokemonStage
              mode="inspect"
              speciesId={selectedSpecies.id}
              isShiny={previewShiny}
              onTapPokemon={() => soundFx.playPokemonCry(selectedSpecies.id)}
            />
            {previewShiny && (
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-amber-400/95 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-lg">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'he' ? 'גרסת שייני (3D)' : 'SHINY FORM (3D)'}</span>
              </div>
            )}
            <div className="absolute bottom-2 left-3 text-[11px] text-slate-400">
              {lang === 'he' ? 'גרור לסיבוב 360°' : 'Drag to rotate 360°'}
            </div>
          </div>

          {/* Species Details */}
          <div className="p-4 space-y-5 max-w-2xl mx-auto w-full pb-safe">
            <div className="flex items-start justify-between gap-3">
              <div dir="ltr">
                <div className="text-xs font-mono-num text-slate-400">
                  #{String(selectedSpecies.id).padStart(3, '0')} · {selectedSpecies.rarity.toUpperCase()}
                </div>
                <h3 className="font-display text-2xl font-bold text-white flex items-center gap-1.5">
                  <span>{selectedSpecies.name}</span>
                  {previewShiny && <Sparkles className="w-5 h-5 text-amber-300" />}
                </h3>
                <div className="mt-1 text-xs text-slate-300">
                  {selectedSpecies.types.map((t) => (lang === 'he' ? `${t} (${TYPE_COLORS[t].he})` : t)).join(' · ')}
                </div>
              </div>
              <div className="text-xs font-semibold text-right">
                {caughtSet.has(selectedSpecies.id) ? (
                  <span className="text-emerald-300">{lang === 'he' ? 'נתפס באוסף ✓' : 'Caught ✓'}</span>
                ) : (
                  <span className="text-slate-400">{lang === 'he' ? 'טרם נתפס' : 'Not yet caught'}</span>
                )}
                {shinySet.has(selectedSpecies.id) && (
                  <div className="text-amber-300 font-bold mt-0.5">
                    ✨ {lang === 'he' ? 'שייני באוסף!' : 'Shiny Owned!'}
                  </div>
                )}
                <div className="text-slate-400 font-mono-num mt-0.5">
                  {selectedSpecies.heightM}m · {selectedSpecies.weightKg}kg
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed" dir="ltr">
              {selectedSpecies.description}
            </p>

            {/* Base Stats */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-400">
                {lang === 'he'
                  ? `נתוני בסיס (${
                      getGeneration(selectedSpecies.id) === 7
                        ? 'אלולה · דור 7'
                        : getGeneration(selectedSpecies.id) === 5
                          ? 'יונובה · דור 5'
                          : getGeneration(selectedSpecies.id) === 4
                            ? 'סינו · דור 4'
                            : getGeneration(selectedSpecies.id) === 3
                              ? 'הואן · דור 3'
                              : getGeneration(selectedSpecies.id) === 2
                                ? 'ג׳וטו · דור 2'
                                : 'קאנטו · דור 1'
                    })`
                  : `Base Combat Stats (${
                      getGeneration(selectedSpecies.id) === 7
                        ? 'Alola · Gen 7'
                        : getGeneration(selectedSpecies.id) === 5
                          ? 'Unova · Gen 5'
                          : getGeneration(selectedSpecies.id) === 4
                            ? 'Sinnoh · Gen 4'
                            : getGeneration(selectedSpecies.id) === 3
                              ? 'Hoenn · Gen 3'
                              : getGeneration(selectedSpecies.id) === 2
                                ? 'Johto · Gen 2'
                                : 'Kanto · Gen 1'
                    })`}
              </h4>
              {[
                { label: 'Attack', val: selectedSpecies.baseAtk, max: 300, color: 'bg-orange-400' },
                { label: 'Defense', val: selectedSpecies.baseDef, max: 260, color: 'bg-sky-400' },
                { label: 'Stamina (HP)', val: selectedSpecies.baseSta, max: 490, color: 'bg-emerald-400' },
              ].map((st) => (
                <div key={st.label} className="space-y-1" dir="ltr">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{st.label}</span>
                    <span className="font-mono-num font-bold text-white">{st.val}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${st.color}`}
                      style={{ width: `${Math.min(100, (st.val / st.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Moves & Biomes */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-900 border border-white/10">
                <div className="text-slate-400">{lang === 'he' ? 'מתקפות מקוריות' : 'Signature Moves'}</div>
                <div className="mt-1 font-bold text-white" dir="ltr">
                  {getMove(selectedSpecies.fastMoveId).name}
                </div>
                <div className="text-amber-300 font-semibold" dir="ltr">
                  {getMove(selectedSpecies.chargedMoveId).name}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-900 border border-white/10">
                <div className="text-slate-400">{lang === 'he' ? 'אזורי הופעה במפה' : 'Map Habitat Biomes'}</div>
                <div className="mt-1 font-semibold text-sky-200">
                  {selectedSpecies.biomes.map((b) => BIOME_LABELS[b][lang]).join(' · ')}
                </div>
              </div>
            </div>

            {/* Evolution Chain */}
            <div>
              <h4 className="text-xs font-semibold text-slate-400 mb-2">
                {lang === 'he' ? 'שרשרת התפתחות' : 'Evolution Chain'}
              </h4>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {evoChain.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedId(ev.id)}
                    className={`p-2.5 rounded-2xl border flex flex-col items-center min-w-[92px] ${
                      ev.id === selectedSpecies.id
                        ? 'bg-emerald-500/15 border-emerald-400'
                        : 'bg-slate-900 border-white/10'
                    }`}
                  >
                    <PokemonPortrait speciesId={ev.id} size={44} isShiny={previewShiny} />
                    <span className="mt-1 text-xs font-bold text-white" dir="ltr">
                      {ev.name}
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-400">
                      #{String(ev.id).padStart(3, '0')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Transparent Procedural 3D Asset Notice */}
            <div className="p-3 rounded-2xl bg-slate-900/70 border border-white/10 flex items-start gap-2 text-[11px] text-slate-400">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
              <span>
                {lang === 'he'
                  ? 'המודלים התלת-ממדיים והדיוקנאות בפוקידע הם ייצוגים תלת-ממדיים פרוצדורליים מקוריים שנוצרו בקוד עבור כל 737 הפוקימונים של דורות 1–5 (קאנטו, ג׳וטו, הואן, סינו, יונובה) ודור 7 (אלולה).'
                  : '3D models and portraits are custom procedural Three.js & SVG visualizations created for all 737 Gen 1–5 (Kanto, Johto, Hoenn, Sinnoh, Unova) & Gen 7 (Alola) Pokémon.'}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Search & Filters */}
          <div className="p-3 bg-slate-900/80 border-b border-white/10 space-y-2">
            {/* Generation Tabs (All 737 / Gen 1 / Gen 2 / Gen 3 / Gen 4 / Gen 5 / Gen 7) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', he: 'הכל (737)', en: 'All (737)' },
                  { id: 1, he: 'קאנטו · 1', en: 'Gen 1' },
                  { id: 2, he: 'ג׳וטו · 2', en: 'Gen 2' },
                  { id: 3, he: 'הואן · 3', en: 'Hoenn · 3' },
                  { id: 4, he: 'סינו · 4', en: 'Sinnoh · 4' },
                  { id: 5, he: 'יונובה · 5', en: 'Unova · 5' },
                  { id: 7, he: 'אלולה · 7', en: 'Alola · 7' },
                ] as const
              ).map((g) => (
                <button
                  key={String(g.id)}
                  type="button"
                  onClick={() => setGenFilter(g.id)}
                  className={`h-8 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap px-2.5 shrink-0 ${
                    genFilter === g.id
                      ? g.id === 7
                        ? 'bg-amber-400 text-slate-950'
                        : g.id === 5
                          ? 'bg-orange-400 text-slate-950'
                          : g.id === 4
                            ? 'bg-indigo-400 text-slate-950'
                            : g.id === 3
                              ? 'bg-emerald-500 text-slate-950'
                              : g.id === 2
                                ? 'bg-pink-500 text-white'
                                : 'bg-sky-500 text-slate-950'
                      : 'bg-slate-950 border border-white/10 text-slate-300'
                  }`}
                >
                  {lang === 'he' ? g.he : g.en}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'he' ? 'חפש פוקימון לפי שם או מספר (1-809)...' : 'Search Pokémon name or #1-809...'}
                  className="w-full h-10 pr-9 pl-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-white/10 shrink-0">
                {(['all', 'caught', 'shiny', 'missing'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2 h-8 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      statusFilter === st
                        ? st === 'shiny'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400'
                    }`}
                  >
                    {st === 'all'
                      ? lang === 'he' ? 'הכל' : 'All'
                      : st === 'caught'
                        ? lang === 'he' ? 'נתפסו' : 'Caught'
                        : st === 'shiny'
                          ? '✨'
                          : lang === 'he' ? 'חסרים' : 'Missing'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setTypeFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  typeFilter === 'ALL' ? 'bg-white text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {lang === 'he' ? 'כל הסוגים' : 'All Types'}
              </button>
              {ALL_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    typeFilter === t ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {lang === 'he' ? TYPE_COLORS[t].he : t}
                </button>
              ))}
            </div>
          </div>

          {/* 151 Grid */}
          <div className="flex-1 overflow-y-auto p-3 pb-safe">
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-w-5xl mx-auto">
              {filtered.map((sp) => {
                const isCaught = caughtSet.has(sp.id);
                const hasShiny = shinySet.has(sp.id);
                const showShinyCard = statusFilter === 'shiny' || hasShiny;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(sp.id);
                      setPreviewShiny(hasShiny || statusFilter === 'shiny');
                    }}
                    className={`p-2.5 rounded-2xl border flex flex-col items-center text-center transition-colors ${
                      hasShiny
                        ? 'bg-gradient-to-b from-amber-500/15 to-slate-900 border-amber-400/60 hover:border-amber-300'
                        : isCaught
                          ? 'bg-slate-900 border-emerald-400/35 hover:border-emerald-400'
                          : 'bg-slate-900/50 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[10px] font-mono-num" dir="ltr">
                      <span className="text-slate-400">#{String(sp.id).padStart(3, '0')}</span>
                      {hasShiny && <span className="text-amber-300 font-bold">✨</span>}
                    </div>
                    <PokemonPortrait
                      speciesId={sp.id}
                      size={52}
                      isShiny={showShinyCard}
                      silhouette={!isCaught && !seenSet.has(sp.id)}
                    />
                    <span className="mt-1.5 text-xs font-bold text-white truncate max-w-full" dir="ltr">
                      {sp.name}
                    </span>
                    <span className={`text-[10px] ${hasShiny ? 'text-amber-300 font-semibold' : 'text-slate-400'}`}>
                      {hasShiny
                        ? lang === 'he' ? '✨ שייני ✓' : '✨ Shiny ✓'
                        : isCaught
                          ? lang === 'he' ? 'נתפס ✓' : 'Caught ✓'
                          : sp.types.map((t) => (lang === 'he' ? TYPE_COLORS[t].he : t)).join(' / ')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
