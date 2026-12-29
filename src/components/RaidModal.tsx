import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, ShieldAlert, Sparkles, Swords, Timer, Users, Wind, X } from 'lucide-react';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/pokemon151';
import { TYPE_COLORS, getEffectivenessLabel } from '../data/typeChart';
import { calculateDamage } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { PokemonPortrait } from './PokemonPortrait';
import { RaidPartyPickerModal, getRecommendedRaidPartyIds } from './RaidPartyPickerModal';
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
  allPokemon: OwnedPokemon[];
  trainerUid: string;
  trainerName: string;
  trainerTeam: TeamId;
  raidPasses: number;
  wsConnected: boolean;
  onConsumeRaidPass: () => boolean;
  onJoinRaid: (selectedParty: OwnedPokemon[]) => void;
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
  allPokemon,
  trainerUid,
  trainerName,
  trainerTeam,
  raidPasses,
  wsConnected,
  onConsumeRaidPass,
  onJoinRaid,
  onStartRaid,
  onRaidAttack,
  onLeaveRaid,
  onStartBonusCatch,
  lang,
}) => {
  const pool = allPokemon.length > 0 ? allPokemon : roster;
  const maxPartySize = Math.min(6, Math.max(1, pool.length));

  const [now, setNow] = useState(() => Date.now());
  const [selectedPartyIds, setSelectedPartyIds] = useState<string[]>(() =>
    getRecommendedRaidPartyIds(pool, raid.bossSpeciesId, maxPartySize),
  );
  const [partyPickerOpen, setPartyPickerOpen] = useState(false);
  const [pickerTargetSlot, setPickerTargetSlot] = useState<number | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [partyHp, setPartyHp] = useState<number[]>([]);
  const [myEnergy, setMyEnergy] = useState(0);
  const [dodgeUntil, setDodgeUntil] = useState(0);
  const [attackVfx, setAttackVfx] = useState<AttackVfxTrigger | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [lastBossAtkTs, setLastBossAtkTs] = useState(0);
  const [soloRoom, setSoloRoom] = useState<LiveRaidRoomState | null>(null);
  const [soloBossAttack, setSoloBossAttack] = useState<RaidBossAttackEvent | null>(null);
  const stageGestureRef = useRef<{ x: number; y: number } | null>(null);

  const effectiveRoom = liveRoom ?? soloRoom;
  const effectiveBossAttack = liveRoom ? lastBossAttack : soloBossAttack;
  const isSoloMode = Boolean(soloRoom && !liveRoom);

  const selectedParty = useMemo(() => {
    const byId = new Map<string, OwnedPokemon>();
    for (const p of pool) byId.set(p.id, p);
    const chosen = selectedPartyIds
      .map((id) => byId.get(id))
      .filter((p): p is OwnedPokemon => Boolean(p));
    if (chosen.length > 0) return chosen.slice(0, 6);
    return roster.slice(0, 6);
  }, [pool, roster, selectedPartyIds]);

  const partySignature = selectedParty.map((p) => p.id).join('|');

  useEffect(() => {
    setPartyHp(selectedParty.map((p) => Math.max(20, p.maxHp)));
    setActiveIdx(0);
    setMyEnergy(0);
  }, [partySignature, raid.raidId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const isEgg = raid.eggHatchesAt > now;
  const isArmoredMewtwo = raid.bossSpeciesId === 1500;
  const isEntei = raid.bossSpeciesId === 244;
  const isMew = raid.bossSpeciesId === 151;
  const isRayquaza = raid.bossSpeciesId === 384;
  const isMimikyu = raid.bossSpeciesId === 778;
  const bossSpecies = getSpecies(raid.bossSpeciesId);
  const safeActiveIdx = activeIdx < selectedParty.length ? activeIdx : 0;
  const activePkm = selectedParty[safeActiveIdx] ?? selectedParty[0];
  const myHp = partyHp[safeActiveIdx] ?? activePkm?.maxHp ?? 120;
  const mySpecies = getSpecies(activePkm?.speciesId ?? 25);
  const fastMove = getMove(activePkm?.fastMoveId ?? mySpecies.fastMoveId);
  const chargedMove = getMove(activePkm?.chargedMoveId ?? mySpecies.chargedMoveId);

  // Solo Raid 1-second timer & boss attack loop (no fake teammates — strictly 1-player vs Raid Boss)
  useEffect(() => {
    if (!soloRoom || soloRoom.status !== 'battling') return;

    const timerId = window.setInterval(() => {
      setSoloRoom((prev) => {
        if (!prev || prev.status !== 'battling') return prev;
        const nextSec = Math.max(0, prev.timeRemainingSec - 1);
        return {
          ...prev,
          timeRemainingSec: nextSec,
          status: nextSec <= 0 ? 'defeat' : 'battling',
        };
      });
    }, 1000);

    const isSolgaleo = raid.bossSpeciesId === 791;
    const isLunala = raid.bossSpeciesId === 792;
    const bossMoves = isMimikyu
      ? ['Play Rough', 'Shadow Ball', 'Shadow Claw', 'Shadow Sneak', "Let's Snuggle Forever"]
      : isRayquaza
        ? ['Dragon Ascent', 'Outrage', 'Breaking Swipe', 'Hurricane']
        : isMew
          ? ['Psychic', 'Psyshock', 'Shadow Ball', 'Ice Beam', 'Focus Blast']
          : isEntei
            ? ['Overheat', 'Fire Blast', 'Flamethrower', 'Flame Charge']
            : isSolgaleo
              ? ['Sunsteel Strike', 'Flash Cannon', 'Psychic Fangs']
              : isLunala
                ? ['Moongeist Beam', 'Shadow Ball', 'Psychic']
                : isArmoredMewtwo
                  ? ['Psystrike', 'Dynamic Punch', 'Rock Slide', 'Future Sight']
                  : raid.isExMewtwo
                    ? ['Psystrike', 'Shadow Ball', 'Focus Blast']
                    : ['Hyper Beam', 'Outrage', 'Fire Blast'];

    const bossIntervalId = window.setInterval(() => {
      const moveName = bossMoves[Math.floor(Math.random() * bossMoves.length)];
      const baseDmg = isMimikyu
        ? 16
        : isRayquaza
          ? 24
          : isMew
            ? 20
            : isEntei
              ? 22
              : isArmoredMewtwo
                ? 21
                : raid.isExMewtwo
                  ? 26
                  : 16;
      const damage = baseDmg + Math.floor(Math.random() * 8);
      setSoloBossAttack({
        raidId: raid.raidId,
        damage,
        moveName,
        timestamp: Date.now(),
      });
    }, 3800);

    return () => {
      clearInterval(timerId);
      clearInterval(bossIntervalId);
    };
  }, [soloRoom?.status, raid.raidId, raid.bossSpeciesId, raid.isExMewtwo, isMimikyu, isRayquaza, isMew, isEntei, isArmoredMewtwo]);

  const handleStartSoloRaid = () => {
    if (selectedParty.length === 0) return;
    if (!onConsumeRaidPass()) return;
    const lead = selectedParty[0];
    setPartyHp(selectedParty.map((p) => Math.max(20, p.maxHp)));
    setActiveIdx(0);
    setMyEnergy(0);
    setStatusMsg(lang === 'he' ? `קרב Solo נגד ${bossSpecies.name} התחיל!` : `Solo Raid vs ${bossSpecies.name} started!`);
    setSoloRoom({
      raidId: raid.raidId,
      gymName: raid.gymName,
      bossSpeciesId: raid.bossSpeciesId,
      bossCp: raid.bossCp,
      tier: raid.tier,
      isExMewtwo: raid.isExMewtwo,
      status: 'battling',
      bossHp: raid.bossMaxHp,
      bossMaxHp: raid.bossMaxHp,
      timeRemainingSec: 180,
      participants: [
        {
          uid: trainerUid,
          trainerName,
          team: trainerTeam,
          activeSpeciesId: lead?.speciesId ?? 25,
          activeCp: lead?.cp ?? 500,
          damageDealt: 0,
          ready: true,
        },
      ],
      lastBossAttackAt: 0,
      battleLog: [],
    });
  };

  // React to Raid Boss attacks (server-broadcast or solo battle)
  useEffect(() => {
    if (!effectiveBossAttack || effectiveBossAttack.raidId !== raid.raidId) return;
    if (effectiveBossAttack.timestamp === lastBossAtkTs) return;
    setLastBossAtkTs(effectiveBossAttack.timestamp);

    const dodged = Date.now() < dodgeUntil;
    const dmg = dodged ? Math.max(2, Math.floor(effectiveBossAttack.damage * 0.25)) : effectiveBossAttack.damage;
    if (!dodged) haptics.heavy();
    setAttackVfx((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      color: isMimikyu
        ? '#a855f7'
        : isRayquaza
          ? '#10b981'
          : isMew
            ? '#f472b6'
            : isArmoredMewtwo
              ? '#38bdf8'
              : raid.isExMewtwo
                ? '#c084fc'
                : '#f97316',
      direction: 'enemyToPlayer',
      isCharged: true,
    }));
    setStatusMsg(
      dodged
        ? lang === 'he' ? `התחמקת מ-${effectiveBossAttack.moveName}! (-${dmg} HP)` : `Dodged ${effectiveBossAttack.moveName}! (-${dmg} HP)`
        : `${bossSpecies.name}: ${effectiveBossAttack.moveName}! (-${dmg} HP)`,
    );
    setPartyHp((prev) => {
      const current = prev.length === selectedParty.length
        ? [...prev]
        : selectedParty.map((p) => Math.max(20, p.maxHp));
      const nextHp = Math.max(0, (current[safeActiveIdx] ?? 110) - dmg);
      current[safeActiveIdx] = nextHp;

      if (nextHp <= 0 && selectedParty.length > 0) {
        const nextAliveIdx = current.findIndex((hp, idx) => idx !== safeActiveIdx && hp > 0);
        if (nextAliveIdx !== -1) {
          setActiveIdx(nextAliveIdx);
          setMyEnergy(0);
          return current;
        }
        // All 6 fainted — auto-revive party like Rejoin Battle in Pokémon GO
        setActiveIdx(0);
        setMyEnergy(0);
        setStatusMsg(lang === 'he' ? 'כל הצוות התעלף — הצוות התאושש וחזר לקרב!' : 'Party fainted — rejoined battle with full HP!');
        return selectedParty.map((p) => Math.max(20, p.maxHp));
      }
      return current;
    });
  }, [effectiveBossAttack, lastBossAtkTs, raid.raidId, raid.isExMewtwo, isArmoredMewtwo, isMew, isRayquaza, isMimikyu, dodgeUntil, bossSpecies.name, selectedParty, safeActiveIdx, lang]);

  const handleRaidTap = (isCharged: boolean) => {
    if (!effectiveRoom || effectiveRoom.status !== 'battling' || !activePkm) return;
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

    if (isSoloMode) {
      setSoloRoom((prev) => {
        if (!prev || prev.status !== 'battling') return prev;
        const nextHp = Math.max(0, prev.bossHp - boostedDmg);
        return {
          ...prev,
          bossHp: nextHp,
          status: nextHp <= 0 ? 'victory' : 'battling',
          participants: prev.participants.map((p) =>
            p.uid === trainerUid
              ? { ...p, activeSpeciesId: activePkm.speciesId, damageDealt: p.damageDealt + boostedDmg }
              : p,
          ),
        };
      });
      return;
    }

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
          isMimikyu
            ? 'bg-gradient-to-r from-violet-950 via-slate-900 to-amber-950 border-violet-400/60'
            : isRayquaza
              ? 'bg-gradient-to-r from-emerald-950 via-teal-950 to-amber-950 border-emerald-400/50'
              : isMew
                ? 'bg-gradient-to-r from-pink-950 via-fuchsia-950 to-sky-950 border-pink-400/50'
                : isEntei
                  ? 'bg-gradient-to-r from-orange-950 via-red-950 to-amber-950 border-orange-400/50'
                  : isArmoredMewtwo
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
            {(raid.isExMewtwo || isArmoredMewtwo || isEntei || isMew || isRayquaza || isMimikyu) && (
              <Crown
                className={`w-4 h-4 ${
                  isMimikyu
                    ? 'text-violet-300'
                    : isRayquaza
                      ? 'text-emerald-300'
                      : isMew
                        ? 'text-pink-300'
                        : isEntei
                          ? 'text-amber-300'
                          : isArmoredMewtwo
                            ? 'text-cyan-300'
                            : 'text-fuchsia-300'
                }`}
              />
            )}
            <span className="font-display font-bold text-base text-white">
              {isEgg
                ? lang === 'he' ? 'ביצת Raid ממתינה לבקיעה' : 'Raid Egg Hatching'
                : isMimikyu
                  ? '★4 ALOLA SPOOKY RAID · Mimikyu'
                  : isRayquaza
                    ? '★5 SKY PILLAR RAID · Rayquaza'
                    : isMew
                      ? '★5 MYTHICAL RAID · Mew'
                      : isEntei
                        ? '★5 JOHTO RAID · Entei'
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
          <span>{effectiveRoom?.participants.length ?? 0}</span>
        </div>
      </div>

      {/* Live Raid Boss HP & Timer Bar during battle */}
      {effectiveRoom?.status === 'battling' && (
        <div className="px-4 py-2.5 bg-slate-900 border-b border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-num">
            <span
              className={`font-bold ${
                isMimikyu
                  ? 'text-violet-300'
                  : isRayquaza
                    ? 'text-emerald-300'
                    : isMew
                      ? 'text-pink-300'
                      : isEntei
                        ? 'text-amber-300'
                        : isArmoredMewtwo
                          ? 'text-cyan-300'
                          : 'text-rose-300'
              }`}
            >
              {bossSpecies.name} HP {effectiveRoom.bossHp} / {effectiveRoom.bossMaxHp}
            </span>
            <span className="flex items-center gap-1 text-amber-300 font-bold">
              <Timer className="w-3.5 h-3.5" />
              {formatSec(effectiveRoom.timeRemainingSec)}
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                isMimikyu
                  ? 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300'
                  : isRayquaza
                    ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300'
                    : isMew
                      ? 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400'
                      : isEntei
                        ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500'
                        : isArmoredMewtwo
                          ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500'
                          : raid.isExMewtwo
                            ? 'bg-gradient-to-r from-fuchsia-500 to-purple-400'
                            : 'bg-rose-500'
              }`}
              style={{ width: `${Math.max(0, (effectiveRoom.bossHp / effectiveRoom.bossMaxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* 3D Stage (Mobile Native: Tap Anywhere = Fast Attack, Swipe Left/Right = Dodge during battle!) */}
      <div
        className="relative flex-1 bg-gradient-to-b from-slate-900 via-purple-950/30 to-slate-950 touch-none"
        onPointerDown={(e) => {
          if (effectiveRoom?.status !== 'battling') return;
          stageGestureRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = stageGestureRef.current;
          stageGestureRef.current = null;
          if (!start || effectiveRoom?.status !== 'battling') return;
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
        ) : effectiveRoom?.status === 'battling' && activePkm ? (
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
        {!isEgg && (statusMsg || (effectiveRoom && effectiveRoom.battleLog.length > 0)) && (
          <div className="absolute top-3 left-3 right-3 flex flex-col gap-1 pointer-events-none">
            {statusMsg && (
              <div className="self-center px-3 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 text-xs font-bold text-amber-200">
                {statusMsg}
              </div>
            )}
          </div>
        )}

        {/* Raid Victory Overlay */}
        {effectiveRoom?.status === 'victory' && (
          <div className="absolute inset-0 bg-slate-950/88 flex items-center justify-center p-5 z-20">
            <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-fuchsia-400/50 p-6 text-center shadow-2xl">
              <Crown className="w-12 h-12 text-amber-300 mx-auto mb-2" />
              <h2 className="font-display text-2xl font-bold text-white">
                {lang === 'he' ? `ניצחתם את ${bossSpecies.name}!` : `${bossSpecies.name} Defeated!`}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {isMimikyu
                  ? lang === 'he'
                    ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים · טווח תפיסה CP 1,148–1,215 · ✨ סיכוי 25% למימקיו שייני!'
                    : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust · Catch CP 1,148–1,215 · ✨ 25% Shiny Mimikyu Chance!'
                  : isRayquaza
                    ? lang === 'he'
                      ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים · טווח תפיסה CP 2,102–2,191 · ✨ סיכוי לראקוויזה שייני שחור-זהב!'
                      : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust · Catch CP 2,102–2,191 · ✨ Shiny Black-Gold Rayquaza Chance!'
                    : isMew
                      ? lang === 'he'
                        ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים · טווח תפיסה CP 1,790–1,865 · ✨ סיכוי למיו שייני!'
                        : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust · Catch CP 1,790–1,865 · ✨ Shiny Mew Chance!'
                      : isEntei
                        ? lang === 'he'
                          ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים · טווח תפיסה CP 1,900–1,984 · ✨ סיכוי לשייני!'
                          : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust · Catch CP 1,900–1,984 · ✨ Shiny Chance!'
                        : isArmoredMewtwo
                          ? lang === 'he'
                            ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים · טווח תפיסה CP 1,740–1,821!'
                            : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust · Catch CP 1,740–1,821!'
                          : lang === 'he'
                            ? 'קיבלתם 12 Premier Balls · +3,000 XP · +2,000 אבק כוכבים!'
                            : 'Earned 12 Premier Balls · +3,000 XP · +2,000 Stardust!'}
              </p>

              {/* Participant Damage Board */}
              <div className="mt-4 bg-slate-950/80 rounded-2xl p-3 border border-white/10 space-y-1.5 text-left" dir="ltr">
                {effectiveRoom.participants.map((p) => (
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
                  isMimikyu
                    ? 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 text-slate-950'
                    : isRayquaza
                      ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 text-slate-950'
                      : isMew
                        ? 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400 text-slate-950'
                        : isEntei
                          ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 text-slate-950'
                          : isArmoredMewtwo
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
        {effectiveRoom?.status === 'defeat' && (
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
        <div className="max-w-lg mx-auto">
          {isEgg ? (
            <button
              type="button"
              onClick={onLeaveRaid}
              className="w-full h-13 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-semibold shadow-lg active:scale-[0.98]"
            >
              {lang === 'he' ? 'חזור למפה עד הבקיעה' : 'Return to Map'}
            </button>
          ) : !effectiveRoom ? (
            <div className="space-y-3">
              {/* 6-Pokémon Battle Party Preview & Full-Collection Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs px-0.5">
                  <span className="font-bold text-white tabular-nums">
                    {lang === 'he'
                      ? `צוות הקרב שלך (${selectedParty.length}/${maxPartySize})`
                      : `Your Battle Party (${selectedParty.length}/${maxPartySize})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setPickerTargetSlot(null);
                      setPartyPickerOpen(true);
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-300 font-bold text-xs whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                  >
                    {lang === 'he'
                      ? `בחר ${maxPartySize} מכל הפוקימונים (${pool.length})`
                      : `Pick ${maxPartySize} from All (${pool.length})`}
                  </button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: maxPartySize }).map((_, idx) => {
                    const pkm = selectedParty[idx];
                    const sp = pkm ? getSpecies(pkm.speciesId) : null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          setPickerTargetSlot(idx);
                          setPartyPickerOpen(true);
                        }}
                        className="relative min-h-[68px] rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-white/15 hover:border-emerald-400/60 p-1 flex flex-col items-center justify-center active:scale-95 transition-all"
                        title={pkm && sp ? `${sp.name} CP ${pkm.cp}` : undefined}
                      >
                        <span className="absolute top-0.5 start-1 text-[9px] font-mono-num font-bold text-slate-500">
                          {idx + 1}
                        </span>
                        {pkm && sp ? (
                          <>
                            <PokemonPortrait speciesId={pkm.speciesId} size={34} isShiny={pkm.isShiny} />
                            <span className="text-[9px] font-mono-num font-bold text-emerald-300 tabular-nums mt-0.5">
                              {pkm.cp}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-500">+</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span>
                  {isMimikyu
                    ? lang === 'he'
                      ? 'טווח תפיסה: Lv.20 CP 1,148–1,215 · ✨ סיכוי 25% למימקיו שייני!'
                      : 'Catch Range: Lv.20 CP 1,148–1,215 · ✨ 25% Shiny Mimikyu Chance!'
                    : isRayquaza
                      ? lang === 'he'
                        ? 'טווח תפיסה: Lv.20 CP 2,102–2,191 · ✨ שייני שחור-זהב זמין'
                        : 'Catch Range: Lv.20 CP 2,102–2,191 · ✨ Shiny Black-Gold Available'
                      : isMew
                        ? lang === 'he'
                          ? 'טווח תפיסה: Lv.20 CP 1,790–1,865 · ✨ שייני כחול זמין'
                          : 'Catch Range: Lv.20 CP 1,790–1,865 · ✨ Shiny Mew Chance'
                        : isEntei
                          ? lang === 'he'
                            ? 'טווח תפיסה: Lv.20 CP 1,900–1,984 · ✨ שייני זמין'
                            : 'Catch Range: Lv.20 CP 1,900–1,984 · ✨ Shiny Chance'
                          : isArmoredMewtwo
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

              {wsConnected ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={raidPasses <= 0 || selectedParty.length === 0}
                    onClick={handleStartSoloRaid}
                    className={`w-full h-13 rounded-2xl font-display font-bold text-sm flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-[0.98] ${
                      isMimikyu
                        ? 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 hover:from-violet-300 hover:to-amber-200 text-slate-950'
                        : isRayquaza
                          ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 hover:from-emerald-300 hover:to-amber-200 text-slate-950'
                          : isMew
                            ? 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400 hover:from-pink-300 hover:to-sky-300 text-slate-950'
                            : isEntei
                              ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 hover:from-amber-300 hover:to-red-400 text-slate-950'
                              : isArmoredMewtwo
                                ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500 hover:from-cyan-300 hover:to-purple-400 text-slate-950'
                                : raid.isExMewtwo
                                  ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white'
                                  : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950'
                    } disabled:opacity-40`}
                  >
                    <Swords className="w-4 h-4" />
                    <span>{lang === 'he' ? 'התחל Raid לבד (1 כרטיס)' : 'Battle Solo (1 Pass)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={raidPasses <= 0 || selectedParty.length === 0}
                    onClick={() => onJoinRaid(selectedParty)}
                    className="w-full h-13 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/20 text-white font-display font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98] disabled:opacity-40"
                  >
                    <Users className="w-4 h-4 text-amber-300" />
                    <span>{lang === 'he' ? 'לובי קבוצתי חי (1 כרטיס)' : 'Join Live Co-op (1 Pass)'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={raidPasses <= 0 || selectedParty.length === 0}
                  onClick={handleStartSoloRaid}
                  className={`w-full h-14 rounded-2xl font-display font-bold text-base flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-[0.98] ${
                    isMimikyu
                      ? 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 hover:from-violet-300 hover:to-amber-200 text-slate-950'
                      : isRayquaza
                        ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-300 hover:from-emerald-300 hover:to-amber-200 text-slate-950'
                        : isMew
                          ? 'bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400 hover:from-pink-300 hover:to-sky-300 text-slate-950'
                          : isEntei
                            ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 hover:from-amber-300 hover:to-red-400 text-slate-950'
                            : isArmoredMewtwo
                              ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500 hover:from-cyan-300 hover:to-purple-400 text-slate-950'
                              : raid.isExMewtwo
                                ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white'
                                : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950'
                  } disabled:opacity-40`}
                >
                  <Swords className="w-5 h-5" />
                  <span>{lang === 'he' ? 'התחל Raid לבד — Solo (1 כרטיס)' : 'Start Solo Raid (1 Pass)'}</span>
                </button>
              )}
            </div>
          ) : effectiveRoom.status === 'lobby' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {effectiveRoom.participants.map((p) => (
                  <div
                    key={p.uid}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 border border-white/10 flex items-center gap-2 shrink-0"
                  >
                    <PokemonPortrait speciesId={p.activeSpeciesId} size={24} />
                    <span className="text-xs font-semibold text-white">{p.trainerName}</span>
                  </div>
                ))}
              </div>

              {/* Editable 6-Pokémon Battle Party in Lobby */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-200 tabular-nums">
                    {lang === 'he'
                      ? `צוות הקרב (${selectedParty.length}/${maxPartySize})`
                      : `Battle Party (${selectedParty.length}/${maxPartySize})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setPickerTargetSlot(null);
                      setPartyPickerOpen(true);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-emerald-400/40 text-emerald-300 font-semibold text-xs whitespace-nowrap shrink-0"
                  >
                    {lang === 'he' ? 'החלף 6 פוקימונים' : 'Edit 6 Pokémon'}
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {Array.from({ length: maxPartySize }).map((_, idx) => {
                    const pkm = selectedParty[idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          setPickerTargetSlot(idx);
                          setPartyPickerOpen(true);
                        }}
                        className="relative min-h-[60px] rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-white/15 hover:border-emerald-400/60 p-1 flex flex-col items-center justify-center active:scale-95"
                      >
                        <span className="absolute top-0.5 start-1 text-[9px] font-mono-num text-slate-500">
                          {idx + 1}
                        </span>
                        {pkm ? (
                          <>
                            <PokemonPortrait speciesId={pkm.speciesId} size={30} isShiny={pkm.isShiny} />
                            <span className="text-[9px] font-mono-num text-emerald-300 tabular-nums">
                              {pkm.cp}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-500">+</span>
                        )}
                      </button>
                    );
                  })}
                </div>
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
            <div className="space-y-2.5">
              {/* Live 6-Pokémon Switch Strip */}
              <div className="grid grid-cols-6 gap-1.5">
                {selectedParty.map((pkm, idx) => {
                  const hp = partyHp[idx] ?? pkm.maxHp;
                  const pct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, pkm.maxHp)) * 100)));
                  const isActive = idx === safeActiveIdx;
                  const isFainted = hp <= 0;
                  return (
                    <button
                      key={pkm.id}
                      type="button"
                      disabled={isFainted || isActive}
                      onClick={() => {
                        haptics.tap();
                        setActiveIdx(idx);
                        setMyEnergy(0);
                        setStatusMsg(
                          lang === 'he'
                            ? `החלפת ל-${getSpecies(pkm.speciesId).name}!`
                            : `Switched to ${getSpecies(pkm.speciesId).name}!`,
                        );
                      }}
                      className={`rounded-xl p-1 flex flex-col items-center border transition-all ${
                        isActive
                          ? 'bg-emerald-500/20 border-emerald-400'
                          : isFainted
                            ? 'bg-slate-950/40 border-white/5 opacity-35 grayscale'
                            : 'bg-slate-950/80 border-white/10 hover:border-white/30 active:scale-95'
                      }`}
                    >
                      <PokemonPortrait speciesId={pkm.speciesId} size={26} isShiny={pkm.isShiny} />
                      <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden mt-1">
                        <div
                          className={`h-full ${pct > 45 ? 'bg-emerald-400' : pct > 20 ? 'bg-amber-400' : 'bg-rose-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Trainer Pokémon HP bar */}
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold text-white">
                  {mySpecies.name} (CP {activePkm?.cp}) · {safeActiveIdx + 1}/{selectedParty.length}
                </span>
                <span className="font-mono-num text-emerald-300 font-bold tabular-nums">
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

      {/* Full-Collection 6-Pokémon Party Picker Drawer */}
      {partyPickerOpen && (
        <RaidPartyPickerModal
          allPokemon={pool}
          initialPartyIds={selectedParty.map((p) => p.id)}
          bossSpeciesId={raid.bossSpeciesId}
          lang={lang}
          initialTargetSlot={pickerTargetSlot}
          onConfirm={(ids) => {
            setSelectedPartyIds(ids);
            setPartyPickerOpen(false);
            setPickerTargetSlot(null);
          }}
          onClose={() => {
            setPartyPickerOpen(false);
            setPickerTargetSlot(null);
          }}
        />
      )}
    </div>
  );
};
