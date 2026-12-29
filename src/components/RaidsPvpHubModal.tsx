import React, { useState } from 'react';
import { Crown, Swords, Users, X } from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { PokemonPortrait } from './PokemonPortrait';
import type { AppLanguage, GymData, RaidEncounterData } from '../types/game';
import type { SoloBattleTarget } from './BattleArena';
import { isStaticHost } from '../utils/staticHost';

interface RaidsPvpHubModalProps {
  gyms: GymData[];
  wsConnected: boolean;
  pvpError: string | null;
  onSelectRaid: (raid: RaidEncounterData) => void;
  onCreatePvP: () => void;
  onJoinPvP: (code: string) => void;
  onStartLeaderBattle: (target: SoloBattleTarget) => void;
  onClose: () => void;
  lang: AppLanguage;
}

const GYM_LEADERS: SoloBattleTarget[] = [
  { mode: 'leader', title: 'Brock · Pewter Gym (Kanto)', speciesId: 95, cp: 1420, level: 22 },
  { mode: 'leader', title: 'Misty · Cerulean Gym (Kanto)', speciesId: 121, cp: 1850, level: 25 },
  { mode: 'leader', title: 'Lt. Surge · Vermilion Gym (Kanto)', speciesId: 26, cp: 1920, level: 26 },
  { mode: 'leader', title: 'Sabrina · Saffron Gym (Kanto)', speciesId: 65, cp: 2450, level: 30 },
  { mode: 'leader', title: 'Giovanni · Viridian Gym (Kanto)', speciesId: 112, cp: 2780, level: 32 },
  { mode: 'leader', title: 'Falkner · Violet Gym (Johto)', speciesId: 164, cp: 1560, level: 23 },
  { mode: 'leader', title: 'Whitney · Goldenrod Gym (Johto)', speciesId: 241, cp: 2180, level: 27 },
  { mode: 'leader', title: 'Morty · Ecruteak Gym (Johto)', speciesId: 200, cp: 2340, level: 29 },
  { mode: 'leader', title: 'Jasmine · Olivine Gym (Johto)', speciesId: 208, cp: 2680, level: 31 },
  { mode: 'leader', title: 'Clair · Blackthorn Gym (Johto)', speciesId: 230, cp: 2960, level: 34 },
];

