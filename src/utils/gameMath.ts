import { POKEMON_151, RAID_BOSS_POOLS, getSpecies } from '../data/pokemon151';
import { getTypeEffectiveness } from '../data/typeChart';
import { getMove } from '../data/moves';
import type {
  AchievementBadge,
  BallType,
  BerryType,
  BiomeType,
  DailyQuest,
  GymData,
  OwnedPokemon,
  PokeStopData,
  PokemonSpecies,
  RaidEncounterData,
  TeamId,
  WildSpawn,
} from '../types/game';

// Accurate Pokémon GO CP Multiplier table (levels 1..40)
const CPM_TABLE: number[] = [
  0.094, 0.1664, 0.2157, 0.2557, 0.2902, 0.3211, 0.3492, 0.3752, 0.3996, 0.4225,
  0.4431, 0.4628, 0.4817, 0.4999, 0.5174, 0.5344, 0.5508, 0.5668, 0.5823, 0.5974,
  0.6122, 0.6266, 0.6407, 0.6544, 0.6679, 0.6812, 0.6941, 0.7069, 0.7194, 0.7317,
  0.7378, 0.7438, 0.7498, 0.7557, 0.7616, 0.7674, 0.7732, 0.7789, 0.7846, 0.7903,
];

export function getCpm(level: number): number {
  const idx = Math.max(0, Math.min(CPM_TABLE.length - 1, Math.round(level) - 1));
  return CPM_TABLE[idx];
}

export function calculateCp(
  species: PokemonSpecies,
  level: number,
  ivAtk: number,
  ivDef: number,
  ivSta: number,
): number {
  const cpm = getCpm(level);
  const atk = species.baseAtk + ivAtk;
  const def = species.baseDef + ivDef;
  const sta = species.baseSta + ivSta;
  const raw = Math.floor((atk * Math.sqrt(def) * Math.sqrt(sta) * cpm * cpm) / 10);
  return Math.max(10, raw);
}

export function calculateMaxHp(species: PokemonSpecies, level: number, ivSta: number): number {
  const cpm = getCpm(level);
  return Math.max(15, Math.floor((species.baseSta + ivSta) * cpm));
}

export function calculateDamage(
  attackerSpecies: PokemonSpecies,
  attackerLevel: number,
  attackerIvAtk: number,
  defenderSpecies: PokemonSpecies,
  defenderLevel: number,
  defenderIvDef: number,
  moveId: string,
): { damage: number; effectiveness: number; stab: boolean } {
  const move = getMove(moveId);
  const atkStat = (attackerSpecies.baseAtk + attackerIvAtk) * getCpm(attackerLevel);
  const defStat = Math.max(1, (defenderSpecies.baseDef + defenderIvDef) * getCpm(defenderLevel));
  const stab = attackerSpecies.types.includes(move.type);
  const effectiveness = getTypeEffectiveness(move.type, defenderSpecies.types);
  const dmg = Math.floor(0.5 * move.power * (atkStat / defStat) * (stab ? 1.2 : 1.0) * effectiveness) + 1;
  return { damage: Math.max(1, dmg), effectiveness, stab };
}

export function calculateCatchProbability(params: {
  species: PokemonSpecies;
  level: number;
  ball: BallType;
  berry: BerryType | null;
  throwBonus: 'normal' | 'nice' | 'great' | 'excellent';
  isCurveball: boolean;
  hpRatio?: number; // Lower HP after battling boosts catch rate!
}): number {
  if (params.ball === 'masterball') return 1.0;

  const ballMult: Record<BallType, number> = {
    pokeball: 1.0,
    premierball: 1.35,
    greatball: 1.5,
    ultraball: 2.0,
    masterball: 255,
  };
  const throwMult = {
    normal: 1.0,
    nice: 1.2,
    great: 1.5,
    excellent: 1.85,
  }[params.throwBonus];

  const berryMult = params.berry === 'razz' ? 1.5 : 1.0;
  const curveMult = params.isCurveball ? 1.35 : 1.0;
  const weakenBonus = params.hpRatio !== undefined ? 1 + (1 - params.hpRatio) * 0.65 : 1.0;

  const cpm = getCpm(params.level);
  const base = Math.min(0.85, params.species.catchRate / (1.35 * cpm + 0.35));
  const totalMult = ballMult[params.ball] * throwMult * berryMult * curveMult * weakenBonus;
  const prob = 1 - Math.pow(1 - Math.min(0.95, base), totalMult);
  return Math.max(0.08, Math.min(0.97, prob));
}

export function getXpForNextLevel(level: number): number {
  return Math.floor(1000 * Math.pow(level, 1.35));
}

