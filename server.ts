import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  LivePvPRoomState,
  LiveRaidParticipant,
  LiveRaidRoomState,
  PvPPlayerState,
  TeamId,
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

const raidRooms = new Map<string, ServerRaidRoom>();
const pvpRooms = new Map<string, ServerPvPRoom>();

const PERSISTENT_GLOBAL_RAIDS = new Set(['global_mewtwo_ex', 'global_armored_mewtwo_t5']);

function ensureGlobalRaidRooms() {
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
    const armoredMoves = ['Psystrike', 'Dynamic Punch', 'Rock Slide', 'Future Sight'];
    const bossDamage = isArmoredMewtwo ? 22 : room.state.isExMewtwo ? 26 : room.state.tier >= 5 ? 20 : 14;
    const moveName = isArmoredMewtwo
      ? armoredMoves[Math.floor(Math.random() * armoredMoves.length)]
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
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRaids: raidRooms.size, activePvPRooms: pvpRooms.size });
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

  // Real-world OSM map vector features cache (roads, footpaths, buildings, parks, lakes)
  interface MapFeatureData {
    originLat: number;
    originLng: number;
    source: 'osm' | 'procedural';
    roads: { points: [number, number][]; width: number; isMajor: boolean }[];
    paths: { points: [number, number][] }[];
    buildings: { polygon: [number, number][]; height: number }[];
    parks: { polygon: [number, number][] }[];
    waters: { polygon: [number, number][] }[];
  }
  const mapFeatureCache = new Map<string, { expiresAt: number; data: MapFeatureData }>();

  const toLocalXZ = (lat: number, lng: number, oLat: number, oLng: number): [number, number] => {
    const cosLat = Math.cos((oLat * Math.PI) / 180);
    const x = Number(((lng - oLng) * cosLat * 111320).toFixed(2));
    const z = Number((-(lat - oLat) * 111320).toFixed(2));
    return [x, z];
  };

  const buildProceduralFallback = (oLat: number, oLng: number): MapFeatureData => {
    const seed = Math.abs(Math.round(oLat * 1000) * 31 + Math.round(oLng * 1000) * 17);
    const angleOff = ((seed % 36) - 18) * (Math.PI / 180);
    const rot = (x: number, z: number): [number, number] => [
      Number((x * Math.cos(angleOff) - z * Math.sin(angleOff)).toFixed(2)),
      Number((x * Math.sin(angleOff) + z * Math.cos(angleOff)).toFixed(2)),
    ];

    const roads: MapFeatureData['roads'] = [
      // Main curved avenues crossing near center
      { points: [-240, -140, -60, 15, 95, 190, 260].map((v, i) => rot(v, Math.sin(i * 0.6) * 28 - 18)), width: 10, isMajor: true },
      { points: [-240, -120, -25, 45, 130, 230].map((v, i) => rot(Math.cos(i * 0.5) * 22 + 22, v)), width: 9.5, isMajor: true },
      { points: [-220, -110, 0, 110, 220].map((v) => rot(v, -108)), width: 7.5, isMajor: false },
      { points: [-220, -110, 0, 110, 220].map((v) => rot(v, 96)), width: 7.5, isMajor: false },
      { points: [-200, -90, 10, 110, 210].map((v) => rot(-102, v)), width: 7, isMajor: false },
      { points: [-200, -90, 10, 110, 210].map((v) => rot(118, v)), width: 7, isMajor: false },
    ];

    const paths: MapFeatureData['paths'] = [
      { points: [rot(-65, -75), rot(-32, -45), rot(-15, -18), rot(12, 18), rot(48, 52)] },
      { points: [rot(35, -82), rot(65, -48), rot(88, -12), rot(76, 38)] },
    ];

    const parks: MapFeatureData['parks'] = [
      { polygon: [rot(-95, -95), rot(-22, -95), rot(-15, -30), rot(-88, -28)] },
      { polygon: [rot(38, 26), rot(108, 22), rot(112, 86), rot(34, 88)] },
      { polygon: [rot(-175, 25), rot(-112, 20), rot(-110, 88), rot(-175, 85)] },
    ];

    const waters: MapFeatureData['waters'] = [
      {
        polygon: [
          rot(48, -88),
          rot(92, -92),
          rot(106, -54),
          rot(85, -34),
          rot(45, -45),
        ],
      },
    ];

    const buildings: MapFeatureData['buildings'] = [];
    const blocks: [number, number, number, number, number][] = [
      [-68, 42, 22, 18, 12],
      [-36, 46, 18, 24, 16],
      [-74, 72, 26, 16, 10],
      [48, -12, 20, 18, 14],
      [78, -6, 22, 16, 19],
      [-140, -68, 24, 22, 14],
      [-136, -34, 20, 18, 11],
      [136, -64, 24, 20, 15],
      [142, 36, 22, 26, 18],
      [-55, -142, 28, 18, 13],
      [25, -140, 24, 20, 17],
      [12, 125, 26, 18, 12],
      [-48, 128, 22, 20, 15],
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

    return { originLat: oLat, originLng: oLng, source: 'procedural', roads, paths, buildings, parks, waters };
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
      const timeout = setTimeout(() => controller.abort(), 5500);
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
          if (['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'track'].includes(hw)) {
            if (paths.length < 60) paths.push({ points: pts });
          } else if (roads.length < 85) {
            const isMajor = ['primary', 'secondary', 'trunk', 'motorway', 'tertiary'].includes(hw);
            roads.push({ points: pts, width: isMajor ? 10.5 : 7.2, isMajor });
          }
        } else if (tags.building && pts.length >= 3 && buildings.length < 95) {
          const levels = Number(tags['building:levels']) || 0;
          const rawH = Number(tags.height) || (levels > 0 ? levels * 3.8 : 9 + (buildings.length % 5) * 3.2);
          buildings.push({ polygon: pts, height: Math.max(6, Math.min(34, rawH)) });
        } else if ((tags.natural === 'water' || tags.waterway) && pts.length >= 3 && waters.length < 20) {
          waters.push({ polygon: pts });
        } else if (
          (tags.leisure || tags.landuse || tags.natural === 'wood') &&
          pts.length >= 3 &&
          parks.length < 30
        ) {
          parks.push({ polygon: pts });
        }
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
    let clientUid: string | null = null;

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
            tier: 1 | 3 | 5 | 6;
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