export const RaidsPvpHubModal: React.FC<RaidsPvpHubModalProps> = ({
  gyms,
  wsConnected,
  pvpError,
  onSelectRaid,
  onCreatePvP,
  onJoinPvP,
  onStartLeaderBattle,
  onClose,
  lang,
}) => {
  const [tab, setTab] = useState<'raids' | 'pvp' | 'leaders'>('raids');
  const [roomCodeInput, setRoomCodeInput] = useState('');

  const globalArmoredMewtwoRaid: RaidEncounterData = {
    raidId: 'global_armored_mewtwo_t5',
    gymId: 'new_island_armored_global',
    gymName: lang === 'he' ? 'מבצר האי החדש · רייד ★5 מיוטו משוריין' : 'New Island Armor Fortress (Global ★5)',
    bossSpeciesId: 1500,
    tier: 5,
    isExMewtwo: false,
    eggHatchesAt: Date.now() - 60_000,
    endsAt: Date.now() + 60 * 60_000,
    bossMaxHp: 1750,
    bossCp: 41299,
    lat: 0,
    lng: 0,
  };

  const globalMewtwoRaid: RaidEncounterData = {
    raidId: 'global_mewtwo_ex',
    gymId: 'cerulean_cave_global',
    gymName: lang === 'he' ? 'מערת סרוליאן · EX Raid עולמי' : 'Cerulean Cave EX Citadel (Global)',
    bossSpeciesId: 150,
    tier: 6,
    isExMewtwo: true,
    eggHatchesAt: Date.now() - 60_000,
    endsAt: Date.now() + 60 * 60_000,
    bossMaxHp: 1800,
    bossCp: 54148,
    lat: 0,
    lng: 0,
  };

  const globalJohtoRaids: RaidEncounterData[] = [
    {
      raidId: 'global_lugia_t5',
      gymId: 'whirl_islands_global',
      gymName: lang === 'he' ? 'איי המערבולת · Johto ★5 Raid' : 'Whirl Islands Sanctuary (Johto ★5)',
      bossSpeciesId: 249,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1550,
      bossCp: 45925,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_hooh_t5',
      gymId: 'bell_tower_global',
      gymName: lang === 'he' ? 'מגדל הפעמון · Johto ★5 Raid' : 'Bell Tower Summit (Johto ★5)',
      bossSpeciesId: 250,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1620,
      bossCp: 50064,
      lat: 0,
      lng: 0,
    },
  ];

  const nearbyRaids = gyms.map((g) => g.raid).filter((r): r is RaidEncounterData => Boolean(r));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            {lang === 'he' ? 'ריידים וקרבות מרובי משתתפים' : 'Multiplayer Raids & Battles'}
          </h2>
          <div className="text-xs text-slate-400">
            {wsConnected
              ? lang === 'he' ? 'שרת Multiplayer מחובר בזמן אמת' : 'Live Multiplayer Server Connected'
              : isStaticHost()
                ? lang === 'he'
                  ? 'ריידים ו-PvP חיים זמינים כשמריצים את שרת המשחק'
                  : 'Live raids and PvP need the game server'
                : lang === 'he' ? 'מתחבר לשרת...' : 'Connecting to server...'}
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

      {/* Tabs */}
      <div className="px-4 py-2.5 bg-slate-900/70 border-b border-white/10 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setTab('raids')}
          className={`h-10 rounded-xl text-xs font-bold ${
            tab === 'raids' ? 'bg-fuchsia-500 text-white' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {lang === 'he' ? 'Raids & Mewtwo' : 'Raids & Mewtwo'}
        </button>
        <button
          type="button"
          onClick={() => setTab('pvp')}
          className={`h-10 rounded-xl text-xs font-bold ${
            tab === 'pvp' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {lang === 'he' ? 'PvP נגד שחקנים' : 'Live PvP'}
        </button>
        <button
          type="button"
          onClick={() => setTab('leaders')}
          className={`h-10 rounded-xl text-xs font-bold ${
            tab === 'leaders' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {lang === 'he' ? 'מנהיגי מכון' : 'Gym Leaders'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-safe max-w-2xl mx-auto w-full space-y-3">
        {tab === 'raids' && (
          <>
            {/* Featured Global Armored Mewtwo ★5 Special Raid (Authentic Pokémon GO CP 41,299 · Psystrike) */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-slate-800 via-indigo-950 to-purple-950 border-2 border-cyan-400/60 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PokemonPortrait speciesId={1500} size={66} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-cyan-300">
                      <Crown className="w-3.5 h-3.5 text-cyan-300" />
                      <span>★★★★★ TIER 5 SPECIAL RAID</span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-white leading-tight" dir="ltr">
                      Armored Mewtwo · CP 41,299
                    </h3>
                    <div className="text-xs text-slate-300 mt-0.5">{globalArmoredMewtwoRaid.gymName}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono-num" dir="ltr">
                        Lv.20 CP 1,740–1,821
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/25 border border-purple-400/40 text-purple-200">
                        Psystrike · DEF 278
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/70 border border-white/15 text-slate-300">
                        {lang === 'he' ? 'חולשה: אופל / רוח / חרק' : 'Weak: Dark · Ghost · Bug'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectRaid(globalArmoredMewtwoRaid);
                }}
                className="mt-4 w-full h-12 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-purple-500 hover:from-cyan-300 hover:to-purple-400 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
              >
                <Users className="w-4 h-4" />
                <span>{lang === 'he' ? 'היכנס לרייד מיוטו משוריין (★5)' : 'Enter Armored Mewtwo Raid (★5)'}</span>
              </button>
            </div>

            {/* Featured Global Mewtwo EX Raid */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-purple-950 via-slate-900 to-fuchsia-950 border border-fuchsia-400/50 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PokemonPortrait speciesId={150} size={60} />
                  <div>
                    <div className="flex items-center gap-1 text-xs font-bold text-fuchsia-300">
                      <Crown className="w-4 h-4" />
                      <span>SPECIAL EX RAID</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white" dir="ltr">
                      Mewtwo · CP 54,148
                    </h3>
                    <div className="text-xs text-slate-300">{globalMewtwoRaid.gymName}</div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectRaid(globalMewtwoRaid);
                }}
                className="mt-4 w-full h-11 rounded-2xl bg-fuchsia-500 hover:bg-fuchsia-400 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4" />
                <span>{lang === 'he' ? 'היכנס ל-Mewtwo EX Raid' : 'Enter Mewtwo EX Raid'}</span>
              </button>
            </div>

            {/* Featured Johto Legendary Raids (Lugia & Ho-Oh) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {globalJohtoRaids.map((jr) => {
                const sp = getSpecies(jr.bossSpeciesId);
                const isHoOh = jr.bossSpeciesId === 250;
                return (
                  <div
                    key={jr.raidId}
                    className={`p-3.5 rounded-3xl border shadow-lg flex flex-col justify-between gap-3 ${
                      isHoOh
                        ? 'bg-gradient-to-br from-amber-950 via-rose-950 to-slate-900 border-amber-400/50'
                        : 'bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-900 border-sky-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <PokemonPortrait speciesId={jr.bossSpeciesId} size={52} />
                      <div className="min-w-0">
                        <div className={`text-[10px] font-extrabold uppercase ${isHoOh ? 'text-amber-300' : 'text-sky-300'}`}>
                          JOHTO ★5 LEGENDARY
                        </div>
                        <div className="font-display text-base font-bold text-white truncate" dir="ltr">
                          {sp.name} · CP {jr.bossCp.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">{jr.gymName}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectRaid(jr);
                      }}
                      className={`w-full h-9 rounded-xl font-bold text-xs ${
                        isHoOh
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                      }`}
                    >
                      {lang === 'he' ? `הצטרף ל-Raid של ${sp.name}` : `Join ${sp.name} Raid`}
                    </button>
                  </div>
                );
              })}
            </div>

            <h4 className="text-xs font-semibold text-slate-400 pt-2">
              {lang === 'he' ? 'Raids פעילים וביצים קרובות אליך במפה' : 'Nearby Map Raids & Hatching Eggs'}
            </h4>

            {nearbyRaids.map((r) => {
              const boss = getSpecies(r.bossSpeciesId);
              const isEgg = r.eggHatchesAt > Date.now();
              return (
                <div
                  key={r.raidId}
                  className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    {isEgg ? (
                      <div className="w-12 h-12 rounded-2xl bg-amber-950 border border-amber-400 flex items-center justify-center text-xs font-bold text-amber-300">
                        EGG
                      </div>
                    ) : (
                      <PokemonPortrait speciesId={boss.id} size={48} />
                    )}
                    <div>
                      <div className="text-sm font-bold text-white" dir="ltr">
                        {isEgg ? `Tier ${r.tier} Raid Egg` : `${boss.name} · CP ${r.bossCp.toLocaleString()}`}
                      </div>
                      <div className="text-xs text-slate-400">{r.gymName}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectRaid(r);
                    }}
                    className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0"
                  >
                    {isEgg
                      ? lang === 'he' ? 'צפה בביצה' : 'Inspect Egg'
                      : lang === 'he' ? 'הצטרף' : 'Join'}
                  </button>
                </div>
              );
            })}
          </>
        )}

        {tab === 'pvp' && (
          <div className="space-y-4">
            <div className="p-5 rounded-3xl bg-slate-900 border border-sky-400/30 space-y-3">
              <div className="flex items-center gap-2 text-sky-300 font-bold text-sm">
                <Swords className="w-5 h-5" />
                <span>{lang === 'he' ? 'קרב PvP בזמן אמת מול מאמן אחר' : 'Real-Time PvP Trainer Battle'}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {lang === 'he'
                  ? 'פתח חדר קרב 3 על 3 עם קוד ייחודי, שלח את הקוד לחבר (או פתח בלשונית נוספת) והילחמו בזמן אמת עם מתקפות מיוחדות ו-2 מגני הגנה.'
                  : 'Create a live 3v3 battle room with a 6-character code, share it with a friend, and battle in real time with Charged Moves and 2 Protect Shields.'}
              </p>
              <button
                type="button"
                disabled={!wsConnected}
                onClick={() => {
                  onClose();
                  onCreatePvP();
                }}
                className="w-full h-12 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
              >
                {lang === 'he' ? 'צור חדר קרב PvP חדש' : 'Create Live PvP Room'}
              </button>
            </div>

            <div className="p-5 rounded-3xl bg-slate-900 border border-white/10 space-y-3">
              <div className="text-sm font-bold text-white">
                {lang === 'he' ? 'הצטרף לחדר קיים עם קוד' : 'Join Existing PvP Room'}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  dir="ltr"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="flex-1 h-11 px-4 rounded-xl bg-slate-950 border border-white/15 font-mono-num text-base tracking-widest text-white uppercase focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={!wsConnected || roomCodeInput.trim().length < 4}
                  onClick={() => {
                    onJoinPvP(roomCodeInput.trim());
                    onClose();
                  }}
                  className="h-11 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
                >
                  {lang === 'he' ? 'הצטרף' : 'Join'}
                </button>
              </div>
              {pvpError && <div className="text-xs text-rose-400 font-semibold">{pvpError}</div>}
            </div>
          </div>
        )}

        {tab === 'leaders' && (
          <div className="space-y-2.5">
            {GYM_LEADERS.map((leader) => {
              const sp = getSpecies(leader.speciesId);
              return (
                <div
                  key={leader.title}
                  className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <PokemonPortrait speciesId={sp.id} size={48} />
                    <div dir="ltr">
                      <div className="text-sm font-bold text-white">{leader.title}</div>
                      <div className="text-xs text-amber-300 font-mono-num">
                        Ace: {sp.name} · CP {leader.cp}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartLeaderBattle(leader);
                    }}
                    className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0"
                  >
                    {lang === 'he' ? 'הילחם' : 'Battle'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
