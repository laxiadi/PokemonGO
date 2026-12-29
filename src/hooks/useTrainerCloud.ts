import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  signInWithGoogle,
  signOutTrainer,
} from '../lib/firebase';
import {
  createInitialDailyQuests,
  createStarterOwnedPokemon,
  ensureSpecialResearchQuests,
  generateFriendCode,
} from '../utils/gameMath';
import type { FriendRecord, OwnedPokemon, TeamId, TrainerProfile } from '../types/game';

const LOCAL_PROFILE_KEY = 'kanto_go_profile_v1';
const LOCAL_POKEMON_KEY = 'kanto_go_pokemon_v1';
const LOCAL_FRIENDS_KEY = 'kanto_go_friends_v1';

function createFreshProfile(uid: string, name: string): TrainerProfile {
  const now = Date.now();
  return {
    uid,
    trainerName: name.slice(0, 24) || 'Trainer',
    team: 'mystic',
    level: 5,
    xp: 250,
    stardust: 5000,
    pokeCoins: 150,
    friendCode: generateFriendCode(uid),
    totalCaught: 4,
    totalBattlesWon: 0,
    totalRaidsWon: 0,
    totalStopsSpun: 0,
    distanceWalkedKm: 0,
    buddyPokemonId: null,
    bag: {
      pokeball: 40,
      greatball: 15,
      ultraball: 8,
      masterball: 1,
      razzBerry: 10,
      nanabBerry: 6,
      pinapBerry: 6,
      potion: 10,
      superPotion: 5,
      hyperPotion: 3,
      revive: 5,
      raidPass: 5,
      lureModule: 2,
    },
    candies: {
      '1': 30,
      '4': 30,
      '7': 30,
      '25': 55,
      '133': 30,
    },
    caughtSpeciesIds: [1, 4, 7, 25],
    seenSpeciesIds: [1, 4, 7, 25],
    dailyQuests: createInitialDailyQuests(),
    createdAt: now,
    updatedAt: now,
  };
}

function createStarterTeam(uid: string): OwnedPokemon[] {
  return [
    createStarterOwnedPokemon(uid, 25), // Pikachu
    createStarterOwnedPokemon(uid, 4),  // Charmander
    createStarterOwnedPokemon(uid, 1),  // Bulbasaur
    createStarterOwnedPokemon(uid, 7),  // Squirtle
  ];
}

function loadLocalProfile(): TrainerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TrainerProfile;
      return {
        ...parsed,
        dailyQuests: ensureSpecialResearchQuests(parsed.dailyQuests),
      };
    }
  } catch {
    // ignore storage errors
  }
  const guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
  return createFreshProfile(guestId, 'Kanto Trainer');
}

function loadLocalPokemon(uid: string): OwnedPokemon[] {
  try {
    const raw = localStorage.getItem(LOCAL_POKEMON_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OwnedPokemon[];
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return createStarterTeam(uid);
}

function loadLocalFriends(): FriendRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_FRIENDS_KEY);
    if (raw) return JSON.parse(raw) as FriendRecord[];
  } catch {
    // ignore
  }
  return [];
}