export function applyXp(level: number, xp: number, gainedXp: number): { level: number; xp: number; leveledUp: boolean } {
  let curLevel = level;
  let curXp = xp + gainedXp;
  let leveledUp = false;
  while (curLevel < 50 && curXp >= getXpForNextLevel(curLevel)) {
    curXp -= getXpForNextLevel(curLevel);
    curLevel += 1;
    leveledUp = true;
  }
  return { level: curLevel, xp: curXp, leveledUp };
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Deterministic seeded PRNG for consistent PokéStops & Gyms per geographic cell
function seededHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function detectBiome(lat: number, lng: number): BiomeType {
  const hour = new Date().getHours();
  if (hour >= 21 || hour < 5) {
    if (seededHash(`night:${Math.floor(lat * 200)}:${Math.floor(lng * 200)}`) > 0.55) {
      return 'night';
    }
  }
  const biomes: BiomeType[] = ['urban', 'park', 'water', 'mountain', 'coast', 'industrial'];
  const h = seededHash(`biome:${Math.floor(lat * 120)}:${Math.floor(lng * 120)}`);
  return biomes[Math.floor(h * biomes.length)];
}

export const BIOME_LABELS: Record<BiomeType, { he: string; en: string; color: string }> = {
  urban: { he: 'אזור עירוני', en: 'Urban Zone', color: '#94a3b8' },
  park: { he: 'פארק ויער', en: 'Park & Forest', color: '#22c55e' },
  water: { he: 'מקור מים', en: 'Waterfront', color: '#38bdf8' },
  mountain: { he: 'הרים וסלעים', en: 'Highland Rock', color: '#d97706' },
  coast: { he: 'חוף ים', en: 'Coastal Zone', color: '#06b6d4' },
  industrial: { he: 'אזור תעשייה וחשמל', en: 'Power District', color: '#facc15' },
  night: { he: 'לילה ומסתורין', en: 'Twilight Haunt', color: '#a855f7' },
};

const STOP_NAMES = [
  'Kanto Memorial Fountain',
  'Viridian Trail Marker',
  'Cerulean Plaza Statue',
  'Celadon Botanical Arch',
  'Saffron Central Clocktower',
  'Pewter Museum Obelisk',
  'Vermilion Harbor Lantern',
  'Indigo Waypoint Shrine',
];

const GYM_NAMES = [
  'Pewter Boulder Gym',
  'Burned Tower Volcano Arena',
  'Faraway Island Shrine',
  'Sky Pillar Summit',
  'Thrifty Megamart Haunt',
  'Cerulean Cascade Gym',
  'Vermilion Lightning Gym',
  'Saffron Psychic Citadel',
  'Cinnabar Volcano Arena',
];

export function generateWorldAround(lat: number, lng: number, trainerLevel: number): {
  stops: PokeStopData[];
  gyms: GymData[];
  spawns: WildSpawn[];
} {
  const cellLat = Math.round(lat * 400);
  const cellLng = Math.round(lng * 400);

  const stops: PokeStopData[] = [];
  for (let i = 0; i < 6; i++) {
    const seed = `stop:${cellLat}:${cellLng}:${i}`;
    const angle = (i / 6) * Math.PI * 2 + seededHash(seed + 'a') * 0.55;
    // Place closest 2 PokéStops right inside/near the player's camera view (35m..80m), others 85m..160m
    const dist = i < 2 ? 0.00032 + seededHash(seed + 'd') * 0.00038 : 0.00072 + seededHash(seed + 'd') * 0.00085;
    const sLat = lat + Math.cos(angle) * dist;
    const sLng = lng + Math.sin(angle) * dist * 1.15;
    stops.push({
      id: `stop_${cellLat}_${cellLng}_${i}`,
      name: STOP_NAMES[(Math.abs(cellLat + cellLng) + i) % STOP_NAMES.length],
      lat: sLat,
      lng: sLng,
      biome: detectBiome(sLat, sLng),
    });
  }

  const now = Date.now();
  const teams: TeamId[] = ['valor', 'mystic', 'instinct'];
  const defenderPool = [
    6, 9, 59, 68, 94, 130, 131, 143, 149,
    154, 157, 160, 181, 196, 197, 208, 212, 229, 248,
    254, 257, 260, 282, 306, 330, 350, 373, 376,
    389, 392, 395, 405, 407, 445, 448, 461, 464, 468, 473,
    497, 500, 503, 530, 534, 553, 571, 609, 612, 635, 637,
    724, 727, 730, 745, 760, 768, 778, 784,
  ];
  const gyms: GymData[] = [];

  for (let i = 0; i < 7; i++) {
    const seed = `gym:${cellLat}:${cellLng}:${i}`;
    const angle = (i / 7) * Math.PI * 2 + 0.25;
    const dist = 0.00054 + seededHash(seed + 'd') * 0.00056;
    const gLat = lat + Math.cos(angle) * dist;
    const gLng = lng + Math.sin(angle) * dist * 1.15;
    const gymId = `gym_${cellLat}_${cellLng}_${i}`;
    const gymName =
      i === 0
        ? 'Thrifty Megamart Haunt'
        : i === 1
          ? 'Sky Pillar Summit'
          : i === 2
            ? 'Burned Tower Volcano Arena'
            : i === 3
              ? 'Faraway Island Shrine'
              : GYM_NAMES[(Math.abs(cellLat) + i) % GYM_NAMES.length];
    const defId = defenderPool[(Math.abs(cellLng) + i * 3) % defenderPool.length];
    const defSpecies = getSpecies(defId);

    // Every sector has:
    // Gym 0 = Active Mimikyu ★4 Alola Spooky Raid (CP 24,860 · Boosted Shiny Chance!)
    // Gym 1 = Active Rayquaza ★5 Sky Pillar Raid (CP 49,808 · Hoenn Gen 3!)
    // Gym 2 = Active Entei ★5 Volcanic Raid (CP 41,758 · Johto Gen 2!)
    // Gym 3 = Active Mew ★5 Mythical Raid (CP 41,695 · Kanto Mythical!)
    // Gym 4 = Active Armored Mewtwo ★5 Raid (CP 41,299)
    // Gym 5 = Active Mewtwo EX Raid (CP 54,148)
    // Gym 6 = Counting-down ★4 Mimikyu Raid Egg hatching in 35 seconds!
    let raid: RaidEncounterData | undefined;
    if (i === 0) {
      raid = {
        raidId: `mimikyu_t4_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 778,
        tier: 4,
        isExMewtwo: false,
        eggHatchesAt: now - 60_000, // Hatched and active immediately!
        endsAt: now + 45 * 60_000,
        bossMaxHp: 1320,
        bossCp: 24860,
        lat: gLat,
        lng: gLng,
      };
    } else if (i === 1) {
      raid = {
        raidId: `rayquaza_t5_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 384,
        tier: 5,
        isExMewtwo: false,
        eggHatchesAt: now - 60_000,
        endsAt: now + 45 * 60_000,
        bossMaxHp: 1700,
        bossCp: 49808,
        lat: gLat,
        lng: gLng,
      };
    } else if (i === 2) {
      raid = {
        raidId: `entei_t5_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 244,
        tier: 5,
        isExMewtwo: false,
        eggHatchesAt: now - 60_000,
        endsAt: now + 45 * 60_000,
        bossMaxHp: 1680,
        bossCp: 41758,
        lat: gLat,
        lng: gLng,
      };
    } else if (i === 3) {
      raid = {
        raidId: `mew_t5_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 151,
        tier: 5,
        isExMewtwo: false,
        eggHatchesAt: now - 60_000,
        endsAt: now + 45 * 60_000,
        bossMaxHp: 1620,
        bossCp: 41695,
        lat: gLat,
        lng: gLng,
      };
    } else if (i === 4) {
      raid = {
        raidId: `armored_mewtwo_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 1500,
        tier: 5,
        isExMewtwo: false,
        eggHatchesAt: now - 60_000,
        endsAt: now + 45 * 60_000,
        bossMaxHp: 1750,
        bossCp: 41299,
        lat: gLat,
        lng: gLng,
      };
    } else if (i === 5) {
      raid = {
        raidId: `ex_mewtwo_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 150,
        tier: 6,
        isExMewtwo: true,
        eggHatchesAt: now - 30_000,
        endsAt: now + 40 * 60_000,
        bossMaxHp: 1800,
        bossCp: 54148,
        lat: gLat,
        lng: gLng,
      };
    } else {
      // Live Tier 4 Raid Egg hatching into Mimikyu (Shiny eligible!) in 35 seconds!
      raid = {
        raidId: `raid_egg_mimikyu_${cellLat}_${cellLng}`,
        gymId,
        gymName,
        bossSpeciesId: 778,
        tier: 4,
        isExMewtwo: false,
        eggHatchesAt: now + 35_000,
        endsAt: now + 45 * 60_000,
        bossMaxHp: 1320,
        bossCp: 24860,
        lat: gLat,
        lng: gLng,
      };
    }

    gyms.push({
      id: gymId,
      name: gymName,
      lat: gLat,
      lng: gLng,
      team: teams[i % teams.length],
      leaderName: ['Red', 'Blue', 'Spark'][i % 3],
      defenderSpeciesId: defId,
      defenderCp: calculateCp(defSpecies, 26, 13, 13, 13),
      raid,
    });
  }

  const spawns = generateWildSpawns(lat, lng, trainerLevel, 9, false);
  return { stops, gyms, spawns };
}

export function generateWildSpawns(
  lat: number,
  lng: number,
  trainerLevel: number,
  count: number,
  isLureBoosted: boolean,
): WildSpawn[] {
  const biome = detectBiome(lat, lng);
  const now = Date.now();
  const spawns: WildSpawn[] = [];

  // Prefer biome matches + iconic Kanto, Johto, Hoenn, Sinnoh, Unova & Alola starters & rare spawns
  const biomePool = POKEMON_151.filter((p) => p.rarity !== 'legendary' && p.rarity !== 'mythical' && p.biomes.includes(biome));
  const fullPool = POKEMON_151.filter((p) => p.rarity !== 'legendary' && p.rarity !== 'mythical');
  const sinnohIconic = [
    387, 390, 393, 396, 403, 406, 408, 410, 418, 425,
    427, 442, 443, 446, 447, 453, 459, 479,
  ];
  const unovaIconic = [
    495, 498, 501, 506, 522, 524, 529, 532, 543, 551,
    554, 562, 570, 577, 595, 607, 610, 622, 624, 633, 636,
  ];
  const alolaIconic = [
    722, 725, 728, 731, 736, 742, 744, 745, 747, 749,
    753, 757, 759, 761, 767, 769, 774, 777, 778, 782,
  ];
  const starterAndIconic = [
    1, 4, 7, 25, 115, 133, 92, 129, 147, 143, 131,
    152, 155, 158, 175, 183, 196, 197, 212, 214, 228, 246,
    252, 255, 258, 280, 304, 328, 333, 349, 359, 371, 374,
    387, 390, 393, 403, 443, 447, 448, 479,
    495, 498, 501, 529, 532, 551, 570, 607, 610, 633, 636,
    722, 725, 728, 744, 759, 767, 778, 782,
  ];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    // Place closest 4 Pokémon right around the player's action ring (13m..32m), rest 35m..72m
    const dist =
      i < 4
        ? 0.00012 + Math.random() * 0.00017
        : (isLureBoosted ? 0.00018 : 0.00028) + Math.random() * (isLureBoosted ? 0.00028 : 0.00042);
    const sLat = lat + Math.cos(angle) * dist;
    const sLng = lng + Math.sin(angle) * dist * 1.15;

    let species: PokemonSpecies;
    const roll = Math.random();
    // Guarantee Sinnoh (Gen 4), Unova (Gen 5), and Alola (Gen 7) wild spawns right around the trainer!
    if (i < 2) {
      const id = sinnohIconic[Math.floor(Math.random() * sinnohIconic.length)];
      species = getSpecies(id);
    } else if (i < 4) {
      const id = unovaIconic[Math.floor(Math.random() * unovaIconic.length)];
      species = getSpecies(id);
    } else if (i === 4) {
      const id = alolaIconic[Math.floor(Math.random() * alolaIconic.length)];
      species = getSpecies(id);
    } else if ((isLureBoosted && roll < 0.45) || roll < 0.32) {
      const id = starterAndIconic[Math.floor(Math.random() * starterAndIconic.length)];
      species = getSpecies(id);
    } else if (roll < 0.72 && biomePool.length > 0) {
      species = biomePool[Math.floor(Math.random() * biomePool.length)];
    } else {
      species = fullPool[Math.floor(Math.random() * fullPool.length)];
    }

    const level = Math.max(1, Math.min(35, Math.floor(Math.random() * (trainerLevel + 6)) + 1));
    const ivAtk = Math.floor(Math.random() * 16);
    const ivDef = Math.floor(Math.random() * 16);
    const ivSta = Math.floor(Math.random() * 16);

    spawns.push({
      spawnId: `wild_${species.id}_${now}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      speciesId: species.id,
      lat: sLat,
      lng: sLng,
      cp: calculateCp(species, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: Math.random() < (isLureBoosted ? 0.28 : 0.12),
      biome,
      expiresAt: now + 15 * 60_000,
    });
  }

  // On a full area scan (8+ spawns), guarantee at least 1 sparkling Shiny near the trainer!
  if (count >= 8 && !spawns.some((s) => s.isShiny) && spawns.length > 0) {
    const pickIdx = Math.min(spawns.length - 1, Math.floor(Math.random() * Math.min(4, spawns.length)));
    spawns[pickIdx] = { ...spawns[pickIdx], isShiny: true };
  }

  return spawns;
}

export function createStarterOwnedPokemon(ownerId: string, speciesId: number): OwnedPokemon {
  const sp = getSpecies(speciesId);
  const level = 12;
  const ivAtk = 13;
  const ivDef = 13;
  const ivSta = 14;
  const maxHp = calculateMaxHp(sp, level, ivSta);
  const now = Date.now();
  return {
    id: `pkm_${speciesId}_${now}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId,
    speciesId,
    cp: calculateCp(sp, level, ivAtk, ivDef, ivSta),
    hp: maxHp,
    maxHp,
    level,
    ivAtk,
    ivDef,
    ivSta,
    fastMoveId: sp.fastMoveId,
    chargedMoveId: sp.chargedMoveId,
    isShiny: false,
    isFavorite: true,
    caughtBiome: 'park',
    caughtAt: now,
    updatedAt: now,
  };
}

export function createInitialDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'q_catch_3',
      titleHe: 'תפוס 3 פוקימונים פראיים',
      titleEn: 'Catch 3 Wild Pokémon',
      type: 'catch',
      progress: 0,
      target: 3,
      rewardXp: 500,
      rewardStardust: 750,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'q_spin_2',
      titleHe: 'סובב 2 תחנות PokéStop',
      titleEn: 'Spin 2 PokéStops',
      type: 'spin',
      progress: 0,
      target: 2,
      rewardXp: 350,
      rewardStardust: 500,
      rewardCoins: 20,
      claimed: false,
    },
    {
      id: 'q_battle_1',
      titleHe: 'נצח בקרב מכון או PvP',
      titleEn: 'Win 1 Gym or PvP Battle',
      type: 'battle',
      category: 'daily',
      progress: 0,
      target: 1,
      rewardXp: 700,
      rewardStardust: 1000,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: 'q_raid_1',
      titleHe: 'השתתף וסיים קרב Raid',
      titleEn: 'Complete 1 Raid Battle',
      type: 'raid',
      category: 'daily',
      progress: 0,
      target: 1,
      rewardXp: 1200,
      rewardStardust: 1500,
      rewardCoins: 50,
      claimed: false,
    },
    ...createShinyMewResearchQuests(),
    ...createShinyCelebiResearchQuests(),
    ...createHundoMimikyuResearchQuests(),
    ...createShinyRayquazaResearchQuests(),
    ...createShinyGiratinaResearchQuests(),
    ...createShinyReshiramResearchQuests(),
  ];
}

