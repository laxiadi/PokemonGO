export type PokemonType =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Grass'
  | 'Electric'
  | 'Ice'
  | 'Fighting'
  | 'Poison'
  | 'Ground'
  | 'Flying'
  | 'Psychic'
  | 'Bug'
  | 'Rock'
  | 'Ghost'
  | 'Dragon'
  | 'Fairy'
  | 'Dark'
  | 'Steel';

export type RarityTier =
  | 'starter'
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythical';

export type BiomeType =
  | 'urban'
  | 'park'
  | 'water'
  | 'mountain'
  | 'coast'
  | 'industrial'
  | 'night';

export type BodyArchetype =
  | 'quadruped'
  | 'biped'
  | 'avian'
  | 'serpent'
  | 'aquatic'
  | 'insect'
  | 'plant'
  | 'rock'
  | 'ghost'
  | 'psychic'
  | 'dragon'
  | 'sphere';

export interface EvolutionTarget {
  speciesId: number;
  candyCost: number;
}

export interface PokemonSpecies {
  id: number; // 1..649 (Gen 1-5) + 722..809 (Gen 7 Alola) + 1500 (Armored Mewtwo)
  name: string;
  types: [PokemonType] | [PokemonType, PokemonType];
  baseAtk: number;
  baseDef: number;
  baseSta: number;
  rarity: RarityTier;
  biomes: BiomeType[];
  candyFamilyId: number;
  evolvesTo?: EvolutionTarget[];
  fastMoveId: string;
  chargedMoveId: string;
  heightM: number;
  weightKg: number;
  catchRate: number; // 0.03 .. 0.65
  fleeRate: number; // 0.04 .. 0.2
  archetype: BodyArchetype;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  description: string;
}

export interface MoveData {
  id: string;
  name: string;
  type: PokemonType;
  category: 'fast' | 'charged';
  power: number;
  energyDelta: number; // + for fast, - for charged cost
  cooldownMs: number;
  vfxStyle: 'beam' | 'burst' | 'bolt' | 'flame' | 'wave' | 'leaf' | 'psychic' | 'slash' | 'rock' | 'shadow' | 'ice';
}

export interface OwnedPokemon {
  id: string;
  ownerId: string;
  speciesId: number;
  nickname?: string;
  cp: number;
  hp: number;
  maxHp: number;
  level: number;
  ivAtk: number; // 0..15
  ivDef: number; // 0..15
  ivSta: number; // 0..15
  fastMoveId: string;
  chargedMoveId: string;
  isShiny: boolean;
  isFavorite: boolean;
  caughtBiome: BiomeType;
  caughtAt: number;
  updatedAt: number;
}

export interface WildSpawn {
  spawnId: string;
  speciesId: number;
  lat: number;
  lng: number;
  cp: number;
  level: number;
  ivAtk: number;
  ivDef: number;
  ivSta: number;
  isShiny: boolean;
  guaranteedPerfectIv?: boolean;
  biome: BiomeType;
  expiresAt: number;
}

export type TeamId = 'valor' | 'mystic' | 'instinct' | 'neutral';

export interface PokeStopData {
  id: string;
  name: string;
  lat: number;
  lng: number;
  biome: BiomeType;
  lastSpunAt?: number;
}

export interface GymData {
  id: string;
  name: string;
  lat: number;
  lng: number;
  team: TeamId;
  leaderName: string;
  defenderSpeciesId: number;
  defenderCp: number;
  raid?: RaidEncounterData;
}

export interface RaidEncounterData {
  raidId: string;
  gymId: string;
  gymName: string;
  bossSpeciesId: number;
  tier: 1 | 3 | 4 | 5 | 6; // 4 = Alola Special/Mimikyu Raid, 6 = Mewtwo EX Raid
  isExMewtwo: boolean;
  eggHatchesAt: number; // timestamp ms (if > now, still an egg!)
  endsAt: number;
  bossMaxHp: number;
  bossCp: number;
  lat: number;
  lng: number;
}

export type BallType = 'pokeball' | 'greatball' | 'ultraball' | 'masterball' | 'premierball';
export type BerryType = 'razz' | 'nanab' | 'pinap';

export interface BagItems {
  pokeball: number;
  greatball: number;
  ultraball: number;
  masterball: number;
  razzBerry: number;
  nanabBerry: number;
  pinapBerry: number;
  potion: number;
  superPotion: number;
  hyperPotion: number;
  revive: number;
  raidPass: number;
  lureModule: number;
}

