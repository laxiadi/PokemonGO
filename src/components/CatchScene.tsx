import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp, Check, Flame, LogOut, Sparkles, Swords } from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { TYPE_COLORS } from '../data/typeChart';
import { calculateCatchProbability, calculateMaxHp } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { PokeBallIcon3D } from './PokeBallIcon3D';
import {
  ThreePokemonStage,
  type BallImpactOutcome,
  type BallImpactPayload,
  type BallResolvedPayload,
  type ThrowBallTrigger,
} from './ThreePokemonStage';
import type { AppLanguage, BagItems, BallType, BerryType, OwnedPokemon, WildSpawn } from '../types/game';

interface CatchSceneProps {
  spawn: WildSpawn;
  bag: BagItems;
  ownerId: string;
  isRaidBonus?: boolean;
  isSpecialResearch?: boolean;
  premierBalls?: number;
  initialHpRatio?: number;
  onConsumeBall: (ball: BallType) => void;
  onConsumeBerry: (berry: BerryType) => void;
  onCaught: (pokemon: OwnedPokemon, bonusCandy: number, xpEarned: number) => void;
  onBattleBeforeCatch?: () => void;
  onInspectCaught?: (pkmId: string) => void;
  onClose: () => void;
  lang: AppLanguage;
}

const BALL_LABELS: Record<BallType, { en: string; he: string }> = {
  pokeball: { en: 'Poké Ball', he: 'פוקדור' },
  greatball: { en: 'Great Ball', he: 'גרייט בול' },
  ultraball: { en: 'Ultra Ball', he: 'אולטרה בול' },
  masterball: { en: 'Master Ball', he: 'מאסטר בול' },
  premierball: { en: 'Premier Ball', he: 'פרימייר בול' },
};