export const SHINY_MEW_TASK_IDS = ['mew_shiny_catch', 'mew_shiny_spin', 'mew_shiny_battle'] as const;
export const SHINY_MEW_FINALE_ID = 'mew_shiny_encounter';

export const SHINY_CELEBI_TASK_IDS = ['celebi_shiny_catch', 'celebi_shiny_spin', 'celebi_shiny_battle'] as const;
export const SHINY_CELEBI_FINALE_ID = 'celebi_shiny_encounter';

export const HUNDO_MIMIKYU_TASK_IDS = ['mimikyu_hundo_catch', 'mimikyu_hundo_spin', 'mimikyu_hundo_battle'] as const;
export const HUNDO_MIMIKYU_FINALE_ID = 'mimikyu_hundo_encounter';

export const SHINY_RAYQUAZA_TASK_IDS = ['rayquaza_shiny_catch', 'rayquaza_shiny_spin', 'rayquaza_shiny_battle'] as const;
export const SHINY_RAYQUAZA_FINALE_ID = 'rayquaza_shiny_encounter';

export const SHINY_GIRATINA_TASK_IDS = ['giratina_shiny_catch', 'giratina_shiny_spin', 'giratina_shiny_battle'] as const;
export const SHINY_GIRATINA_FINALE_ID = 'giratina_shiny_encounter';

