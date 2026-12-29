import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  LivePvPRoomState,
  LiveRaidParticipant,
  LiveRaidRoomState,
  LiveTradeRoomState,
  PvPPlayerState,
  TeamId,
  TradeOfferPokemon,
  TradeParticipantState,
} from './src/types/game.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface ServerRaidRoom {
  state: LiveRaidRoomState;
  clients: Set<WebSocket>;
  timer?: NodeJS.Timeout;
  bossLoop?: NodeJS.Timeout;
}

interface ServerPvPRoom {
  state: LivePvPRoomState;
  clients: Map<string, WebSocket>;
}

interface ServerTradeRoom {
  state: LiveTradeRoomState;
  clients: Map<string, WebSocket>;
}

const raidRooms = new Map<string, ServerRaidRoom>();
const pvpRooms = new Map<string, ServerPvPRoom>();
const tradeRooms = new Map<string, ServerTradeRoom>();

const SPECIAL_TRADE_SPECIES = new Set<number>([
  144, 145, 146, 150, 151,
  243, 244, 245, 249, 250, 251,
  377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
  480, 481, 482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493,
  494, 638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649,
  772, 773, 778, 785, 786, 787, 788, 789, 790, 791, 792, 793, 794, 795, 796,
  797, 798, 799, 800, 801, 802, 803, 804, 805, 806, 807, 808, 809,
  1500,
]);

const PERSISTENT_GLOBAL_RAIDS = new Set([
  'global_mimikyu_raid',
  'global_entei_t5',
  'global_mew_t5',
  'global_rayquaza_t5',
  'global_mewtwo_ex',
  'global_armored_mewtwo_t5',
]);

function ensureGlobalRaidRooms() {
  const mimikyuId = 'global_mimikyu_raid';
  if (!raidRooms.has(mimikyuId)) {
    raidRooms.set(mimikyuId, {
      state: {
        raidId: mimikyuId,
        gymName: 'Thrifty Megamart Haunt (Alola ★4)',
        bossSpeciesId: 778,
        bossCp: 24860,
        tier: 4,
        isExMewtwo: false,
        status: 'lobby',
        bossHp: 1320,
        bossMaxHp: 1320,
        timeRemainingSec: 180,
        participants: [],
        lastBossAttackAt: 0,
        battleLog: ['Mimikyu ★4 Alola Spooky Raid Lobby is open! CP 24,860 · Play Rough & Shadow Ball · Shiny Eligible!'],
      },
      clients: new Set(),
    });
  }
  const enteiId = 'global_entei_t5';
  if (!raidRooms.has(enteiId)) {
    raidRooms.set(enteiId, {
      state: {
        raidId: enteiId,
        gymName: 'Burned Tower Volcano (Johto ★5)',
        bossSpeciesId: 244,
        bossCp: 41758,
        tier: 5,
        isExMewtwo: false,
        status: 'lobby',
        bossHp: 1680,
        bossMaxHp: 1680,
        timeRemainingSec: 180,
        participants: [],
        lastBossAttackAt: 0,
        battleLog: ['Entei ★5 Volcanic Raid Lobby is open! CP 41,758 · Overheat & Fire Blast!'],
      },
      clients: new Set(),
    });
  }

  const mewId = 'global_mew_t5';
  if (!raidRooms.has(mewId)) {
    raidRooms.set(mewId, {
      state: {
        raidId: mewId,
        gymName: 'Faraway Island Shrine (Mythical ★5)',
        bossSpeciesId: 151,
        bossCp: 41695,
        tier: 5,
        isExMewtwo: false,
        status: 'lobby',
        bossHp: 1620,
        bossMaxHp: 1620,
        timeRemainingSec: 180,
        participants: [],
        lastBossAttackAt: 0,
        battleLog: ['Mew ★5 Mythical Raid Lobby is open! CP 41,695 · Psychic & Psyshock!'],
      },
      clients: new Set(),
    });
  }

  const rayquazaId = 'global_rayquaza_t5';
  if (!raidRooms.has(rayquazaId)) {
    raidRooms.set(rayquazaId, {
      state: {
        raidId: rayquazaId,
        gymName: 'Sky Pillar Summit (Hoenn ★5)',
        bossSpeciesId: 384,
        bossCp: 49808,
        tier: 5,
        isExMewtwo: false,
        status: 'lobby',
        bossHp: 1700,
        bossMaxHp: 1700,
        timeRemainingSec: 180,
        participants: [],
        lastBossAttackAt: 0,
        battleLog: ['Rayquaza ★5 Sky Pillar Raid Lobby is open! CP 49,808 · Dragon Ascent & Outrage!'],
      },
      clients: new Set(),
    });
  }

  const armoredId = 'global_armored_mewtwo_t5';
  if (!raidRooms.has(armoredId)) {
    raidRooms.set(armoredId, {
      state: {
        raidId: armoredId,
        gymName: 'New Island Armor Fortress (Global ★5)',
        bossSpeciesId: 1500,
        bossCp: 41299,
        tier: 5,
        isExMewtwo: false,
        status: 'lobby',
        bossHp: 1750,
        bossMaxHp: 1750,
        timeRemainingSec: 180,
        participants: [],
        lastBossAttackAt: 0,
        battleLog: ['Armored Mewtwo ★5 Raid Lobby is open! CP 41,299 · Psystrike!'],
      },
      clients: new Set(),
    });
  }

  const globalId = 'global_mewtwo_ex';
  if (!raidRooms.has(globalId)) {
    raidRooms.set(globalId, {
      state: {
        raidId: globalId,
        gymName: 'Cerulean Cave EX Citadel (Global)',
        bossSpeciesId: 150,
        bossCp: 54148,
        tier: 6,
        isExMewtwo: true,
        status: 'lobby',
        bossHp: 1800,
        bossMaxHp: 1800,
        timeRemainingSec: 180,
        participants: [],
        lastBossAttackAt: 0,
        battleLog: ['Mewtwo EX Raid Lobby is open! Invite friends or tap Start Raid.'],
      },
      clients: new Set(),
    });
  }
}

ensureGlobalRaidRooms();

