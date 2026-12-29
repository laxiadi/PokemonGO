import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, Search, Sparkles, Wand2, X } from 'lucide-react';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/pokemon151';
import { TYPE_COLORS, getTypeEffectiveness } from '../data/typeChart';
import { haptics } from '../utils/haptics';
import { PokemonPortrait } from './PokemonPortrait';
import type { AppLanguage, OwnedPokemon } from '../types/game';

interface RaidPartyPickerModalProps {
  allPokemon: OwnedPokemon[];
  initialPartyIds: string[];
  bossSpeciesId: number;
  lang: AppLanguage;
  initialTargetSlot?: number | null;
  onConfirm: (partyIds: string[]) => void;
  onClose: () => void;
}

type SortMode = 'counters' | 'cp' | 'shiny' | 'recent';

export function computeCounterScore(pkm: OwnedPokemon, bossSpeciesId: number): { score: number; bestMult: number } {
  const boss = getSpecies(bossSpeciesId);
  const sp = getSpecies(pkm.speciesId);
  const fast = getMove(pkm.fastMoveId || sp.fastMoveId);
  const charged = getMove(pkm.chargedMoveId || sp.chargedMoveId);
  const fastMult = getTypeEffectiveness(fast.type, boss.types);
  const chargedMult = getTypeEffectiveness(charged.type, boss.types);
  const bestMult = Math.max(fastMult, chargedMult);
  const weightedMult = fastMult * 0.4 + chargedMult * 0.6;
  const aliveBonus = pkm.hp > 0 ? 1 : 0.45;
  return {
    score: pkm.cp * weightedMult * aliveBonus,
    bestMult,
  };
}

export function getRecommendedRaidPartyIds(allPokemon: OwnedPokemon[], bossSpeciesId: number, maxSlots = 6): string[] {
  return [...allPokemon]
    .sort((a, b) => computeCounterScore(b, bossSpeciesId).score - computeCounterScore(a, bossSpeciesId).score)
    .slice(0, maxSlots)
    .map((p) => p.id);
}