export const CatchScene: React.FC<CatchSceneProps> = ({
  spawn,
  bag,
  ownerId,
  isRaidBonus = false,
  isSpecialResearch = false,
  premierBalls = 10,
  initialHpRatio = 1,
  onConsumeBall,
  onConsumeBerry,
  onCaught,
  onBattleBeforeCatch,
  onInspectCaught,
  onClose,
  lang,
}) => {
  const species = getSpecies(spawn.speciesId);
  const [selectedBall, setSelectedBall] = useState<BallType>(isRaidBonus ? 'premierball' : 'pokeball');
  const [remPremier, setRemPremier] = useState(premierBalls);
  const [activeBerry, setActiveBerry] = useState<BerryType | null>(null);
  const [curveballToggle, setCurveballToggle] = useState(false);
  const [holdingBall, setHoldingBall] = useState(false);
  const [spinningCurve, setSpinningCurve] = useState(false);
  const [ringScale, setRingScale] = useState(0.95);
  const [status, setStatus] = useState<'ready' | 'throwing' | 'caught' | 'fled'>('ready');
  const [feedback, setFeedback] = useState<string>('');
  const [throwTrigger, setThrowTrigger] = useState<ThrowBallTrigger | null>(null);
  const [caughtData, setCaughtData] = useState<{ pokemon: OwnedPokemon; xp: number; candy: number } | null>(null);

  // Continuously shrink target ring smoothly (slower if Nanab Berry used!)
  useEffect(() => {
    if (status !== 'ready') return;
    const speed = activeBerry === 'nanab' ? 0.008 : 0.016;
    const id = window.setInterval(() => {
      setRingScale((prev) => (prev <= 0.30 ? 1.0 : prev - speed));
    }, 32);
    return () => clearInterval(id);
  }, [status, activeBerry]);

  // Play wild cry (+ iconic crystalline Shiny sparkle chime!) on encounter start
  useEffect(() => {
    soundFx.playPokemonCry(species.id);
    if (spawn.isShiny) {
      const t = window.setTimeout(() => soundFx.playShinySparkle(), 260);
      return () => clearTimeout(t);
    }
  }, [species.id, spawn.isShiny]);

  const currentBallCount = useCallback(
    (ball: BallType) => {
      if (ball === 'premierball') return remPremier;
      return bag[ball];
    },
    [bag, remPremier],
  );

  const effectiveCurvePreview = spinningCurve || curveballToggle;
  const basePreviewProb = calculateCatchProbability({
    species,
    level: spawn.level,
    ball: selectedBall,
    berry: activeBerry,
    throwBonus: ringScale < 0.45 ? 'excellent' : ringScale < 0.68 ? 'great' : ringScale < 0.9 ? 'nice' : 'normal',
    isCurveball: effectiveCurvePreview,
    hpRatio: initialHpRatio,
  });
  // Authentic Pokémon GO rule: Shiny Raid Bosses are 100%; Special Research Mythicals are boosted & never flee!
  const previewProb =
    isRaidBonus && spawn.isShiny
      ? 1.0
      : isSpecialResearch
        ? Math.max(0.55, basePreviewProb)
        : basePreviewProb;

  const ringColor =
    previewProb >= 0.65 ? '#22c55e' : previewProb >= 0.4 ? '#facc15' : previewProb >= 0.22 ? '#f97316' : '#ef4444';

  const handleUseBerry = (berry: BerryType) => {
    if (status !== 'ready' || activeBerry) return;
    const key = berry === 'razz' ? 'razzBerry' : berry === 'nanab' ? 'nanabBerry' : 'pinapBerry';
    if (bag[key] <= 0) return;
    haptics.light();
    onConsumeBerry(berry);
    setActiveBerry(berry);
    setFeedback(
      berry === 'razz'
        ? lang === 'he' ? 'Razz Berry הופעל — סיכוי תפיסה מוגבר!' : 'Razz Berry active — Catch rate boosted!'
        : berry === 'nanab'
          ? lang === 'he' ? 'Nanab Berry הופעל — טבעת התפיסה איטית יותר!' : 'Nanab Berry active — Target slowed!'
          : lang === 'he' ? 'Pinap Berry הופעל — כפול ממתקים בתפיסה!' : 'Pinap Berry active — Double Candy on catch!',
    );
  };

  const consumeActiveBall = useCallback(() => {
    if (selectedBall === 'premierball') {
      setRemPremier((c) => Math.max(0, c - 1));
    } else {
      onConsumeBall(selectedBall);
    }
  }, [onConsumeBall, selectedBall]);

  // Triggered when user grabs & flicks the 3D Poké Ball directly on the screen!
  const handleManualThrowStart = useCallback(
    (isCurve: boolean) => {
      consumeActiveBall();
      haptics.medium();
      soundFx.playThrow();
      setStatus('throwing');
      setHoldingBall(false);
      setSpinningCurve(false);
      setFeedback(
        isCurve
          ? lang === 'he' ? '✨ זריקת Curveball!' : '✨ Curveball Throw!'
          : lang === 'he' ? 'הפוקדור בדרך...' : 'Poké Ball thrown!',
      );
    },
    [consumeActiveBall, lang],
  );

  // Triggered when the 3D Poké Ball physically strikes the wild Pokémon!
  const handleBallImpact = useCallback(
    ({ throwBonus, isCurveball }: BallImpactPayload): BallImpactOutcome => {
      haptics.light();
      const bonusLabel =
        throwBonus === 'excellent'
          ? 'Excellent!'
          : throwBonus === 'great'
            ? 'Great!'
            : throwBonus === 'nice'
              ? 'Nice!'
              : '';
      const msg = `${bonusLabel}${isCurveball ? ' Curveball!' : ''}`.trim();
      if (msg) setFeedback(msg);

      const rawProb = calculateCatchProbability({
        species,
        level: spawn.level,
        ball: selectedBall,
        berry: activeBerry,
        throwBonus,
        isCurveball,
        hpRatio: initialHpRatio,
      });
      const prob =
        isRaidBonus && spawn.isShiny
          ? 1.0
          : isSpecialResearch
            ? Math.max(0.55, rawProb)
            : rawProb;
      const isSuccess = Math.random() <= prob;
      const wobbles = isSuccess ? 3 : Math.max(1, Math.floor(Math.random() * 3));
      return { result: isSuccess ? 'caught' : 'escaped', wobbles };
    },
    [activeBerry, initialHpRatio, isRaidBonus, isSpecialResearch, selectedBall, spawn.isShiny, spawn.level, species],
  );

  // Triggered after 3D wobbles + star burst / escape / miss completes
  const handleBallResolved = useCallback(
    ({ hit, throwBonus, isCurveball, result }: BallResolvedPayload) => {
      if (!hit || result === 'missed') {
        const outOfPremier = isRaidBonus && remPremier <= 0;
        if (outOfPremier) {
          setStatus('fled');
          setFeedback(lang === 'he' ? `נגמרו ה-Premier Balls — ${species.name} ברח!` : `Out of Premier Balls — ${species.name} fled!`);
        } else {
          setStatus('ready');
          setFeedback(lang === 'he' ? 'החמצה! גרור וזרוק ישר אל הטבעת' : 'Missed! Drag & flick straight toward the ring');
        }
        return;
      }

      if (result === 'caught') {
        const maxHp = calculateMaxHp(species, spawn.level, spawn.ivSta);
        const now = Date.now();
        const newPokemon: OwnedPokemon = {
          id: `pkm_${species.id}_${now}_${Math.random().toString(36).slice(2, 6)}`,
          ownerId,
          speciesId: species.id,
          cp: spawn.cp,
          hp: maxHp,
          maxHp,
          level: spawn.level,
          ivAtk: spawn.ivAtk,
          ivDef: spawn.ivDef,
          ivSta: spawn.ivSta,
          fastMoveId: species.fastMoveId,
          chargedMoveId: species.chargedMoveId,
          isShiny: spawn.isShiny,
          isFavorite:
            species.rarity === 'legendary' ||
            species.rarity === 'mythical' ||
            spawn.isShiny ||
            (spawn.ivAtk === 15 && spawn.ivDef === 15 && spawn.ivSta === 15),
          caughtBiome: spawn.biome,
          caughtAt: now,
          updatedAt: now,
        };
        const candyGain = (activeBerry === 'pinap' ? 6 : 3) + (isRaidBonus ? 4 : 0) + (spawn.isShiny ? 3 : 0);
        const xpGain =
          100 +
          (throwBonus === 'excellent' ? 200 : throwBonus === 'great' ? 100 : throwBonus === 'nice' ? 50 : 0) +
          (isCurveball ? 50 : 0) +
          (isRaidBonus ? 500 : 0) +
          (spawn.isShiny ? 500 : 0);

        setCaughtData({ pokemon: newPokemon, xp: xpGain, candy: candyGain });
        setStatus('caught');
        haptics.success();
        onCaught(newPokemon, candyGain, xpGain);
      } else {
        haptics.heavy();
        const outOfPremier = isRaidBonus && remPremier <= 0;
        const fled = isSpecialResearch ? false : outOfPremier || (!isRaidBonus && Math.random() < species.fleeRate);
        if (fled) {
          setStatus('fled');
          setFeedback(lang === 'he' ? `${species.name} ברח!` : `${species.name} fled!`);
        } else {
          setStatus('ready');
          setActiveBerry(null);
          setFeedback(
            lang === 'he'
              ? `${species.name} השתחרר מהפוקדור! נסה שוב.`
              : `${species.name} broke free! Try again.`,
          );
        }
      }
    },
    [activeBerry, isRaidBonus, isSpecialResearch, lang, onCaught, ownerId, remPremier, spawn, species],
  );

  // Quick-Throw button (launches through the exact same 3D physics & capture engine!)
  const handleQuickThrow = () => {
    if (status !== 'ready') return;
    if (currentBallCount(selectedBall) <= 0) {
      setFeedback(lang === 'he' ? 'אין פוקדורים מסוג זה — בחר כדור אחר!' : 'Out of this ball type — pick another!');
      return;
    }
    consumeActiveBall();
    haptics.medium();
    soundFx.playThrow();
    setStatus('throwing');
    setFeedback(
      curveballToggle
        ? lang === 'he' ? '✨ זריקת Curveball!' : '✨ Curveball Throw!'
        : lang === 'he' ? 'הפוקדור בדרך...' : 'Poké Ball thrown!',
    );
    setThrowTrigger((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      ballType: selectedBall,
      isCurveball: curveballToggle,
    }));
  };

  const availableBalls: BallType[] = isRaidBonus
    ? ['premierball']
    : ['pokeball', 'greatball', 'ultraball', 'masterball'];

  const canThrowNow = status === 'ready' && currentBallCount(selectedBall) > 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Mobile-First Safe-Area Top Bar */}
      <div className="pt-safe px-3 pb-2.5 flex items-center justify-between gap-2 bg-slate-900/95 border-b border-white/10 z-10">
        <button
          type="button"
          onClick={onClose}
          className="h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 shrink-0 active:scale-95"
        >
          <LogOut className="w-4 h-4" />
          <span>{lang === 'he' ? 'בריחה' : 'Flee'}</span>
        </button>

        <div className="text-center min-w-0 flex-1" dir="ltr">
          <div className="flex items-center justify-center gap-1.5">
            <span className="font-display font-bold text-sm sm:text-base text-white truncate">{species.name}</span>
            {spawn.isShiny && <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />}
          </div>
          <div className="text-[11px] font-mono-num text-emerald-300 font-semibold truncate">
            CP {spawn.cp} · #{String(species.id).padStart(3, '0')} · {Math.round(previewProb * 100)}%
          </div>
        </div>

        {onBattleBeforeCatch && !isRaidBonus && status === 'ready' ? (
          <button
            type="button"
            onClick={onBattleBeforeCatch}
            className="h-10 px-3 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-500/30 shrink-0 active:scale-95"
          >
            <Swords className="w-4 h-4" />
            <span>{lang === 'he' ? 'הילחם' : 'Battle'}</span>
          </button>
        ) : (
          <div className="w-16 shrink-0" />
        )}
      </div>

      {/* 3D Interactive Pokémon GO Stage (Grab, Spin & Flick 3D Poké Ball!) */}
      <div className="relative flex-1 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900">
        <ThreePokemonStage
          mode="catch"
          speciesId={species.id}
          isShiny={spawn.isShiny}
          activeBallType={selectedBall}
          canThrow={canThrowNow}
          ringScale={ringScale}
          ringColor={ringColor}
          throwTrigger={throwTrigger}
          onBallHoldChange={(hold, isCurve) => {
            setHoldingBall(hold);
            setSpinningCurve(isCurve);
          }}
          onManualThrowStart={handleManualThrowStart}
          onBallImpact={handleBallImpact}
          onBallResolved={handleBallResolved}
          onTapPokemon={() => soundFx.playPokemonCry(species.id)}
        />

        {/* Weakened HP badge if battled first */}
        {initialHpRatio < 1 && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-emerald-950/90 border border-emerald-400/40 text-xs font-semibold text-emerald-300 pointer-events-none">
            {lang === 'he'
              ? `פוקימון מוחלש (${Math.round(initialHpRatio * 100)}% HP) — בונוס תפיסה פעיל!`
              : `Weakened (${Math.round(initialHpRatio * 100)}% HP) — Catch Bonus Active!`}
          </div>
        )}

        {/* Iconic Golden Shiny OR 100% IV Perfect Encounter Badge (compact on narrow mobile screens) */}
        {spawn.isShiny ? (
          <div className="absolute top-3 left-3 max-w-[60%] px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-500/95 via-yellow-400/95 to-amber-500/95 border border-yellow-100 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-[0_0_20px_rgba(250,204,21,0.55)] pointer-events-none">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {lang === 'he'
                ? isSpecialResearch
                  ? `✨ ${species.name} שייני! (לא בורח)`
                  : isRaidBonus
                    ? '✨ בוס שייני! (100%)'
                    : '✨ פוקימון שייני נדיר!'
                : isSpecialResearch
                  ? `✨ SHINY ${species.name.toUpperCase()}!`
                  : isRaidBonus
                    ? '✨ SHINY BOSS! (100%)'
                    : '✨ RARE SHINY!'}
            </span>
          </div>
        ) : (spawn.guaranteedPerfectIv || (spawn.ivAtk === 15 && spawn.ivDef === 15 && spawn.ivSta === 15)) ? (
          <div className="absolute top-3 left-3 max-w-[60%] px-2.5 py-1 rounded-xl bg-gradient-to-r from-rose-500/95 via-pink-500/95 to-amber-400/95 border border-rose-100 text-white text-[11px] font-black flex items-center gap-1 shadow-[0_0_22px_rgba(244,63,94,0.65)] pointer-events-none">
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-200" />
            <span className="truncate">
              {lang === 'he'
                ? `💯 ${species.name} 100% IV (4★)`
                : `💯 100% IV ${species.name.toUpperCase()} (4★)`}
            </span>
          </div>
        ) : null}

        {/* Type info & Live Curveball Spin indicator */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 pointer-events-none">
          <div className="text-[11px] font-semibold text-slate-200 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-white/10">
            {species.types.map((t) => (lang === 'he' ? TYPE_COLORS[t].he : t)).join(' · ')}
          </div>
          {spinningCurve && (
            <div className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black shadow-lg">
              ✨ Curveball!
            </div>
          )}
        </div>

        {/* Live Pokémon GO Drag/Spin/Flick Instruction Pill (subtle, disappears while dragging/throwing) */}
        {status === 'ready' && !holdingBall && !feedback && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[92%] px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/15 text-[11px] font-semibold text-slate-200 pointer-events-none text-center truncate">
            {lang === 'he'
              ? '👆 אחוז בפוקדור, סובב ל-Curveball והחלק למעלה!'
              : '👆 Hold Poké Ball, spin for Curveball & flick up!'}
          </div>
        )}

        {feedback && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 max-w-[92%] px-4 py-2 rounded-xl bg-slate-900/95 border border-white/15 text-xs sm:text-sm font-bold text-white shadow-xl text-center truncate pointer-events-none">
            {feedback}
          </div>
        )}

        {/* Caught Summary Overlay */}
        {status === 'caught' && caughtData && (
          <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center p-5 z-20">
            <div
              className={`w-full max-w-sm rounded-3xl bg-slate-900 p-6 text-center shadow-2xl border ${
                caughtData.pokemon.isShiny ? 'border-amber-400 shadow-[0_0_32px_rgba(250,204,21,0.3)]' : 'border-emerald-400/40'
              }`}
            >
              <div
                className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-3 border ${
                  caughtData.pokemon.isShiny
                    ? 'bg-amber-400/20 border-amber-300'
                    : 'bg-emerald-500/20 border-emerald-400'
                }`}
              >
                {caughtData.pokemon.isShiny ? (
                  <Sparkles className="w-8 h-8 text-amber-300" />
                ) : (
                  <Check className="w-8 h-8 text-emerald-300" />
                )}
              </div>
              {caughtData.pokemon.isShiny && (
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[11px] font-black mb-1.5">
                  ✨ {lang === 'he' ? 'שייני נדיר נתפס!' : 'SHINY CAUGHT!'}
                </div>
              )}
              {caughtData.pokemon.ivAtk === 15 && caughtData.pokemon.ivDef === 15 && caughtData.pokemon.ivSta === 15 && (
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-500/25 border border-rose-300/70 text-rose-200 text-[11px] font-black mb-1.5 mx-1">
                  💯 {lang === 'he' ? '100% IV מושלם (4★)!' : 'PERFECT 100% IV (4★)!'}
                </div>
              )}
              <h2 className="font-display text-2xl font-bold text-white">
                {lang === 'he' ? `נתפס! ${species.name}` : `Gotcha! ${species.name}`}
              </h2>
              <p className="mt-1 text-sm text-slate-300 font-mono-num" dir="ltr">
                CP {caughtData.pokemon.cp} · HP {caughtData.pokemon.maxHp} · IV {caughtData.pokemon.ivAtk}/{caughtData.pokemon.ivDef}/{caughtData.pokemon.ivSta}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-slate-950/80 rounded-2xl p-3 border border-white/10">
                <div>
                  <div className="text-xs text-slate-400">XP</div>
                  <div className="font-mono-num font-bold text-sky-300">+{caughtData.xp}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{lang === 'he' ? 'אבק כוכבים' : 'Stardust'}</div>
                  <div className="font-mono-num font-bold text-amber-300">+150</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">{lang === 'he' ? 'ממתקים' : 'Candy'}</div>
                  <div className="font-mono-num font-bold text-emerald-300">+{caughtData.candy}</div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                {onInspectCaught && (
                  <button
                    type="button"
                    onClick={() => onInspectCaught(caughtData.pokemon.id)}
                    className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#84cc16] via-[#22c55e] to-[#14b8a6] hover:brightness-105 text-white font-extrabold text-base shadow-lg transition-transform active:scale-[0.98]"
                  >
                    {lang === 'he' ? 'צפה בנתונים (Pokémon GO)' : 'View Pokémon Summary'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className={`w-full h-12 rounded-2xl font-bold text-base transition-colors ${
                    onInspectCaught
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  {lang === 'he' ? 'חזור למפה' : 'Return to Map'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fled Overlay */}
        {status === 'fled' && (
          <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center p-5 z-20">
            <div className="w-full max-w-xs rounded-3xl bg-slate-900 border border-rose-500/40 p-6 text-center shadow-2xl">
              <h3 className="font-display text-xl font-bold text-white">
                {lang === 'he' ? `${species.name} ברח!` : `${species.name} ran away!`}
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                {lang === 'he' ? 'המשך לחקור את המפה כדי למצוא עוד פוקימונים.' : 'Keep exploring the map to encounter more Pokémon.'}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold"
              >
                {lang === 'he' ? 'סגור' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Dock (Mobile-First 44px Touch Targets, Smooth Scroll & Safe-Area Bottom) */}
      <div className="pb-safe px-3 pt-2.5 bg-slate-900 border-t border-white/10 space-y-2 z-10">
        {/* Berries + Curveball toggle row */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'razz', label: 'Razz', count: bag.razzBerry, color: 'text-rose-300' },
                { id: 'nanab', label: 'Nanab', count: bag.nanabBerry, color: 'text-pink-300' },
                { id: 'pinap', label: 'Pinap', count: bag.pinapBerry, color: 'text-amber-300' },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                disabled={status !== 'ready' || b.count <= 0 || activeBerry !== null}
                onClick={() => handleUseBerry(b.id)}
                className={`h-10 px-3 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap active:scale-95 ${
                  activeBerry === b.id
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-800 border-white/10 text-slate-200 disabled:opacity-40'
                }`}
              >
                <span className={b.color}>{b.label}</span> · {b.count}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setCurveballToggle((c) => !c);
            }}
            className={`h-10 px-3 rounded-xl text-xs font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 ${
              curveballToggle || spinningCurve
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : 'bg-slate-800 border-white/10 text-slate-300'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Curveball</span>
          </button>
        </div>

        {/* 3D Poké Ball Selector + Quick Throw Fallback */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1">
            {availableBalls.map((ball) => {
              const cnt = currentBallCount(ball);
              const meta = BALL_LABELS[ball];
              return (
                <button
                  key={ball}
                  type="button"
                  disabled={status !== 'ready'}
                  onClick={() => {
                    haptics.tap();
                    setSelectedBall(ball);
                  }}
                  className={`h-12 px-3 rounded-xl border text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                    selectedBall === ball
                      ? 'bg-white text-slate-950 border-white shadow-lg'
                      : 'bg-slate-800 text-slate-200 border-white/10'
                  }`}
                >
                  <PokeBallIcon3D ballType={ball} size={24} />
                  <span>{lang === 'he' ? meta.he : meta.en}</span>
                  <span className="font-mono-num opacity-80">({cnt})</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!canThrowNow}
            onClick={handleQuickThrow}
            className="h-12 px-4 rounded-2xl bg-red-500 hover:bg-red-400 disabled:opacity-40 text-white font-display font-bold text-sm flex items-center gap-1.5 shadow-lg shrink-0 active:scale-95 transition-transform"
          >
            <ArrowUp className="w-4 h-4" />
            <span>{lang === 'he' ? 'זרוק' : 'Throw'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