export const SHINY_RESHIRAM_TASK_IDS = ['reshiram_shiny_catch', 'reshiram_shiny_spin', 'reshiram_shiny_battle'] as const;
export const SHINY_RESHIRAM_FINALE_ID = 'reshiram_shiny_encounter';

export function createShinyMewResearchQuests(): DailyQuest[] {
  return [
    {
      id: 'mew_shiny_catch',
      titleHe: 'תפוס 5 פוקימונים פראיים',
      titleEn: 'Catch 5 Wild Pokémon',
      type: 'catch',
      category: 'shiny_mew',
      progress: 0,
      target: 5,
      rewardXp: 1000,
      rewardStardust: 1500,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'mew_shiny_spin',
      titleHe: 'סובב 2 תחנות PokéStop',
      titleEn: 'Spin 2 PokéStops',
      type: 'spin',
      category: 'shiny_mew',
      progress: 0,
      target: 2,
      rewardXp: 800,
      rewardStardust: 1000,
      rewardCoins: 20,
      claimed: false,
    },
    {
      id: 'mew_shiny_battle',
      titleHe: 'נצח בקרב מכון, PvP או Raid',
      titleEn: 'Win 1 Gym, PvP, or Raid Battle',
      type: 'battle',
      category: 'shiny_mew',
      progress: 0,
      target: 1,
      rewardXp: 1500,
      rewardStardust: 2000,
      rewardCoins: 30,
      claimed: false,
    },
    {
      id: SHINY_MEW_FINALE_ID,
      titleHe: 'מפגש אגדי: תפוס את Mew שייני ✨ (#151)',
      titleEn: 'Mythical Encounter: Catch Shiny Mew ✨ (#151)',
      type: 'evolve',
      category: 'shiny_mew',
      progress: 0,
      target: 3,
      rewardXp: 3000,
      rewardStardust: 3000,
      rewardCoins: 100,
      claimed: false,
      rewardEncounter: {
        speciesId: 151,
        isShiny: true,
        level: 20,
      },
    },
  ];
}