function broadcastRaid(room: ServerRaidRoom) {
  const payload = JSON.stringify({ type: 'raid:state', room: room.state });
  for (const ws of room.clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function broadcastPvP(room: ServerPvPRoom) {
  const payload = JSON.stringify({ type: 'pvp:state', room: room.state });
  for (const ws of room.clients.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function broadcastTrade(room: ServerTradeRoom) {
  const payload = JSON.stringify({ type: 'trade:state', room: room.state });
  for (const ws of room.clients.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function generateTradeRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!tradeRooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function recomputeTradeMeta(room: ServerTradeRoom) {
  const maxFriendship = room.state.participants.reduce(
    (acc, p) => Math.max(acc, Math.max(1, Math.min(4, Math.round(p.friendshipLevel || 1)))),
    1,
  );
  const ivFloorMap: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 5 };
  const luckyPctMap: Record<number, number> = { 1: 5, 2: 10, 3: 15, 4: 20 };
  const specialCostMap: Record<number, number> = { 1: 1600, 2: 1200, 3: 800, 4: 400 };

  const isSpecial = room.state.participants.some(
    (p) =>
      Boolean(p.offer) &&
      (Boolean(p.offer?.isShiny) || SPECIAL_TRADE_SPECIES.has(Number(p.offer?.speciesId))),
  );

  room.state.ivFloor = ivFloorMap[maxFriendship] ?? 1;
  room.state.luckyChancePct = luckyPctMap[maxFriendship] ?? 5;
  room.state.isSpecialTrade = isSpecial;
  room.state.stardustCost = isSpecial ? (specialCostMap[maxFriendship] ?? 1600) : 100;
}

function sanitizeTradeOffer(raw: unknown): TradeOfferPokemon | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = String(o.id || '').trim();
  const speciesId = Math.round(Number(o.speciesId));
  if (!id || !Number.isFinite(speciesId) || speciesId < 1) return null;
  const level = Math.max(1, Math.min(40, Math.round(Number(o.level) || 1)));
  const maxHp = Math.max(10, Math.round(Number(o.maxHp) || 40));
  const hp = Math.max(0, Math.min(maxHp, Math.round(Number(o.hp) || maxHp)));
  const cp = Math.max(10, Math.min(6000, Math.round(Number(o.cp) || 100)));
  const validBiomes = new Set(['urban', 'park', 'water', 'mountain', 'coast', 'industrial', 'night']);
  const biomeRaw = String(o.caughtBiome || 'urban');
  const caughtBiome = (validBiomes.has(biomeRaw) ? biomeRaw : 'urban') as TradeOfferPokemon['caughtBiome'];
  const nickname =
    typeof o.nickname === 'string' && o.nickname.trim().length > 0
      ? o.nickname.trim().slice(0, 24)
      : undefined;

  return {
    id,
    speciesId,
    nickname,
    cp,
    hp,
    maxHp,
    level,
    ivAtk: Math.max(0, Math.min(15, Math.round(Number(o.ivAtk) || 0))),
    ivDef: Math.max(0, Math.min(15, Math.round(Number(o.ivDef) || 0))),
    ivSta: Math.max(0, Math.min(15, Math.round(Number(o.ivSta) || 0))),
    fastMoveId: String(o.fastMoveId || 'tackle').slice(0, 32),
    chargedMoveId: String(o.chargedMoveId || 'body_slam').slice(0, 32),
    isShiny: Boolean(o.isShiny),
    caughtBiome,
    caughtAt: Number(o.caughtAt) || Date.now(),
  };
}

function rollTradedPokemon(
  offer: TradeOfferPokemon,
  ivFloor: number,
  isLucky: boolean,
  slotTag: 'a' | 'b',
): TradeOfferPokemon {
  const floor = isLucky ? 12 : Math.max(1, Math.min(15, ivFloor));
  const span = 16 - floor;
  const ivAtk = floor + Math.floor(Math.random() * span);
  const ivDef = floor + Math.floor(Math.random() * span);
  const ivSta = floor + Math.floor(Math.random() * span);
  const randSuffix = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6) || 'ok';
  return {
    ...offer,
    id: `trade_${Date.now()}_${slotTag}_${randSuffix}`,
    ivAtk,
    ivDef,
    ivSta,
    caughtAt: Date.now(),
  };
}

function stopRaidLoops(room: ServerRaidRoom) {
  if (room.timer) {
    clearInterval(room.timer);
    room.timer = undefined;
  }
  if (room.bossLoop) {
    clearInterval(room.bossLoop);
    room.bossLoop = undefined;
  }
}

function startRaidBattle(room: ServerRaidRoom) {
  if (room.state.status === 'battling') return;
  room.state.status = 'battling';
  room.state.bossHp = room.state.bossMaxHp;
  room.state.timeRemainingSec = 180;
  room.state.battleLog = [
    ...room.state.battleLog.slice(-4),
    `Raid Battle started! ${room.state.participants.length} trainer(s) engaged.`,
  ];
  broadcastRaid(room);

  stopRaidLoops(room);

  room.timer = setInterval(() => {
    if (room.state.status !== 'battling') {
      stopRaidLoops(room);
      return;
    }
    room.state.timeRemainingSec = Math.max(0, room.state.timeRemainingSec - 1);
    if (room.state.timeRemainingSec <= 0) {
      room.state.status = 'defeat';
      room.state.battleLog = [...room.state.battleLog.slice(-4), 'Time expired! The Raid Boss escaped.'];
      stopRaidLoops(room);
    }
    broadcastRaid(room);
  }, 1000);

  room.bossLoop = setInterval(() => {
    if (room.state.status !== 'battling') {
      stopRaidLoops(room);
      return;
    }
    room.state.lastBossAttackAt = Date.now();
    const isArmoredMewtwo = room.state.bossSpeciesId === 1500;
    const isMimikyu = room.state.bossSpeciesId === 778;
    const isSolgaleo = room.state.bossSpeciesId === 791;
    const isLunala = room.state.bossSpeciesId === 792;
    const isEntei = room.state.bossSpeciesId === 244;
    const isMew = room.state.bossSpeciesId === 151;
    const isRayquaza = room.state.bossSpeciesId === 384;
    const isGiratina = room.state.bossSpeciesId === 487;
    const isDialga = room.state.bossSpeciesId === 483;
    const isPalkia = room.state.bossSpeciesId === 484;
    const isReshiram = room.state.bossSpeciesId === 643;
    const isZekrom = room.state.bossSpeciesId === 644;
    const isRaikou = room.state.bossSpeciesId === 243;
    const isSuicune = room.state.bossSpeciesId === 245;
    const armoredMoves = ['Psystrike', 'Dynamic Punch', 'Rock Slide', 'Future Sight'];
    const mimikyuMoves = ['Play Rough', 'Shadow Ball', 'Shadow Claw', 'Shadow Sneak', 'Let\'s Snuggle Forever'];
    const solgaleoMoves = ['Sunsteel Strike', 'Fire Spin', 'Psychic Fangs', 'Solar Beam'];
    const lunalaMoves = ['Moongeist Beam', 'Shadow Ball', 'Psychic', 'Future Sight'];
    const enteiMoves = ['Overheat', 'Fire Blast', 'Flamethrower', 'Iron Head'];
    const mewMoves = ['Psychic', 'Psyshock', 'Focus Blast', 'Solar Beam', 'Dragon Claw', 'Hyper Beam'];
    const rayquazaMoves = ['Dragon Ascent', 'Outrage', 'Breaking Swipe', 'Hurricane', 'Aerial Ace'];
    const giratinaMoves = ['Shadow Force', 'Shadow Ball', 'Ominous Wind', 'Dragon Pulse'];
    const dialgaMoves = ['Roar of Time', 'Draco Meteor', 'Iron Head', 'Thunder'];
    const palkiaMoves = ['Spacial Rend', 'Aqua Tail', 'Draco Meteor', 'Hydro Pump'];
    const reshiramMoves = ['Fusion Flare', 'Overheat', 'Draco Meteor', 'Crunch'];
    const zekromMoves = ['Fusion Bolt', 'Wild Charge', 'Outrage', 'Flash Cannon'];
    const raikouMoves = ['Wild Charge', 'Thunderbolt', 'Shadow Ball'];
    const suicuneMoves = ['Hydro Pump', 'Ice Beam', 'Bubble Beam'];
    const bossDamage = isArmoredMewtwo
      ? 22
      : isMimikyu
        ? 19
        : isSolgaleo || isLunala || isGiratina || isDialga || isPalkia || isReshiram || isZekrom
          ? 24
          : isRayquaza
            ? 24
            : isEntei
              ? 23
              : isMew
                ? 21
                : room.state.isExMewtwo
                  ? 26
                  : room.state.tier >= 5
                    ? 20
                    : 14;
    const moveName = isArmoredMewtwo
      ? armoredMoves[Math.floor(Math.random() * armoredMoves.length)]
      : isMimikyu
        ? mimikyuMoves[Math.floor(Math.random() * mimikyuMoves.length)]
        : isSolgaleo
          ? solgaleoMoves[Math.floor(Math.random() * solgaleoMoves.length)]
          : isLunala
            ? lunalaMoves[Math.floor(Math.random() * lunalaMoves.length)]
            : isGiratina
              ? giratinaMoves[Math.floor(Math.random() * giratinaMoves.length)]
              : isDialga
                ? dialgaMoves[Math.floor(Math.random() * dialgaMoves.length)]
                : isPalkia
                  ? palkiaMoves[Math.floor(Math.random() * palkiaMoves.length)]
                  : isReshiram
                    ? reshiramMoves[Math.floor(Math.random() * reshiramMoves.length)]
                    : isZekrom
                      ? zekromMoves[Math.floor(Math.random() * zekromMoves.length)]
                      : isRayquaza
                        ? rayquazaMoves[Math.floor(Math.random() * rayquazaMoves.length)]
                        : isEntei
                          ? enteiMoves[Math.floor(Math.random() * enteiMoves.length)]
                          : isMew
                            ? mewMoves[Math.floor(Math.random() * mewMoves.length)]
                            : isRaikou
                              ? raikouMoves[Math.floor(Math.random() * raikouMoves.length)]
                              : isSuicune
                                ? suicuneMoves[Math.floor(Math.random() * suicuneMoves.length)]
                                : room.state.isExMewtwo
                                  ? 'Psystrike'
                                  : 'Hyper Beam';
    const payload = JSON.stringify({
      type: 'raid:boss_attack',
      raidId: room.state.raidId,
      damage: bossDamage,
      moveName,
      timestamp: room.state.lastBossAttackAt,
    });
    for (const ws of room.clients) {
      if (ws.readyState === WebSocket.OPEN) ws.send(payload);
    }
  }, 2900);
}

async function createServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      activeRaids: raidRooms.size,
      activePvPRooms: pvpRooms.size,
      activeTradeRooms: tradeRooms.size,
    });
  });

  app.get('/api/raids', (_req, res) => {
    ensureGlobalRaidRooms();
    const list = Array.from(raidRooms.values()).map((r) => ({
      raidId: r.state.raidId,
      gymName: r.state.gymName,
      bossSpeciesId: r.state.bossSpeciesId,
      bossCp: r.state.bossCp,
      tier: r.state.tier,
      isExMewtwo: r.state.isExMewtwo,
      status: r.state.status,
      participantCount: r.state.participants.length,
    }));
    res.json({ raids: list });
  });

  // Real-world OSM map vector features cache (roads, footpaths, buildings, parks, lakes, plazas, roundabouts)
  interface MapFeatureData {
    originLat: number;
    originLng: number;
    source: 'osm' | 'procedural';
    roads: { points: [number, number][]; width: number; isMajor: boolean }[];
    paths: { points: [number, number][]; isMarkedTrail?: boolean }[];
    buildings: { polygon: [number, number][]; height: number }[];
    parks: { polygon: [number, number][]; kind?: 'park' | 'field' }[];
    waters: { polygon: [number, number][] }[];
    roundabouts?: { x: number; z: number; radius: number }[];
    plazas?: { x: number; z: number; rx: number; rz: number; rot?: number }[];
  }
  const mapFeatureCache = new Map<string, { expiresAt: number; data: MapFeatureData }>();

  const toLocalXZ = (lat: number, lng: number, oLat: number, oLng: number): [number, number] => {
    const cosLat = Math.cos((oLat * Math.PI) / 180);
    const x = Number(((lng - oLng) * cosLat * 111320).toFixed(2));
    const z = Number((-(lat - oLat) * 111320).toFixed(2));
    return [x, z];
  };

  const buildProceduralFallback = (oLat: number, oLng: number): MapFeatureData => {
    // Crisp iconic Pokémon GO diagonal coastal city grid (~28 deg angle like classic Pokémon GO!)
    const seed = Math.abs(Math.round(oLat * 1000) * 31 + Math.round(oLng * 1000) * 17);
    const angleOff = (22 + (seed % 14) - 7) * (Math.PI / 180);
    const cosA = Math.cos(angleOff);
    const sinA = Math.sin(angleOff);
    const rot = (x: number, z: number): [number, number] => [
      Number((x * cosA - z * sinA).toFixed(2)),
      Number((x * sinA + z * cosA).toFixed(2)),
    ];

    // 1. Iconic Sweeping Dual-Lane Coastal Boulevard + Diagonal City Street Grid
    const boulevardCurve1: [number, number][] = [];
    const boulevardCurve2: [number, number][] = [];
    for (let i = -10; i <= 10; i++) {
      const z = i * 26;
      // Gentle sweeping S-curve hugging the western waterfront harbor
      const bend = Math.sin((z + 60) * 0.0085) * 26 + (z < -60 ? Math.pow((-z - 60) * 0.035, 1.45) * 6 : 0);
      boulevardCurve1.push(rot(-42 + bend, z));
      boulevardCurve2.push(rot(-32 + bend, z));
    }

    const roads: MapFeatureData['roads'] = [
      // Twin-lane coastal boulevard (creates the unmistakable double yellow-edged highway!)
      { points: boulevardCurve1, width: 6.4, isMajor: true },
      { points: boulevardCurve2, width: 6.4, isMajor: true },
      // East-West avenues intersecting the coastal boulevard
      { points: [-40, 20, 95, 175, 255].map((x) => rot(x, -172)), width: 8.2, isMajor: true },
      { points: [-36, 28, 95, 175, 255].map((x) => rot(x, -108)), width: 8.0, isMajor: true },
      { points: [-34, 24, 92, 172, 255].map((x) => rot(x, -42)), width: 8.5, isMajor: true },
      { points: [-38, 22, 92, 172, 255].map((x) => rot(x, 28)), width: 7.4, isMajor: false },
      { points: [-45, 20, 92, 172, 255].map((x) => rot(x, 96)), width: 7.8, isMajor: true },
      { points: [-52, 20, 92, 172, 255].map((x) => rot(x, 162)), width: 7.0, isMajor: false },
      // North-South cross streets forming crisp rectangular city blocks
      { points: [-230, -172, -108, -42, 28, 96, 162, 225].map((z) => rot(24, z)), width: 7.4, isMajor: false },
      { points: [-230, -172, -108, -42, 28, 96, 162, 225].map((z) => rot(94, z)), width: 8.0, isMajor: true },
      { points: [-230, -172, -108, -42, 28, 96, 162, 225].map((z) => rot(170, z)), width: 7.2, isMajor: false },
      { points: [-230, -172, -108, -42, 28, 96, 162, 225].map((z) => rot(236, z)), width: 6.8, isMajor: false },
      // Waterfront promenade road hugging the piers on the left
      { points: [-110, -55, 0, 58, 118, 185].map((z) => rot(-96 + Math.sin(z * 0.015) * 8, z)), width: 5.4, isMajor: false },
    ];

    // 2. Winding Marked Park Footpaths & Trails (right around the player + parks + harbor promenade!)
    const paths: MapFeatureData['paths'] = [
      // Central Park main curving walking trail passing right through player origin (0,0)
      {
        isMarkedTrail: true,
        points: [
          rot(-82, 92),
          rot(-62, 66),
          rot(-46, 34),
          rot(-18, 14),
          rot(2, -4),
          rot(24, -18),
          rot(56, -42),
          rot(92, -68),
        ],
      },
      // Lower Waterfront Park branching loop trails (matches the winding footpaths under the trainer!)
      {
        isMarkedTrail: true,
        points: [
          rot(-86, 46),
          rot(-64, 34),
          rot(-38, 48),
          rot(-16, 62),
          rot(10, 52),
          rot(24, 28),
        ],
      },
      {
        isMarkedTrail: true,
        points: [
          rot(-64, 34),
          rot(-56, 8),
          rot(-38, -14),
          rot(-8, -28),
          rot(24, -42),
        ],
      },
      // Northern Park promenade & scenic loop trail
      {
        isMarkedTrail: true,
        points: [
          rot(-16, -60),
          rot(16, -74),
          rot(54, -76),
          rot(82, -92),
          rot(122, -108),
          rot(148, -82),
          rot(132, -52),
          rot(94, -42),
        ],
      },
      // East athletic park oval trail
      {
        isMarkedTrail: true,
        points: [
          rot(94, -8),
          rot(126, -12),
          rot(148, 8),
          rot(142, 46),
          rot(116, 64),
          rot(94, 48),
        ],
      },
      // Waterfront pier boardwalk trail
      {
        isMarkedTrail: true,
        points: [
          rot(-92, 128),
          rot(-84, 82),
          rot(-88, 28),
          rot(-84, -22),
          rot(-74, -78),
        ],
      },
      // Southern meadow trail
      {
        isMarkedTrail: true,
        points: [
          rot(-14, 62),
          rot(6, 96),
          rot(42, 118),
          rot(78, 134),
          rot(112, 112),
        ],
      },
    ];

    // 3. Crisp Roundabouts at iconic intersections
    const r1 = rot(24, -42);
    const r2 = rot(94, -42);
    const r3 = rot(-16, 62);
    const roundabouts = [
      { x: r1[0], z: r1[1], radius: 7.4 },
      { x: r2[0], z: r2[1], radius: 6.8 },
      { x: r3[0], z: r3[1], radius: 5.2 },
    ];

    // 4. Sparkling Cobalt-Blue Harbor Waterfront with Crisp Jagged Piers (left/west side!)
    const waters: MapFeatureData['waters'] = [
      {
        polygon: [
          rot(-330, -290),
          rot(-94, -290),
          rot(-86, -195),
          rot(-112, -182),
          rot(-108, -162),
          rot(-88, -148),
          rot(-96, -88),
          rot(-124, -76),
          rot(-120, -54),
          rot(-96, -42),
          rot(-104, 18),
          rot(-134, 30),
          rot(-128, 52),
          rot(-102, 64),
          rot(-110, 122),
          rot(-138, 138),
          rot(-132, 162),
          rot(-106, 174),
          rot(-118, 290),
          rot(-330, 290),
        ],
      },
    ];

    // 5. Layered Sunlit Park Parcels & Pale Mint Athletic Fields
    const parks: MapFeatureData['parks'] = [
      // Waterfront Park surrounding the player's starting footpaths
      {
        kind: 'park',
        polygon: [rot(-92, -32), rot(18, -34), rot(18, 86), rot(-98, 92)],
      },
      // Central Lawn Quad
      {
        kind: 'field',
        polygon: [rot(32, -34), rot(86, -34), rot(86, 20), rot(32, 20)],
      },
      // North-East Stadium / Athletic Park
      {
        kind: 'park',
        polygon: [rot(102, -100), rot(162, -100), rot(162, -48), rot(102, -48)],
      },
      // East Recreation Meadow
      {
        kind: 'field',
        polygon: [rot(102, 36), rot(162, 36), rot(162, 88), rot(102, 88)],
      },
      // North Central Park
      {
        kind: 'park',
        polygon: [rot(32, -100), rot(86, -100), rot(86, -48), rot(32, -48)],
      },
      // South Park
      {
        kind: 'park',
        polygon: [rot(32, 104), rot(86, 104), rot(86, 154), rot(32, 154)],
      },
    ];

    // 6. Pale Ice-Mint Oval Plazas / Baseball Diamonds inside park quads (iconic screenshot detail!)
    const plazaSpecs: [number, number, number, number, number][] = [
      [59, -7, 20, 17, 0.25],
      [132, -74, 21, 15, -0.35],
      [132, 62, 19, 14, 0.15],
      [59, -74, 15, 13, 0.4],
      [-48, 22, 13, 11, -0.2],
      [126, -138, 17, 13, 0.1],
    ];
    const plazas = plazaSpecs.map(([px, pz, rx, rz, pr]) => {
      const [wx, wz] = rot(px, pz);
      return { x: wx, z: wz, rx, rz, rot: pr + angleOff };
    });

    // 7. Crisp Pastel Mint-Aqua Architectural Building Footprints neatly packed in urban blocks
    const buildings: MapFeatureData['buildings'] = [];
    const blocks: [number, number, number, number, number][] = [
      // Mid-city blocks (north & south of parks)
      [44, 48, 20, 16, 4.2],
      [70, 50, 18, 22, 5.2],
      [46, 74, 24, 14, 3.8],
      [72, 76, 16, 14, 4.5],
      // East urban district
      [116, -24, 18, 14, 5.0],
      [146, -22, 20, 18, 5.8],
      [118, 6, 20, 16, 4.4],
      [148, 8, 18, 14, 5.4],
      // North city grid (seen stretching to the horizon in screenshot!)
      [44, -128, 22, 18, 5.2],
      [72, -132, 18, 22, 6.2],
      [44, -154, 20, 14, 4.6],
      [72, -156, 20, 16, 5.6],
      [-12, -128, 20, 18, 4.8],
      [-10, -154, 22, 16, 5.4],
      [116, -132, 22, 20, 5.8],
      [148, -130, 18, 24, 6.4],
      [118, -156, 24, 14, 4.8],
      // Far east & north-east city blocks
      [186, -134, 22, 20, 5.4],
      [216, -130, 20, 22, 5.0],
      [188, -76, 24, 18, 5.6],
      [218, -74, 18, 22, 4.8],
      [188, -12, 22, 18, 5.2],
      [216, -8, 20, 24, 6.0],
      [188, 54, 22, 20, 4.8],
      [218, 58, 18, 18, 4.4],
      [186, 118, 24, 18, 4.6],
      // South-east blocks
      [116, 120, 22, 16, 4.5],
      [148, 122, 20, 22, 5.2],
      [118, 146, 24, 14, 4.0],
      // Far-north horizon blocks
      [12, -196, 24, 18, 5.2],
      [48, -198, 22, 20, 5.8],
      [82, -194, 20, 18, 5.4],
      [122, -196, 26, 20, 6.0],
      [162, -196, 22, 18, 5.6],
      // Small pavilions near south waterfront
      [-58, 118, 18, 14, 3.6],
      [-26, 122, 20, 16, 4.2],
      [-54, 146, 22, 14, 3.8],
    ];
    for (const [cx, cz, w, d, h] of blocks) {
      buildings.push({
        height: h,
        polygon: [
          rot(cx - w / 2, cz - d / 2),
          rot(cx + w / 2, cz - d / 2),
          rot(cx + w / 2, cz + d / 2),
          rot(cx - w / 2, cz + d / 2),
        ],
      });
    }

    return {
      originLat: oLat,
      originLng: oLng,
      source: 'procedural',
      roads,
      paths,
      buildings,
      parks,
      waters,
      roundabouts,
      plazas,
    };
  };

  app.get('/api/map-features', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Invalid coordinates' });
      return;
    }

    const originLat = Math.round(lat * 500) / 500;
    const originLng = Math.round(lng * 500) / 500;
    const cacheKey = `${originLat.toFixed(3)},${originLng.toFixed(3)}`;
    const cached = mapFeatureCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const query = `[out:json][timeout:6];(
      way["highway"](around:270,${originLat},${originLng});
      way["building"](around:220,${originLat},${originLng});
      way["leisure"~"park|garden|pitch|playground"](around:270,${originLat},${originLng});
      way["landuse"~"grass|park|meadow|forest|recreation_ground"](around:270,${originLat},${originLng});
      way["natural"~"water|wood"](around:270,${originLat},${originLng});
      way["waterway"](around:270,${originLat},${originLng});
    );out body geom;`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2400);
      const osmRes = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!osmRes.ok) throw new Error(`Overpass HTTP ${osmRes.status}`);
      const json = (await osmRes.json()) as {
        elements?: Array<{
          type: string;
          tags?: Record<string, string>;
          geometry?: Array<{ lat: number; lon: number }>;
        }>;
      };

      const roads: MapFeatureData['roads'] = [];
      const paths: MapFeatureData['paths'] = [];
      const buildings: MapFeatureData['buildings'] = [];
      const parks: MapFeatureData['parks'] = [];
      const waters: MapFeatureData['waters'] = [];

      for (const el of json.elements ?? []) {
        if (el.type !== 'way' || !el.geometry || el.geometry.length < 2) continue;
        const tags = el.tags ?? {};
        const pts = el.geometry.map((g) => toLocalXZ(g.lat, g.lon, originLat, originLng));

        if (tags.highway) {
          const hw = tags.highway;
          if (['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'track', 'bridleway'].includes(hw)) {
            if (paths.length < 85) paths.push({ points: pts, isMarkedTrail: true });
          } else if (roads.length < 95) {
            const isMajor = ['primary', 'secondary', 'trunk', 'motorway', 'tertiary'].includes(hw);
            roads.push({ points: pts, width: isMajor ? 9.6 : 6.6, isMajor });
          }
        } else if (tags.building && pts.length >= 3 && buildings.length < 110) {
          const levels = Number(tags['building:levels']) || 0;
          const rawH = Number(tags.height) || (levels > 0 ? levels * 1.4 : 3.8 + (buildings.length % 4) * 0.8);
          buildings.push({ polygon: pts, height: Math.max(2.6, Math.min(8.5, rawH)) });
        } else if ((tags.natural === 'water' || tags.waterway) && pts.length >= 3 && waters.length < 20) {
          waters.push({ polygon: pts });
        } else if (
          (tags.leisure || tags.landuse || tags.natural === 'wood') &&
          pts.length >= 3 &&
          parks.length < 34
        ) {
          const isField = tags.leisure === 'pitch' || tags.leisure === 'playground';
          parks.push({ polygon: pts, kind: isField ? 'field' : 'park' });
        }
      }

      // If OSM returned very few footpaths, synthesize clean park trails around the area so marked trails always shine!
      if (paths.length < 4 && (roads.length > 0 || parks.length > 0)) {
        paths.push(
          { isMarkedTrail: true, points: [[-72, 58], [-38, 28], [-6, 6], [26, -18], [62, -46]] },
          { isMarkedTrail: true, points: [[-52, -38], [-18, -14], [14, 18], [50, 48]] },
          { isMarkedTrail: true, points: [[34, -62], [66, -26], [56, 24], [18, 56]] },
          { isMarkedTrail: true, points: [[-62, 18], [-34, 46], [-2, 54], [32, 34]] },
        );
      }

      const data =
        roads.length === 0 && buildings.length === 0 && parks.length === 0
          ? buildProceduralFallback(originLat, originLng)
          : { originLat, originLng, source: 'osm' as const, roads, paths, buildings, parks, waters };

      mapFeatureCache.set(cacheKey, { expiresAt: Date.now() + 10 * 60_000, data });
      res.json(data);
    } catch {
      const fallback = buildProceduralFallback(originLat, originLng);
      mapFeatureCache.set(cacheKey, { expiresAt: Date.now() + 90_000, data: fallback });
      res.json(fallback);
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let joinedRaidId: string | null = null;
    let joinedPvPCode: string | null = null;
    let joinedTradeCode: string | null = null;
    let clientUid: string | null = null;

    const leaveCurrentTradeRoom = () => {
      if (!joinedTradeCode) return;
      const room = tradeRooms.get(joinedTradeCode);
      if (room && clientUid) {
        const leaving = room.state.participants.find((p) => p.uid === clientUid);
        room.clients.delete(clientUid);
        room.state.participants = room.state.participants.filter((p) => p.uid !== clientUid);
        if (room.clients.size === 0 || room.state.participants.length === 0) {
          tradeRooms.delete(joinedTradeCode);
        } else {
          room.state.status = 'waiting';
          room.state.result = null;
          room.state.participants.forEach((p) => {
            p.confirmed = false;
          });
          room.state.lastEvent = `${leaving?.trainerName || 'Trainer'} left the trade room.`;
          recomputeTradeMeta(room);
          broadcastTrade(room);
        }
      }
      joinedTradeCode = null;
    };

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));

        // --- MULTIPLAYER RAID EVENTS ---
        if (msg.type === 'raid:join') {
          const {
            raidId,
            gymName,
            bossSpeciesId,
            bossCp,
            tier,
            isExMewtwo,
            bossMaxHp,
            participant,
          } = msg as {
            raidId: string;
            gymName: string;
            bossSpeciesId: number;
            bossCp: number;
            tier: 1 | 3 | 4 | 5 | 6;
            isExMewtwo: boolean;
            bossMaxHp: number;
            participant: LiveRaidParticipant;
          };

          clientUid = participant.uid;
          joinedRaidId = raidId;

          let room = raidRooms.get(raidId);
          if (!room) {
            room = {
              state: {
                raidId,
                gymName: gymName || 'Kanto Raid Gym',
                bossSpeciesId: Number(bossSpeciesId) || 150,
                bossCp: Number(bossCp) || 42000,
                tier: tier || 5,
                isExMewtwo: Boolean(isExMewtwo),
                status: 'lobby',
                bossHp: Number(bossMaxHp) || 1500,
                bossMaxHp: Number(bossMaxHp) || 1500,
                timeRemainingSec: 180,
                participants: [],
                lastBossAttackAt: 0,
                battleLog: [`Raid Lobby opened at ${gymName || 'Kanto Gym'}.`],
              },
              clients: new Set(),
            };
            raidRooms.set(raidId, room);
          }

          // Reset finished global room if joining fresh
          if (room.state.status === 'victory' || room.state.status === 'defeat') {
            room.state.status = 'lobby';
            room.state.bossHp = room.state.bossMaxHp;
            room.state.timeRemainingSec = 180;
            room.state.participants = [];
          }

          room.clients.add(ws);
          const idx = room.state.participants.findIndex((p) => p.uid === participant.uid);
          if (idx >= 0) {
            room.state.participants[idx] = { ...room.state.participants[idx], ...participant };
          } else {
            room.state.participants.push({ ...participant, damageDealt: 0, ready: true });
            room.state.battleLog = [
              ...room.state.battleLog.slice(-4),
              `${participant.trainerName} joined the Raid Lobby!`,
            ];
          }
          broadcastRaid(room);
        } else if (msg.type === 'raid:start') {
          const room = raidRooms.get(msg.raidId);
          if (room) startRaidBattle(room);
        } else if (msg.type === 'raid:attack') {
          const room = raidRooms.get(msg.raidId);
          if (!room || room.state.status !== 'battling') return;
          const dmg = Math.max(1, Math.min(260, Math.round(Number(msg.damage) || 10)));
          room.state.bossHp = Math.max(0, room.state.bossHp - dmg);
          const p = room.state.participants.find((x) => x.uid === msg.uid);
          if (p) {
            p.damageDealt += dmg;
            if (msg.activeSpeciesId) p.activeSpeciesId = msg.activeSpeciesId;
          }
          if (msg.isCharged && p) {
            room.state.battleLog = [
              ...room.state.battleLog.slice(-4),
              `${p.trainerName} landed ${msg.moveName || 'Charged Move'} (-${dmg} HP)!`,
            ];
          }
          if (room.state.bossHp <= 0) {
            room.state.status = 'victory';
            room.state.battleLog = [
              ...room.state.battleLog.slice(-4),
              'RAID BOSS DEFEATED! Bonus Premier Ball Challenge unlocked!',
            ];
            stopRaidLoops(room);
          }
          broadcastRaid(room);
        } else if (msg.type === 'raid:leave') {
          if (joinedRaidId) {
            const room = raidRooms.get(joinedRaidId);
            if (room) {
              room.clients.delete(ws);
              if (clientUid) {
                room.state.participants = room.state.participants.filter((p) => p.uid !== clientUid);
              }
              if (room.clients.size === 0) {
                stopRaidLoops(room);
                if (!PERSISTENT_GLOBAL_RAIDS.has(joinedRaidId)) {
                  raidRooms.delete(joinedRaidId);
                } else {
                  room.state.status = 'lobby';
                  room.state.bossHp = room.state.bossMaxHp;
                  room.state.timeRemainingSec = 180;
                }
              } else {
                broadcastRaid(room);
              }
            }
            joinedRaidId = null;
          }
        }

        // --- REAL-TIME PVP TRAINER BATTLE EVENTS ---
        else if (msg.type === 'pvp:create' || msg.type === 'pvp:join') {
          const player = msg.player as PvPPlayerState;
          clientUid = player.uid;
          const code =
            msg.type === 'pvp:create'
              ? String(msg.roomCode || Math.random().toString(36).slice(2, 8).toUpperCase())
              : String(msg.roomCode || '').toUpperCase().trim();

          let room = pvpRooms.get(code);
          if (msg.type === 'pvp:create' || !room) {
            if (msg.type === 'pvp:join' && !room) {
              ws.send(JSON.stringify({ type: 'pvp:error', message: 'Battle room code not found.' }));
              return;
            }
            room = {
              state: {
                roomCode: code,
                status: 'waiting',
                winnerUid: null,
                players: [player],
                lastEvent: `${player.trainerName} opened PvP Battle Room ${code}.`,
              },
              clients: new Map([[player.uid, ws]]),
            };
            pvpRooms.set(code, room);
          } else {
            const existingIdx = room.state.players.findIndex((p) => p.uid === player.uid);
            if (existingIdx >= 0) {
              room.state.players[existingIdx] = player;
            } else if (room.state.players.length < 2) {
              room.state.players.push(player);
            } else {
              ws.send(JSON.stringify({ type: 'pvp:error', message: 'Room is already full (2/2 trainers).' }));
              return;
            }
            room.clients.set(player.uid, ws);
            if (room.state.players.length === 2) {
              room.state.status = 'battling';
              room.state.lastEvent = `${room.state.players[0].trainerName} vs ${room.state.players[1].trainerName} — BATTLE START!`;
            }
          }
          joinedPvPCode = code;
          broadcastPvP(room);
        } else if (msg.type === 'pvp:attack') {
          const room = pvpRooms.get(msg.roomCode);
          if (!room || room.state.status !== 'battling') return;
          const attacker = room.state.players.find((p) => p.uid === msg.uid);
          const defender = room.state.players.find((p) => p.uid !== msg.uid);
          if (!attacker || !defender) return;

          const attSlot = attacker.roster[attacker.activeIndex];
          const defSlot = defender.roster[defender.activeIndex];
          if (!attSlot || !defSlot || attSlot.hp <= 0) return;

          const isCharged = Boolean(msg.isCharged);
          let damage = Math.max(1, Math.min(180, Math.round(Number(msg.damage) || 8)));
          const energyDelta = Number(msg.energyDelta) || 8;

          if (isCharged) {
            if (attSlot.energy < Math.abs(energyDelta)) return;
            attSlot.energy = Math.max(0, attSlot.energy - Math.abs(energyDelta));
            if (msg.useShieldByDefender && defender.shields > 0) {
              defender.shields -= 1;
              damage = 1;
              room.state.lastEvent = `${defender.trainerName} blocked ${msg.moveName} with Protect Shield!`;
            } else {
              room.state.lastEvent = `${attacker.trainerName} unleashed ${msg.moveName} (-${damage} HP)!`;
            }
          } else {
            attSlot.energy = Math.min(100, attSlot.energy + Math.abs(energyDelta));
          }

          defSlot.hp = Math.max(0, defSlot.hp - damage);
          if (defSlot.hp <= 0) {
            const nextAlive = defender.roster.findIndex((s) => s.hp > 0);
            if (nextAlive >= 0) {
              defender.activeIndex = nextAlive;
              room.state.lastEvent = `${defender.trainerName} sent out their next Pokémon!`;
            } else {
              room.state.status = 'finished';
              room.state.winnerUid = attacker.uid;
              room.state.lastEvent = `${attacker.trainerName} won the PvP Trainer Battle!`;
            }
          }
          broadcastPvP(room);
        } else if (msg.type === 'pvp:switch') {
          const room = pvpRooms.get(msg.roomCode);
          if (!room || room.state.status !== 'battling') return;
          const player = room.state.players.find((p) => p.uid === msg.uid);
          const idx = Number(msg.index);
          if (player && player.roster[idx] && player.roster[idx].hp > 0) {
            player.activeIndex = idx;
            room.state.lastEvent = `${player.trainerName} switched Pokémon!`;
            broadcastPvP(room);
          }
        } else if (msg.type === 'pvp:shield') {
          const room = pvpRooms.get(msg.roomCode);
          if (!room || room.state.status !== 'battling') return;
          const player = room.state.players.find((p) => p.uid === msg.uid);
          if (player && player.shields > 0) {
            player.shields -= 1;
            const active = player.roster[player.activeIndex];
            if (active && active.hp > 0) {
              active.hp = Math.min(active.maxHp, active.hp + 20);
            }
            room.state.lastEvent = `${player.trainerName} activated Protect Shield!`;
            broadcastPvP(room);
          }
        } else if (msg.type === 'pvp:leave') {
          if (joinedPvPCode) {
            const room = pvpRooms.get(joinedPvPCode);
            if (room && clientUid) {
              room.clients.delete(clientUid);
              if (room.clients.size === 0) pvpRooms.delete(joinedPvPCode);
            }
            joinedPvPCode = null;
          }
        }

        // --- REAL-TIME MULTIPLAYER POKÉMON FRIEND TRADING ---
        else if (msg.type === 'trade:create' || msg.type === 'trade:join') {
          const rawP = msg.participant as Partial<TradeParticipantState> | undefined;
          if (!rawP?.uid) {
            ws.send(JSON.stringify({ type: 'trade:error', message: 'Invalid trainer session.' }));
            return;
          }
          const pUid = String(rawP.uid).trim();
          const pName = String(rawP.trainerName || 'Trainer').trim().slice(0, 24);
          const pTeam = (['valor', 'mystic', 'instinct', 'neutral'].includes(String(rawP.team))
            ? rawP.team
            : 'valor') as TeamId;
          const pStardust = Math.max(0, Math.round(Number(rawP.stardust) || 0));
          const pFriendship = Math.max(1, Math.min(4, Math.round(Number(rawP.friendshipLevel) || 1)));

          if (joinedTradeCode) {
            leaveCurrentTradeRoom();
          }
          clientUid = pUid;

          const code =
            msg.type === 'trade:create'
              ? String(msg.roomCode || generateTradeRoomCode())
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .slice(0, 8) || generateTradeRoomCode()
              : String(msg.roomCode || '')
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .trim();

          if (!code) {
            ws.send(JSON.stringify({ type: 'trade:error', message: 'Enter a valid trade room code.' }));
            return;
          }

          let room = tradeRooms.get(code);
          const freshParticipant: TradeParticipantState = {
            uid: pUid,
            trainerName: pName,
            team: pTeam,
            stardust: pStardust,
            friendshipLevel: pFriendship,
            offer: null,
            confirmed: false,
          };

          if (msg.type === 'trade:create' || !room) {
            if (msg.type === 'trade:join' && !room) {
              ws.send(JSON.stringify({ type: 'trade:error', message: 'Trade room code not found.' }));
              return;
            }
            room = {
              state: {
                roomCode: code,
                status: 'waiting',
                participants: [freshParticipant],
                stardustCost: 100,
                isSpecialTrade: false,
                luckyChancePct: 5,
                ivFloor: 1,
                lastEvent: `${pName} opened Trade Room ${code}.`,
                result: null,
              },
              clients: new Map([[pUid, ws]]),
            };
            recomputeTradeMeta(room);
            tradeRooms.set(code, room);
          } else {
            const existingIdx = room.state.participants.findIndex((p) => p.uid === pUid);
            if (existingIdx >= 0) {
              room.state.participants[existingIdx] = {
                ...room.state.participants[existingIdx],
                trainerName: pName,
                team: pTeam,
                stardust: pStardust,
                friendshipLevel: Math.max(room.state.participants[existingIdx].friendshipLevel, pFriendship),
              };
            } else if (room.state.participants.length < 2) {
              room.state.participants.push(freshParticipant);
            } else {
              ws.send(JSON.stringify({ type: 'trade:error', message: 'Trade room is already full (2/2 trainers).' }));
              return;
            }
            room.clients.set(pUid, ws);
            if (room.state.participants.length === 2 && room.state.status === 'waiting') {
              room.state.status = 'negotiating';
              room.state.lastEvent = `${room.state.participants[0].trainerName} & ${room.state.participants[1].trainerName} connected! Select Pokémon to trade.`;
            }
            recomputeTradeMeta(room);
          }

          joinedTradeCode = code;
          broadcastTrade(room);
        } else if (msg.type === 'trade:offer') {
          const code = String(msg.roomCode || '').toUpperCase().trim();
          const room = tradeRooms.get(code);
          if (!room || room.state.status === 'completed') return;
          const p = room.state.participants.find((x) => x.uid === msg.uid);
          if (!p) return;

          p.offer = sanitizeTradeOffer(msg.offer);
          if (typeof msg.stardust === 'number' && Number.isFinite(msg.stardust)) {
            p.stardust = Math.max(0, Math.round(msg.stardust));
          }
          // Anti-scam: changing an offer always resets both confirmations
          room.state.participants.forEach((part) => {
            part.confirmed = false;
          });
          recomputeTradeMeta(room);
          room.state.lastEvent = p.offer
            ? `${p.trainerName} offered a Pokémon (CP ${p.offer.cp}).`
            : `${p.trainerName} cleared their trade offer.`;
          broadcastTrade(room);
        } else if (msg.type === 'trade:confirm') {
          const code = String(msg.roomCode || '').toUpperCase().trim();
          const room = tradeRooms.get(code);
          if (!room || room.state.status !== 'negotiating' || room.state.participants.length !== 2) return;
          const me = room.state.participants.find((x) => x.uid === msg.uid);
          const partner = room.state.participants.find((x) => x.uid !== msg.uid);
          if (!me || !partner) return;

          const wantConfirm = Boolean(msg.confirmed);
          if (wantConfirm) {
            if (!me.offer || !partner.offer) {
              ws.send(
                JSON.stringify({
                  type: 'trade:error',
                  message: 'Both trainers must select a Pokémon before confirming.',
                }),
              );
              return;
            }
            recomputeTradeMeta(room);
            if (me.stardust < room.state.stardustCost) {
              ws.send(
                JSON.stringify({
                  type: 'trade:error',
                  message: `Not enough Stardust (${room.state.stardustCost.toLocaleString()} needed).`,
                }),
              );
              return;
            }
            me.confirmed = true;
            room.state.lastEvent = `${me.trainerName} confirmed the trade!`;
          } else {
            me.confirmed = false;
            room.state.lastEvent = `${me.trainerName} cancelled confirmation.`;
          }

          const [p0, p1] = room.state.participants;
          if (p0.confirmed && p1.confirmed && p0.offer && p1.offer) {
            recomputeTradeMeta(room);
            if (p0.stardust < room.state.stardustCost || p1.stardust < room.state.stardustCost) {
              p0.confirmed = false;
              p1.confirmed = false;
              room.state.lastEvent = 'Trade halted: one trainer does not have enough Stardust.';
              broadcastTrade(room);
              return;
            }

            const isLucky = Math.random() * 100 < room.state.luckyChancePct;
            const p0Receives = rollTradedPokemon(p1.offer, room.state.ivFloor, isLucky, 'a');
            const p1Receives = rollTradedPokemon(p0.offer, room.state.ivFloor, isLucky, 'b');

            p0.stardust = Math.max(0, p0.stardust - room.state.stardustCost);
            p1.stardust = Math.max(0, p1.stardust - room.state.stardustCost);
            room.state.status = 'completed';
            room.state.result = {
              tradeId: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              completedAt: Date.now(),
              stardustCost: room.state.stardustCost,
              bonusCandy: 3,
              isLucky,
              isSpecialTrade: room.state.isSpecialTrade,
              receivedByUid: {
                [p0.uid]: p0Receives,
                [p1.uid]: p1Receives,
              },
              sentIdByUid: {
                [p0.uid]: p0.offer.id,
                [p1.uid]: p1.offer.id,
              },
              sentSpeciesByUid: {
                [p0.uid]: p0.offer.speciesId,
                [p1.uid]: p1.offer.speciesId,
              },
            };
            room.state.lastEvent = isLucky
              ? `✨ LUCKY TRADE! ${p0.trainerName} & ${p1.trainerName} received Lucky Pokémon!`
              : `Trade completed between ${p0.trainerName} & ${p1.trainerName}! (+3 Candy)`;
          }

          broadcastTrade(room);
        } else if (msg.type === 'trade:reset') {
          const code = String(msg.roomCode || '').toUpperCase().trim();
          const room = tradeRooms.get(code);
          if (!room) return;
          const me = room.state.participants.find((x) => x.uid === msg.uid);
          if (me && typeof msg.stardust === 'number' && Number.isFinite(msg.stardust)) {
            me.stardust = Math.max(0, Math.round(msg.stardust));
          }
          room.state.participants.forEach((part) => {
            part.offer = null;
            part.confirmed = false;
            part.friendshipLevel = Math.min(4, part.friendshipLevel + 1);
          });
          room.state.result = null;
          room.state.status = room.state.participants.length === 2 ? 'negotiating' : 'waiting';
          recomputeTradeMeta(room);
          room.state.lastEvent = 'Ready for another Pokémon trade!';
          broadcastTrade(room);
        } else if (msg.type === 'trade:leave') {
          leaveCurrentTradeRoom();
        }
      } catch (err) {
        console.error('WS message parse error:', err);
      }
    });

    ws.on('close', () => {
      if (joinedRaidId) {
        const room = raidRooms.get(joinedRaidId);
        if (room) {
          room.clients.delete(ws);
          if (clientUid) {
            room.state.participants = room.state.participants.filter((p) => p.uid !== clientUid);
          }
          if (room.clients.size === 0) {
            stopRaidLoops(room);
            if (!PERSISTENT_GLOBAL_RAIDS.has(joinedRaidId)) {
              raidRooms.delete(joinedRaidId);
            } else {
              room.state.status = 'lobby';
              room.state.bossHp = room.state.bossMaxHp;
              room.state.timeRemainingSec = 180;
            }
          } else {
            broadcastRaid(room);
          }
        }
      }
      if (joinedPvPCode) {
        const room = pvpRooms.get(joinedPvPCode);
        if (room && clientUid) {
          room.clients.delete(clientUid);
          if (room.clients.size === 0) pvpRooms.delete(joinedPvPCode);
        }
      }
      leaveCurrentTradeRoom();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kanto GO server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
