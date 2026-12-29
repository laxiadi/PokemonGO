import React, { useState } from 'react';
import { Crown, Swords, Users, X } from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { PokemonPortrait } from './PokemonPortrait';
import type { AppLanguage, GymData, RaidEncounterData } from '../types/game';
import type { SoloBattleTarget } from './BattleArena';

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
  { mode: 'leader', title: 'Roxanne · Rustboro Gym (Hoenn)', speciesId: 299, cp: 1640, level: 24 },
  { mode: 'leader', title: 'Flannery · Lavaridge Gym (Hoenn)', speciesId: 324, cp: 2210, level: 28 },
  { mode: 'leader', title: 'Norman · Petalburg Gym (Hoenn)', speciesId: 289, cp: 2890, level: 32 },
  { mode: 'leader', title: 'Winona · Fortree Gym (Hoenn)', speciesId: 334, cp: 2640, level: 31 },
  { mode: 'leader', title: 'Steven Stone · Champion (Hoenn)', speciesId: 376, cp: 3420, level: 36 },
  { mode: 'leader', title: 'Cynthia · Sinnoh Champion (Gen 4)', speciesId: 445, cp: 3560, level: 38 },
  { mode: 'leader', title: 'Volkner · Sunyshore Gym (Sinnoh)', speciesId: 466, cp: 2980, level: 33 },
  { mode: 'leader', title: 'N · Plasma Castle (Unova Gen 5)', speciesId: 571, cp: 3120, level: 35 },
  { mode: 'leader', title: 'Iris · Unova Champion (Gen 5)', speciesId: 612, cp: 3490, level: 37 },
  { mode: 'leader', title: 'Hala · Melemele Kahuna (Alola)', speciesId: 740, cp: 2380, level: 29 },
  { mode: 'leader', title: 'Olivia · Akala Kahuna (Alola)', speciesId: 745, cp: 2560, level: 31 },
  { mode: 'leader', title: 'Acerola · Thrifty Megamart Trial (Alola)', speciesId: 778, cp: 2740, level: 33 },
  { mode: 'leader', title: 'Prof. Kukui · Alola League (Alola)', speciesId: 727, cp: 3350, level: 36 },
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

  const globalMimikyuRaid: RaidEncounterData = {
    raidId: 'global_mimikyu_raid',
    gymId: 'thrifty_megamart_mimikyu_global',
    gymName: lang === 'he' ? 'סופרמרקט נטוש · רייד ★4 מימקיו (אלולה)' : 'Thrifty Megamart Haunt (Alola ★4)',
    bossSpeciesId: 778,
    tier: 4,
    isExMewtwo: false,
    eggHatchesAt: Date.now() - 60_000,
    endsAt: Date.now() + 60 * 60_000,
    bossMaxHp: 1320,
    bossCp: 24860,
    lat: 0,
    lng: 0,
  };

  const globalEnteiRaid: RaidEncounterData = {
    raidId: 'global_entei_t5',
    gymId: 'burned_tower_entei_global',
    gymName: lang === 'he' ? 'המגדל השרוף · רייד ★5 אנטיי (ג׳וטו)' : 'Burned Tower Volcano (Johto ★5)',
    bossSpeciesId: 244,
    tier: 5,
    isExMewtwo: false,
    eggHatchesAt: Date.now() - 60_000,
    endsAt: Date.now() + 60 * 60_000,
    bossMaxHp: 1680,
    bossCp: 41758,
    lat: 0,
    lng: 0,
  };

  const globalMewRaid: RaidEncounterData = {
    raidId: 'global_mew_t5',
    gymId: 'faraway_island_mew_global',
    gymName: lang === 'he' ? 'מקדש האי הרחוק · רייד ★5 מיו (אגדי)' : 'Faraway Island Shrine (Mythical ★5)',
    bossSpeciesId: 151,
    tier: 5,
    isExMewtwo: false,
    eggHatchesAt: Date.now() - 60_000,
    endsAt: Date.now() + 60 * 60_000,
    bossMaxHp: 1620,
    bossCp: 41695,
    lat: 0,
    lng: 0,
  };

  const globalRayquazaRaid: RaidEncounterData = {
    raidId: 'global_rayquaza_t5',
    gymId: 'sky_pillar_global',
    gymName: lang === 'he' ? 'עמוד השמיים · רייד ★5 ראקוויזה (הואן)' : 'Sky Pillar Summit (Hoenn ★5)',
    bossSpeciesId: 384,
    tier: 5,
    isExMewtwo: false,
    eggHatchesAt: Date.now() - 60_000,
    endsAt: Date.now() + 60 * 60_000,
    bossMaxHp: 1700,
    bossCp: 49808,
    lat: 0,
    lng: 0,
  };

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
      raidId: 'global_raikou_t5',
      gymId: 'burned_tower_raikou_global',
      gymName: lang === 'he' ? 'פסגת הרעם · Johto ★5 Raid' : 'Thunder Spire (Johto ★5)',
      bossSpeciesId: 243,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1640,
      bossCp: 45435,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_suicune_t5',
      gymId: 'burned_tower_suicune_global',
      gymName: lang === 'he' ? 'מעיין הצפון · Johto ★5 Raid' : 'North Wind Spring (Johto ★5)',
      bossSpeciesId: 245,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1620,
      bossCp: 37761,
      lat: 0,
      lng: 0,
    },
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

  const globalHoennRaids: RaidEncounterData[] = [
    {
      raidId: 'global_kyogre_t5',
      gymId: 'seafloor_cavern_global',
      gymName: lang === 'he' ? 'מערת קרקעית הים · Hoenn ★5' : 'Seafloor Cavern (Hoenn ★5)',
      bossSpeciesId: 382,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1720,
      bossCp: 54411,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_groudon_t5',
      gymId: 'cave_of_origin_global',
      gymName: lang === 'he' ? 'מערת המקור · Hoenn ★5' : 'Cave of Origin (Hoenn ★5)',
      bossSpeciesId: 383,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1720,
      bossCp: 54411,
      lat: 0,
      lng: 0,
    },
  ];

  const globalAlolaRaids: RaidEncounterData[] = [
    {
      raidId: 'global_solgaleo_t5',
      gymId: 'altar_of_the_sunne_global',
      gymName: lang === 'he' ? 'מזבח השמש · Alola ★5' : 'Altar of the Sunne (Alola ★5)',
      bossSpeciesId: 791,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1700,
      bossCp: 48120,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_lunala_t5',
      gymId: 'altar_of_the_moone_global',
      gymName: lang === 'he' ? 'מזבח הירח · Alola ★5' : 'Altar of the Moone (Alola ★5)',
      bossSpeciesId: 792,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1700,
      bossCp: 48120,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_tapu_koko_t5',
      gymId: 'ruins_of_conflict_global',
      gymName: lang === 'he' ? 'חורבות העימות · Alola ★5' : 'Ruins of Conflict (Alola ★5)',
      bossSpeciesId: 785,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1580,
      bossCp: 45438,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_zeraora_t5',
      gymId: 'mount_lanakila_global',
      gymName: lang === 'he' ? 'הר לאנאקילה · Alola ★5' : 'Mount Lanakila Summit (Alola ★5)',
      bossSpeciesId: 807,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1600,
      bossCp: 44980,
      lat: 0,
      lng: 0,
    },
  ];

  const globalSinnohRaids: RaidEncounterData[] = [
    {
      raidId: 'global_giratina_t5',
      gymId: 'distortion_world_global',
      gymName: lang === 'he' ? 'עולם העיוותים · Sinnoh ★5' : 'Distortion World (Sinnoh ★5)',
      bossSpeciesId: 487,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1720,
      bossCp: 41776,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_dialga_t5',
      gymId: 'spear_pillar_dialga_global',
      gymName: lang === 'he' ? 'עמוד החנית · Sinnoh ★5' : 'Spear Pillar Time Gate (Sinnoh ★5)',
      bossSpeciesId: 483,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1740,
      bossCp: 53394,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_palkia_t5',
      gymId: 'spear_pillar_palkia_global',
      gymName: lang === 'he' ? 'עמוד החנית · Sinnoh ★5' : 'Spear Pillar Space Rift (Sinnoh ★5)',
      bossSpeciesId: 484,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1740,
      bossCp: 54793,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_darkrai_t5',
      gymId: 'newmoon_island_global',
      gymName: lang === 'he' ? 'אי הירח החדש · Sinnoh ★5' : 'Newmoon Island (Sinnoh ★5)',
      bossSpeciesId: 491,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1680,
      bossCp: 53623,
      lat: 0,
      lng: 0,
    },
  ];

  const globalUnovaRaids: RaidEncounterData[] = [
    {
      raidId: 'global_reshiram_t5',
      gymId: 'dragonspiral_reshiram_global',
      gymName: lang === 'he' ? 'מגדל הדרקון · Unova ★5' : 'Dragonspiral Tower (Unova ★5)',
      bossSpeciesId: 643,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1740,
      bossCp: 53394,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_zekrom_t5',
      gymId: 'dragonspiral_zekrom_global',
      gymName: lang === 'he' ? 'מגדל הברק · Unova ★5' : 'Dragonspiral Spire (Unova ★5)',
      bossSpeciesId: 644,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1740,
      bossCp: 53394,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_kyurem_t5',
      gymId: 'giant_chasm_global',
      gymName: lang === 'he' ? 'התהום הענקית · Unova ★5' : 'Giant Chasm (Unova ★5)',
      bossSpeciesId: 646,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1690,
      bossCp: 44314,
      lat: 0,
      lng: 0,
    },
    {
      raidId: 'global_genesect_t5',
      gymId: 'p2_laboratory_global',
      gymName: lang === 'he' ? 'מעבדת P2 · Unova ★5' : 'P2 Laboratory (Unova ★5)',
      bossSpeciesId: 649,
      tier: 5,
      isExMewtwo: false,
      eggHatchesAt: Date.now() - 60_000,
      endsAt: Date.now() + 60 * 60_000,
      bossMaxHp: 1650,
      bossCp: 47836,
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
              ? lang === 'he' ? 'ריידים לבד ושרת מרובה משתתפים מחוברים' : 'Solo Raids & Live Multiplayer Connected'
              : lang === 'he' ? 'ריידים לבד (Solo) זמינים תמיד · PvP ממתין לשרת חי' : 'Solo Raids always ready · Live PvP connects when online'}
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
            {/* Featured Global Mimikyu ★4 Alola Spooky Raid (CP 24,860 · Boosted 25% Shiny Monochrome Chance!) */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-violet-950 via-slate-900 to-amber-950/85 border-2 border-violet-400/80 shadow-[0_0_30px_rgba(167,139,250,0.34)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <PokemonPortrait speciesId={778} size={68} />
                    <div
                      className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-slate-950/95 border border-amber-300/80 flex items-center justify-center shadow-lg"
                      title={lang === 'he' ? 'תצוגת מימקיו שייני' : 'Shiny Mimikyu Preview'}
                    >
                      <PokemonPortrait speciesId={778} size={26} isShiny />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-violet-300">
                      <Crown className="w-3.5 h-3.5 text-amber-300" />
                      <span>★★★★ ALOLA SPOOKY TIER 4 RAID</span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-white leading-tight" dir="ltr">
                      Mimikyu · CP 24,860
                    </h3>
                    <div className="text-xs text-violet-100/85 mt-0.5">{globalMimikyuRaid.gymName}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/45 text-violet-200 font-mono-num" dir="ltr">
                        Lv.20 CP 1,148–1,215
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-400/25 border border-amber-300/60 text-amber-200">
                        ✨ {lang === 'he' ? 'סיכוי מוגבר למימקיו שייני! (25%)' : 'Boosted Shiny Mimikyu Chance! (25%)'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/70 border border-white/15 text-slate-200">
                        {lang === 'he' ? 'חולשה: רוח / פלדה' : 'Weak: Ghost · Steel'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectRaid(globalMimikyuRaid);
                }}
                className="mt-4 w-full h-12 rounded-2xl bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 hover:from-violet-300 hover:to-amber-200 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
              >
                <Users className="w-4 h-4" />
                <span>{lang === 'he' ? 'היכנס לרייד מימקיו שייני — Mimikyu (★4)' : 'Enter Shiny-Eligible Mimikyu Raid (★4)'}</span>
              </button>
            </div>

            {/* Featured Global Entei ★5 Legendary Raid (Johto Gen 2 — Authentic Pokémon GO CP 41,758 · Overheat) */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-orange-950 via-red-950 to-amber-950 border-2 border-orange-400/75 shadow-[0_0_28px_rgba(249,115,22,0.3)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PokemonPortrait speciesId={244} size={68} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-amber-300">
                      <Crown className="w-3.5 h-3.5 text-amber-300" />
                      <span>★★★★★ JOHTO TIER 5 VOLCANO RAID</span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-white leading-tight" dir="ltr">
                      Entei · CP 41,758
                    </h3>
                    <div className="text-xs text-orange-100/85 mt-0.5">{globalEnteiRaid.gymName}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-200 font-mono-num" dir="ltr">
                        Lv.20 CP 1,900–1,984
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-orange-500/25 border border-orange-400/45 text-orange-200">
                        ✨ {lang === 'he' ? 'שייני זמין!' : 'Shiny Available!'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/70 border border-white/15 text-slate-200">
                        {lang === 'he' ? 'חולשה: מים / אדמה / אבן' : 'Weak: Water · Ground · Rock'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectRaid(globalEnteiRaid);
                }}
                className="mt-4 w-full h-12 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 hover:from-amber-300 hover:to-red-400 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
              >
                <Users className="w-4 h-4" />
                <span>{lang === 'he' ? 'היכנס לרייד אנטיי — Entei (★5)' : 'Enter Entei Legendary Raid (★5)'}</span>
              </button>
            </div>

            {/* Featured Global Mew ★5 Mythical Raid (CP 41,695 · Psychic & Psyshock · Shiny Available!) */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-pink-950 via-fuchsia-950/90 to-sky-950 border-2 border-pink-400/75 shadow-[0_0_28px_rgba(244,114,182,0.3)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PokemonPortrait speciesId={151} size={68} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-pink-300">
                      <Crown className="w-3.5 h-3.5 text-pink-300" />
                      <span>★★★★★ MYTHICAL TIER 5 RAID</span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-white leading-tight" dir="ltr">
                      Mew · CP 41,695
                    </h3>
                    <div className="text-xs text-pink-100/85 mt-0.5">{globalMewRaid.gymName}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-pink-500/20 border border-pink-400/45 text-pink-200 font-mono-num" dir="ltr">
                        Lv.20 CP 1,790–1,865
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/25 border border-sky-400/45 text-sky-200">
                        ✨ {lang === 'he' ? 'מיו שייני כחול זמין!' : 'Shiny Blue Mew Available!'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/70 border border-white/15 text-slate-200">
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
                  onSelectRaid(globalMewRaid);
                }}
                className="mt-4 w-full h-12 rounded-2xl bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400 hover:from-pink-300 hover:to-sky-300 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
              >
                <Users className="w-4 h-4" />
                <span>{lang === 'he' ? 'היכנס לרייד מיו — Mew (★5)' : 'Enter Mew Mythical Raid (★5)'}</span>
              </button>
            </div>

            {/* Featured Global Rayquaza ★5 Sky Pillar Raid (CP 49,808 · Dragon Ascent · Shiny Black-Gold Available!) */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950 via-slate-900 to-amber-950/75 border-2 border-emerald-400/75 shadow-[0_0_28px_rgba(16,185,129,0.3)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PokemonPortrait speciesId={384} size={68} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-emerald-300">
                      <Crown className="w-3.5 h-3.5 text-amber-300" />
                      <span>★★★★★ HOENN SKY PILLAR TIER 5 RAID</span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold text-white leading-tight" dir="ltr">
                      Rayquaza · CP 49,808
                    </h3>
                    <div className="text-xs text-emerald-100/85 mt-0.5">{globalRayquazaRaid.gymName}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-mono-num" dir="ltr">
                        Lv.20 CP 2,102–2,191
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/45 text-amber-200">
                        ✨ {lang === 'he' ? 'שייני שחור-זהב זמין!' : 'Shiny Black-Gold Available!'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-900/70 border border-white/15 text-slate-200">
                        {lang === 'he' ? 'חולשה: קרח (4×) / דרקון / אבן' : 'Weak: Ice (4×) · Dragon · Rock'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectRaid(globalRayquazaRaid);
                }}
                className="mt-4 w-full h-12 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-400 hover:from-emerald-300 hover:to-amber-300 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98]"
              >
                <Users className="w-4 h-4" />
                <span>{lang === 'he' ? 'היכנס לרייד ראקוויזה — Rayquaza (★5)' : 'Enter Rayquaza Legendary Raid (★5)'}</span>
              </button>
            </div>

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

            {/* Featured Hoenn Legendary Weather Duo Raids (Kyogre & Groudon) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {globalHoennRaids.map((hr) => {
                const sp = getSpecies(hr.bossSpeciesId);
                const isRay = hr.bossSpeciesId === 384;
                const isGroudon = hr.bossSpeciesId === 383;
                return (
                  <div
                    key={hr.raidId}
                    className={`p-3 rounded-3xl border shadow-lg flex flex-col justify-between gap-2.5 ${
                      isRay
                        ? 'bg-gradient-to-br from-emerald-950 via-slate-900 to-amber-950/60 border-emerald-400/60'
                        : isGroudon
                          ? 'bg-gradient-to-br from-red-950 via-orange-950 to-slate-900 border-red-400/55'
                          : 'bg-gradient-to-br from-blue-950 via-cyan-950 to-slate-900 border-cyan-400/55'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <PokemonPortrait speciesId={hr.bossSpeciesId} size={48} />
                      <div className="min-w-0">
                        <div className={`text-[10px] font-extrabold uppercase ${isRay ? 'text-emerald-300' : isGroudon ? 'text-red-300' : 'text-cyan-300'}`}>
                          HOENN ★5 LEGENDARY
                        </div>
                        <div className="font-display text-sm font-bold text-white truncate" dir="ltr">
                          {sp.name} · CP {hr.bossCp.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-300 truncate">{hr.gymName}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectRaid(hr);
                      }}
                      className={`w-full h-8 rounded-xl font-bold text-xs ${
                        isRay
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                          : isGroudon
                            ? 'bg-red-500 hover:bg-red-400 text-white'
                            : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      }`}
                    >
                      {lang === 'he' ? `הילחם ב-${sp.name}` : `Challenge ${sp.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Featured Sinnoh (Gen 4) ★5 Legendary Raids (Giratina, Dialga, Palkia & Darkrai) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {globalSinnohRaids.map((sr) => {
                const sp = getSpecies(sr.bossSpeciesId);
                const isGiratina = sr.bossSpeciesId === 487;
                const isDialga = sr.bossSpeciesId === 483;
                const isPalkia = sr.bossSpeciesId === 484;
                return (
                  <div
                    key={sr.raidId}
                    className={`p-3.5 rounded-3xl border shadow-lg flex flex-col justify-between gap-3 ${
                      isGiratina
                        ? 'bg-gradient-to-br from-slate-950 via-indigo-950 to-amber-950/50 border-indigo-400/65'
                        : isDialga
                          ? 'bg-gradient-to-br from-blue-950 via-slate-900 to-sky-950 border-sky-400/60'
                          : isPalkia
                            ? 'bg-gradient-to-br from-fuchsia-950 via-purple-950 to-slate-900 border-fuchsia-400/60'
                            : 'bg-gradient-to-br from-zinc-950 via-red-950/80 to-slate-900 border-rose-400/55'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <PokemonPortrait speciesId={sr.bossSpeciesId} size={52} />
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold uppercase text-indigo-300">
                          SINNOH (GEN 4) ★5 LEGENDARY
                        </div>
                        <div className="font-display text-base font-bold text-white truncate" dir="ltr">
                          {sp.name} · CP {sr.bossCp.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">{sr.gymName}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectRaid(sr);
                      }}
                      className={`w-full h-9 rounded-xl font-bold text-xs ${
                        isGiratina
                          ? 'bg-indigo-400 hover:bg-indigo-300 text-slate-950'
                          : isDialga
                            ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                            : isPalkia
                              ? 'bg-fuchsia-400 hover:bg-fuchsia-300 text-slate-950'
                              : 'bg-rose-400 hover:bg-rose-300 text-slate-950'
                      }`}
                    >
                      {lang === 'he' ? `הצטרף ל-Raid של ${sp.name}` : `Join ${sp.name} Raid`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Featured Unova (Gen 5) ★5 Legendary Raids (Reshiram, Zekrom, Kyurem & Genesect) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {globalUnovaRaids.map((ur) => {
                const sp = getSpecies(ur.bossSpeciesId);
                const isReshiram = ur.bossSpeciesId === 643;
                const isZekrom = ur.bossSpeciesId === 644;
                const isKyurem = ur.bossSpeciesId === 646;
                return (
                  <div
                    key={ur.raidId}
                    className={`p-3.5 rounded-3xl border shadow-lg flex flex-col justify-between gap-3 ${
                      isReshiram
                        ? 'bg-gradient-to-br from-amber-950 via-orange-950 to-slate-900 border-amber-300/65'
                        : isZekrom
                          ? 'bg-gradient-to-br from-slate-950 via-cyan-950 to-blue-950 border-cyan-400/60'
                          : isKyurem
                            ? 'bg-gradient-to-br from-sky-950 via-slate-900 to-indigo-950 border-sky-300/55'
                            : 'bg-gradient-to-br from-purple-950 via-slate-900 to-rose-950/60 border-purple-400/55'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <PokemonPortrait speciesId={ur.bossSpeciesId} size={52} />
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold uppercase text-amber-300">
                          UNOVA (GEN 5) ★5 LEGENDARY
                        </div>
                        <div className="font-display text-base font-bold text-white truncate" dir="ltr">
                          {sp.name} · CP {ur.bossCp.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">{ur.gymName}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectRaid(ur);
                      }}
                      className={`w-full h-9 rounded-xl font-bold text-xs ${
                        isReshiram
                          ? 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                          : isZekrom
                            ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                            : isKyurem
                              ? 'bg-sky-300 hover:bg-sky-200 text-slate-950'
                              : 'bg-purple-400 hover:bg-purple-300 text-slate-950'
                      }`}
                    >
                      {lang === 'he' ? `הצטרף ל-Raid של ${sp.name}` : `Join ${sp.name} Raid`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Featured Alola (Gen 7) ★5 Legendary Raids (Solgaleo, Lunala, Tapu Koko & Zeraora) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {globalAlolaRaids.map((ar) => {
                const sp = getSpecies(ar.bossSpeciesId);
                const isSolgaleo = ar.bossSpeciesId === 791;
                const isLunala = ar.bossSpeciesId === 792;
                const isTapu = ar.bossSpeciesId === 785;
                return (
                  <div
                    key={ar.raidId}
                    className={`p-3.5 rounded-3xl border shadow-lg flex flex-col justify-between gap-3 ${
                      isSolgaleo
                        ? 'bg-gradient-to-br from-amber-950 via-orange-950 to-slate-900 border-amber-400/60'
                        : isLunala
                          ? 'bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 border-indigo-400/60'
                          : isTapu
                            ? 'bg-gradient-to-br from-yellow-950 via-orange-950 to-slate-900 border-yellow-400/55'
                            : 'bg-gradient-to-br from-sky-950 via-amber-950/70 to-slate-900 border-sky-400/55'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <PokemonPortrait speciesId={ar.bossSpeciesId} size={52} />
                      <div className="min-w-0">
                        <div
                          className={`text-[10px] font-extrabold uppercase ${
                            isSolgaleo
                              ? 'text-amber-300'
                              : isLunala
                                ? 'text-indigo-300'
                                : isTapu
                                  ? 'text-yellow-300'
                                  : 'text-sky-300'
                          }`}
                        >
                          ALOLA (GEN 7) ★5 LEGENDARY
                        </div>
                        <div className="font-display text-base font-bold text-white truncate" dir="ltr">
                          {sp.name} · CP {ar.bossCp.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">{ar.gymName}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectRaid(ar);
                      }}
                      className={`w-full h-9 rounded-xl font-bold text-xs ${
                        isSolgaleo
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : isLunala
                            ? 'bg-indigo-400 hover:bg-indigo-300 text-slate-950'
                            : isTapu
                              ? 'bg-yellow-400 hover:bg-yellow-300 text-slate-950'
                              : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                      }`}
                    >
                      {lang === 'he' ? `הצטרף ל-Raid של ${sp.name}` : `Join ${sp.name} Raid`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Featured Johto Legendary Raids (Raikou, Suicune, Lugia & Ho-Oh — Gen 2!) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {globalJohtoRaids.map((jr) => {
                const sp = getSpecies(jr.bossSpeciesId);
                const isHoOh = jr.bossSpeciesId === 250;
                const isRaikou = jr.bossSpeciesId === 243;
                const isSuicune = jr.bossSpeciesId === 245;
                return (
                  <div
                    key={jr.raidId}
                    className={`p-3.5 rounded-3xl border shadow-lg flex flex-col justify-between gap-3 ${
                      isHoOh
                        ? 'bg-gradient-to-br from-amber-950 via-rose-950 to-slate-900 border-amber-400/50'
                        : isRaikou
                          ? 'bg-gradient-to-br from-yellow-950 via-amber-950 to-slate-900 border-yellow-400/50'
                          : isSuicune
                            ? 'bg-gradient-to-br from-cyan-950 via-blue-950 to-slate-900 border-cyan-400/50'
                            : 'bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-900 border-sky-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <PokemonPortrait speciesId={jr.bossSpeciesId} size={52} />
                      <div className="min-w-0">
                        <div
                          className={`text-[10px] font-extrabold uppercase ${
                            isHoOh
                              ? 'text-amber-300'
                              : isRaikou
                                ? 'text-yellow-300'
                                : isSuicune
                                  ? 'text-cyan-300'
                                  : 'text-sky-300'
                          }`}
                        >
                          JOHTO (GEN 2) ★5 LEGENDARY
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
                          : isRaikou
                            ? 'bg-yellow-400 hover:bg-yellow-300 text-slate-950'
                            : isSuicune
                              ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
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