export function createShinyCelebiResearchQuests(): DailyQuest[] {
  return [
    {
      id: 'celebi_shiny_catch',
      titleHe: 'תפוס 5 פוקימונים (קאנטו או ג׳וטו)',
      titleEn: 'Catch 5 Kanto or Johto Pokémon',
      type: 'catch',
      category: 'shiny_celebi',
      progress: 0,
      target: 5,
      rewardXp: 1200,
      rewardStardust: 1800,
      rewardCoins: 30,
      claimed: false,
    },
    {
      id: 'celebi_shiny_spin',
      titleHe: 'סובב 2 תחנות PokéStop ביער הזמן',
      titleEn: 'Spin 2 PokéStops for Ilex Forest Research',
      type: 'spin',
      category: 'shiny_celebi',
      progress: 0,
      target: 2,
      rewardXp: 900,
      rewardStardust: 1200,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'celebi_shiny_battle',
      titleHe: 'נצח בקרב מכון, מנהיג ג׳וטו או Raid',
      titleEn: 'Win 1 Gym, Johto Leader, or Raid Battle',
      type: 'battle',
      category: 'shiny_celebi',
      progress: 0,
      target: 1,
      rewardXp: 1600,
      rewardStardust: 2200,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: SHINY_CELEBI_FINALE_ID,
      titleHe: 'מפגש אגדי: תפוס את Celebi שייני ✨ (#251)',
      titleEn: 'Mythical Encounter: Catch Shiny Celebi ✨ (#251)',
      type: 'evolve',
      category: 'shiny_celebi',
      progress: 0,
      target: 3,
      rewardXp: 3500,
      rewardStardust: 3500,
      rewardCoins: 100,
      claimed: false,
      rewardEncounter: {
        speciesId: 251,
        isShiny: true,
        level: 20,
      },
    },
  ];
}