export const RaidPartyPickerModal: React.FC<RaidPartyPickerModalProps> = ({
  allPokemon,
  initialPartyIds,
  bossSpeciesId,
  lang,
  initialTargetSlot = null,
  onConfirm,
  onClose,
}) => {
  const maxSlots = Math.min(6, Math.max(1, allPokemon.length));
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialPartyIds.filter((id) => allPokemon.some((p) => p.id === id)).slice(0, maxSlots),
  );
  const [targetSlot, setTargetSlot] = useState<number | null>(initialTargetSlot);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('cp');
  const [fullHint, setFullHint] = useState(false);

  const bossSpecies = getSpecies(bossSpeciesId);

  const byId = useMemo(() => {
    const map = new Map<string, OwnedPokemon>();
    for (const p of allPokemon) map.set(p.id, p);
    return map;
  }, [allPokemon]);

  const scoredPokemon = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = allPokemon
      .map((p) => {
        const sp = getSpecies(p.speciesId);
        const { score, bestMult } = computeCounterScore(p, bossSpeciesId);
        return { pkm: p, species: sp, score, bestMult };
      })
      .filter(({ pkm, species }) => {
        if (!query) return true;
        const nick = (pkm.nickname ?? '').toLowerCase();
        const nameEn = species.name.toLowerCase();
        const typesStr = species.types
          .map((t) => `${t.toLowerCase()} ${TYPE_COLORS[t].he}`)
          .join(' ');
        const idStr = String(species.id);
        return nick.includes(query) || nameEn.includes(query) || typesStr.includes(query) || idStr === query;
      });

    list.sort((a, b) => {
      if (sortMode === 'counters') return b.score - a.score;
      if (sortMode === 'shiny') {
        if (a.pkm.isShiny !== b.pkm.isShiny) return a.pkm.isShiny ? -1 : 1;
        return b.pkm.cp - a.pkm.cp;
      }
      if (sortMode === 'recent') return b.pkm.caughtAt - a.pkm.caughtAt;
      return b.pkm.cp - a.pkm.cp;
    });
    return list;
  }, [allPokemon, bossSpeciesId, search, sortMode]);

  const handleTogglePokemon = (pkmId: string) => {
    haptics.tap();
    setFullHint(false);
    setSelectedIds((prev) => {
      const existingIdx = prev.indexOf(pkmId);

      // If targeting a specific slot (0..5), place or swap directly into that slot
      if (targetSlot !== null && targetSlot >= 0 && targetSlot < maxSlots) {
        const next = [...prev];
        if (existingIdx === targetSlot) {
          setTargetSlot(null);
          return prev;
        }
        if (existingIdx !== -1) {
          const displaced = next[targetSlot];
          if (displaced) {
            next[targetSlot] = pkmId;
            next[existingIdx] = displaced;
          } else {
            next.splice(existingIdx, 1);
            next.push(pkmId);
          }
        } else if (targetSlot < next.length) {
          next[targetSlot] = pkmId;
        } else {
          next.push(pkmId);
        }
        if (next.length < maxSlots) {
          setTargetSlot(next.length);
        } else {
          setTargetSlot(null);
        }
        return next.slice(0, maxSlots);
      }

      // Standard toggle mode: tap to remove if selected, or append if room left
      if (existingIdx !== -1) {
        return prev.filter((id) => id !== pkmId);
      }
      if (prev.length >= maxSlots) {
        haptics.light();
        setFullHint(true);
        return prev;
      }
      return [...prev, pkmId];
    });
  };

  const handleSlotTap = (slotIndex: number) => {
    haptics.tap();
    setFullHint(false);
    if (targetSlot === slotIndex) {
      if (selectedIds[slotIndex]) {
        setSelectedIds((prev) => prev.filter((_, i) => i !== slotIndex));
      }
      setTargetSlot(null);
    } else {
      setTargetSlot(slotIndex);
    }
  };

  const handleAutoRecommend = () => {
    haptics.medium();
    setFullHint(false);
    setSelectedIds(getRecommendedRaidPartyIds(allPokemon, bossSpeciesId, maxSlots));
    setTargetSlot(null);
  };

  const handleClear = () => {
    haptics.light();
    setFullHint(false);
    setSelectedIds([]);
    setTargetSlot(0);
  };

  const canConfirm = selectedIds.length >= 1;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl h-[92dvh] sm:h-[86dvh] bg-slate-900 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-4 pt-3 pb-3 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-lg text-white truncate">
              {lang === 'he' ? `בחר ${maxSlots} פוקימונים לרייד` : `Choose ${maxSlots} Raid Pokémon`}
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {lang === 'he'
                ? `נגד ${bossSpecies.name} · ${bossSpecies.types.map((t) => TYPE_COLORS[t].he).join(' / ')} · ${allPokemon.length} באוסף`
                : `Vs. ${bossSpecies.name} · ${bossSpecies.types.join(' / ')} · ${allPokemon.length} in storage`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0"
            aria-label={lang === 'he' ? 'סגור' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected 6-Slot Battle Party Tray */}
        <div className="px-4 py-3 bg-slate-950/70 border-b border-white/10 shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`font-semibold tabular-nums ${fullHint ? 'text-amber-300' : 'text-slate-200'}`}>
              {fullHint
                ? lang === 'he'
                  ? `הצוות מלא (${maxSlots}/${maxSlots}) · לחץ על משבצת למעלה להחלפה או על "נקה"`
                  : `Party full (${maxSlots}/${maxSlots}) · Tap a slot above to replace or tap Clear`
                : targetSlot !== null
                  ? lang === 'he'
                    ? `בוחר עבור משבצת #${targetSlot + 1} (לחץ שוב להסרה)`
                    : `Picking for Slot #${targetSlot + 1} (tap again to remove)`
                  : lang === 'he'
                    ? `צוות קרב (${selectedIds.length}/${maxSlots}) · לחץ על משבצת להחלפה`
                    : `Battle Party (${selectedIds.length}/${maxSlots}) · Tap slot to replace`}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleAutoRecommend}
                className="min-h-[36px] px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 font-semibold text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{lang === 'he' ? '6 מומלצים' : 'Best 6'}</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 font-semibold text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'he' ? 'נקה' : 'Clear'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
            {Array.from({ length: maxSlots }).map((_, idx) => {
              const id = selectedIds[idx];
              const pkm = id ? byId.get(id) : undefined;
              const sp = pkm ? getSpecies(pkm.speciesId) : null;
              const isTargeted = targetSlot === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSlotTap(idx)}
                  className={`relative min-h-[76px] sm:min-h-[84px] rounded-xl p-1.5 flex flex-col items-center justify-center transition-all border ${
                    isTargeted
                      ? 'bg-amber-400/15 border-amber-400 ring-2 ring-amber-400/60'
                      : pkm
                        ? 'bg-slate-900 border-emerald-400/40 hover:border-emerald-300'
                        : 'bg-slate-900/50 border-dashed border-white/15 hover:border-white/30'
                  }`}
                >
                  <span className="absolute top-1 start-1.5 text-[10px] font-mono-num font-bold text-slate-400">
                    {idx + 1}
                  </span>
                  {pkm && sp ? (
                    <>
                      <PokemonPortrait speciesId={pkm.speciesId} size={38} isShiny={pkm.isShiny} />
                      <span className="text-[10px] font-semibold text-white truncate w-full text-center mt-0.5">
                        {pkm.nickname || sp.name}
                      </span>
                      <span className="text-[9px] font-mono-num text-emerald-300 tabular-nums">
                        {pkm.cp}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] font-medium text-slate-500">
                      {lang === 'he' ? 'בחר' : 'Pick'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="px-4 py-2.5 border-b border-white/10 flex flex-col sm:flex-row gap-2 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'he' ? 'חפש פוקימון לפי שם או מספר...' : 'Search Pokémon by name or #...'}
              className="w-full h-11 ps-9 pe-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-white/10 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { id: 'cp', he: 'CP גבוה', en: 'Top CP' },
                { id: 'counters', he: 'יעיל לבוס', en: 'Counters' },
                { id: 'shiny', he: 'שייני', en: 'Shiny' },
                { id: 'recent', he: 'אחרונים', en: 'Recent' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  haptics.tap();
                  setSortMode(tab.id);
                }}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  sortMode === tab.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {lang === 'he' ? tab.he : tab.en}
              </button>
            ))}
          </div>
        </div>

        {/* Full Collection Grid */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {scoredPokemon.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              {lang === 'he' ? 'לא נמצאו פוקימונים התואמים לחיפוש.' : 'No Pokémon match your search.'}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {scoredPokemon.map(({ pkm, species, bestMult }) => {
                const slotIdx = selectedIds.indexOf(pkm.id);
                const isSelected = slotIdx !== -1;
                const isSuperEffective = bestMult >= 1.5;
                const partyFull = selectedIds.length >= maxSlots && targetSlot === null && !isSelected;

                return (
                  <button
                    key={pkm.id}
                    type="button"
                    onClick={() => handleTogglePokemon(pkm.id)}
                    className={`relative rounded-2xl p-2.5 flex flex-col items-center text-center transition-all border ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/50'
                        : partyFull
                          ? 'bg-slate-950/50 border-white/5 opacity-60 hover:opacity-90'
                          : 'bg-slate-950/90 border-white/10 hover:border-white/25 active:scale-[0.97]'
                    }`}
                  >
                    {/* Slot Order Indicator */}
                    {isSelected && (
                      <div className="absolute top-1.5 end-1.5 w-6 h-6 rounded-full bg-emerald-400 text-slate-950 font-mono-num font-black text-xs flex items-center justify-center shadow">
                        {slotIdx + 1}
                      </div>
                    )}

                    {pkm.isShiny && (
                      <Sparkles className="w-3.5 h-3.5 text-amber-300 absolute top-2 start-2" />
                    )}

                    <PokemonPortrait speciesId={pkm.speciesId} size={52} isShiny={pkm.isShiny} />

                    <div className="mt-1 text-xs font-bold text-white truncate w-full">
                      {pkm.nickname || species.name}
                    </div>

                    <div className="text-[11px] font-mono-num font-semibold text-emerald-300 tabular-nums">
                      CP {pkm.cp}
                    </div>

                    <div className="text-[10px] text-slate-400 truncate w-full mt-0.5">
                      {isSuperEffective
                        ? lang === 'he'
                          ? `יעיל במיוחד (${bestMult.toFixed(1)}×)`
                          : `Super Eff. (${bestMult.toFixed(1)}×)`
                        : species.types.map((t) => (lang === 'he' ? TYPE_COLORS[t].he : t)).join(' · ')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Confirm Bar */}
        <div className="px-4 py-3 pb-safe bg-slate-950 border-t border-white/10 flex items-center gap-3 shrink-0">
          <div className="text-xs text-slate-300 tabular-nums shrink-0">
            <div className="font-bold text-white">
              {selectedIds.length}/{maxSlots}
            </div>
            <div className="text-[11px] text-slate-400">
              {lang === 'he' ? 'נבחרו' : 'Selected'}
            </div>
          </div>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              haptics.medium();
              onConfirm(selectedIds);
            }}
            className="flex-1 h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform"
          >
            <Check className="w-5 h-5" />
            <span>
              {selectedIds.length < maxSlots && allPokemon.length >= maxSlots
                ? lang === 'he'
                  ? `אשר צוות (${selectedIds.length}/${maxSlots})`
                  : `Confirm Party (${selectedIds.length}/${maxSlots})`
                : lang === 'he'
                  ? `אשר צוות של ${selectedIds.length} פוקימונים`
                  : `Confirm ${selectedIds.length}-Pokémon Party`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
