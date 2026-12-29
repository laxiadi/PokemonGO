import React, { useEffect, useRef, useState } from 'react';
import { Crown, ShieldAlert, Sparkles, Swords, Timer, Users, Wind, X } from 'lucide-react';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/pokemon151';
import { TYPE_COLORS, getEffectivenessLabel } from '../data/typeChart';
import { calculateDamage } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { PokemonPortrait } from './PokemonPortrait';
import { isStaticHost } from '../utils/staticHost';
import { ThreePokemonStage, type AttackVfxTrigger } from './ThreePokemonStage';
import type { RaidBossAttackEvent } from '../hooks/useMultiplayer';
import type {
  AppLanguage,
  LiveRaidRoomState,
  OwnedPokemon,
  RaidEncounterData,
  TeamId,
} from '../types/game';

interface RaidModalProps {
  raid: RaidEncounterData;
  liveRoom: LiveRaidRoomState | null;
  lastBossAttack: RaidBossAttackEvent | null;
  roster: OwnedPokemon[];
  trainerUid: string;
  trainerName: string;
  trainerTeam: TeamId;
  raidPasses: number;
  wsConnected: boolean;
  onJoinRaid: () => void;
  onStartRaid: (raidId: string) => void;
  onRaidAttack: (params: {
    raidId: string;
    uid: string;
    damage: number;
    isCharged: boolean;
    moveName: string;
    activeSpeciesId: number;
  }) => void;
  onLeaveRaid: () => void;
  onStartBonusCatch: (bossSpeciesId: number, bossCp: number, isExMewtwo: boolean) => void;
  lang: AppLanguage;
}