export function createHundoMimikyuResearchQuests(): DailyQuest[] {
  return [
    {
      id: 'mimikyu_hundo_catch',
      titleHe: 'תפוס 5 פוקימונים פראיים לתחפושת של מימיקיו',
      titleEn: 'Catch 5 Wild Pokémon for Mimikyu Research',
      type: 'catch',
      category: 'hundo_mimikyu',
      progress: 0,
      target: 5,
      rewardXp: 1200,
      rewardStardust: 2000,
      rewardCoins: 30,
      claimed: false,
    },
    {
      id: 'mimikyu_hundo_spin',
      titleHe: 'סובב 2 תחנות PokéStop לאיסוף רמזים',
      titleEn: 'Spin 2 PokéStops to Track the Disguise',
      type: 'spin',
      category: 'hundo_mimikyu',
      progress: 0,
      target: 2,
      rewardXp: 900,
      rewardStardust: 1400,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'mimikyu_hundo_battle',
      titleHe: 'נצח בקרב מכון, PvP או Raid',
      titleEn: 'Win 1 Gym, PvP, or Raid Battle',
      type: 'battle',
      category: 'hundo_mimikyu',
      progress: 0,
      target: 1,
      rewardXp: 1600,
      rewardStardust: 2400,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: HUNDO_MIMIKYU_FINALE_ID,
      titleHe: 'מפגש מיוחד: תפוס את Mimikyu 100% IV (4★ · #778)',
      titleEn: 'Special Encounter: Catch 100% IV Mimikyu (4★ · #778)',
      type: 'evolve',
      category: 'hundo_mimikyu',
      progress: 0,
      target: 3,
      rewardXp: 3500,
      rewardStardust: 3500,
      rewardCoins: 100,
      claimed: false,
      rewardEncounter: {
        speciesId: 778,
        isShiny: false,
        guaranteedPerfectIv: true,
        level: 20,
      },
    },
  ];
}

export function createShinyRayquazaResearchQuests(): DailyQuest[] {
  return [
    {
      id: 'rayquaza_shiny_catch',
      titleHe: 'תפוס 5 פוקימונים פראיים במחקר הואן',
      titleEn: 'Catch 5 Wild Pokémon for Hoenn Sky Research',
      type: 'catch',
      category: 'shiny_rayquaza',
      progress: 0,
      target: 5,
      rewardXp: 1500,
      rewardStardust: 2200,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: 'rayquaza_shiny_spin',
      titleHe: 'סובב 2 תחנות PokéStop לאיתור עמוד השמיים',
      titleEn: 'Spin 2 PokéStops to Chart Sky Pillar',
      type: 'spin',
      category: 'shiny_rayquaza',
      progress: 0,
      target: 2,
      rewardXp: 1000,
      rewardStardust: 1500,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'rayquaza_shiny_battle',
      titleHe: 'נצח בקרב מכון, מנהיג הואן או Raid',
      titleEn: 'Win 1 Gym, Hoenn Leader, or Raid Battle',
      type: 'battle',
      category: 'shiny_rayquaza',
      progress: 0,
      target: 1,
      rewardXp: 1800,
      rewardStardust: 2500,
      rewardCoins: 40,
      claimed: false,
    },
    {
      id: SHINY_RAYQUAZA_FINALE_ID,
      titleHe: 'מפגש אגדי: תפוס את Rayquaza שייני ✨ (#384)',
      titleEn: 'Legendary Encounter: Catch Shiny Rayquaza ✨ (#384)',
      type: 'evolve',
      category: 'shiny_rayquaza',
      progress: 0,
      target: 3,
      rewardXp: 4000,
      rewardStardust: 4000,
      rewardCoins: 100,
      claimed: false,
      rewardEncounter: {
        speciesId: 384,
        isShiny: true,
        level: 20,
      },
    },
  ];
}

