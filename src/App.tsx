import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  BookOpen,
  Cloud,
  Compass,
  Crown,
  Globe,
  LogIn,
  MapPin,
  RefreshCw,
  Sparkles,
  Swords,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { BagModal } from './components/BagModal';
import { BattleArena, type SoloBattleTarget } from './components/BattleArena';
import { CatchScene } from './components/CatchScene';
import { PokedexModal } from './components/PokedexModal';
import { PokemonPortrait } from './components/PokemonPortrait';
import { PokemonStorageModal } from './components/PokemonStorageModal';
import { PokeStopModal } from './components/PokeStopModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RaidModal } from './components/RaidModal';
import { RaidsPvpHubModal } from './components/RaidsPvpHubModal';
import { TradeModal } from './components/TradeModal';
import { TrainerProfileModal } from './components/TrainerProfileModal';
import { WorldMap3D } from './components/WorldMap3D';
import { getSpecies } from './data/pokemon151';
import { useGeolocation } from './hooks/useGeolocation';
import { useMultiplayer } from './hooks/useMultiplayer';
import { useTrainerCloud } from './hooks/useTrainerCloud';
import { formatAuthError } from './lib/firebase';
import {
  BIOME_LABELS,
  HUNDO_MIMIKYU_FINALE_ID,
  HUNDO_MIMIKYU_TASK_IDS,
  SHINY_CELEBI_FINALE_ID,
  SHINY_CELEBI_TASK_IDS,
  SHINY_GIRATINA_FINALE_ID,
  SHINY_GIRATINA_TASK_IDS,
  SHINY_MEW_FINALE_ID,
  SHINY_MEW_TASK_IDS,
  SHINY_RAYQUAZA_FINALE_ID,
  SHINY_RAYQUAZA_TASK_IDS,
  SHINY_RESHIRAM_FINALE_ID,
  SHINY_RESHIRAM_TASK_IDS,
  applyXp,
  calculateCp,
  calculateMaxHp,
  detectBiome,
  generateWildSpawns,
  generateWorldAround,
  getXpForNextLevel,
  haversineMeters,
  syncSpecialResearchProgress,
} from './utils/gameMath';
import { haptics } from './utils/haptics';
import { soundFx } from './utils/soundFx';
import type {
  AppLanguage,
  BagItems,
  BallType,
  BerryType,
  DailyQuest,
  FriendRecord,
  GymData,
  OwnedPokemon,
  PokeStopData,
  PvPPlayerState,
  RaidEncounterData,
  TeamId,
  WildSpawn,
} from './types/game';

type ActiveOverlay =
  | null
  | 'menu'
  | 'nearby'
  | 'pokedex'
  | 'pokemon'
  | 'bag'
  | 'raids_pvp'
  | 'trade'
  | 'profile';

const TEAM_COLORS: Record<TeamId, string> = {
  valor: '#ef4444',
  mystic: '#3b82f6',
  instinct: '#facc15',
  neutral: '#94a3b8',
};