export const RaidModal: React.FC<RaidModalProps> = ({
  raid,
  liveRoom,
  lastBossAttack,
  roster,
  trainerUid,
  raidPasses,
  wsConnected,
  onJoinRaid,
  onStartRaid,
  onRaidAttack,
  onLeaveRaid,
  onStartBonusCatch,
  lang,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [activeIdx, setActiveIdx] = useState(0);
  const [myHp, setMyHp] = useState(() => roster[0]?.maxHp ?? 120);
  const [myEnergy, setMyEnergy] = useState(0);
  const [dodgeUntil, setDodgeUntil] = useState(0);
  const [attackVfx, setAttackVfx] = useState<AttackVfxTrigger | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [lastBossAtkTs, setLastBossAtkTs] = useState(0);
  const stageGestureRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const isEgg = raid.eggHatchesAt > now;
  const isArmoredMewtwo = raid.bossSpeciesId === 1500;
  const bossSpecies = getSpecies(raid.bossSpeciesId);
  const activePkm = roster[activeIdx] ?? roster[0];
  const mySpecies = getSpecies(activePkm?.speciesId ?? 25);
  const fastMove = getMove(activePkm?.fastMoveId ?? mySpecies.fastMoveId);
  const chargedMove = getMove(activePkm?.chargedMoveId ?? mySpecies.chargedMoveId);

  // React to server-broadcast Raid Boss attacks
  useEffect(() => {
    if (!lastBossAttack || lastBossAttack.raidId !== raid.raidId) return;
    if (lastBossAttack.timestamp === lastBossAtkTs) return;
    setLastBossAtkTs(lastBossAttack.timestamp);

    const dodged = Date.now() < dodgeUntil;
    const dmg = dodged ? Math.max(2, Math.floor(lastBossAttack.damage * 0.25)) : lastBossAttack.damage;
    if (!dodged) haptics.heavy();
    setAttackVfx((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      color: isArmoredMewtwo ? '#38bdf8' : raid.isExMewtwo ? '#c084fc' : '#f97316',
      direction: 'enemyToPlayer',
      isCharged: true,
    }));
    setStatusMsg(
      dodged
        ? lang === 'he' ? `התחמקת מ-${lastBossAttack.moveName}! (-${dmg} HP)` : `Dodged ${lastBossAttack.moveName}! (-${dmg} HP)`
        : `${bossSpecies.name}: ${lastBossAttack.moveName}! (-${dmg} HP)`,
    );
    setMyHp((prev) => {
      const next = Math.max(0, prev - dmg);
      if (next <= 0 && roster.length > 0) {
        const nextIdx = (activeIdx + 1) % Math.min(6, roster.length);
        setActiveIdx(nextIdx);
        setMyEnergy(0);
        return roster[nextIdx]?.maxHp ?? 110;
      }
      return next;
    });
  }, [lastBossAttack, lastBossAtkTs, raid.raidId, raid.isExMewtwo, isArmoredMewtwo, dodgeUntil, bossSpecies.name, roster, activeIdx, lang]);

  const handleRaidTap = (isCharged: boolean) => {
    if (!liveRoom || liveRoom.status !== 'battling' || !activePkm) return;
    const move = isCharged ? chargedMove : fastMove;
    const cost = Math.abs(move.energyDelta);
    if (isCharged && myEnergy < cost) return;

    const calc = calculateDamage(
      mySpecies,
      activePkm.level,
      activePkm.ivAtk,
      bossSpecies,
      25,
      14,
      move.id,
    );
    const boostedDmg = Math.max(6, Math.round(calc.damage * (isCharged ? 2.2 : 1.4)));

    if (isCharged) haptics.medium();
    else haptics.light();
    soundFx.playAttack(isCharged);
    setAttackVfx((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      color: TYPE_COLORS[move.type].hex,
      direction: 'playerToEnemy',
      isCharged,
    }));

    if (isCharged) setMyEnergy((e) => Math.max(0, e - cost));
    else setMyEnergy((e) => Math.min(100, e + move.energyDelta));

    const eff = getEffectivenessLabel(calc.effectiveness, lang);
    setStatusMsg(`${move.name} -${boostedDmg} HP${eff ? ` · ${eff}` : ''}`);

    onRaidAttack({
      raidId: raid.raidId,
      uid: trainerUid,
      damage: boostedDmg,
      isCharged,
      moveName: move.name,
      activeSpeciesId: activePkm.speciesId,
    });
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const eggSecondsLeft = Math.max(0, Math.ceil((raid.eggHatchesAt - now) / 1000));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Header */}
      <div
        className={`pt-safe px-4 py-3 border-b flex items-center justify-between ${
          isArmoredMewtwo
            ? 'bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 border-cyan-400/45'
            : raid.isExMewtwo
              ? 'bg-purple-950/90 border-fuchsia-500/40'
              : 'bg-slate-900 border-white/10'
        }`}
      >
        <button
          type="button"
          onClick={onLeaveRaid}
          className="h-10 w-10 rounded-xl bg-slate-900/80 border border-white/15 text-slate-200 flex items-center justify-center"
          aria-label="Close Raid"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center">
          <div className="flex items-center justify-center gap-1.5">
            {(raid.isExMewtwo || isArmoredMewtwo) && (
              <Crown className={`w-4 h-4 ${isArmoredMewtwo ? 'text-cyan-300' : 'text-fuchsia-300'}`} />
            )}
            <span className="font-display font-bold text-base text-white">
              {isEgg
                ? lang === 'he' ? 'ביצת Raid ממתינה לבקיעה' : 'Raid Egg Hatching'
                : isArmoredMewtwo
                  ? '★5 RAID · Armored Mewtwo'
                  : raid.isExMewtwo
                    ? 'EX RAID · Mewtwo'
                    : `Tier ${raid.tier} Raid · ${bossSpecies.name}`}
            </span>
          </div>
          <div className="text-xs text-slate-300">
            {raid.gymName} {!isEgg && `· CP ${raid.bossCp.toLocaleString()}`}
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs font-mono-num text-amber-300 font-bold">
          <Users className="w-4 h-4" />
          <span>{liveRoom?.participants.length ?? 0}</span>
        </div>
      </div>

      {/* Live Raid Boss HP & Timer Bar during battle */}
      {liveRoom?.status === 'battling' && (
        <div className="px-4 py-2.5 bg-slate-900 border-b border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-num">
            <span className={`font-bold ${isArmoredMewtwo ? 'text-cyan-300' : 'text-rose-300'}`}>
              {bossSpecies.name} HP {liveRoom.bossHp} / {liveRoom.bossMaxHp}
            </span>
            <span className="flex items-center gap-1 text-amber-300 font-bold">
              <Timer className="w-3.5 h-3.5" />
              {formatSec(liveRoom.timeRemainingSec)}
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                isArmoredMewtwo
                  ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500'
                  : raid.isExMewtwo
                    ? 'bg-gradient-to-r from-fuchsia-500 to-purple-400'
                    : 'bg-rose-500'
              }`}
              style={{ width: `${Math.max(0, (liveRoom.bossHp / liveRoom.bossMaxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* 3D Stage (Mobile Native: Tap Anywhere = Fast Attack, Swipe Left/Right = Dodge during battle!) */}
      <div
        className="relative flex-1 bg-gradient-to-b from-slate-900 via-purple-950/30 to-slate-950 touch-none"
        onPointerDown={(e) => {
          if (liveRoom?.status !== 'battling') return;
          stageGestureRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = stageGestureRef.current;
          stageGestureRef.current = null;
          if (!start || liveRoom?.status !== 'battling') return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy)) {
            haptics.medium();
            setDodgeUntil(Date.now() + 1600);
            setStatusMsg(lang === 'he' ? 'התחמקות מוכנה!' : 'Dodge Ready!');
          } else if (Math.hypot(dx, dy) < 22) {
            handleRaidTap(false);
          }
        }}
      >
        {isEgg ? (
          <ThreePokemonStage mode="egg" speciesId={raid.bossSpeciesId} raidTier={raid.tier} />
        ) : liveRoom?.status === 'battling' && activePkm ? (
          <ThreePokemonStage
            mode="battle"
            speciesId={activePkm.speciesId}
            opponentSpeciesId={raid.bossSpeciesId}
            isShiny={activePkm.isShiny}
            attackVfx={attackVfx}
          />
        ) : (
          <ThreePokemonStage mode="inspect" speciesId={raid.bossSpeciesId} />
        )}

        {/* Egg Countdown Overlay */}
        {isEgg && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-6 py-4 rounded-2xl bg-slate-900/95 border border-amber-400/50 text-center shadow-2xl">
            <div className="text-xs text-amber-300 font-semibold">
              {lang === 'he' ? 'הבוס יבקע בעוד' : 'Boss Hatches In'}
            </div>
            <div className="font-mono-num text-3xl font-bold text-white mt-1">
              {formatSec(eggSecondsLeft)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {lang === 'he' ? 'הישאר במסך — הבוס יופיע מיד בסיום הטיימר!' : 'Stay here — the Raid Boss appears automatically!'}
            </div>
          </div>
        )}

        {/* Live Status & Battle Feed */}
        {!isEgg && (statusMsg || (liveRoom && liveRoom.battleLog.length > 0)) && (
          <div className="absolute top-3 left-3 right-3 flex flex-col gap-1 pointer-events-none">
            {statusMsg && (
              <div className="self-center px-3 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 text-xs font-bold text-amber-200">
                {statusMsg}
              </div>
            )}
          </div>
        )}

        {/* Raid Victory Overlay */}
        {liveRoom?.status === 'victory' && (
          <div className="absolute inset-0 bg-slate-950/88 flex items-center justify-center p-5 z-20">
            <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-fuchsia-400/50 p-6 text-center shadow-2xl">
              <Crown className="w-12 h-12 text-amber-300 mx-auto mb-2" />
              <h2 className="font-display text-2xl font-bold text-white">
                {lang === 'he' ? `ניצחתם את ${bossSpecies.name}!` : `${bossSpecies.name} Defeated!`}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {isArmoredMewtwo
                  ? lang === 'he'
                    ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים · טווח תפיסה CP 1,740–1,821!'
                    : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust · Catch CP 1,740–1,821!'
                  : lang === 'he'
                    ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים!'
                    : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust!'}
              </p>

              {/* Participant Damage Board */}
              <div className="mt-4 bg-slate-950/80 rounded-2xl p-3 border border-white/10 space-y-1.5 text-left" dir="ltr">
                {liveRoom.participants.map((p) => (
                  <div key={p.uid} className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{p.trainerName}</span>
                    <span className="font-mono-num text-amber-300 font-bold">{p.damageDealt} DMG</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onStartBonusCatch(raid.bossSpeciesId, Math.round(raid.bossCp * 0.055), raid.isExMewtwo)}
                className={`mt-5 w-full h-12 rounded-2xl font-display font-bold text-base shadow-lg ${
                  isArmoredMewtwo
                    ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950'
                    : 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white'
                }`}
              >
                {lang === 'he' ? `תפוס את ${bossSpecies.name} (Premier Balls)!` : `Catch ${bossSpecies.name} (Premier Balls)!`}
              </button>
            </div>
          </div>
        )}

        {/* Raid Defeat Overlay */}
        {liveRoom?.status === 'defeat' && (
          <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center p-5 z-20">
            <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-rose-500/40 p-6 text-center">
              <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto mb-2" />
              <h3 className="font-display text-xl font-bold text-white">
                {lang === 'he' ? 'הזמן הסתיים!' : 'Time Up!'}
              </h3>
              <button
                type="button"
                onClick={onLeaveRaid}
                className="mt-4 w-full h-11 rounded-xl bg-slate-800 text-white font-semibold"
              >
                {lang === 'he' ? 'חזור למפה' : 'Return to Map'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Raised Raid Lobby & Live Combat Controls (comfortably lifted above mobile home bar) */}
      <div className="pb-safe px-4 pt-3.5 bg-slate-900/95 border-t border-white/15 space-y-3 shadow-[0_-12px_32px_rgba(0,0,0,0.45)]">
        <div className="max-w-md mx-auto">
          {isEgg ? (
            <button
              type="button"
              onClick={onLeaveRaid}
              className="w-full h-13 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-semibold shadow-lg active:scale-[0.98]"
            >
              {lang === 'he' ? 'חזור למפה עד הבקיעה' : 'Return to Map'}
            </button>
          ) : !liveRoom ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span>
                  {isArmoredMewtwo
                    ? lang === 'he'
                      ? 'טווח תפיסה: Lv.20 CP 1,740–1,821 · Psystrike'
                      : 'Catch Range: Lv.20 CP 1,740–1,821 · Psystrike'
                    : lang === 'he'
                      ? 'כרטיסי Raid זמינים'
                      : 'Raid Passes Available'}
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  {lang === 'he' ? `${raidPasses} כרטיסים` : `${raidPasses} Passes`}
                </span>
              </div>
              <button
                type="button"
                disabled={!wsConnected || raidPasses <= 0}
                onClick={onJoinRaid}
                className={`w-full h-14 rounded-2xl font-display font-bold text-base flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-[0.98] ${
                  isArmoredMewtwo
                    ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500 hover:from-cyan-300 hover:to-purple-400 text-slate-950'
                    : raid.isExMewtwo
                      ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white'
                      : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950'
                } disabled:opacity-40`}
              >
                <Users className="w-5 h-5" />
                <span>
                  {!wsConnected
                    ? isStaticHost()
                      ? lang === 'he' ? 'Raid חי זמין כשמריצים את שרת המשחק' : 'Live raids need the game server'
                      : lang === 'he' ? 'מתחבר לשרת מרובה משתתפים...' : 'Connecting to Multiplayer...'
                    : lang === 'he'
                      ? 'הצטרף ללובי ה-Raid (1 כרטיס)'
                      : 'Join Multiplayer Raid Lobby (1 Pass)'}
                </span>
              </button>
            </div>
          ) : liveRoom.status === 'lobby' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {liveRoom.participants.map((p) => (
                  <div
                    key={p.uid}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 border border-white/10 flex items-center gap-2 shrink-0"
                  >
                    <PokemonPortrait speciesId={p.activeSpeciesId} size={24} />
                    <span className="text-xs font-semibold text-white">{p.trainerName}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onStartRaid(raid.raidId)}
                className="w-full h-14 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2 shadow-xl active:scale-[0.98]"
              >
                <Swords className="w-5 h-5" />
                <span>{lang === 'he' ? 'התחל קרב Raid קבוצתי!' : 'Start Co-op Raid Battle!'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Active Trainer Pokémon HP bar */}
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold text-white">
                  {mySpecies.name} (CP {activePkm?.cp})
                </span>
                <span className="font-mono-num text-emerald-300 font-bold">
                  {myHp}/{activePkm?.maxHp ?? 120} HP
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRaidTap(false)}
                  className="h-15 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95"
                >
                  <Swords className="w-4 h-4 mb-0.5" />
                  <span>{fastMove.name}</span>
                </button>
                <button
                  type="button"
                  disabled={myEnergy < Math.abs(chargedMove.energyDelta)}
                  onClick={() => handleRaidTap(true)}
                  className={`h-15 rounded-2xl font-extrabold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95 ${
                    myEnergy >= Math.abs(chargedMove.energyDelta)
                      ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                      : 'bg-slate-800 text-slate-400 border border-white/10'
                  }`}
                >
                  <Sparkles className="w-4 h-4 mb-0.5" />
                  <span>{chargedMove.name}</span>
                  <span className="text-[10px] font-mono-num">
                    {myEnergy}/{Math.abs(chargedMove.energyDelta)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.medium();
                    setDodgeUntil(Date.now() + 1600);
                    setStatusMsg(lang === 'he' ? 'התחמקות מוכנה!' : 'Dodge Ready!');
                  }}
                  className="h-15 rounded-2xl bg-slate-800 border border-white/20 text-sky-300 font-bold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95"
                >
                  <Wind className="w-4 h-4 mb-0.5" />
                  <span>{lang === 'he' ? 'התחמק' : 'Dodge'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