export function useTrainerCloud() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [profile, setProfile] = useState<TrainerProfile>(() => loadLocalProfile());
  const [pokemonList, setPokemonList] = useState<OwnedPokemon[]>(() => loadLocalPokemon(profile.uid));
  const [friends, setFriends] = useState<FriendRecord[]>(() => loadLocalFriends());

  const saveTimerRef = useRef<number | null>(null);
  const isHydratingRef = useRef(false);
  const profileRef = useRef(profile);
  const pokemonListRef = useRef(pokemonList);
  profileRef.current = profile;
  pokemonListRef.current = pokemonList;

  // Persist local cache immediately on change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_POKEMON_KEY, JSON.stringify(pokemonList));
    } catch {
      // ignore
    }
  }, [pokemonList]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_FRIENDS_KEY, JSON.stringify(friends));
    } catch {
      // ignore
    }
  }, [friends]);

  // Helper to sanitize profile payload before Firestore write (matches firebase-blueprint.json)
  const persistProfileToCloud = useCallback(async (uid: string, p: TrainerProfile, isCreate = false) => {
    setCloudSyncing(true);
    const path = `trainers/${uid}`;
    const publicPath = `publicTrainers/${uid}`;
    try {
      const safeName = (p.trainerName || 'Trainer').trim().slice(0, 24) || 'Trainer';
      const trainerDoc: Record<string, unknown> = {
        uid,
        trainerName: safeName,
        team: p.team,
        level: Math.max(1, Math.min(50, Math.round(p.level))),
        xp: Math.max(0, Math.round(p.xp)),
        stardust: Math.max(0, Math.round(p.stardust)),
        pokeCoins: Math.max(0, Math.round(p.pokeCoins)),
        friendCode: p.friendCode,
        totalCaught: Math.max(0, Math.round(p.totalCaught)),
        totalBattlesWon: Math.max(0, Math.round(p.totalBattlesWon)),
        totalRaidsWon: Math.max(0, Math.round(p.totalRaidsWon)),
        totalStopsSpun: Math.max(0, Math.round(p.totalStopsSpun)),
        distanceWalkedKm: Number(p.distanceWalkedKm.toFixed(3)),
        buddyPokemonId: p.buddyPokemonId ?? '',
        bag: p.bag,
        candies: p.candies,
        caughtSpeciesIds: p.caughtSpeciesIds.slice(0, 750),
        seenSpeciesIds: p.seenSpeciesIds.slice(0, 750),
        dailyQuests: p.dailyQuests.slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      if (isCreate) {
        trainerDoc.createdAt = serverTimestamp();
      }
      await setDoc(doc(db, 'trainers', uid), trainerDoc, { merge: !isCreate });

      const publicPath = `publicTrainers/${p.friendCode}`;
      await setDoc(
        doc(db, 'publicTrainers', p.friendCode),
        {
          uid,
          trainerName: safeName,
          team: p.team,
          level: Math.max(1, Math.min(50, Math.round(p.level))),
          friendCode: p.friendCode,
          totalCaught: Math.max(0, Math.round(p.totalCaught)),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      void publicPath;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  const persistPokemonToCloud = useCallback(async (uid: string, pkm: OwnedPokemon) => {
    const path = `trainers/${uid}/pokemon/${pkm.id}`;
    try {
      await setDoc(doc(db, 'trainers', uid, 'pokemon', pkm.id), {
        id: pkm.id,
        ownerId: uid,
        speciesId: pkm.speciesId,
        nickname: (pkm.nickname ?? '').slice(0, 24),
        cp: pkm.cp,
        hp: pkm.hp,
        maxHp: pkm.maxHp,
        level: pkm.level,
        ivAtk: pkm.ivAtk,
        ivDef: pkm.ivDef,
        ivSta: pkm.ivSta,
        fastMoveId: pkm.fastMoveId,
        chargedMoveId: pkm.chargedMoveId,
        isShiny: pkm.isShiny,
        isFavorite: pkm.isFavorite,
        caughtBiome: pkm.caughtBiome,
        caughtAt: pkm.caughtAt,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, []);

  const deletePokemonFromCloud = useCallback(async (uid: string, pkmId: string) => {
    const path = `trainers/${uid}/pokemon/${pkmId}`;
    try {
      await deleteDoc(doc(db, 'trainers', uid, 'pokemon', pkmId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, []);

  // Auth listener -> Load cloud profile, Pokémon subcollection, and Friends subcollection
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) return;

      isHydratingRef.current = true;
      setCloudSyncing(true);
      try {
        const snap = await getDoc(doc(db, 'trainers', u.uid));
        if (snap.exists()) {
          const data = snap.data();
          setProfile({
            uid: u.uid,
            trainerName: String(data.trainerName || u.displayName || 'Trainer').slice(0, 24),
            team: (data.team as TeamId) || 'mystic',
            level: Number(data.level) || 1,
            xp: Number(data.xp) || 0,
            stardust: Number(data.stardust) || 0,
            pokeCoins: Number(data.pokeCoins) || 0,
            friendCode: String(data.friendCode || generateFriendCode(u.uid)),
            totalCaught: Number(data.totalCaught) || 0,
            totalBattlesWon: Number(data.totalBattlesWon) || 0,
            totalRaidsWon: Number(data.totalRaidsWon) || 0,
            totalStopsSpun: Number(data.totalStopsSpun) || 0,
            distanceWalkedKm: Number(data.distanceWalkedKm) || 0,
            buddyPokemonId: data.buddyPokemonId || null,
            bag: data.bag,
            candies: data.candies || {},
            caughtSpeciesIds: Array.isArray(data.caughtSpeciesIds) ? data.caughtSpeciesIds : [],
            seenSpeciesIds: Array.isArray(data.seenSpeciesIds) ? data.seenSpeciesIds : [],
            dailyQuests: ensureSpecialResearchQuests(
              Array.isArray(data.dailyQuests) ? data.dailyQuests : createInitialDailyQuests(),
            ),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });

          const pkmSnap = await getDocs(
            query(
              collection(db, 'trainers', u.uid, 'pokemon'),
              where('ownerId', '==', u.uid),
              limit(200),
            ),
          );
          const loadedPkm: OwnedPokemon[] = pkmSnap.docs.map((d) => {
            const pd = d.data();
            return {
              id: d.id,
              ownerId: u.uid,
              speciesId: Number(pd.speciesId),
              nickname: pd.nickname || undefined,
              cp: Number(pd.cp),
              hp: Number(pd.hp),
              maxHp: Number(pd.maxHp),
              level: Number(pd.level),
              ivAtk: Number(pd.ivAtk),
              ivDef: Number(pd.ivDef),
              ivSta: Number(pd.ivSta),
              fastMoveId: String(pd.fastMoveId),
              chargedMoveId: String(pd.chargedMoveId),
              isShiny: Boolean(pd.isShiny),
              isFavorite: Boolean(pd.isFavorite),
              caughtBiome: pd.caughtBiome || 'urban',
              caughtAt: Number(pd.caughtAt) || Date.now(),
              updatedAt: Date.now(),
            };
          });
          if (loadedPkm.length > 0) setPokemonList(loadedPkm);

          const frSnap = await getDocs(
            query(
              collection(db, 'trainers', u.uid, 'friends'),
              where('ownerUid', '==', u.uid),
              limit(50),
            ),
          );
          setFriends(
            frSnap.docs.map((d) => {
              const fd = d.data();
              return {
                friendUid: d.id,
                trainerName: String(fd.trainerName),
                friendCode: String(fd.friendCode),
                team: (fd.team as TeamId) || 'mystic',
                level: Number(fd.level) || 1,
                friendshipLevel: Number(fd.friendshipLevel) || 1,
                addedAt: Number(fd.addedAt) || Date.now(),
              };
            }),
          );
        } else {
          // First-time cloud signup: migrate current local trainer & Pokémon up to Firestore!
          const currentLocalProfile = profileRef.current;
          const currentLocalPokemon = pokemonListRef.current;
          const migratedProfile: TrainerProfile = {
            ...currentLocalProfile,
            uid: u.uid,
            trainerName: (u.displayName || currentLocalProfile.trainerName || 'Trainer').slice(0, 24),
            friendCode: generateFriendCode(u.uid),
          };
          setProfile(migratedProfile);
          await persistProfileToCloud(u.uid, migratedProfile, true);

          const migratedPokemon = currentLocalPokemon.map((p) => ({ ...p, ownerId: u.uid }));
          setPokemonList(migratedPokemon);
          for (const pkm of migratedPokemon.slice(0, 30)) {
            await persistPokemonToCloud(u.uid, pkm).catch(() => {});
          }
        }
      } catch (error) {
        console.error('Cloud load notice:', error);
      } finally {
        setCloudSyncing(false);
        window.setTimeout(() => {
          isHydratingRef.current = false;
        }, 400);
      }
    });
    return unsub;
  }, []);

  // Debounced cloud sync whenever authenticated trainer profile changes (>= 1.5s)
  useEffect(() => {
    if (!authReady || !user || isHydratingRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      persistProfileToCloud(user.uid, profile, false).catch(() => {});
    }, 1500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [authReady, user, profile, persistProfileToCloud]);

  const addFriendByCode = useCallback(
    async (friendCode: string): Promise<{ ok: boolean; message: string }> => {
      if (!/^[0-9]{4}-[0-9]{4}-[0-9]{4}$/.test(friendCode)) {
        return { ok: false, message: 'Invalid code format (use 1234-5678-9012).' };
      }
      if (friendCode === profile.friendCode) {
        return { ok: false, message: 'Cannot add your own Friend Code.' };
      }
      if (!user) {
        return { ok: false, message: 'Sign in with Google first to search cloud trainers.' };
      }
      try {
        const snap = await getDoc(doc(db, 'publicTrainers', friendCode));
        if (!snap.exists()) {
          return { ok: false, message: 'Trainer code not found.' };
        }
        const docData = snap.data();
        const friendRec: FriendRecord = {
          friendUid: String(docData.uid),
          trainerName: String(docData.trainerName),
          friendCode: String(docData.friendCode),
          team: (docData.team as TeamId) || 'mystic',
          level: Number(docData.level) || 1,
          friendshipLevel: 1,
          addedAt: Date.now(),
        };
        await setDoc(doc(db, 'trainers', user.uid, 'friends', friendRec.friendUid), {
          ...friendRec,
          ownerUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        setFriends((prev) =>
          prev.some((f) => f.friendUid === friendRec.friendUid) ? prev : [...prev, friendRec],
        );
        return { ok: true, message: `Added ${friendRec.trainerName} as a friend!` };
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `publicTrainers/${friendCode}`);
      }
    },
    [profile.friendCode, user],
  );

  const persistFriendFriendshipToCloud = useCallback(
    async (friendRec: FriendRecord) => {
      if (!user) return;
      const path = `trainers/${user.uid}/friends/${friendRec.friendUid}`;
      try {
        await setDoc(
          doc(db, 'trainers', user.uid, 'friends', friendRec.friendUid),
          {
            ownerUid: user.uid,
            friendUid: friendRec.friendUid,
            trainerName: friendRec.trainerName.slice(0, 24),
            friendCode: friendRec.friendCode,
            team: friendRec.team,
            level: Math.max(1, Math.min(50, Math.round(friendRec.level))),
            friendshipLevel: Math.max(1, Math.min(4, Math.round(friendRec.friendshipLevel))),
            addedAt: friendRec.addedAt,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user],
  );

  const claimGymInCloud = useCallback(
    async (gymId: string, gymName: string, defenderSpeciesId: number, defenderCp: number) => {
      if (!user) return;
      const path = `gymClaims/${gymId}`;
      try {
        await setDoc(doc(db, 'gymClaims', gymId), {
          gymId,
          gymName: gymName.slice(0, 64),
          team: profile.team,
          leaderUid: user.uid,
          leaderName: profile.trainerName.slice(0, 24),
          defenderSpeciesId,
          defenderCp,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, profile.team, profile.trainerName],
  );

  const handleSignInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithGoogle();
      setAuthError(null);
      return cred;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(msg);
      throw err;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOutTrainer = useCallback(async () => {
    setAuthError(null);
    return signOutTrainer();
  }, []);

  return {
    user,
    authReady,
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
    signInWithGoogle: handleSignInWithGoogle,
    signOutTrainer: handleSignOutTrainer,
    persistPokemonToCloud,
    deletePokemonFromCloud,
    persistFriendFriendshipToCloud,
    addFriendByCode,
    claimGymInCloud,
  };
}