export default function App() {
  const [lang, setLang] = useState<AppLanguage>('he');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [overlay, setOverlay] = useState<ActiveOverlay>(null);
  const [storageInitialPokemonId, setStorageInitialPokemonId] = useState<string | null>(null);
  const [profileInitialTab, setProfileInitialTab] = useState<'profile' | 'quests' | 'friends' | 'settings'>('profile');
  const [tradeTargetFriend, setTradeTargetFriend] = useState<FriendRecord | null>(null);
  const [selectedStop, setSelectedStop] = useState<PokeStopData | null>(null);
  const [selectedGym, setSelectedGym] = useState<GymData | null>(null);
  const [activeCatch, setActiveCatch] = useState<{
    spawn: WildSpawn;
    isRaidBonus?: boolean;
    isSpecialResearch?: boolean;
    premierBalls?: number;
    hpRatio?: number;
  } | null>(null);
  const [soloBattle, setSoloBattle] = useState<SoloBattleTarget | null>(null);
  const [pendingWildCatch, setPendingWildCatch] = useState<WildSpawn | null>(null);
  const [activeRaid, setActiveRaid] = useState<RaidEncounterData | null>(null);
  const [spunStopTimes, setSpunStopTimes] = useState<Record<string, number>>({});

  // World entities around live GPS
  const [stops, setStops] = useState<PokeStopData[]>([]);
  const [gyms, setGyms] = useState<GymData[]>([]);
  const [spawns, setSpawns] = useState<WildSpawn[]>([]);
  const lastWorldCenterRef = useRef<{ lat: number; lng: number } | null>(null);
  const walkCandyAccumRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const appliedTradeIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  // Cloud + Local Trainer State
  const {
    user,
    authLoading,
    authError,
    setAuthError,
    cloudSyncing,
    profile,
    setProfile,
    pokemonList,
    setPokemonList,
    friends,
    setFriends,
    signInWithGoogle,
    signOutTrainer,
    persistPokemonToCloud,
    deletePokemonFromCloud,
    addFriendByCode,
    persistFriendFriendshipToCloud,
    claimGymInCloud,
  } = useTrainerCloud();

  const handleSignInGoogle = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      setAuthError(null);
      showToast(
        lang === 'he'
          ? `התחברת בהצלחה${cred.user.displayName ? ` (${cred.user.displayName})` : ''}! הנתונים מסונכרנים לענן.`
          : `Signed in${cred.user.displayName ? ` as ${cred.user.displayName}` : ''}! Cloud sync active.`,
      );
    } catch (err) {
      const friendly = formatAuthError(err, lang);
      setAuthError(friendly);
      showToast(friendly);
    }
  }, [lang, setAuthError, showToast, signInWithGoogle]);

  // Live Multiplayer (WebSockets for Co-op Raids, 3v3 PvP & Friend Trading)
  const mp = useMultiplayer();

  // GPS Walking callback -> updates distance walked & Buddy Candy
  const handleWalkDistance = useCallback(
    (kmDelta: number) => {
      walkCandyAccumRef.current += kmDelta;
      const earnedCandy = Math.floor(walkCandyAccumRef.current);
      if (earnedCandy > 0) {
        walkCandyAccumRef.current -= earnedCandy;
      }
      setProfile((prev) => {
        const buddyPkm = pokemonList.find((p) => p.id === prev.buddyPokemonId) ?? pokemonList[0];
        const nextCandies = { ...prev.candies };
        if (earnedCandy > 0 && buddyPkm) {
          const familyKey = String(getSpecies(buddyPkm.speciesId).candyFamilyId);
          nextCandies[familyKey] = (nextCandies[familyKey] ?? 0) + earnedCandy;
        }
        return {
          ...prev,
          distanceWalkedKm: Number((prev.distanceWalkedKm + kmDelta).toFixed(3)),
          candies: nextCandies,
          updatedAt: Date.now(),
        };
      });
    },
    [pokemonList, setProfile],
  );

  const { coords, explorerMode, setExplorerMode, stepExplorer, requestGps } =
    useGeolocation(handleWalkDistance);

  // Sync HTML dir/lang with active language
  useEffect(() => {
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  // Listen for Google Maps Demo Key quota events + online/offline network status
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuota);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Generate PokéStops, Gyms, Raids, and Biome Wild Spawns around GPS location
  useEffect(() => {
    const last = lastWorldCenterRef.current;
    const moved = last ? haversineMeters(last.lat, last.lng, coords.lat, coords.lng) : Infinity;
    if (moved >= 250 || stops.length === 0) {
      const world = generateWorldAround(coords.lat, coords.lng, profile.level);
      setStops(world.stops);
      setGyms(world.gyms);
      setSpawns(world.spawns);
      lastWorldCenterRef.current = { lat: coords.lat, lng: coords.lng };
    }
  }, [coords.lat, coords.lng, profile.level, stops.length]);

  // Periodically refresh expired wild spawns every 45s
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setSpawns((prev) => {
        const alive = prev.filter((s) => s.expiresAt > now);
        if (alive.length < 7) {
          const fresh = generateWildSpawns(coords.lat, coords.lng, profile.level, 9 - alive.length, false);
          return [...alive, ...fresh];
        }
        return alive;
      });
    }, 45_000);
    return () => clearInterval(id);
  }, [coords.lat, coords.lng, profile.level]);

  // Helper: advance Daily and Special Research Quests by type
  const bumpQuest = (quests: DailyQuest[], type: DailyQuest['type'], amount = 1): DailyQuest[] => {
    const updated = quests.map((q) => {
      if (
        q.id === SHINY_MEW_FINALE_ID ||
        q.id === SHINY_CELEBI_FINALE_ID ||
        q.id === HUNDO_MIMIKYU_FINALE_ID ||
        q.id === SHINY_RAYQUAZA_FINALE_ID ||
        q.id === SHINY_GIRATINA_FINALE_ID ||
        q.id === SHINY_RESHIRAM_FINALE_ID
      ) {
        return q;
      }
      const matches =
        q.type === type ||
        (type === 'raid' &&
          (q.id === 'mew_shiny_battle' ||
            q.id === 'celebi_shiny_battle' ||
            q.id === 'mimikyu_hundo_battle' ||
            q.id === 'rayquaza_shiny_battle' ||
            q.id === 'giratina_shiny_battle' ||
            q.id === 'reshiram_shiny_battle'));
      return matches && !q.claimed
        ? { ...q, progress: Math.min(q.target, q.progress + amount) }
        : q;
    });
    return syncSpecialResearchProgress(updated);
  };

  // Best battle roster (sorted by CP, healthy first)
  const battleRoster = useMemo(() => {
    const sorted = [...pokemonList].sort((a, b) => {
      const aAlive = a.hp > 0 ? 1 : 0;
      const bAlive = b.hp > 0 ? 1 : 0;
      if (aAlive !== bAlive) return bAlive - aAlive;
      return b.cp - a.cp;
    });
    return sorted.slice(0, 6);
  }, [pokemonList]);

  const currentBiome = useMemo(() => detectBiome(coords.lat, coords.lng), [coords.lat, coords.lng]);
  const biomeInfo = BIOME_LABELS[currentBiome];

  // --- Catch Scene Handlers ---
  const handleSelectWildSpawn = useCallback(
    (spawn: WildSpawn) => {
      soundFx.playPokemonCry(spawn.speciesId);
      setProfile((prev) =>
        prev.seenSpeciesIds.includes(spawn.speciesId)
          ? prev
          : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, spawn.speciesId], updatedAt: Date.now() },
      );
      setActiveCatch({ spawn, isRaidBonus: false, hpRatio: 1 });
    },
    [setProfile],
  );

  const handleConsumeBall = useCallback(
    (ball: BallType) => {
      if (ball === 'premierball') return;
      setProfile((prev) => ({
        ...prev,
        bag: { ...prev.bag, [ball]: Math.max(0, prev.bag[ball] - 1) },
        updatedAt: Date.now(),
      }));
    },
    [setProfile],
  );

  const handleConsumeBerry = useCallback(
    (berry: BerryType) => {
      const key: keyof BagItems =
        berry === 'razz' ? 'razzBerry' : berry === 'nanab' ? 'nanabBerry' : 'pinapBerry';
      setProfile((prev) => ({
        ...prev,
        bag: { ...prev.bag, [key]: Math.max(0, prev.bag[key] - 1) },
        updatedAt: Date.now(),
      }));
    },
    [setProfile],
  );

  const handlePokemonCaught = useCallback(
    (caughtPkm: OwnedPokemon, bonusCandy: number, xpEarned: number) => {
      const sp = getSpecies(caughtPkm.speciesId);
      const isNewEntry = !profile.caughtSpeciesIds.includes(caughtPkm.speciesId);
      const totalXp = xpEarned + (isNewEntry ? 500 : 0);

      setPokemonList((prev) => [caughtPkm, ...prev]);
      if (user) {
        persistPokemonToCloud(user.uid, caughtPkm).catch(() => {});
      }

      const isShinyMewFinaleCatch = Boolean(
        activeCatch?.isSpecialResearch && caughtPkm.speciesId === 151 && caughtPkm.isShiny,
      );
      const isShinyCelebiFinaleCatch = Boolean(
        activeCatch?.isSpecialResearch && caughtPkm.speciesId === 251 && caughtPkm.isShiny,
      );
      const isHundoMimikyuFinaleCatch = Boolean(
        activeCatch?.isSpecialResearch && caughtPkm.speciesId === 778,
      );
      const isShinyRayquazaFinaleCatch = Boolean(
        activeCatch?.isSpecialResearch && caughtPkm.speciesId === 384 && caughtPkm.isShiny,
      );
      const isShinyGiratinaFinaleCatch = Boolean(
        activeCatch?.isSpecialResearch && caughtPkm.speciesId === 487 && caughtPkm.isShiny,
      );
      const isShinyReshiramFinaleCatch = Boolean(
        activeCatch?.isSpecialResearch && caughtPkm.speciesId === 643 && caughtPkm.isShiny,
      );
      const researchBonusXp =
        isShinyGiratinaFinaleCatch || isShinyReshiramFinaleCatch || isShinyRayquazaFinaleCatch
          ? 4000
          : isHundoMimikyuFinaleCatch || isShinyCelebiFinaleCatch
            ? 3500
            : isShinyMewFinaleCatch
              ? 3000
              : 0;
      const researchBonusDust =
        isShinyGiratinaFinaleCatch || isShinyReshiramFinaleCatch || isShinyRayquazaFinaleCatch
          ? 4000
          : isHundoMimikyuFinaleCatch || isShinyCelebiFinaleCatch
            ? 3500
            : isShinyMewFinaleCatch
              ? 3000
              : 0;
      const researchBonusCoins =
        isShinyGiratinaFinaleCatch ||
        isShinyReshiramFinaleCatch ||
        isShinyRayquazaFinaleCatch ||
        isHundoMimikyuFinaleCatch ||
        isShinyCelebiFinaleCatch ||
        isShinyMewFinaleCatch
          ? 100
          : 0;
      const researchBonusCandy =
        isShinyGiratinaFinaleCatch ||
        isShinyReshiramFinaleCatch ||
        isShinyRayquazaFinaleCatch ||
        isHundoMimikyuFinaleCatch
          ? 25
          : isShinyCelebiFinaleCatch || isShinyMewFinaleCatch
            ? 20
            : 0;

      if (activeCatch && !activeCatch.isRaidBonus && !activeCatch.isSpecialResearch) {
        const caughtSpawnId = activeCatch.spawn.spawnId;
        setSpawns((prev) => prev.filter((s) => s.spawnId !== caughtSpawnId));
      }

      setProfile((prev) => {
        const { level, xp, leveledUp } = applyXp(prev.level, prev.xp, totalXp + researchBonusXp);
        const candyKey = String(sp.candyFamilyId);
        const nextCandies = {
          ...prev.candies,
          [candyKey]: (prev.candies[candyKey] ?? 0) + 3 + bonusCandy + researchBonusCandy,
        };
        const nextCaught = prev.caughtSpeciesIds.includes(caughtPkm.speciesId)
          ? prev.caughtSpeciesIds
          : [...prev.caughtSpeciesIds, caughtPkm.speciesId];
        const nextSeen = prev.seenSpeciesIds.includes(caughtPkm.speciesId)
          ? prev.seenSpeciesIds
          : [...prev.seenSpeciesIds, caughtPkm.speciesId];

        const bumpedQuests = bumpQuest(prev.dailyQuests, 'catch', 1).map((q) => {
          if (isShinyMewFinaleCatch && q.id === SHINY_MEW_FINALE_ID) {
            return { ...q, progress: q.target, claimed: true };
          }
          if (isShinyCelebiFinaleCatch && q.id === SHINY_CELEBI_FINALE_ID) {
            return { ...q, progress: q.target, claimed: true };
          }
          if (isHundoMimikyuFinaleCatch && q.id === HUNDO_MIMIKYU_FINALE_ID) {
            return { ...q, progress: q.target, claimed: true };
          }
          if (isShinyRayquazaFinaleCatch && q.id === SHINY_RAYQUAZA_FINALE_ID) {
            return { ...q, progress: q.target, claimed: true };
          }
          if (isShinyGiratinaFinaleCatch && q.id === SHINY_GIRATINA_FINALE_ID) {
            return { ...q, progress: q.target, claimed: true };
          }
          if (isShinyReshiramFinaleCatch && q.id === SHINY_RESHIRAM_FINALE_ID) {
            return { ...q, progress: q.target, claimed: true };
          }
          return q;
        });

        if (isShinyGiratinaFinaleCatch) {
          soundFx.playShinySparkle();
          showToast(
            lang === 'he'
              ? '✨ אגדי דור 4! תפסת את Giratina שייני (#487)! +4,000 XP · +100 מטבעות · +25 ממתקי Giratina!'
              : '✨ Gen 4 Legendary! Caught Shiny Giratina (#487)! +4,000 XP · +100 Coins · +25 Giratina Candy!',
          );
        } else if (isShinyReshiramFinaleCatch) {
          soundFx.playShinySparkle();
          showToast(
            lang === 'he'
              ? '✨ אגדי דור 5! תפסת את Reshiram שייני (#643)! +4,000 XP · +100 מטבעות · +25 ממתקי Reshiram!'
              : '✨ Gen 5 Legendary! Caught Shiny Reshiram (#643)! +4,000 XP · +100 Coins · +25 Reshiram Candy!',
          );
        } else if (isShinyRayquazaFinaleCatch) {
          soundFx.playShinySparkle();
          showToast(
            lang === 'he'
              ? '✨ אגדי! תפסת את Rayquaza שייני (#384)! +4,000 XP · +100 מטבעות · +25 ממתקי Rayquaza!'
              : '✨ Legendary! Caught Shiny Rayquaza (#384)! +4,000 XP · +100 Coins · +25 Rayquaza Candy!',
          );
        } else if (isHundoMimikyuFinaleCatch) {
          soundFx.playShinySparkle();
          showToast(
            lang === 'he'
              ? '💯 מדהים! תפסת את Mimikyu 100% IV (4★ · #778)! +3,500 XP · +100 מטבעות · +25 ממתקי Mimikyu!'
              : '💯 Perfect! Caught 100% IV Mimikyu (4★ · #778)! +3,500 XP · +100 Coins · +25 Mimikyu Candy!',
          );
        } else if (isShinyCelebiFinaleCatch) {
          soundFx.playShinySparkle();
          showToast(
            lang === 'he'
              ? '✨ מדהים! השלמת את מחקר Celebi שייני (#251)! +3,500 XP · +100 מטבעות · +20 ממתקי Celebi!'
              : '✨ Mythical! Caught Shiny Celebi (#251)! +3,500 XP · +100 Coins · +20 Celebi Candy!',
          );
        } else if (isShinyMewFinaleCatch) {
          soundFx.playShinySparkle();
          showToast(
            lang === 'he'
              ? '✨ מדהים! השלמת את מחקר Mew שייני (#151)! +3,000 XP · +100 מטבעות · +20 ממתקי Mew!'
              : '✨ Mythical! Caught Shiny Mew (#151)! +3,000 XP · +100 Coins · +20 Mew Candy!',
          );
        } else if (leveledUp) {
          soundFx.playCatchSuccess();
          showToast(
            lang === 'he'
              ? `עלית לרמה ${level}! קיבלת +50 מטבעות ו-10 פוקדורים!`
              : `Level Up! Reached Lv.${level} (+50 Coins & 10 Poké Balls)!`,
          );
        } else {
          showToast(
            lang === 'he'
              ? `${sp.name} נתפס! +${totalXp} XP${isNewEntry ? ' · חדש בפוקידע!' : ''}`
              : `Caught ${sp.name}! +${totalXp} XP${isNewEntry ? ' · New Pokédex Entry!' : ''}`,
          );
        }

        return {
          ...prev,
          level,
          xp,
          stardust: prev.stardust + 150 + researchBonusDust,
          pokeCoins: prev.pokeCoins + (leveledUp ? 50 : 0) + researchBonusCoins,
          bag: leveledUp
            ? { ...prev.bag, pokeball: prev.bag.pokeball + 10, greatball: prev.bag.greatball + 3 }
            : prev.bag,
          totalCaught: prev.totalCaught + 1,
          candies: nextCandies,
          caughtSpeciesIds: nextCaught,
          seenSpeciesIds: nextSeen,
          dailyQuests: bumpedQuests,
          updatedAt: Date.now(),
        };
      });
    },
    [activeCatch, lang, persistPokemonToCloud, profile.caughtSpeciesIds, setPokemonList, setProfile, showToast, user],
  );

  // --- Battle Before Catch ---
  const handleStartBattleBeforeCatch = useCallback(() => {
    if (!activeCatch) return;
    const sp = getSpecies(activeCatch.spawn.speciesId);
    setPendingWildCatch(activeCatch.spawn);
    setActiveCatch(null);
    setSoloBattle({
      mode: 'wild_weaken',
      title: lang === 'he' ? `קרב היחלשות · ${sp.name}` : `Weaken Wild ${sp.name}`,
      speciesId: activeCatch.spawn.speciesId,
      cp: activeCatch.spawn.cp,
      level: activeCatch.spawn.level,
      isShiny: activeCatch.spawn.isShiny,
    });
  }, [activeCatch, lang]);

  // --- Solo Battle Finish (Gym, Leader, or Wild Weaken) ---
  const handleSoloBattleFinish = useCallback(
    (result: { won: boolean; enemyHpRatio: number; gymId?: string; mode: SoloBattleTarget['mode'] }) => {
      setSoloBattle(null);

      if (result.mode === 'wild_weaken' && pendingWildCatch) {
        const spawn = pendingWildCatch;
        setPendingWildCatch(null);
        setActiveCatch({
          spawn,
          isRaidBonus: false,
          hpRatio: Math.max(0.15, result.enemyHpRatio),
        });
        showToast(
          lang === 'he'
            ? 'הפוקימון נחלש! סיכוי התפיסה גדל משמעותית!'
            : 'Wild Pokémon weakened! Catch rate boosted!',
        );
        return;
      }

      if (result.won) {
        const xpGain = result.mode === 'gym' ? 600 : 850;
        const coinsGain = result.mode === 'gym' ? 25 : 35;
        const dustGain = 400;

        if (result.mode === 'gym' && result.gymId) {
          const lead = battleRoster[0];
          const targetGym = gyms.find((g) => g.id === result.gymId);
          setGyms((prev) =>
            prev.map((g) =>
              g.id === result.gymId
                ? {
                    ...g,
                    team: profile.team,
                    leaderName: profile.trainerName,
                    defenderSpeciesId: lead?.speciesId ?? g.defenderSpeciesId,
                    defenderCp: lead?.cp ?? g.defenderCp,
                  }
                : g,
            ),
          );
          if (targetGym && lead) {
            claimGymInCloud(targetGym.id, targetGym.name, lead.speciesId, lead.cp).catch(() => {});
          }
        }

        setProfile((prev) => {
          const { level, xp } = applyXp(prev.level, prev.xp, xpGain);
          return {
            ...prev,
            level,
            xp,
            stardust: prev.stardust + dustGain,
            pokeCoins: prev.pokeCoins + coinsGain,
            totalBattlesWon: prev.totalBattlesWon + 1,
            dailyQuests: bumpQuest(prev.dailyQuests, 'battle', 1),
            updatedAt: Date.now(),
          };
        });
        showToast(
          lang === 'he'
            ? `ניצחון בקרב! +${xpGain} XP · +${coinsGain} מטבעות`
            : `Battle Victory! +${xpGain} XP · +${coinsGain} Coins`,
        );
      }
    },
    [battleRoster, claimGymInCloud, gyms, lang, pendingWildCatch, profile.team, profile.trainerName, setProfile, showToast],
  );

  // --- PokéStop Spin ---
  const handleSpinStopSuccess = useCallback(
    (stopId: string, rewards: Partial<BagItems>, xpGain: number) => {
      setSpunStopTimes((prev) => ({ ...prev, [stopId]: Date.now() }));
      setProfile((prev) => {
        const nextBag = { ...prev.bag };
        (Object.keys(rewards) as (keyof BagItems)[]).forEach((k) => {
          nextBag[k] = (nextBag[k] ?? 0) + (rewards[k] ?? 0);
        });
        const { level, xp } = applyXp(prev.level, prev.xp, xpGain);
        return {
          ...prev,
          level,
          xp,
          bag: nextBag,
          totalStopsSpun: prev.totalStopsSpun + 1,
          dailyQuests: bumpQuest(prev.dailyQuests, 'spin', 1),
          updatedAt: Date.now(),
        };
      });
    },
    [setProfile],
  );

  const handleConsumeRaidPass = useCallback((): boolean => {
    if (profile.bag.raidPass < 1) {
      showToast(lang === 'he' ? 'אין לך כרטיסי Raid! רכוש בחנות הפריטים.' : 'Out of Raid Passes! Grab one in the Shop.');
      return false;
    }
    setProfile((prev) => ({
      ...prev,
      bag: { ...prev.bag, raidPass: Math.max(0, prev.bag.raidPass - 1) },
      updatedAt: Date.now(),
    }));
    return true;
  }, [lang, profile.bag.raidPass, setProfile, showToast]);

  // --- Multiplayer Raid Handlers ---
  const handleJoinActiveRaid = useCallback((selectedParty?: OwnedPokemon[]) => {
    if (!activeRaid) return;
    if (!handleConsumeRaidPass()) return;
    const lead = selectedParty?.[0] ?? battleRoster[0];
    mp.joinRaid({
      raidId: activeRaid.raidId,
      gymName: activeRaid.gymName,
      bossSpeciesId: activeRaid.bossSpeciesId,
      bossCp: activeRaid.bossCp,
      tier: activeRaid.tier,
      isExMewtwo: activeRaid.isExMewtwo,
      bossMaxHp: activeRaid.bossMaxHp,
      participant: {
        uid: profile.uid,
        trainerName: profile.trainerName,
        team: profile.team,
        activeSpeciesId: lead?.speciesId ?? 25,
        activeCp: lead?.cp ?? 500,
        damageDealt: 0,
        ready: true,
      },
    });
  }, [activeRaid, battleRoster, handleConsumeRaidPass, mp, profile.team, profile.trainerName, profile.uid]);

  const handleRaidVictoryBonusCatch = useCallback(
    (bossSpeciesId: number, _bossCp: number, isExMewtwo: boolean) => {
      mp.leaveRaid();
      setActiveRaid(null);

      const sp = getSpecies(bossSpeciesId);
      const isArmoredMewtwo = bossSpeciesId === 1500;
      const isEntei = bossSpeciesId === 244;
      const isMew = bossSpeciesId === 151;
      const isRayquaza = bossSpeciesId === 384;
      const isMimikyu = bossSpeciesId === 778;
      const isPremiumRaid = isExMewtwo || isArmoredMewtwo || isEntei || isMew || isRayquaza || isMimikyu;
      // Authentic Pokémon GO Raid Catch Rules:
      // Mimikyu (Lv.20, IV 10..15, Boosted 25% Shiny!), Rayquaza/Entei/Mew (Lv.20, IV 10..15, 20% Shiny!), Armored Mewtwo (Lv.20, IV 10..15, shiny-locked)
      const level = isArmoredMewtwo || isEntei || isMew || isRayquaza || isMimikyu ? 20 : isExMewtwo ? 25 : 20;
      const ivFloor = isArmoredMewtwo || isEntei || isMew || isRayquaza || isMimikyu ? 10 : 11;
      const ivSpan = 16 - ivFloor;
      const ivAtk = ivFloor + Math.floor(Math.random() * ivSpan);
      const ivDef = ivFloor + Math.floor(Math.random() * ivSpan);
      const ivSta = ivFloor + Math.floor(Math.random() * ivSpan);

      setProfile((prev) => {
        const { level: newLv, xp } = applyXp(prev.level, prev.xp, isPremiumRaid ? 3000 : 1800);
        return {
          ...prev,
          level: newLv,
          xp,
          stardust: prev.stardust + (isPremiumRaid ? 2000 : 1200),
          pokeCoins: prev.pokeCoins + (isPremiumRaid ? 50 : 30),
          totalRaidsWon: prev.totalRaidsWon + 1,
          seenSpeciesIds: prev.seenSpeciesIds.includes(bossSpeciesId)
            ? prev.seenSpeciesIds
            : [...prev.seenSpeciesIds, bossSpeciesId],
          dailyQuests: bumpQuest(prev.dailyQuests, 'raid', 1),
          updatedAt: Date.now(),
        };
      });

      const bonusSpawn: WildSpawn = {
        spawnId: `raid_bonus_${bossSpeciesId}_${Date.now()}`,
        speciesId: bossSpeciesId,
        lat: coords.lat,
        lng: coords.lng,
        cp: calculateCp(sp, level, ivAtk, ivDef, ivSta),
        level,
        ivAtk,
        ivDef,
        ivSta,
        isShiny: isArmoredMewtwo ? false : isMimikyu ? Math.random() < 0.25 : Math.random() < 0.2,
        biome: currentBiome,
        expiresAt: Date.now() + 10 * 60_000,
      };
      setActiveCatch({ spawn: bonusSpawn, isRaidBonus: true, premierBalls: 12, hpRatio: 1 });
    },
    [coords.lat, coords.lng, currentBiome, mp, setProfile],
  );

  // --- Live PvP Team Builder ---
  const buildPvPPlayerState = useCallback((): PvPPlayerState => {
    const team = battleRoster.slice(0, 3).map((p) => ({
      id: p.id,
      speciesId: p.speciesId,
      cp: p.cp,
      hp: Math.max(20, p.maxHp),
      maxHp: Math.max(20, p.maxHp),
      energy: 0,
      fastMoveId: p.fastMoveId,
      chargedMoveId: p.chargedMoveId,
    }));
    return {
      uid: profile.uid,
      trainerName: profile.trainerName,
      team: profile.team,
      activeIndex: 0,
      shields: 2,
      roster: team,
      ready: true,
    };
  }, [battleRoster, profile.team, profile.trainerName, profile.uid]);

  // --- Pokémon Storage Actions ---
  const handlePowerUp = useCallback(
    (pkmId: string) => {
      const target = pokemonList.find((p) => p.id === pkmId);
      if (!target || target.level >= 40) return;
      const sp = getSpecies(target.speciesId);
      const candyKey = String(sp.candyFamilyId);
      const candyCount = profile.candies[candyKey] ?? 0;
      const powerUpDust = 200 + target.level * 50;
      if (profile.stardust < powerUpDust || candyCount < 2) return;

      const nextLv = target.level + 1;
      const nextMaxHp = calculateMaxHp(sp, nextLv, target.ivSta);
      const nextCp = calculateCp(sp, nextLv, target.ivAtk, target.ivDef, target.ivSta);
      const updated: OwnedPokemon = {
        ...target,
        level: nextLv,
        cp: nextCp,
        maxHp: nextMaxHp,
        hp: Math.min(nextMaxHp, target.hp + Math.max(2, nextMaxHp - target.maxHp)),
        updatedAt: Date.now(),
      };

      setPokemonList((prev) => prev.map((p) => (p.id === pkmId ? updated : p)));
      setProfile((prev) => ({
        ...prev,
        stardust: prev.stardust - powerUpDust,
        candies: { ...prev.candies, [candyKey]: (prev.candies[candyKey] ?? 0) - 2 },
        updatedAt: Date.now(),
      }));
      if (user) persistPokemonToCloud(user.uid, updated).catch(() => {});
    },
    [persistPokemonToCloud, pokemonList, profile.candies, profile.stardust, setPokemonList, setProfile, user],
  );

  const handleEvolve = useCallback(
    (pkmId: string, targetSpeciesId: number, candyCost: number) => {
      const target = pokemonList.find((p) => p.id === pkmId);
      if (!target) return;
      const candyKey = String(getSpecies(target.speciesId).candyFamilyId);
      if ((profile.candies[candyKey] ?? 0) < candyCost) return;

      const evolvedSp = getSpecies(targetSpeciesId);
      const nextMaxHp = calculateMaxHp(evolvedSp, target.level, target.ivSta);
      const nextCp = calculateCp(evolvedSp, target.level, target.ivAtk, target.ivDef, target.ivSta);
      const updated: OwnedPokemon = {
        ...target,
        speciesId: targetSpeciesId,
        cp: nextCp,
        maxHp: nextMaxHp,
        hp: nextMaxHp,
        fastMoveId: evolvedSp.fastMoveId,
        chargedMoveId: evolvedSp.chargedMoveId,
        updatedAt: Date.now(),
      };

      setPokemonList((prev) => prev.map((p) => (p.id === pkmId ? updated : p)));
      setProfile((prev) => {
        const { level, xp } = applyXp(prev.level, prev.xp, 500);
        return {
          ...prev,
          level,
          xp,
          candies: { ...prev.candies, [candyKey]: Math.max(0, (prev.candies[candyKey] ?? 0) - candyCost) },
          caughtSpeciesIds: prev.caughtSpeciesIds.includes(targetSpeciesId)
            ? prev.caughtSpeciesIds
            : [...prev.caughtSpeciesIds, targetSpeciesId],
          seenSpeciesIds: prev.seenSpeciesIds.includes(targetSpeciesId)
            ? prev.seenSpeciesIds
            : [...prev.seenSpeciesIds, targetSpeciesId],
          updatedAt: Date.now(),
        };
      });
      if (user) persistPokemonToCloud(user.uid, updated).catch(() => {});
      showToast(
        lang === 'he'
          ? `מדהים! הפוקימון התפתח ל-${evolvedSp.name}! (+500 XP)`
          : `Evolved into ${evolvedSp.name}! (+500 XP)`,
      );
    },
    [lang, persistPokemonToCloud, pokemonList, profile.candies, setPokemonList, setProfile, showToast, user],
  );

  const handleHealPokemon = useCallback(
    (pkmId: string, potionType: 'potion' | 'superPotion' | 'hyperPotion' | 'revive') => {
      const target = pokemonList.find((p) => p.id === pkmId);
      if (!target || profile.bag[potionType] < 1) return;

      let nextHp = target.hp;
      if (potionType === 'revive') nextHp = Math.max(1, Math.floor(target.maxHp * 0.5));
      else if (potionType === 'potion') nextHp = Math.min(target.maxHp, target.hp + 40);
      else if (potionType === 'superPotion') nextHp = Math.min(target.maxHp, target.hp + 90);
      else nextHp = target.maxHp;

      const updated: OwnedPokemon = { ...target, hp: nextHp, updatedAt: Date.now() };
      setPokemonList((prev) => prev.map((p) => (p.id === pkmId ? updated : p)));
      setProfile((prev) => ({
        ...prev,
        bag: { ...prev.bag, [potionType]: Math.max(0, prev.bag[potionType] - 1) },
        updatedAt: Date.now(),
      }));
      if (user) persistPokemonToCloud(user.uid, updated).catch(() => {});
    },
    [persistPokemonToCloud, pokemonList, profile.bag, setPokemonList, setProfile, user],
  );

  const handleToggleFavorite = useCallback(
    (pkmId: string) => {
      const target = pokemonList.find((p) => p.id === pkmId);
      if (!target) return;
      const updated = { ...target, isFavorite: !target.isFavorite, updatedAt: Date.now() };
      setPokemonList((prev) => prev.map((p) => (p.id === pkmId ? updated : p)));
      if (user) persistPokemonToCloud(user.uid, updated).catch(() => {});
    },
    [persistPokemonToCloud, pokemonList, setPokemonList, user],
  );

  const handleRenamePokemon = useCallback(
    (pkmId: string, nickname: string) => {
      const target = pokemonList.find((p) => p.id === pkmId);
      if (!target) return;
      const cleanName = nickname.trim().slice(0, 24);
      const updated = { ...target, nickname: cleanName, updatedAt: Date.now() };
      setPokemonList((prev) => prev.map((p) => (p.id === pkmId ? updated : p)));
      if (user) persistPokemonToCloud(user.uid, updated).catch(() => {});
    },
    [persistPokemonToCloud, pokemonList, setPokemonList, user],
  );

  const handleTransferPokemon = useCallback(
    (pkmId: string) => {
      if (pokemonList.length <= 1) {
        showToast(lang === 'he' ? 'חייב להישאר לפחות פוקימון אחד בצוות!' : 'Must keep at least one Pokémon!');
        return;
      }
      const target = pokemonList.find((p) => p.id === pkmId);
      if (!target) return;
      const candyKey = String(getSpecies(target.speciesId).candyFamilyId);
      setPokemonList((prev) => prev.filter((p) => p.id !== pkmId));
      setProfile((prev) => ({
        ...prev,
        candies: { ...prev.candies, [candyKey]: (prev.candies[candyKey] ?? 0) + 2 },
        buddyPokemonId: prev.buddyPokemonId === pkmId ? null : prev.buddyPokemonId,
        updatedAt: Date.now(),
      }));
      if (user) deletePokemonFromCloud(user.uid, pkmId).catch(() => {});
      showToast(lang === 'he' ? 'הועבר לפרופסור אוק (+2 ממתקים)' : 'Transferred to Prof. Oak (+2 Candy)');
    },
    [deletePokemonFromCloud, lang, pokemonList, setPokemonList, setProfile, showToast, user],
  );

  // --- Bag & Shop Actions ---
  const handleActivateLure = useCallback(() => {
    if (profile.bag.lureModule < 1) return;
    setProfile((prev) => ({
      ...prev,
      bag: { ...prev.bag, lureModule: Math.max(0, prev.bag.lureModule - 1) },
      updatedAt: Date.now(),
    }));
    const luredSpawns = generateWildSpawns(coords.lat, coords.lng, profile.level, 5, true);
    setSpawns((prev) => [...luredSpawns, ...prev].slice(0, 16));
    setOverlay(null);
    showToast(
      lang === 'he'
        ? 'Lure Module הופעל! 5 פוקימונים נדירים הופיעו סביבך!'
        : 'Lure Module active! 5 rare Kanto Pokémon appeared nearby!',
    );
  }, [coords.lat, coords.lng, lang, profile.bag.lureModule, profile.level, setProfile, showToast]);

  const handleBuyItem = useCallback(
    (itemKey: keyof BagItems, qty: number, costCoins: number) => {
      setProfile((prev) => {
        if (prev.pokeCoins < costCoins) return prev;
        return {
          ...prev,
          pokeCoins: prev.pokeCoins - costCoins,
          bag: { ...prev.bag, [itemKey]: (prev.bag[itemKey] ?? 0) + qty },
          updatedAt: Date.now(),
        };
      });
    },
    [setProfile],
  );

  // --- Trainer Profile / Quests / Friends Actions ---
  const handleClaimQuest = useCallback(
    (questId: string) => {
      setProfile((prev) => {
        const target = prev.dailyQuests.find((q) => q.id === questId);
        if (!target || target.claimed || target.progress < target.target) return prev;
        const { level, xp } = applyXp(prev.level, prev.xp, target.rewardXp);
        soundFx.playCatchSuccess();
        showToast(
          lang === 'he'
            ? `הפרס נאסף! +${target.rewardXp} XP · +${target.rewardCoins} מטבעות`
            : `Quest claimed! +${target.rewardXp} XP · +${target.rewardCoins} Coins`,
        );
        return {
          ...prev,
          level,
          xp,
          stardust: prev.stardust + target.rewardStardust,
          pokeCoins: prev.pokeCoins + target.rewardCoins,
          dailyQuests: prev.dailyQuests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
          updatedAt: Date.now(),
        };
      });
    },
    [lang, setProfile, showToast],
  );

  // --- Launch Guaranteed Shiny Mew (#151) Special Research Encounter ---
  const handleStartShinyMewEncounter = useCallback(() => {
    const mewSpecies = getSpecies(151);
    const level = 20;
    const ivAtk = 12 + Math.floor(Math.random() * 4);
    const ivDef = 12 + Math.floor(Math.random() * 4);
    const ivSta = 12 + Math.floor(Math.random() * 4);
    const shinyMewSpawn: WildSpawn = {
      spawnId: `special_research_shiny_mew_${Date.now()}`,
      speciesId: 151,
      lat: coords.lat,
      lng: coords.lng,
      cp: calculateCp(mewSpecies, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: true,
      biome: 'night',
      expiresAt: Date.now() + 30 * 60_000,
    };

    soundFx.playShinySparkle();
    soundFx.playPokemonCry(151);
    setProfile((prev) =>
      prev.seenSpeciesIds.includes(151)
        ? prev
        : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, 151], updatedAt: Date.now() },
    );
    setOverlay(null);
    setActiveCatch({
      spawn: shinyMewSpawn,
      isRaidBonus: false,
      isSpecialResearch: true,
      hpRatio: 1,
    });
  }, [coords.lat, coords.lng, setProfile]);

  // --- Launch Guaranteed Shiny Celebi (#251 — Johto Gen 2) Special Research Encounter ---
  const handleStartShinyCelebiEncounter = useCallback(() => {
    const celebiSpecies = getSpecies(251);
    const level = 20;
    const ivAtk = 12 + Math.floor(Math.random() * 4);
    const ivDef = 12 + Math.floor(Math.random() * 4);
    const ivSta = 12 + Math.floor(Math.random() * 4);
    const shinyCelebiSpawn: WildSpawn = {
      spawnId: `special_research_shiny_celebi_${Date.now()}`,
      speciesId: 251,
      lat: coords.lat,
      lng: coords.lng,
      cp: calculateCp(celebiSpecies, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: true,
      biome: 'park',
      expiresAt: Date.now() + 30 * 60_000,
    };

    soundFx.playShinySparkle();
    soundFx.playPokemonCry(251);
    setProfile((prev) =>
      prev.seenSpeciesIds.includes(251)
        ? prev
        : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, 251], updatedAt: Date.now() },
    );
    setOverlay(null);
    setActiveCatch({
      spawn: shinyCelebiSpawn,
      isRaidBonus: false,
      isSpecialResearch: true,
      hpRatio: 1,
    });
  }, [coords.lat, coords.lng, setProfile]);

  // --- Launch Guaranteed 100% IV Mimikyu (#778 — Standalone Event, No Alola Gen) Encounter ---
  const handleStartHundoMimikyuEncounter = useCallback(() => {
    const mimikyuSpecies = getSpecies(778);
    const level = 20;
    const ivAtk = 15;
    const ivDef = 15;
    const ivSta = 15;
    const hundoMimikyuSpawn: WildSpawn = {
      spawnId: `special_research_hundo_mimikyu_${Date.now()}`,
      speciesId: 778,
      lat: coords.lat,
      lng: coords.lng,
      cp: calculateCp(mimikyuSpecies, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: false,
      guaranteedPerfectIv: true,
      biome: 'night',
      expiresAt: Date.now() + 30 * 60_000,
    };

    soundFx.playShinySparkle();
    soundFx.playPokemonCry(778);
    setProfile((prev) =>
      prev.seenSpeciesIds.includes(778)
        ? prev
        : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, 778], updatedAt: Date.now() },
    );
    setOverlay(null);
    setActiveCatch({
      spawn: hundoMimikyuSpawn,
      isRaidBonus: false,
      isSpecialResearch: true,
      hpRatio: 1,
    });
  }, [coords.lat, coords.lng, setProfile]);

  // --- Launch Guaranteed Shiny Rayquaza (#384 — Hoenn Gen 3 Legendary) Special Research Encounter ---
  const handleStartShinyRayquazaEncounter = useCallback(() => {
    const raySpecies = getSpecies(384);
    const level = 20;
    const ivAtk = 12 + Math.floor(Math.random() * 4);
    const ivDef = 12 + Math.floor(Math.random() * 4);
    const ivSta = 12 + Math.floor(Math.random() * 4);
    const shinyRaySpawn: WildSpawn = {
      spawnId: `special_research_shiny_rayquaza_${Date.now()}`,
      speciesId: 384,
      lat: coords.lat,
      lng: coords.lng,
      cp: calculateCp(raySpecies, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: true,
      biome: 'mountain',
      expiresAt: Date.now() + 30 * 60_000,
    };

    soundFx.playShinySparkle();
    soundFx.playPokemonCry(384);
    setProfile((prev) =>
      prev.seenSpeciesIds.includes(384)
        ? prev
        : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, 384], updatedAt: Date.now() },
    );
    setOverlay(null);
    setActiveCatch({
      spawn: shinyRaySpawn,
      isRaidBonus: false,
      isSpecialResearch: true,
      hpRatio: 1,
    });
  }, [coords.lat, coords.lng, setProfile]);

  // --- Launch Guaranteed Shiny Giratina (#487 — Sinnoh Gen 4 Legendary) Special Research Encounter ---
  const handleStartShinyGiratinaEncounter = useCallback(() => {
    const giratinaSpecies = getSpecies(487);
    const level = 20;
    const ivAtk = 12 + Math.floor(Math.random() * 4);
    const ivDef = 12 + Math.floor(Math.random() * 4);
    const ivSta = 12 + Math.floor(Math.random() * 4);
    const shinyGiratinaSpawn: WildSpawn = {
      spawnId: `special_research_shiny_giratina_${Date.now()}`,
      speciesId: 487,
      lat: coords.lat,
      lng: coords.lng,
      cp: calculateCp(giratinaSpecies, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: true,
      biome: 'night',
      expiresAt: Date.now() + 30 * 60_000,
    };

    soundFx.playShinySparkle();
    soundFx.playPokemonCry(487);
    setProfile((prev) =>
      prev.seenSpeciesIds.includes(487)
        ? prev
        : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, 487], updatedAt: Date.now() },
    );
    setOverlay(null);
    setActiveCatch({
      spawn: shinyGiratinaSpawn,
      isRaidBonus: false,
      isSpecialResearch: true,
      hpRatio: 1,
    });
  }, [coords.lat, coords.lng, setProfile]);

  // --- Launch Guaranteed Shiny Reshiram (#643 — Unova Gen 5 Legendary) Special Research Encounter ---
  const handleStartShinyReshiramEncounter = useCallback(() => {
    const reshiramSpecies = getSpecies(643);
    const level = 20;
    const ivAtk = 12 + Math.floor(Math.random() * 4);
    const ivDef = 12 + Math.floor(Math.random() * 4);
    const ivSta = 12 + Math.floor(Math.random() * 4);
    const shinyReshiramSpawn: WildSpawn = {
      spawnId: `special_research_shiny_reshiram_${Date.now()}`,
      speciesId: 643,
      lat: coords.lat,
      lng: coords.lng,
      cp: calculateCp(reshiramSpecies, level, ivAtk, ivDef, ivSta),
      level,
      ivAtk,
      ivDef,
      ivSta,
      isShiny: true,
      biome: 'mountain',
      expiresAt: Date.now() + 30 * 60_000,
    };

    soundFx.playShinySparkle();
    soundFx.playPokemonCry(643);
    setProfile((prev) =>
      prev.seenSpeciesIds.includes(643)
        ? prev
        : { ...prev, seenSpeciesIds: [...prev.seenSpeciesIds, 643], updatedAt: Date.now() },
    );
    setOverlay(null);
    setActiveCatch({
      spawn: shinyReshiramSpawn,
      isRaidBonus: false,
      isSpecialResearch: true,
      hpRatio: 1,
    });
  }, [coords.lat, coords.lng, setProfile]);

  // --- Apply Completed Server-Authoritative Friend Trade (Idempotent) ---
  useEffect(() => {
    const room = mp.tradeRoom;
    const result = room?.result;
    if (!room || room.status !== 'completed' || !result) return;
    if (appliedTradeIdsRef.current.has(result.tradeId)) return;

    const receivedRaw = result.receivedByUid[profile.uid];
    const sentId = result.sentIdByUid[profile.uid];
    if (!receivedRaw || !sentId) return;

    appliedTradeIdsRef.current.add(result.tradeId);

    const sp = getSpecies(receivedRaw.speciesId);
    const newMaxHp = calculateMaxHp(sp, receivedRaw.level, receivedRaw.ivSta);
    const newCp = calculateCp(
      sp,
      receivedRaw.level,
      receivedRaw.ivAtk,
      receivedRaw.ivDef,
      receivedRaw.ivSta,
    );
    const receivedPkm: OwnedPokemon = {
      id: receivedRaw.id,
      ownerId: profile.uid,
      speciesId: receivedRaw.speciesId,
      nickname: receivedRaw.nickname,
      cp: newCp,
      hp: newMaxHp,
      maxHp: newMaxHp,
      level: receivedRaw.level,
      ivAtk: receivedRaw.ivAtk,
      ivDef: receivedRaw.ivDef,
      ivSta: receivedRaw.ivSta,
      fastMoveId: receivedRaw.fastMoveId || sp.fastMoveId,
      chargedMoveId: receivedRaw.chargedMoveId || sp.chargedMoveId,
      isShiny: receivedRaw.isShiny,
      isFavorite: false,
      caughtBiome: receivedRaw.caughtBiome,
      caughtAt: result.completedAt,
      updatedAt: result.completedAt,
    };

    setPokemonList((prev) => [receivedPkm, ...prev.filter((p) => p.id !== sentId)]);
    if (user) {
      deletePokemonFromCloud(user.uid, sentId).catch(() => {});
      persistPokemonToCloud(user.uid, receivedPkm).catch(() => {});
    }

    const sentSpeciesId = result.sentSpeciesByUid[profile.uid] ?? receivedPkm.speciesId;
    const candyFamilyKey = String(getSpecies(sentSpeciesId).candyFamilyId);
    setProfile((prev) => {
      const { level, xp } = applyXp(prev.level, prev.xp, 250);
      const nextSeen = prev.seenSpeciesIds.includes(receivedPkm.speciesId)
        ? prev.seenSpeciesIds
        : [...prev.seenSpeciesIds, receivedPkm.speciesId];
      const nextCaught = prev.caughtSpeciesIds.includes(receivedPkm.speciesId)
        ? prev.caughtSpeciesIds
        : [...prev.caughtSpeciesIds, receivedPkm.speciesId];
      return {
        ...prev,
        level,
        xp,
        stardust: Math.max(0, prev.stardust - result.stardustCost),
        candies: {
          ...prev.candies,
          [candyFamilyKey]: (prev.candies[candyFamilyKey] ?? 0) + result.bonusCandy,
        },
        buddyPokemonId: prev.buddyPokemonId === sentId ? null : prev.buddyPokemonId,
        seenSpeciesIds: nextSeen,
        caughtSpeciesIds: nextCaught,
        updatedAt: Date.now(),
      };
    });

    const partnerParticipant = room.participants.find((p) => p.uid !== profile.uid);
    const matchedFriendUid = partnerParticipant?.uid ?? tradeTargetFriend?.friendUid ?? null;
    if (matchedFriendUid) {
      setFriends((prev) =>
        prev.map((f) => {
          if (f.friendUid !== matchedFriendUid) return f;
          const updatedFriend: FriendRecord = {
            ...f,
            friendshipLevel: Math.min(4, f.friendshipLevel + 1),
          };
          if (user) {
            persistFriendFriendshipToCloud(updatedFriend).catch(() => {});
          }
          return updatedFriend;
        }),
      );
    }

    haptics.success();
    if (result.isLucky || receivedPkm.isShiny) {
      soundFx.playShinySparkle();
    } else {
      soundFx.playCatchSuccess();
    }
    showToast(
      result.isLucky
        ? lang === 'he'
          ? `✨ החלפת LUCKY! קיבלת ${sp.name} (CP ${newCp}) +${result.bonusCandy} ממתקים!`
          : `✨ LUCKY TRADE! Received ${sp.name} (CP ${newCp}) +${result.bonusCandy} Candy!`
        : lang === 'he'
          ? `ההחלפה הושלמה! קיבלת ${sp.name} (CP ${newCp}) · +${result.bonusCandy} ממתקים · +250 XP!`
          : `Trade complete! Received ${sp.name} (CP ${newCp}) · +${result.bonusCandy} Candy · +250 XP!`,
    );
  }, [
    deletePokemonFromCloud,
    lang,
    mp.tradeRoom,
    persistFriendFriendshipToCloud,
    persistPokemonToCloud,
    profile.uid,
    setFriends,
    setPokemonList,
    setProfile,
    showToast,
    tradeTargetFriend,
    user,
  ]);

  const handleSendGift = useCallback(
    (friendUid: string) => {
      setFriends((prev) =>
        prev.map((f) => {
          if (f.friendUid !== friendUid) return f;
          const updatedFriend: FriendRecord = {
            ...f,
            friendshipLevel: Math.min(4, f.friendshipLevel + 1),
          };
          if (user) {
            persistFriendFriendshipToCloud(updatedFriend).catch(() => {});
          }
          return updatedFriend;
        }),
      );
      setProfile((prev) => {
        const { level, xp } = applyXp(prev.level, prev.xp, 200);
        return { ...prev, level, xp, updatedAt: Date.now() };
      });
      showToast(lang === 'he' ? 'מתנה נשלחה לחבר! (+200 XP)' : 'Gift sent to friend! (+200 XP)');
    },
    [lang, persistFriendFriendshipToCloud, setFriends, setProfile, showToast, user],
  );

  const handleRefreshSpawns = useCallback(() => {
    const fresh = generateWildSpawns(coords.lat, coords.lng, profile.level, 9, false);
    setSpawns(fresh);
    soundFx.playSpinStop();
    showToast(
      lang === 'he'
        ? `הרדאר סרק את ${biomeInfo.he} — ${fresh.length} פוקימונים אותרו!`
        : `Radar scanned ${biomeInfo.en} — ${fresh.length} Pokémon detected!`,
    );
  }, [biomeInfo.en, biomeInfo.he, coords.lat, coords.lng, lang, profile.level, showToast]);

  const activeRaidCount = useMemo(() => gyms.filter((g) => Boolean(g.raid)).length + 6, [gyms]);
  const featuredRaid = useMemo(
    () =>
      gyms.find((g) => g.raid?.bossSpeciesId === 778 && g.raid.eggHatchesAt <= Date.now())?.raid ??
      gyms.find((g) => g.raid?.bossSpeciesId === 384 && g.raid.eggHatchesAt <= Date.now())?.raid ??
      gyms.find((g) => g.raid?.bossSpeciesId === 244 && g.raid.eggHatchesAt <= Date.now())?.raid ??
      gyms.find((g) => g.raid?.bossSpeciesId === 151 && g.raid.eggHatchesAt <= Date.now())?.raid ??
      gyms.find((g) => g.raid?.bossSpeciesId === 1500 && g.raid.eggHatchesAt <= Date.now())?.raid ??
      gyms.find((g) => g.raid?.isExMewtwo)?.raid ??
      gyms.find((g) => Boolean(g.raid))?.raid ??
      null,
    [gyms],
  );
  const xpPct = Math.min(100, Math.round((profile.xp / Math.max(1, getXpForNextLevel(profile.level))) * 100));
  const buddyPokemon = useMemo(
    () => pokemonList.find((p) => p.id === profile.buddyPokemonId) ?? pokemonList[0] ?? null,
    [pokemonList, profile.buddyPokemonId],
  );

  const shinyMewStatus = useMemo(() => {
    const tasks = profile.dailyQuests.filter((q) =>
      (SHINY_MEW_TASK_IDS as readonly string[]).includes(q.id),
    );
    const finale = profile.dailyQuests.find((q) => q.id === SHINY_MEW_FINALE_ID);
    const completed = tasks.filter((q) => q.progress >= q.target).length;
    const total = tasks.length || 3;
    const caught = Boolean(finale?.claimed);
    const ready = !caught && completed >= total;
    return { completed, total, ready, caught };
  }, [profile.dailyQuests]);

  const shinyCelebiStatus = useMemo(() => {
    const tasks = profile.dailyQuests.filter((q) =>
      (SHINY_CELEBI_TASK_IDS as readonly string[]).includes(q.id),
    );
    const finale = profile.dailyQuests.find((q) => q.id === SHINY_CELEBI_FINALE_ID);
    const completed = tasks.filter((q) => q.progress >= q.target).length;
    const total = tasks.length || 3;
    const caught = Boolean(finale?.claimed);
    const ready = !caught && completed >= total;
    return { completed, total, ready, caught };
  }, [profile.dailyQuests]);

  const hundoMimikyuStatus = useMemo(() => {
    const tasks = profile.dailyQuests.filter((q) =>
      (HUNDO_MIMIKYU_TASK_IDS as readonly string[]).includes(q.id),
    );
    const finale = profile.dailyQuests.find((q) => q.id === HUNDO_MIMIKYU_FINALE_ID);
    const completed = tasks.filter((q) => q.progress >= q.target).length;
    const total = tasks.length || 3;
    const caught = Boolean(finale?.claimed);
    const ready = !caught && completed >= total;
    return { completed, total, ready, caught };
  }, [profile.dailyQuests]);

  const shinyRayquazaStatus = useMemo(() => {
    const tasks = profile.dailyQuests.filter((q) =>
      (SHINY_RAYQUAZA_TASK_IDS as readonly string[]).includes(q.id),
    );
    const finale = profile.dailyQuests.find((q) => q.id === SHINY_RAYQUAZA_FINALE_ID);
    const completed = tasks.filter((q) => q.progress >= q.target).length;
    const total = tasks.length || 3;
    const caught = Boolean(finale?.claimed);
    const ready = !caught && completed >= total;
    return { completed, total, ready, caught };
  }, [profile.dailyQuests]);

  const shinyGiratinaStatus = useMemo(() => {
    const tasks = profile.dailyQuests.filter((q) =>
      (SHINY_GIRATINA_TASK_IDS as readonly string[]).includes(q.id),
    );
    const finale = profile.dailyQuests.find((q) => q.id === SHINY_GIRATINA_FINALE_ID);
    const completed = tasks.filter((q) => q.progress >= q.target).length;
    const total = tasks.length || 3;
    const caught = Boolean(finale?.claimed);
    const ready = !caught && completed >= total;
    return { completed, total, ready, caught };
  }, [profile.dailyQuests]);

  const shinyReshiramStatus = useMemo(() => {
    const tasks = profile.dailyQuests.filter((q) =>
      (SHINY_RESHIRAM_TASK_IDS as readonly string[]).includes(q.id),
    );
    const finale = profile.dailyQuests.find((q) => q.id === SHINY_RESHIRAM_FINALE_ID);
    const completed = tasks.filter((q) => q.progress >= q.target).length;
    const total = tasks.length || 3;
    const caught = Boolean(finale?.claimed);
    const ready = !caught && completed >= total;
    return { completed, total, ready, caught };
  }, [profile.dailyQuests]);

  const researchAlertCount = useMemo(() => {
    const claimableDaily = profile.dailyQuests.filter(
      (q) =>
        !q.claimed &&
        q.progress >= q.target &&
        q.id !== SHINY_MEW_FINALE_ID &&
        q.id !== SHINY_CELEBI_FINALE_ID &&
        q.id !== HUNDO_MIMIKYU_FINALE_ID &&
        q.id !== SHINY_RAYQUAZA_FINALE_ID &&
        q.id !== SHINY_GIRATINA_FINALE_ID &&
        q.id !== SHINY_RESHIRAM_FINALE_ID,
    ).length;
    const readySpecial =
      (shinyGiratinaStatus.ready ? 1 : 0) +
      (shinyReshiramStatus.ready ? 1 : 0) +
      (shinyRayquazaStatus.ready ? 1 : 0) +
      (hundoMimikyuStatus.ready ? 1 : 0) +
      (shinyCelebiStatus.ready ? 1 : 0) +
      (shinyMewStatus.ready ? 1 : 0);
    return claimableDaily + readySpecial;
  }, [
    profile.dailyQuests,
    shinyGiratinaStatus.ready,
    shinyReshiramStatus.ready,
    shinyRayquazaStatus.ready,
    hundoMimikyuStatus.ready,
    shinyCelebiStatus.ready,
    shinyMewStatus.ready,
  ]);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#7de67d] text-white select-none flex flex-col">
      {/* Tier 1/2 Google Maps Platform Demo-Key Quota Banner (Case A) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Offline Banner (PWA compliance) */}
      {!isOnline && (
        <div className="bg-slate-900 border-b border-amber-500/40 text-amber-200 px-3 py-1.5 text-xs flex items-center justify-center gap-2 z-50 shrink-0">
          <WifiOff className="w-3.5 h-3.5" />
          <span>
            {lang === 'he'
              ? 'מצב אופליין — הפוקידע, האוסף וההתקדמות המקומית זמינים.'
              : 'Offline mode — Pokédex, collection, and local progress remain available.'}
          </span>
        </div>
      )}

      {/* Full-Viewport 1-to-1 3D Pokémon GO Overworld */}
      <div className="relative flex-1 min-h-0">
        <WorldMap3D
          playerLat={coords.lat}
          playerLng={coords.lng}
          playerTeam={profile.team}
          trainerName={profile.trainerName}
          stops={stops}
          gyms={gyms}
          spawns={spawns}
          spunStopTimes={spunStopTimes}
          explorerMode={explorerMode}
          controlsEnabled={!overlay && !selectedStop && !selectedGym && !activeCatch && !soloBattle && !activeRaid}
          paused={Boolean(overlay || activeCatch || soloBattle || activeRaid)}
          onStepExplorer={stepExplorer}
          onRequestGps={requestGps}
          onSelectSpawn={handleSelectWildSpawn}
          onSelectStop={(stop) => setSelectedStop(stop)}
          onSelectGym={(gym) => setSelectedGym(gym)}
          lang={lang}
        />

        {/* TOP BAR: Airy Frosted-White Pokémon GO Raids Pill + Circular Utility Icons (keeps blue sky & clouds open!) */}
        <header className="absolute top-0 inset-x-0 z-20 safe-top px-3 pt-2.5 pointer-events-none flex items-center justify-between gap-2">
          {/* Active Raids & Biome Pill (Clean Frosted White Pokémon GO Aesthetic) */}
          <button
            type="button"
            onClick={() => setOverlay('raids_pvp')}
            className="pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/92 border-2 border-white shadow-[0_4px_16px_rgba(15,23,42,0.2)] active:scale-95 transition-transform max-w-[66%]"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-500 to-fuchsia-600 flex items-center justify-center shrink-0 shadow-sm">
              <Crown className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="text-start min-w-0">
              <div className="text-[11px] font-black text-slate-800 truncate flex items-center gap-1.5">
                <span>
                  {featuredRaid?.bossSpeciesId === 778
                    ? lang === 'he'
                      ? '★4 מימקיו שייני · ראקוויזה · אנטיי'
                      : '★4 Shiny Mimikyu · Rayquaza · Entei'
                    : featuredRaid?.bossSpeciesId === 384 || featuredRaid?.bossSpeciesId === 244
                      ? lang === 'he'
                        ? '★5 ראקוויזה · אנטיי · מיו'
                        : '★5 Rayquaza · Entei · Mew'
                      : featuredRaid?.bossSpeciesId === 151
                        ? lang === 'he'
                          ? '★5 רייד מיו (Mew)'
                          : '★5 Mew Mythical Raid'
                        : featuredRaid?.bossSpeciesId === 1500
                          ? lang === 'he'
                            ? '★5 מיוטו משוריין'
                            : '★5 Armored Mewtwo'
                          : featuredRaid?.isExMewtwo
                            ? 'EX Raid: Mewtwo'
                            : lang === 'he'
                              ? `${activeRaidCount} פשיטות Raid`
                              : `${activeRaidCount} Active Raids`}
                </span>
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-[9px] font-mono-num text-white shrink-0">
                  {activeRaidCount}
                </span>
              </div>
              <div className="text-[10px] font-bold text-emerald-700 truncate flex items-center gap-1">
                <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: biomeInfo.color }} />
                <span>{lang === 'he' ? biomeInfo.he : biomeInfo.en}</span>
              </div>
            </div>
          </button>

          {/* Compact Frosted-White Circular Utility Buttons (40-44px mobile touch targets) */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {!user && (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => {
                  haptics.tap();
                  handleSignInGoogle();
                }}
                title={lang === 'he' ? 'התחבר לשמירה בענן' : 'Cloud Sign-In'}
                className="w-10 h-10 rounded-full bg-sky-500 text-white font-bold shadow-[0_4px_14px_rgba(15,23,42,0.22)] flex items-center justify-center border-2 border-white active:scale-90 disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                handleRefreshSpawns();
              }}
              title={lang === 'he' ? 'סרוק פוקימונים בסביבה' : 'Scan Nearby Pokémon'}
              className="w-10 h-10 rounded-full bg-white/94 border-2 border-white text-emerald-600 flex items-center justify-center shadow-[0_4px_14px_rgba(15,23,42,0.2)] active:scale-90"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setLang((l) => (l === 'he' ? 'en' : 'he'));
              }}
              title="Toggle Language"
              className="h-10 px-2.5 rounded-full bg-white/94 border-2 border-white text-[11px] font-black text-slate-700 flex items-center gap-1 shadow-[0_4px_14px_rgba(15,23,42,0.2)] active:scale-90"
            >
              <Globe className="w-3.5 h-3.5 text-sky-500" />
              <span>{lang === 'he' ? 'EN' : 'עב'}</span>
            </button>
          </div>
        </header>

        {/* ICONIC POKÉMON GO RESEARCH BINOCULARS BUTTON (safe-area aware above Bottom-Right Nearby Bar!) */}
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setProfileInitialTab('quests');
            setOverlay('profile');
          }}
          title={lang === 'he' ? 'מחקר מיוחד ומשימות (Rayquaza שייני, Mimikyu 100%, Celebi שייני, Mew שייני)' : 'Field & Special Research'}
          aria-label={lang === 'he' ? 'מחקר ומשימות' : 'Research Quests'}
          className={`absolute right-3 bottom-[calc(env(safe-area-inset-bottom,0px)+5.5rem)] z-20 pointer-events-auto w-12 h-12 rounded-full border-2 border-white shadow-[0_6px_18px_rgba(15,23,42,0.28)] flex items-center justify-center active:scale-90 transition-transform ${
            researchAlertCount > 0
              ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
              : 'bg-white/94 text-teal-600'
          }`}
        >
          {/* Authentic Pokémon GO Binoculars Icon */}
          <svg viewBox="0 0 28 28" className="w-6 h-6" fill="none">
            <rect x="4" y="8" width="7" height="12" rx="3.2" fill="currentColor" />
            <rect x="17" y="8" width="7" height="12" rx="3.2" fill="currentColor" />
            <rect x="10.5" y="10.5" width="7" height="4" rx="1.5" fill="currentColor" />
            <circle cx="7.5" cy="17.2" r="2.2" fill="#ffffff" fillOpacity="0.92" />
            <circle cx="20.5" cy="17.2" r="2.2" fill="#ffffff" fillOpacity="0.92" />
            <rect x="5.2" y="5.5" width="4.6" height="3" rx="1.2" fill="currentColor" />
            <rect x="18.2" y="5.5" width="4.6" height="3" rx="1.2" fill="currentColor" />
          </svg>
          {researchAlertCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 border-2 border-white text-[10px] font-black text-white flex items-center justify-center shadow animate-bounce">
              {researchAlertCount}
            </span>
          )}
        </button>

        {/* Transient Toast Notification */}
        {toast && (
          <div className="absolute top-16 inset-x-0 z-30 flex justify-center px-4 pointer-events-none">
            <div className="px-4 py-2 rounded-full bg-slate-900/90 border border-white/30 text-xs font-bold text-white shadow-2xl max-w-sm text-center">
              {toast}
            </div>
          </div>
        )}

        {/* ICONIC 1-TO-1 POKÉMON GO BOTTOM HUD (Responsive for 360px+ Phones + iOS Home Bar Safe Area) */}
        <div
          dir="ltr"
          className="absolute bottom-0 inset-x-0 z-20 safe-bottom px-2.5 sm:px-3 pointer-events-none flex items-end justify-between gap-1.5 sm:gap-2"
        >
          {/* BOTTOM-LEFT: Authentic Pokémon GO Circular Trainer Portrait + Overlapping Buddy Bubble + Clean Level & XP Bar */}
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setProfileInitialTab('profile');
              setOverlay('profile');
            }}
            className="pointer-events-auto flex flex-col items-start active:scale-95 transition-transform group shrink-0"
          >
            <div className="flex items-end">
              {/* Circular Trainer Avatar Portrait */}
              <div className="relative z-10">
                <div
                  className="w-14 h-14 sm:w-15 sm:h-15 rounded-full border-[3.5px] border-white shadow-[0_6px_18px_rgba(15,23,42,0.35)] overflow-hidden flex items-center justify-center relative"
                  style={{
                    background: `radial-gradient(circle at 35% 28%, #ffffff66, ${TEAM_COLORS[profile.team]})`,
                  }}
                >
                  <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-13 sm:h-13">
                    <path d="M12 64 C14 46, 50 46, 52 64 Z" fill={TEAM_COLORS[profile.team]} stroke="#ffffff" strokeWidth="2" />
                    <path d="M28 48 L36 48 L34 64 L30 64 Z" fill="#ffffff" />
                    <circle cx="32" cy="30" r="12" fill="#f4c7a1" />
                    <path d="M20 28 C20 14, 44 14, 44 28 Z" fill={TEAM_COLORS[profile.team]} />
                    <path d="M18 27 Q32 21 48 27 L46 30 Q32 25 20 30 Z" fill="#ffffff" />
                    <circle cx="28" cy="31" r="1.8" fill="#1e293b" />
                    <circle cx="36" cy="31" r="1.8" fill="#1e293b" />
                    <path d="M28 36 Q32 39 36 36" stroke="#9a3412" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                  </svg>
                </div>
                {user && (
                  <div className="w-4.5 h-4.5 rounded-full bg-emerald-500 border-2 border-white absolute -top-0.5 -left-0.5 flex items-center justify-center shadow">
                    <Cloud className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
              </div>

              {/* Iconic Overlapping Circular Buddy Pokémon Bubble */}
              {buddyPokemon && (
                <div className="w-9 h-9 sm:w-10 sm:h-10 -ml-2.5 mb-0.5 rounded-full bg-white/95 border-[2.5px] border-white shadow-[0_4px_14px_rgba(15,23,42,0.28)] flex items-center justify-center overflow-hidden relative z-20">
                  <PokemonPortrait speciesId={buddyPokemon.speciesId} size={32} isShiny={buddyPokemon.isShiny} />
                </div>
              )}
            </div>

            {/* Clean Drop-Shadowed Trainer Name, Level & Sleek XP Bar */}
            <div className="mt-1 pl-0.5 w-[94px] sm:w-[104px] text-left">
              <div className="flex items-baseline justify-between gap-1 [text-shadow:0_1.5px_5px_rgba(15,23,42,0.75)]">
                <span className="text-[11px] font-black text-white truncate max-w-[64px]">
                  {profile.trainerName}
                </span>
                <span className="text-[13px] font-mono-num font-black text-white">
                  {profile.level}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-900/45 border border-white/75 overflow-hidden mt-0.5 shadow-sm">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.max(10, xpPct)}%`, backgroundColor: TEAM_COLORS[profile.team] }}
                />
              </div>
            </div>
          </button>

          {/* BOTTOM-CENTER: Iconic 1-to-1 Pokémon GO Translucent Frosted-White Poké Ball Menu Button */}
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setOverlay((cur) => (cur === 'menu' ? null : 'menu'));
            }}
            aria-label={lang === 'he' ? 'תפריט ראשי' : 'Main Menu'}
            className="pointer-events-auto w-[64px] h-[64px] sm:w-[68px] sm:h-[68px] rounded-full bg-white/28 backdrop-blur-md border-[3px] border-white shadow-[0_8px_26px_rgba(15,23,42,0.28)] flex items-center justify-center active:scale-90 transition-transform shrink-0 mb-1"
          >
            <svg viewBox="0 0 64 64" className="w-[50px] h-[50px] sm:w-[54px] sm:h-[54px] drop-shadow-[0_2px_4px_rgba(15,23,42,0.28)]">
              <path d="M6 32 A26 26 0 0 1 58 32 Z" fill="#ef4444" fillOpacity="0.9" />
              <path d="M6 32 A26 26 0 0 0 58 32 Z" fill="#ffffff" fillOpacity="0.96" />
              <line x1="6" y1="32" x2="58" y2="32" stroke="#ffffff" strokeWidth="4.5" />
              <circle cx="32" cy="32" r="26" fill="none" stroke="#ffffff" strokeWidth="3.2" />
              <circle cx="32" cy="32" r="9.5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="2.5" />
              <circle cx="32" cy="32" r="5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.8" />
            </svg>
          </button>

          {/* BOTTOM-RIGHT: Iconic 1-to-1 Pokémon GO Frosted-White Nearby Pokémon Bar */}
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              setOverlay('nearby');
            }}
            className="pointer-events-auto px-2 sm:px-2.5 py-1.5 rounded-full bg-white/95 border-2 border-white shadow-[0_6px_22px_rgba(15,23,42,0.24)] flex items-center gap-0.5 sm:gap-1 active:scale-95 transition-transform min-h-[48px] mb-1.5 shrink-0"
          >
            {spawns.slice(0, 3).map((spw) => (
              <div
                key={spw.spawnId}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-emerald-50/80 border border-emerald-200/70 flex items-center justify-center overflow-hidden"
              >
                <PokemonPortrait speciesId={spw.speciesId} size={30} isShiny={spw.isShiny} />
              </div>
            ))}
            {spawns.length === 0 && (
              <span className="text-[11px] font-black text-slate-600 px-2.5">
                {lang === 'he' ? 'סרוק' : 'Nearby'}
              </span>
            )}
          </button>
        </div>

        {/* Nearby Pokémon & Raids Quick Drawer (from Bottom-Right Nearby Card) */}
        {overlay === 'nearby' && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/70 flex items-end justify-center p-4"
            onClick={() => setOverlay(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-slate-900 border border-white/15 p-5 shadow-2xl space-y-4 mb-2 max-h-[78dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {lang === 'he' ? 'פוקימונים ו-Raids בקרבת מקום' : 'Nearby Pokémon & Raids'}
                  </h2>
                  <p className="text-[11px] text-emerald-300">
                    {lang === 'he' ? `${biomeInfo.he} · לחץ על פוקימון לתפיסה` : `${biomeInfo.en} · Tap any Pokémon to encounter`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlay(null)}
                  className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {spawns.map((spw) => {
                  const sp = getSpecies(spw.speciesId);
                  const distM = Math.round(haversineMeters(coords.lat, coords.lng, spw.lat, spw.lng));
                  return (
                    <button
                      key={spw.spawnId}
                      type="button"
                      onClick={() => {
                        setOverlay(null);
                        handleSelectWildSpawn(spw);
                      }}
                      className={`p-2.5 rounded-2xl border flex flex-col items-center active:scale-95 transition-transform ${
                        spw.isShiny
                          ? 'bg-gradient-to-b from-amber-500/20 to-slate-950 border-amber-400/70'
                          : 'bg-slate-950 border-white/10 hover:border-emerald-400/50'
                      }`}
                    >
                      <PokemonPortrait speciesId={spw.speciesId} size={48} isShiny={spw.isShiny} />
                      <span className="text-xs font-bold text-white truncate w-full text-center mt-1">
                        {spw.isShiny ? `✨ ${sp.name}` : sp.name}
                      </span>
                      <span className={`text-[10px] font-mono-num ${spw.isShiny ? 'text-amber-300 font-bold' : 'text-emerald-300'}`}>
                        {spw.isShiny ? `SHINY · CP ${spw.cp}` : `CP ${spw.cp}`}
                      </span>
                      <span className="text-[9px] font-mono-num text-slate-400">{distM}m</span>
                    </button>
                  );
                })}
              </div>

              {/* Nearby Active Raids Strip */}
              <div className="pt-2 border-t border-white/10">
                <div className="text-[11px] font-bold text-fuchsia-300 uppercase mb-2 flex items-center justify-between">
                  <span>{lang === 'he' ? 'מגדלי Raid בקרבתך' : 'Nearby Raid Towers'}</span>
                  <button
                    type="button"
                    onClick={() => setOverlay('raids_pvp')}
                    className="text-sky-300 underline text-[11px] font-semibold"
                  >
                    {lang === 'he' ? 'כל ה-Raids ו-PvP' : 'All Raids & PvP'}
                  </button>
                </div>
                <div className="space-y-2">
                  {gyms
                    .filter((g) => Boolean(g.raid))
                    .map((g) => {
                      const r = g.raid!;
                      const isEgg = r.eggHatchesAt > Date.now();
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setOverlay(null);
                            setActiveRaid(r);
                          }}
                          className="w-full p-2.5 rounded-2xl bg-slate-950 border border-fuchsia-500/30 flex items-center justify-between active:scale-[0.98]"
                        >
                          <div className="flex items-center gap-2.5">
                            {isEgg ? (
                              <div className="w-10 h-11 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border border-amber-100 shrink-0" />
                            ) : (
                              <PokemonPortrait speciesId={r.bossSpeciesId} size={42} />
                            )}
                            <div className="text-start">
                              <div className="text-xs font-bold text-white">
                                {isEgg
                                  ? lang === 'he'
                                    ? `ביצת Raid ★${r.tier}`
                                    : `Raid Egg ★${r.tier}`
                                  : `${r.isExMewtwo ? 'EX ' : ''}${getSpecies(r.bossSpeciesId).name}`}
                              </div>
                              <div className="text-[10px] text-slate-400">{g.name}</div>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-fuchsia-600 text-white text-[10px] font-bold">
                            {lang === 'he' ? 'הצטרף' : 'Join'}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PokéBall Quick Command Sheet */}
        {overlay === 'menu' && (
          <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-end justify-center p-4" onClick={() => setOverlay(null)}>
            <div
              className="w-full max-w-md rounded-3xl bg-slate-900 border border-white/15 p-5 shadow-2xl space-y-4 mb-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  {lang === 'he' ? 'תפריט דורות 1–5 + אלולה (737)' : 'Gen 1–5 & Alola Menu (737)'}
                </h2>
                <button
                  type="button"
                  onClick={() => setOverlay(null)}
                  className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setOverlay('pokedex')}
                  className="p-3.5 rounded-2xl bg-slate-950 border border-white/10 flex items-center gap-3 text-start active:scale-95"
                >
                  <BookOpen className="w-6 h-6 text-red-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{lang === 'he' ? 'פוקידע 737' : 'Pokédex 737'}</div>
                    <div className="text-[10px] text-slate-400 font-mono-num">
                      {profile.caughtSpeciesIds.length}/737 {lang === 'he' ? 'נתפסו' : 'caught'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStorageInitialPokemonId(null);
                    setOverlay('pokemon');
                  }}
                  className="p-3.5 rounded-2xl bg-slate-950 border border-white/10 flex items-center gap-3 text-start active:scale-95"
                >
                  <Sparkles className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{lang === 'he' ? 'הפוקימונים שלי' : 'My Pokémon'}</div>
                    <div className="text-[10px] text-slate-400">
                      {lang === 'he' ? 'חיזוק והתפתחות' : 'Power Up & Evolve'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setOverlay('raids_pvp')}
                  className="p-3.5 rounded-2xl bg-slate-950 border border-fuchsia-500/30 flex items-center gap-3 text-start active:scale-95"
                >
                  <Crown className="w-6 h-6 text-fuchsia-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{lang === 'he' ? 'Raids ו-PvP' : 'Raids & PvP'}</div>
                    <div className="text-[10px] text-fuchsia-300">Mimikyu ✨, Solgaleo, Rayquaza & Mew</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setOverlay('bag')}
                  className="p-3.5 rounded-2xl bg-slate-950 border border-white/10 flex items-center gap-3 text-start active:scale-95"
                >
                  <Backpack className="w-6 h-6 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{lang === 'he' ? 'תיק וחנות' : 'Bag & Mart'}</div>
                    <div className="text-[10px] text-amber-300 font-mono-num">{profile.pokeCoins} Coins</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileInitialTab('quests');
                    setOverlay('profile');
                  }}
                  className="p-3.5 rounded-2xl bg-slate-950 border border-pink-400/40 flex items-center gap-3 text-start active:scale-95"
                >
                  <User className="w-6 h-6 text-pink-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{lang === 'he' ? 'משימות ופרופיל' : 'Quests & Profile'}</div>
                    <div className="text-[10px] text-pink-300">
                      {!shinyGiratinaStatus.caught
                        ? lang === 'he' ? `✨ Giratina שייני (${shinyGiratinaStatus.completed}/${shinyGiratinaStatus.total})` : `✨ Shiny Giratina (${shinyGiratinaStatus.completed}/${shinyGiratinaStatus.total})`
                        : !shinyReshiramStatus.caught
                          ? lang === 'he' ? `✨ Reshiram שייני (${shinyReshiramStatus.completed}/${shinyReshiramStatus.total})` : `✨ Shiny Reshiram (${shinyReshiramStatus.completed}/${shinyReshiramStatus.total})`
                          : !shinyCelebiStatus.caught
                            ? lang === 'he' ? `✨ Celebi שייני (${shinyCelebiStatus.completed}/${shinyCelebiStatus.total})` : `✨ Shiny Celebi (${shinyCelebiStatus.completed}/${shinyCelebiStatus.total})`
                            : !shinyMewStatus.caught
                              ? lang === 'he' ? `✨ Mew שייני (${shinyMewStatus.completed}/${shinyMewStatus.total})` : `✨ Shiny Mew (${shinyMewStatus.completed}/${shinyMewStatus.total})`
                              : lang === 'he' ? 'חברים, הישגים וענן' : 'Friends & Cloud'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setExplorerMode((e) => !e);
                    setOverlay(null);
                  }}
                  className={`p-3.5 rounded-2xl border flex items-center gap-3 text-start active:scale-95 ${
                    explorerMode
                      ? 'bg-emerald-500/15 border-emerald-400/40'
                      : 'bg-slate-950 border-white/10'
                  }`}
                >
                  <Compass className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">{lang === 'he' ? 'ג׳ויסטיק מגע' : 'Touch Joystick'}</div>
                    <div className="text-[10px] text-slate-400">
                      {explorerMode
                        ? lang === 'he'
                          ? 'פעיל על המפה'
                          : 'Active on map'
                        : lang === 'he'
                          ? 'הליכה מהבית'
                          : 'Walk anywhere'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setTradeTargetFriend(null);
                    setOverlay('trade');
                  }}
                  className="col-span-2 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-teal-950/80 to-slate-950 border border-emerald-400/50 flex items-center justify-between gap-3 text-start active:scale-[0.98]"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-400/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
                      <ArrowLeftRight className="w-5 h-5 text-emerald-300" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {lang === 'he' ? 'החלפות פוקימונים עם חברים (טרייד)' : 'Live Friend Pokémon Trade'}
                      </div>
                      <div className="text-[10px] text-emerald-300">
                        {lang === 'he'
                          ? 'החלף פוקימונים בזמן אמת · סיכוי ל-Lucky ✨ ו-+3 ממתקים'
                          : 'Real-time Pokémon swap · Lucky ✨ odds & +3 Bonus Candy'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-400 text-slate-950 text-[10px] font-black shrink-0">
                    {lang === 'he' ? 'פתח' : 'Open'}
                  </span>
                </button>
              </div>

              {/* 1-Tap Mobile Home Screen Install (PWA) */}
              <PWAInstallButton lang={lang} />

              {/* Nearby Wild Spawns Quick Tap List */}
              {spawns.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-slate-400 uppercase mb-2 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{lang === 'he' ? 'פוקימונים קרובים בסביבתך' : 'Nearby Wild Pokémon'}</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {spawns.slice(0, 6).map((spw) => {
                      const sp = getSpecies(spw.speciesId);
                      return (
                        <button
                          key={spw.spawnId}
                          type="button"
                          onClick={() => {
                            haptics.tap();
                            setOverlay(null);
                            handleSelectWildSpawn(spw);
                          }}
                          className="shrink-0 w-20 p-2 rounded-2xl bg-slate-950 border border-white/10 flex flex-col items-center active:scale-95"
                        >
                          <PokemonPortrait speciesId={spw.speciesId} size={40} isShiny={spw.isShiny} />
                          <span className="text-[10px] font-bold truncate w-full text-center mt-1">{sp.name}</span>
                          <span className="text-[9px] font-mono-num text-emerald-300">CP {spw.cp}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Gym Selection Sheet (Challenge Gym or Join Raid) */}
        {selectedGym && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/75 flex items-end sm:items-center justify-center p-4"
            onClick={() => setSelectedGym(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-slate-900 border border-white/15 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white mb-1"
                    style={{ backgroundColor: TEAM_COLORS[selectedGym.team] }}
                  >
                    Team {selectedGym.team}
                  </span>
                  <h2 className="font-display text-lg font-bold">{selectedGym.name}</h2>
                  <p className="text-xs text-slate-400">
                    {lang === 'he' ? `מנהיג המכון: ${selectedGym.leaderName}` : `Gym Leader: ${selectedGym.leaderName}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGym(null)}
                  className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Gym Defender */}
              <div className="p-3 rounded-2xl bg-slate-950 border border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <PokemonPortrait speciesId={selectedGym.defenderSpeciesId} size={52} />
                  <div>
                    <div className="text-xs text-slate-400">
                      {lang === 'he' ? 'שומר המכון' : 'Gym Defender'}
                    </div>
                    <div className="font-bold text-sm">{getSpecies(selectedGym.defenderSpeciesId).name}</div>
                    <div className="text-xs font-mono-num text-emerald-300">CP {selectedGym.defenderCp}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const g = selectedGym;
                    setSelectedGym(null);
                    setSoloBattle({
                      mode: 'gym',
                      title: g.name,
                      speciesId: g.defenderSpeciesId,
                      cp: g.defenderCp,
                      level: 26,
                      gymId: g.id,
                    });
                  }}
                  className="px-4 h-10 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 active:scale-95"
                >
                  <Swords className="w-4 h-4" />
                  <span>{lang === 'he' ? 'אתגר מכון' : 'Battle Gym'}</span>
                </button>
              </div>

              {/* Active Raid or Raid Egg at this Gym */}
              {selectedGym.raid && (
                <div
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    selectedGym.raid.bossSpeciesId === 778
                      ? 'bg-gradient-to-r from-violet-950 via-slate-900 to-amber-950/90 border-violet-400/75'
                      : selectedGym.raid.bossSpeciesId === 384
                        ? 'bg-gradient-to-r from-emerald-950 via-teal-950/90 to-amber-950/90 border-emerald-400/70'
                        : selectedGym.raid.bossSpeciesId === 151
                          ? 'bg-gradient-to-r from-pink-950 via-fuchsia-950/90 to-sky-950/90 border-pink-400/70'
                          : selectedGym.raid.bossSpeciesId === 244
                            ? 'bg-gradient-to-r from-orange-950 via-red-950/90 to-amber-950/90 border-orange-400/70'
                            : selectedGym.raid.bossSpeciesId === 1500
                              ? 'bg-gradient-to-r from-slate-900 via-indigo-950/90 to-purple-950/90 border-cyan-400/60'
                              : selectedGym.raid.isExMewtwo
                                ? 'bg-purple-950/60 border-fuchsia-400/50'
                                : 'bg-amber-950/40 border-amber-400/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {selectedGym.raid.eggHatchesAt > Date.now() ? (
                      <div
                        className={`w-12 h-14 rounded-full border-2 shrink-0 ${
                          selectedGym.raid.bossSpeciesId === 778
                            ? 'bg-gradient-to-b from-violet-300 via-purple-600 to-amber-500 border-violet-200'
                            : selectedGym.raid.bossSpeciesId === 384
                              ? 'bg-gradient-to-b from-emerald-300 via-teal-500 to-amber-500 border-emerald-200'
                              : 'bg-gradient-to-b from-pink-300 via-fuchsia-500 to-sky-700 border-pink-200'
                        }`}
                      />
                    ) : (
                      <PokemonPortrait speciesId={selectedGym.raid.bossSpeciesId} size={54} />
                    )}
                    <div>
                      <div
                        className={`text-[10px] font-bold uppercase ${
                          selectedGym.raid.bossSpeciesId === 778
                            ? 'text-violet-300'
                            : selectedGym.raid.bossSpeciesId === 384
                              ? 'text-emerald-300'
                              : selectedGym.raid.bossSpeciesId === 151
                                ? 'text-pink-300'
                                : selectedGym.raid.bossSpeciesId === 244
                                  ? 'text-amber-300'
                                  : selectedGym.raid.bossSpeciesId === 1500
                                    ? 'text-cyan-300'
                                    : 'text-amber-300'
                        }`}
                      >
                        {selectedGym.raid.eggHatchesAt > Date.now()
                          ? lang === 'he'
                            ? `ביצת ★${selectedGym.raid.tier} לפני בקיעה`
                            : `Tier ★${selectedGym.raid.tier} Egg Hatching Soon`
                          : selectedGym.raid.bossSpeciesId === 778
                            ? '★★★★ MIMIKYU SHINY-ELIGIBLE RAID'
                            : selectedGym.raid.bossSpeciesId === 384
                              ? '★★★★★ RAYQUAZA HOENN RAID'
                              : selectedGym.raid.bossSpeciesId === 151
                                ? '★★★★★ MEW MYTHICAL RAID'
                                : selectedGym.raid.bossSpeciesId === 244
                                  ? '★★★★★ ENTEI JOHTO RAID'
                                  : selectedGym.raid.bossSpeciesId === 1500
                                    ? '★★★★★ ARMORED MEWTWO RAID'
                                    : selectedGym.raid.isExMewtwo
                                      ? 'EX MEWTWO RAID'
                                      : `Tier ★${selectedGym.raid.tier} Raid Boss`}
                      </div>
                      <div className="font-bold text-sm">
                        {selectedGym.raid.eggHatchesAt > Date.now()
                          ? selectedGym.raid.bossSpeciesId === 778
                            ? lang === 'he'
                              ? 'מימקיו שייני ★4 עומד לבקוע!'
                              : 'Shiny-Eligible ★4 Mimikyu Incoming!'
                            : lang === 'he'
                              ? 'בוס אגדי ★5 מתקרב!'
                              : 'Legendary ★5 Boss Incoming!'
                          : getSpecies(selectedGym.raid.bossSpeciesId).name}
                      </div>
                      <div className="text-xs font-mono-num text-amber-200">
                        CP {selectedGym.raid.bossCp.toLocaleString()}
                        {selectedGym.raid.bossSpeciesId === 778 && (
                          <span className="ms-1.5 text-violet-200 font-sans">· ✨ 25% Shiny</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const r = selectedGym.raid!;
                      setSelectedGym(null);
                      setActiveRaid(r);
                    }}
                    className={`px-4 h-10 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 active:scale-95 ${
                      selectedGym.raid.bossSpeciesId === 778
                        ? 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 text-slate-950'
                        : selectedGym.raid.bossSpeciesId === 384
                          ? 'bg-gradient-to-r from-emerald-400 to-amber-300 text-slate-950'
                          : selectedGym.raid.bossSpeciesId === 151
                            ? 'bg-gradient-to-r from-pink-400 to-sky-400 text-slate-950'
                            : selectedGym.raid.bossSpeciesId === 244
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                              : selectedGym.raid.bossSpeciesId === 1500
                                ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950'
                                : 'bg-fuchsia-500 text-white'
                    }`}
                  >
                    <Crown className="w-4 h-4" />
                    <span>{lang === 'he' ? 'היכנס ל-Raid' : 'Enter Raid'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PokéStop Modal */}
        {selectedStop && (
          <PokeStopModal
            stop={selectedStop}
            distanceMeters={haversineMeters(coords.lat, coords.lng, selectedStop.lat, selectedStop.lng)}
            lastSpunAt={spunStopTimes[selectedStop.id]}
            onSpinSuccess={handleSpinStopSuccess}
            onClose={() => setSelectedStop(null)}
            lang={lang}
          />
        )}

        {/* 3D Catch Scene */}
        {activeCatch && (
          <CatchScene
            spawn={activeCatch.spawn}
            bag={profile.bag}
            ownerId={profile.uid}
            isRaidBonus={activeCatch.isRaidBonus}
            isSpecialResearch={activeCatch.isSpecialResearch}
            premierBalls={activeCatch.premierBalls}
            initialHpRatio={activeCatch.hpRatio}
            onConsumeBall={handleConsumeBall}
            onConsumeBerry={handleConsumeBerry}
            onCaught={handlePokemonCaught}
            onBattleBeforeCatch={
              !activeCatch.isRaidBonus && !activeCatch.isSpecialResearch
                ? handleStartBattleBeforeCatch
                : undefined
            }
            onInspectCaught={(pkmId) => {
              setActiveCatch(null);
              setStorageInitialPokemonId(pkmId);
              setOverlay('pokemon');
            }}
            onClose={() => setActiveCatch(null)}
            lang={lang}
          />
        )}

        {/* 3D Battle Arena (Solo Gym / Leader / Wild Weaken OR Live Multiplayer PvP) */}
        {(soloBattle || mp.pvpRoom) && (
          <BattleArena
            roster={battleRoster}
            soloTarget={soloBattle}
            pvpRoom={mp.pvpRoom}
            myUid={profile.uid}
            onPvPAttack={mp.sendPvPAttack}
            onPvPShield={mp.sendPvPShield}
            onPvPSwitch={mp.sendPvPSwitch}
            onSoloFinish={handleSoloBattleFinish}
            onClose={() => {
              if (mp.pvpRoom) mp.leavePvPRoom();
              setSoloBattle(null);
              if (pendingWildCatch) {
                const s = pendingWildCatch;
                setPendingWildCatch(null);
                setActiveCatch({ spawn: s, isRaidBonus: false, hpRatio: 1 });
              }
            }}
            lang={lang}
          />
        )}

        {/* Multiplayer 3D Raid Egg / Lobby / Co-op Boss Modal */}
        {activeRaid && (
          <RaidModal
            key={activeRaid.raidId}
            raid={activeRaid}
            liveRoom={mp.raidRoom && mp.raidRoom.raidId === activeRaid.raidId ? mp.raidRoom : null}
            lastBossAttack={mp.lastBossAttack}
            roster={battleRoster}
            allPokemon={pokemonList}
            trainerUid={profile.uid}
            trainerName={profile.trainerName}
            trainerTeam={profile.team}
            raidPasses={profile.bag.raidPass}
            wsConnected={mp.connected}
            onConsumeRaidPass={handleConsumeRaidPass}
            onJoinRaid={handleJoinActiveRaid}
            onStartRaid={mp.startRaid}
            onRaidAttack={mp.sendRaidAttack}
            onLeaveRaid={() => {
              mp.leaveRaid();
              setActiveRaid(null);
            }}
            onStartBonusCatch={handleRaidVictoryBonusCatch}
            lang={lang}
          />
        )}

        {/* 151 Pokédex (Normal & Shiny!) */}
        {overlay === 'pokedex' && (
          <PokedexModal
            caughtSpeciesIds={profile.caughtSpeciesIds}
            seenSpeciesIds={profile.seenSpeciesIds}
            shinySpeciesIds={Array.from(new Set(pokemonList.filter((p) => p.isShiny).map((p) => p.speciesId)))}
            onClose={() => setOverlay(null)}
            lang={lang}
          />
        )}

        {/* Pokémon Storage */}
        {overlay === 'pokemon' && (
          <PokemonStorageModal
            pokemonList={pokemonList}
            candies={profile.candies}
            stardust={profile.stardust}
            bag={profile.bag}
            buddyId={profile.buddyPokemonId}
            initialSelectedId={storageInitialPokemonId}
            onPowerUp={handlePowerUp}
            onEvolve={handleEvolve}
            onHeal={handleHealPokemon}
            onToggleFavorite={handleToggleFavorite}
            onSetBuddy={(pkmId) =>
              setProfile((prev) => ({ ...prev, buddyPokemonId: pkmId, updatedAt: Date.now() }))
            }
            onRename={handleRenamePokemon}
            onTransfer={handleTransferPokemon}
            onClose={() => {
              setStorageInitialPokemonId(null);
              setOverlay(null);
            }}
            lang={lang}
          />
        )}

        {/* Bag & PokéMart */}
        {overlay === 'bag' && (
          <BagModal
            bag={profile.bag}
            pokeCoins={profile.pokeCoins}
            onActivateLure={handleActivateLure}
            onBuyItem={handleBuyItem}
            onClose={() => setOverlay(null)}
            lang={lang}
          />
        )}

        {/* Raids & Live PvP Hub */}
        {overlay === 'raids_pvp' && (
          <RaidsPvpHubModal
            gyms={gyms}
            wsConnected={mp.connected}
            pvpError={mp.pvpError}
            onSelectRaid={(raid) => {
              setOverlay(null);
              setActiveRaid(raid);
            }}
            onCreatePvP={() => {
              setOverlay(null);
              mp.createPvPRoom(buildPvPPlayerState());
            }}
            onJoinPvP={(code) => {
              setOverlay(null);
              mp.joinPvPRoom(buildPvPPlayerState(), code);
            }}
            onStartLeaderBattle={(target) => {
              setOverlay(null);
              setSoloBattle(target);
            }}
            onClose={() => setOverlay(null)}
            lang={lang}
          />
        )}

        {/* Trainer Profile, Cloud Account, Daily Quests, Shiny Mew Special Research, Achievements, Friends, Settings & PWA */}
        {overlay === 'profile' && (
          <TrainerProfileModal
            profile={profile}
            friends={friends}
            isSignedIn={Boolean(user)}
            authLoading={authLoading}
            authError={authError}
            cloudSyncing={cloudSyncing}
            soundEnabled={soundEnabled}
            explorerMode={explorerMode}
            initialTab={profileInitialTab}
            onSignInGoogle={() => {
              handleSignInGoogle();
            }}
            onSignOut={() => {
              signOutTrainer().catch(() => {});
            }}
            onUpdateProfileMeta={(name, team) =>
              setProfile((prev) => ({ ...prev, trainerName: name, team, updatedAt: Date.now() }))
            }
            onClaimQuest={handleClaimQuest}
            onStartShinyMewEncounter={handleStartShinyMewEncounter}
            onStartShinyCelebiEncounter={handleStartShinyCelebiEncounter}
            onStartHundoMimikyuEncounter={handleStartHundoMimikyuEncounter}
            onStartShinyRayquazaEncounter={handleStartShinyRayquazaEncounter}
            onStartShinyGiratinaEncounter={handleStartShinyGiratinaEncounter}
            onStartShinyReshiramEncounter={handleStartShinyReshiramEncounter}
            onAddFriendByCode={addFriendByCode}
            onSendGift={handleSendGift}
            onOpenTrade={(friend) => {
              haptics.tap();
              setTradeTargetFriend(friend ?? null);
              setOverlay('trade');
            }}
            onToggleSound={() => {
              setSoundEnabled((prev) => {
                const next = !prev;
                soundFx.enabled = next;
                return next;
              });
            }}
            onToggleExplorer={() => setExplorerMode((e) => !e)}
            onToggleLanguage={() => setLang((l) => (l === 'he' ? 'en' : 'he'))}
            onClose={() => setOverlay(null)}
            lang={lang}
          />
        )}

        {/* Live Multiplayer Friend Pokémon Trading */}
        {overlay === 'trade' && (
          <TradeModal
            profile={profile}
            pokemonList={pokemonList}
            friends={friends}
            tradeRoom={mp.tradeRoom}
            tradeError={mp.tradeError}
            wsConnected={mp.connected}
            initialFriend={tradeTargetFriend}
            onCreateRoom={mp.createTradeRoom}
            onJoinRoom={mp.joinTradeRoom}
            onSetOffer={mp.setTradeOffer}
            onToggleConfirm={mp.toggleTradeConfirm}
            onResetRoom={mp.resetTradeRoom}
            onLeaveRoom={mp.leaveTradeRoom}
            onClose={() => {
              setTradeTargetFriend(null);
              setOverlay(null);
            }}
            lang={lang}
          />
        )}
      </div>
    </div>
  );
}
