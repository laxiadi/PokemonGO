import React, { useEffect, useRef, useState } from 'react';
import { Shield, Sparkles, Swords, Wind, X } from 'lucide-react';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/pokemon151';
import { TYPE_COLORS, getEffectivenessLabel } from '../data/typeChart';
import { calculateDamage, calculateMaxHp } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { PokemonPortrait } from './PokemonPortrait';
import { ThreePokemonStage, type AttackVfxTrigger } from './ThreePokemonStage';
import type { AppLanguage, LivePvPRoomState, OwnedPokemon } from '../types/game';

export interface SoloBattleTarget {
  mode: 'gym' | 'wild_weaken' | 'leader';
  title: string;
  speciesId: number;
  cp: number;
  level: number;
  isShiny?: boolean;
  gymId?: string;
}

interface BattleArenaProps {
  roster: OwnedPokemon[];
  soloTarget?: SoloBattleTarget | null;
  pvpRoom?: LivePvPRoomState | null;
  myUid: string;
  onPvPAttack?: (params: {
    roomCode: string;
    uid: string;
    damage: number;
    energyDelta: number;
    isCharged: boolean;
    moveName: string;
  }) => void;
  onPvPShield?: (roomCode: string, uid: string) => void;
  onPvPSwitch?: (roomCode: string, uid: string, index: number) => void;
  onSoloFinish?: (result: { won: boolean; enemyHpRatio: number; gymId?: string; mode: SoloBattleTarget['mode'] }) => void;
  onClose: () => void;
  lang: AppLanguage;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  roster,
  soloTarget = null,
  pvpRoom = null,
  myUid,
  onPvPAttack,
  onPvPShield,
  onPvPSwitch,
  onSoloFinish,
  onClose,
  lang,
}) => {
  const isPvP = Boolean(pvpRoom);

  // Solo state
  const [activeIdx, setActiveIdx] = useState(0);
  const [myTeamHp, setMyTeamHp] = useState<number[]>(() => roster.slice(0, 3).map((p) => Math.max(10, p.hp)));
  const [myEnergy, setMyEnergy] = useState(0);
  const [myShields, setMyShields] = useState(2);
  const [dodgingUntil, setDodgingUntil] = useState(0);
  const enemySpecies = soloTarget ? getSpecies(soloTarget.speciesId) : getSpecies(25);
  const enemyMaxHpInit = soloTarget ? calculateMaxHp(enemySpecies, soloTarget.level, 12) * (soloTarget.mode === 'gym' ? 2 : 1) : 100;
  const [enemyHp, setEnemyHp] = useState(enemyMaxHpInit);
  const [soloResult, setSoloResult] = useState<'active' | 'won' | 'lost'>('active');
  const [banner, setBanner] = useState<string>('');
  const [attackVfx, setAttackVfx] = useState<AttackVfxTrigger | null>(null);
  const [lastTapAt, setLastTapAt] = useState(0);
  const stageGestureRef = useRef<{ x: number; y: number } | null>(null);

  const soloTeam = roster.slice(0, 3);

  // Derive active fighters for either Solo or Live WebSocket PvP
  const pvpMe = pvpRoom?.players.find((p) => p.uid === myUid);
  const pvpOpp = pvpRoom?.players.find((p) => p.uid !== myUid);

  const myActiveSpeciesId = isPvP
    ? pvpMe?.roster[pvpMe.activeIndex]?.speciesId ?? 25
    : soloTeam[activeIdx]?.speciesId ?? 25;
  const oppActiveSpeciesId = isPvP
    ? pvpOpp?.roster[pvpOpp.activeIndex]?.speciesId ?? 150
    : soloTarget?.speciesId ?? 150;

  const mySpecies = getSpecies(myActiveSpeciesId);
  const oppSpecies = getSpecies(oppActiveSpeciesId);

  const myFastMove = getMove(
    isPvP ? pvpMe?.roster[pvpMe.activeIndex]?.fastMoveId ?? mySpecies.fastMoveId : soloTeam[activeIdx]?.fastMoveId ?? mySpecies.fastMoveId,
  );
  const myChargedMove = getMove(
    isPvP ? pvpMe?.roster[pvpMe.activeIndex]?.chargedMoveId ?? mySpecies.chargedMoveId : soloTeam[activeIdx]?.chargedMoveId ?? mySpecies.chargedMoveId,
  );

  const currentHp = isPvP ? pvpMe?.roster[pvpMe.activeIndex]?.hp ?? 0 : myTeamHp[activeIdx] ?? 0;
  const currentMaxHp = isPvP ? pvpMe?.roster[pvpMe.activeIndex]?.maxHp ?? 100 : soloTeam[activeIdx]?.maxHp ?? 100;
  const currentEnergy = isPvP ? pvpMe?.roster[pvpMe.activeIndex]?.energy ?? 0 : myEnergy;
  const currentShields = isPvP ? pvpMe?.shields ?? 0 : myShields;

  const oppHp = isPvP ? pvpOpp?.roster[pvpOpp.activeIndex]?.hp ?? 0 : enemyHp;
  const oppMaxHp = isPvP ? pvpOpp?.roster[pvpOpp.activeIndex]?.maxHp ?? 100 : enemyMaxHpInit;

  // Solo AI enemy attack loop
  useEffect(() => {
    if (isPvP || !soloTarget || soloResult !== 'active') return;
    const id = window.setInterval(() => {
      const oppMove = getMove(enemySpecies.fastMoveId);
      const activePkm = soloTeam[activeIdx];
      if (!activePkm) return;
      const calc = calculateDamage(
        enemySpecies,
        soloTarget.level,
        12,
        getSpecies(activePkm.speciesId),
        activePkm.level,
        activePkm.ivDef,
        oppMove.id,
      );
      const isDodging = Date.now() < dodgingUntil;
      const finalDmg = isDodging ? Math.max(1, Math.floor(calc.damage * 0.25)) : calc.damage;

      setAttackVfx((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        color: TYPE_COLORS[oppMove.type].hex,
        direction: 'enemyToPlayer',
        isCharged: false,
      }));
      soundFx.playAttack(false);

      setMyTeamHp((prev) => {
        const next = [...prev];
        next[activeIdx] = Math.max(0, (next[activeIdx] ?? 0) - finalDmg);
        if (next[activeIdx] <= 0) {
          const nextAlive = next.findIndex((hp) => hp > 0);
          if (nextAlive >= 0) {
            setActiveIdx(nextAlive);
            setMyEnergy(0);
          } else {
            setSoloResult('lost');
          }
        }
        return next;
      });
    }, 1750);
    return () => clearInterval(id);
  }, [isPvP, soloTarget, soloResult, activeIdx, dodgingUntil, enemySpecies, soloTeam]);

  const handleAttack = (isCharged: boolean) => {
    const now = Date.now();
    if (now - lastTapAt < 340) return;
    setLastTapAt(now);

    const move = isCharged ? myChargedMove : myFastMove;
    const energyNeed = Math.abs(move.energyDelta);
    if (isCharged && currentEnergy < energyNeed) return;

    const myPkm = soloTeam[activeIdx];
    const calc = calculateDamage(
      mySpecies,
      myPkm?.level ?? 20,
      myPkm?.ivAtk ?? 12,
      oppSpecies,
      soloTarget?.level ?? 20,
      12,
      move.id,
    );

    if (isCharged) haptics.medium();
    else haptics.light();
    soundFx.playAttack(isCharged);
    setAttackVfx((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      color: TYPE_COLORS[move.type].hex,
      direction: 'playerToEnemy',
      isCharged,
    }));

    const effText = getEffectivenessLabel(calc.effectiveness, lang);
    setBanner(`${move.name} -${calc.damage} HP${effText ? ` · ${effText}` : ''}`);

    if (isPvP && pvpRoom && onPvPAttack) {
      onPvPAttack({
        roomCode: pvpRoom.roomCode,
        uid: myUid,
        damage: calc.damage,
        energyDelta: move.energyDelta,
        isCharged,
        moveName: move.name,
      });
      return;
    }

    if (soloResult !== 'active') return;
    if (isCharged) {
      setMyEnergy((e) => Math.max(0, e - energyNeed));
    } else {
      setMyEnergy((e) => Math.min(100, e + move.energyDelta));
    }

    setEnemyHp((hp) => {
      const next = Math.max(0, hp - calc.damage);
      if (next <= 0) {
        setSoloResult('won');
        haptics.success();
        soundFx.playCatchSuccess();
      }
      return next;
    });
  };

  const handleShieldOrDodge = () => {
    haptics.medium();
    if (isPvP && pvpRoom && onPvPShield) {
      if (currentShields > 0) {
        onPvPShield(pvpRoom.roomCode, myUid);
        setBanner(lang === 'he' ? 'מגן הגנה הופעל!' : 'Protect Shield activated!');
      }
      return;
    }
    if (myShields > 0) {
      setMyShields((s) => s - 1);
      setDodgingUntil(Date.now() + 2600);
      setBanner(lang === 'he' ? 'התחמקות + מגן פעילים!' : 'Dodge + Shield active!');
    } else {
      setDodgingUntil(Date.now() + 1400);
      setBanner(lang === 'he' ? 'התחמקות!' : 'Dodged!');
    }
  };

  const isBattleOver = isPvP ? pvpRoom?.status === 'finished' : soloResult !== 'active';
  const didWin = isPvP ? pvpRoom?.winnerUid === myUid : soloResult === 'won';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Top HUD */}
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-9 w-9 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center"
          aria-label="Close Battle"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center flex-1 min-w-0">
          <div className="text-xs font-semibold text-amber-300 truncate">
            {isPvP
              ? `${lang === 'he' ? 'קרב PvP חי' : 'Live PvP'} · ${pvpRoom?.roomCode}`
              : soloTarget?.title}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {isPvP ? pvpRoom?.lastEvent : banner || (lang === 'he' ? 'הקש להתקפה מהירה וטען מתקפה מיוחדת!' : 'Tap Fast Attack to charge your Special Move!')}
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs font-mono-num text-sky-300 font-bold">
          <Shield className="w-4 h-4" />
          <span>{currentShields}</span>
        </div>
      </div>

      {/* Combatant HP Bars */}
      <div className="px-4 py-2.5 bg-slate-900/90 border-b border-white/10 grid grid-cols-2 gap-3" dir="ltr">
        {/* Player */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-bold text-white truncate">{mySpecies.name}</span>
            <span className="font-mono-num text-emerald-300">
              {currentHp}/{currentMaxHp}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-200"
              style={{ width: `${Math.max(0, Math.min(100, (currentHp / Math.max(1, currentMaxHp)) * 100))}%` }}
            />
          </div>
        </div>

        {/* Opponent */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-bold text-rose-200 truncate">{oppSpecies.name}</span>
            <span className="font-mono-num text-rose-300">
              {oppHp}/{oppMaxHp}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-200"
              style={{ width: `${Math.max(0, Math.min(100, (oppHp / Math.max(1, oppMaxHp)) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3D Battle Arena Viewport (Mobile Native: Tap Anywhere = Fast Attack, Swipe Left/Right = Dodge!) */}
      <div
        className="relative flex-1 bg-gradient-to-b from-slate-900 via-indigo-950/50 to-slate-950 touch-none"
        onPointerDown={(e) => {
          if (isBattleOver || (isPvP && pvpRoom?.status !== 'battling')) return;
          stageGestureRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = stageGestureRef.current;
          stageGestureRef.current = null;
          if (!start || isBattleOver || (isPvP && pvpRoom?.status !== 'battling')) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy)) {
            handleShieldOrDodge();
          } else if (Math.hypot(dx, dy) < 22) {
            handleAttack(false);
          }
        }}
      >
        {isPvP && pvpRoom?.status === 'waiting' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-20 bg-slate-950/90">
            <Swords className="w-12 h-12 text-amber-400 mb-3" />
            <h3 className="font-display text-2xl font-bold text-white">
              {lang === 'he' ? 'ממתין ליריב...' : 'Waiting for Opponent...'}
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              {lang === 'he' ? 'שתף את קוד החדר עם חבר כדי להילחם בזמן אמת:' : 'Share this Battle Room Code with another trainer:'}
            </p>
            <div
              dir="ltr"
              className="mt-4 px-6 py-3 rounded-2xl bg-slate-900 border-2 border-amber-400 font-mono-num text-3xl font-bold tracking-widest text-amber-300"
            >
              {pvpRoom.roomCode}
            </div>
          </div>
        ) : (
          <ThreePokemonStage
            mode="battle"
            speciesId={myActiveSpeciesId}
            opponentSpeciesId={oppActiveSpeciesId}
            isShiny={!isPvP ? Boolean(roster[activeIdx]?.isShiny) : Boolean(roster.find((p) => p.speciesId === myActiveSpeciesId)?.isShiny)}
            opponentIsShiny={Boolean(soloTarget?.isShiny)}
            attackVfx={attackVfx}
          />
        )}

        {/* Mobile Gesture Hint */}
        {!isBattleOver && (!isPvP || pvpRoom?.status === 'battling') && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/65 border border-white/10 text-[10px] font-semibold text-slate-300 pointer-events-none whitespace-nowrap">
            {lang === 'he' ? 'הקש על המסך למתקפה · החלק הצידה להתחמקות' : 'Tap arena to Attack · Swipe to Dodge'}
          </div>
        )}

        {/* Wild Weaken -> Switch to Catch CTA */}
        {soloTarget?.mode === 'wild_weaken' && soloResult === 'active' && (
          <button
            type="button"
            onClick={() =>
              onSoloFinish?.({
                won: false,
                enemyHpRatio: Math.max(0.05, enemyHp / Math.max(1, enemyMaxHpInit)),
                mode: 'wild_weaken',
              })
            }
            className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-bold shadow-lg"
          >
            {lang === 'he' ? 'זרוק עכשיו פוקדור (תפיסה)' : 'Switch to Throw Poké Ball Now'}
          </button>
        )}

        {/* Result Modal */}
        {isBattleOver && (
          <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center p-5 z-20">
            <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-white/15 p-6 text-center shadow-2xl">
              <h2 className="font-display text-2xl font-bold text-white">
                {didWin
                  ? lang === 'he' ? 'ניצחון בקרב!' : 'Victory!'
                  : lang === 'he' ? 'הפסד בקרב' : 'Battle Defeat'}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                {soloTarget?.mode === 'wild_weaken'
                  ? lang === 'he'
                    ? 'החלשת את הפוקימון — כעת זרוק פוקדור עם בונוס תפיסה!'
                    : 'Wild Pokémon weakened — throw a Poké Ball with boosted catch odds!'
                  : didWin
                    ? lang === 'he'
                      ? '+600 XP · +500 אבק כוכבים · +30 מטבעות'
                      : '+600 XP · +500 Stardust · +30 PokéCoins'
                    : lang === 'he'
                      ? 'רפא את הפוקימונים שלך בתיק ונסה שוב.'
                      : 'Heal your team in the Bag and challenge again.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!isPvP && soloTarget && onSoloFinish) {
                    onSoloFinish({
                      won: didWin,
                      enemyHpRatio: Math.max(0.08, enemyHp / Math.max(1, enemyMaxHpInit)),
                      gymId: soloTarget.gymId,
                      mode: soloTarget.mode,
                    });
                  } else {
                    onClose();
                  }
                }}
                className="mt-5 w-full h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
              >
                {soloTarget?.mode === 'wild_weaken'
                  ? lang === 'he' ? 'עבור לתפיסה!' : 'Go Catch Now!'
                  : lang === 'he' ? 'המשך' : 'Continue'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Dock */}
      <div className="pb-safe px-3 pt-2.5 bg-slate-900 border-t border-white/10 space-y-2.5">
        {/* Team Switch Row */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(isPvP ? pvpMe?.roster ?? [] : soloTeam).map((slot, idx) => {
            const hpVal = isPvP ? (slot as { hp: number }).hp : myTeamHp[idx] ?? 0;
            const isSelected = isPvP ? pvpMe?.activeIndex === idx : activeIdx === idx;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={hpVal <= 0 || isSelected}
                onClick={() => {
                  if (isPvP && pvpRoom && onPvPSwitch) {
                    onPvPSwitch(pvpRoom.roomCode, myUid, idx);
                  } else {
                    setActiveIdx(idx);
                    setMyEnergy(0);
                  }
                }}
                className={`h-11 px-2.5 rounded-xl border flex items-center gap-2 shrink-0 ${
                  isSelected
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-slate-800 border-white/10 text-slate-300 disabled:opacity-35'
                }`}
              >
                <PokemonPortrait speciesId={slot.speciesId} size={28} />
                <span className="text-xs font-mono-num font-semibold">{hpVal} HP</span>
              </button>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isBattleOver || (isPvP && pvpRoom?.status !== 'battling')}
            onClick={() => handleAttack(false)}
            className="h-14 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold text-xs flex flex-col items-center justify-center active:scale-95 transition-transform"
          >
            <Swords className="w-4 h-4 mb-0.5" />
            <span>{myFastMove.name}</span>
          </button>

          <button
            type="button"
            disabled={isBattleOver || currentEnergy < Math.abs(myChargedMove.energyDelta) || (isPvP && pvpRoom?.status !== 'battling')}
            onClick={() => handleAttack(true)}
            className={`h-14 rounded-2xl font-bold text-xs flex flex-col items-center justify-center active:scale-95 transition-all relative overflow-hidden ${
              currentEnergy >= Math.abs(myChargedMove.energyDelta)
                ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/30'
                : 'bg-slate-800 text-slate-400 border border-white/10'
            }`}
          >
            <Sparkles className="w-4 h-4 mb-0.5" />
            <span className="truncate max-w-full px-1">{myChargedMove.name}</span>
            <span className="text-[10px] font-mono-num">
              {currentEnergy}/{Math.abs(myChargedMove.energyDelta)}
            </span>
          </button>

          <button
            type="button"
            disabled={isBattleOver || (isPvP && pvpRoom?.status !== 'battling')}
            onClick={handleShieldOrDodge}
            className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 font-bold text-xs flex flex-col items-center justify-center active:scale-95 transition-transform"
          >
            <Wind className="w-4 h-4 mb-0.5 text-sky-300" />
            <span>{lang === 'he' ? 'התחמק / מגן' : 'Dodge / Shield'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