export function createShinyGiratinaResearchQuests(): DailyQuest[] {
  return [
    {
      id: 'giratina_shiny_catch',
      titleHe: 'תפוס 5 פוקימונים פראיים במחקר סינו (דור 4)',
      titleEn: 'Catch 5 Wild Pokémon for Sinnoh Distortion Research',
      type: 'catch',
      category: 'shiny_giratina',
      progress: 0,
      target: 5,
      rewardXp: 1500,
      rewardStardust: 2200,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: 'giratina_shiny_spin',
      titleHe: 'סובב 2 תחנות PokéStop לאיתור שער עולם העיוותים',
      titleEn: 'Spin 2 PokéStops to Locate the Distortion Portal',
      type: 'spin',
      category: 'shiny_giratina',
      progress: 0,
      target: 2,
      rewardXp: 1000,
      rewardStardust: 1500,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'giratina_shiny_battle',
      titleHe: 'נצח בקרב מכון, PvP או Raid בסינו',
      titleEn: 'Win 1 Gym, PvP, or Raid Battle',
      type: 'battle',
      category: 'shiny_giratina',
      progress: 0,
      target: 1,
      rewardXp: 1800,
      rewardStardust: 2500,
      rewardCoins: 40,
      claimed: false,
    },
    {
      id: SHINY_GIRATINA_FINALE_ID,
      titleHe: 'מפגש אגדי (דור 4): תפוס את Giratina שייני ✨ (#487)',
      titleEn: 'Gen 4 Legendary Encounter: Catch Shiny Giratina ✨ (#487)',
      type: 'evolve',
      category: 'shiny_giratina',
      progress: 0,
      target: 3,
      rewardXp: 4000,
      rewardStardust: 4000,
      rewardCoins: 100,
      claimed: false,
      rewardEncounter: {
        speciesId: 487,
        isShiny: true,
        level: 20,
      },
    },
  ];
}

export function createShinyReshiramResearchQuests(): DailyQuest[] {
  return [
    {
      id: 'reshiram_shiny_catch',
      titleHe: 'תפוס 5 פוקימונים פראיים במחקר יונובה (דור 5)',
      titleEn: 'Catch 5 Wild Pokémon for Unova Truth Research',
      type: 'catch',
      category: 'shiny_reshiram',
      progress: 0,
      target: 5,
      rewardXp: 1500,
      rewardStardust: 2200,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: 'reshiram_shiny_spin',
      titleHe: 'סובב 2 תחנות PokéStop לאיתור אבן האור',
      titleEn: 'Spin 2 PokéStops to Awaken the Light Stone',
      type: 'spin',
      category: 'shiny_reshiram',
      progress: 0,
      target: 2,
      rewardXp: 1000,
      rewardStardust: 1500,
      rewardCoins: 25,
      claimed: false,
    },
    {
      id: 'reshiram_shiny_battle',
      titleHe: 'נצח בקרב מכון, PvP או Raid ביונובה',
      titleEn: 'Win 1 Gym, PvP, or Raid Battle',
      type: 'battle',
      category: 'shiny_reshiram',
      progress: 0,
      target: 1,
      rewardXp: 1800,
      rewardStardust: 2500,
      rewardCoins: 40,
      claimed: false,
    },
    {
      id: SHINY_RESHIRAM_FINALE_ID,
      titleHe: 'מפגש אגדי (דור 5): תפוס את Reshiram שייני ✨ (#643)',
      titleEn: 'Gen 5 Legendary Encounter: Catch Shiny Reshiram ✨ (#643)',
      type: 'evolve',
      category: 'shiny_reshiram',
      progress: 0,
      target: 3,
      rewardXp: 4000,
      rewardStardust: 4000,
      rewardCoins: 100,
      claimed: false,
      rewardEncounter: {
        speciesId: 643,
        isShiny: true,
        level: 20,
      },
    },
  ];
}