export interface DailyQuest {
  id: string;
  titleHe: string;
  titleEn: string;
  type: 'catch' | 'spin' | 'battle' | 'raid' | 'evolve';
  category?: 'daily' | 'shiny_mew' | 'shiny_celebi' | 'hundo_mimikyu' | 'shiny_rayquaza' | 'shiny_giratina' | 'shiny_reshiram';
  progress: number;
  target: number;
  rewardXp: number;
  rewardStardust: number;
  rewardCoins: number;
  claimed: boolean;
  rewardEncounter?: {
    speciesId: number;
    isShiny: boolean;
    guaranteedPerfectIv?: boolean;
    level: number;
  };
}

export interface AchievementBadge {
  id: string;
  titleHe: string;
  titleEn: string;
  descriptionHe: string;
  descriptionEn: string;
  metric: 'caught' | 'unique' | 'battles' | 'raids' | 'distance' | 'stops';
  bronze: number;
  silver: number;
  gold: number;
}

export interface FriendRecord {
  friendUid: string;
  trainerName: string;
  friendCode: string;
  team: TeamId;
  level: number;
  friendshipLevel: number;
  addedAt: number;
  lastGiftSentAt?: number;
}

export interface TrainerProfile {
  uid: string;
  trainerName: string;
  team: TeamId;
  level: number;
  xp: number;
  stardust: number;
  pokeCoins: number;
  friendCode: string;
  totalCaught: number;
  totalBattlesWon: number;
  totalRaidsWon: number;
  totalStopsSpun: number;
  distanceWalkedKm: number;
  buddyPokemonId: string | null;
  bag: BagItems;
  candies: Record<string, number>; // key: String(candyFamilyId)
  caughtSpeciesIds: number[];
  seenSpeciesIds: number[];
  dailyQuests: DailyQuest[];
  createdAt: number;
  updatedAt: number;
}

export interface LiveRaidParticipant {
  uid: string;
  trainerName: string;
  team: TeamId;
  activeSpeciesId: number;
  activeCp: number;
  damageDealt: number;
  ready: boolean;
}

export interface LiveRaidRoomState {
  raidId: string;
  gymName: string;
  bossSpeciesId: number;
  bossCp: number;
  tier: 1 | 3 | 4 | 5 | 6;
  isExMewtwo: boolean;
  status: 'lobby' | 'battling' | 'victory' | 'defeat';
  bossHp: number;
  bossMaxHp: number;
  timeRemainingSec: number;
  participants: LiveRaidParticipant[];
  lastBossAttackAt: number;
  battleLog: string[];
}

export interface PvPTeamSlot {
  id: string;
  speciesId: number;
  cp: number;
  hp: number;
  maxHp: number;
  energy: number;
  fastMoveId: string;
  chargedMoveId: string;
}

export interface PvPPlayerState {
  uid: string;
  trainerName: string;
  team: TeamId;
  shields: number;
  activeIndex: number;
  roster: PvPTeamSlot[];
  ready: boolean;
}

export interface LivePvPRoomState {
  roomCode: string;
  status: 'waiting' | 'battling' | 'finished';
  winnerUid: string | null;
  players: PvPPlayerState[];
  lastEvent: string;
}

export interface TradeOfferPokemon {
  id: string;
  speciesId: number;
  nickname?: string;
  cp: number;
  hp: number;
  maxHp: number;
  level: number;
  ivAtk: number;
  ivDef: number;
  ivSta: number;
  fastMoveId: string;
  chargedMoveId: string;
  isShiny: boolean;
  caughtBiome: BiomeType;
  caughtAt: number;
}

export interface TradeParticipantState {
  uid: string;
  trainerName: string;
  team: TeamId;
  stardust: number;
  friendshipLevel: number;
  offer: TradeOfferPokemon | null;
  confirmed: boolean;
}

export interface TradeCompletedResult {
  tradeId: string;
  completedAt: number;
  stardustCost: number;
  bonusCandy: number;
  isLucky: boolean;
  isSpecialTrade: boolean;
  receivedByUid: Record<string, TradeOfferPokemon>;
  sentIdByUid: Record<string, string>;
  sentSpeciesByUid: Record<string, number>;
}

export interface LiveTradeRoomState {
  roomCode: string;
  status: 'waiting' | 'negotiating' | 'completed';
  participants: TradeParticipantState[];
  stardustCost: number;
  isSpecialTrade: boolean;
  luckyChancePct: number;
  ivFloor: number;
  lastEvent: string;
  result: TradeCompletedResult | null;
}

export type AppLanguage = 'he' | 'en';