export function syncShinyMewFinaleProgress(quests: DailyQuest[]): DailyQuest[] {
  const completedMewCount = SHINY_MEW_TASK_IDS.reduce((acc, taskId) => {
    const task = quests.find((q) => q.id === taskId);
    return acc + (task && task.progress >= task.target ? 1 : 0);
  }, 0);
  const completedCelebiCount = SHINY_CELEBI_TASK_IDS.reduce((acc, taskId) => {
    const task = quests.find((q) => q.id === taskId);
    return acc + (task && task.progress >= task.target ? 1 : 0);
  }, 0);
  const completedMimikyuCount = HUNDO_MIMIKYU_TASK_IDS.reduce((acc, taskId) => {
    const task = quests.find((q) => q.id === taskId);
    return acc + (task && task.progress >= task.target ? 1 : 0);
  }, 0);
  const completedRayquazaCount = SHINY_RAYQUAZA_TASK_IDS.reduce((acc, taskId) => {
    const task = quests.find((q) => q.id === taskId);
    return acc + (task && task.progress >= task.target ? 1 : 0);
  }, 0);
  const completedGiratinaCount = SHINY_GIRATINA_TASK_IDS.reduce((acc, taskId) => {
    const task = quests.find((q) => q.id === taskId);
    return acc + (task && task.progress >= task.target ? 1 : 0);
  }, 0);
  const completedReshiramCount = SHINY_RESHIRAM_TASK_IDS.reduce((acc, taskId) => {
    const task = quests.find((q) => q.id === taskId);
    return acc + (task && task.progress >= task.target ? 1 : 0);
  }, 0);

  return quests.map((q) => {
    if (q.id === SHINY_MEW_FINALE_ID) return { ...q, progress: completedMewCount };
    if (q.id === SHINY_CELEBI_FINALE_ID) return { ...q, progress: completedCelebiCount };
    if (q.id === HUNDO_MIMIKYU_FINALE_ID) return { ...q, progress: completedMimikyuCount };
    if (q.id === SHINY_RAYQUAZA_FINALE_ID) return { ...q, progress: completedRayquazaCount };
    if (q.id === SHINY_GIRATINA_FINALE_ID) return { ...q, progress: completedGiratinaCount };
    if (q.id === SHINY_RESHIRAM_FINALE_ID) return { ...q, progress: completedReshiramCount };
    return q;
  });
}

export const syncSpecialResearchProgress = syncShinyMewFinaleProgress;

export function ensureSpecialResearchQuests(quests: DailyQuest[] | undefined | null): DailyQuest[] {
  const base = Array.isArray(quests) && quests.length > 0 ? [...quests] : createInitialDailyQuests();
  const specialDefaults = [
    ...createShinyMewResearchQuests(),
    ...createShinyCelebiResearchQuests(),
    ...createHundoMimikyuResearchQuests(),
    ...createShinyRayquazaResearchQuests(),
    ...createShinyGiratinaResearchQuests(),
    ...createShinyReshiramResearchQuests(),
  ];
  for (const sq of specialDefaults) {
    if (!base.some((q) => q.id === sq.id)) {
      base.push(sq);
    }
  }
  return syncShinyMewFinaleProgress(base).slice(0, 40);
}

export const ACHIEVEMENTS: AchievementBadge[] = [
  {
    id: 'ach_kanto',
    titleHe: 'חוקר 6 מחוזות (קאנטו–אלולה)',
    titleEn: '6-Region Collector (Kanto–Alola)',
    descriptionHe: 'רשום מינים ייחודיים בפוקידע 737',
    descriptionEn: 'Register unique species in the 737 Pokédex',
    metric: 'unique',
    bronze: 25,
    silver: 200,
    gold: 737,
  },
  {
    id: 'ach_catcher',
    titleHe: 'מאמן תפיסה',
    titleEn: 'Master Catcher',
    descriptionHe: 'תפוס פוקימונים במפת העולם',
    descriptionEn: 'Catch wild Pokémon on the world map',
    metric: 'caught',
    bronze: 5,
    silver: 25,
    gold: 100,
  },
  {
    id: 'ach_raider',
    titleHe: 'אלוף ה-Raids',
    titleEn: 'Raid Champion',
    descriptionHe: 'נצח בקרבות Raid קבוצתיים',
    descriptionEn: 'Defeat Raid Bosses including Mewtwo',
    metric: 'raids',
    bronze: 1,
    silver: 5,
    gold: 20,
  },
  {
    id: 'ach_battler',
    titleHe: 'כוכב המכונים',
    titleEn: 'Battle Legend',
    descriptionHe: 'נצח בקרבות Gym ו-PvP',
    descriptionEn: 'Win Gym and PvP Trainer battles',
    metric: 'battles',
    bronze: 1,
    silver: 10,
    gold: 50,
  },
  {
    id: 'ach_walker',
    titleHe: 'צועד עולמי',
    titleEn: 'Jogger',
    descriptionHe: 'צבור מרחק הליכה עם GPS',
    descriptionEn: 'Walk kilometers tracked via live GPS',
    metric: 'distance',
    bronze: 1,
    silver: 10,
    gold: 50,
  },
  {
    id: 'ach_backpacker',
    titleHe: 'סייר תחנות',
    titleEn: 'Backpacker',
    descriptionHe: 'סובב תחנות PokéStop לאיסוף ציוד',
    descriptionEn: 'Spin PokéStops around the map',
    metric: 'stops',
    bronze: 3,
    silver: 20,
    gold: 100,
  },
];

export function generateFriendCode(seedUid: string): string {
  const digits: string[] = [];
  for (let i = 0; i < 12; i++) {
    const h = seededHash(`fc:${seedUid}:${i}`);
    digits.push(String(Math.floor(h * 10)));
  }
  return `${digits.slice(0, 4).join('')}-${digits.slice(4, 8).join('')}-${digits.slice(8, 12).join('')}`;
}
