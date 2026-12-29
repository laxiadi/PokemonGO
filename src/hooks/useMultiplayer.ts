import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LivePvPRoomState,
  LiveRaidParticipant,
  LiveRaidRoomState,
  LiveTradeRoomState,
  PvPPlayerState,
  TeamId,
  TradeOfferPokemon,
} from '../types/game';
import { isStaticHost } from '../utils/staticHost';

export interface RaidBossAttackEvent {
  raidId: string;
  damage: number;
  moveName: string;
  timestamp: number;
}

export interface TradeJoinPayload {
  uid: string;
  trainerName: string;
  team: TeamId;
  stardust: number;
  friendshipLevel: number;
}

export function useMultiplayer() {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [raidRoom, setRaidRoom] = useState<LiveRaidRoomState | null>(null);
  const [lastBossAttack, setLastBossAttack] = useState<RaidBossAttackEvent | null>(null);
  const [pvpRoom, setPvpRoom] = useState<LivePvPRoomState | null>(null);
  const [pvpError, setPvpError] = useState<string | null>(null);
  const [tradeRoom, setTradeRoom] = useState<LiveTradeRoomState | null>(null);
  const [tradeError, setTradeError] = useState<string | null>(null);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      if (isStaticHost()) {
        setConnected(false);
        return;
      }
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const url = `${proto}://${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
      ws.onerror = () => {
        ws.close();
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.type === 'raid:state') {
            setRaidRoom(msg.room);
          } else if (msg.type === 'raid:boss_attack') {
            setLastBossAttack(msg);
          } else if (msg.type === 'pvp:state') {
            setPvpError(null);
            setPvpRoom(msg.room);
          } else if (msg.type === 'pvp:error') {
            setPvpError(msg.message);
          } else if (msg.type === 'trade:state') {
            setTradeError(null);
            setTradeRoom(msg.room);
          } else if (msg.type === 'trade:error') {
            setTradeError(msg.message);
          }
        } catch {
          // ignore malformed messages
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  const send = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const joinRaid = useCallback(
    (params: {
      raidId: string;
      gymName: string;
      bossSpeciesId: number;
      bossCp: number;
      tier: 1 | 3 | 4 | 5 | 6;
      isExMewtwo: boolean;
      bossMaxHp: number;
      participant: LiveRaidParticipant;
    }) => {
      send({ type: 'raid:join', ...params });
    },
    [send],
  );

  const startRaid = useCallback((raidId: string) => {
    send({ type: 'raid:start', raidId });
  }, [send]);

  const sendRaidAttack = useCallback(
    (params: {
      raidId: string;
      uid: string;
      damage: number;
      isCharged: boolean;
      moveName: string;
      activeSpeciesId: number;
    }) => {
      send({ type: 'raid:attack', ...params });
    },
    [send],
  );

  const leaveRaid = useCallback(() => {
    send({ type: 'raid:leave' });
    setRaidRoom(null);
  }, [send]);

  const createPvPRoom = useCallback(
    (player: PvPPlayerState, roomCode?: string) => {
      setPvpError(null);
      send({ type: 'pvp:create', player, roomCode });
    },
    [send],
  );

  const joinPvPRoom = useCallback(
    (player: PvPPlayerState, roomCode: string) => {
      setPvpError(null);
      send({ type: 'pvp:join', player, roomCode });
    },
    [send],
  );

  const sendPvPAttack = useCallback(
    (params: {
      roomCode: string;
      uid: string;
      damage: number;
      energyDelta: number;
      isCharged: boolean;
      moveName: string;
    }) => {
      send({ type: 'pvp:attack', ...params });
    },
    [send],
  );

  const sendPvPShield = useCallback(
    (roomCode: string, uid: string) => {
      send({ type: 'pvp:shield', roomCode, uid });
    },
    [send],
  );

  const sendPvPSwitch = useCallback(
    (roomCode: string, uid: string, index: number) => {
      send({ type: 'pvp:switch', roomCode, uid, index });
    },
    [send],
  );

  const leavePvPRoom = useCallback(() => {
    send({ type: 'pvp:leave' });
    setPvpRoom(null);
    setPvpError(null);
  }, [send]);

  // --- LIVE MULTIPLAYER FRIEND TRADE ROOMS ---
  const createTradeRoom = useCallback(
    (participant: TradeJoinPayload, roomCode?: string) => {
      setTradeError(null);
      send({ type: 'trade:create', participant, roomCode });
    },
    [send],
  );

  const joinTradeRoom = useCallback(
    (participant: TradeJoinPayload, roomCode: string) => {
      setTradeError(null);
      send({ type: 'trade:join', participant, roomCode });
    },
    [send],
  );

  const setTradeOffer = useCallback(
    (roomCode: string, uid: string, offer: TradeOfferPokemon | null, stardust: number) => {
      setTradeError(null);
      send({ type: 'trade:offer', roomCode, uid, offer, stardust });
    },
    [send],
  );

  const toggleTradeConfirm = useCallback(
    (roomCode: string, uid: string, confirmed: boolean) => {
      setTradeError(null);
      send({ type: 'trade:confirm', roomCode, uid, confirmed });
    },
    [send],
  );

  const resetTradeRoom = useCallback(
    (roomCode: string, uid: string, stardust: number) => {
      setTradeError(null);
      send({ type: 'trade:reset', roomCode, uid, stardust });
    },
    [send],
  );

  const leaveTradeRoom = useCallback(() => {
    send({ type: 'trade:leave' });
    setTradeRoom(null);
    setTradeError(null);
  }, [send]);

  return {
    connected,
    raidRoom,
    lastBossAttack,
    pvpRoom,
    pvpError,
    tradeRoom,
    tradeError,
    joinRaid,
    startRaid,
    sendRaidAttack,
    leaveRaid,
    createPvPRoom,
    joinPvPRoom,
    sendPvPAttack,
    sendPvPShield,
    sendPvPSwitch,
    leavePvPRoom,
    createTradeRoom,
    joinTradeRoom,
    setTradeOffer,
    toggleTradeConfirm,
    resetTradeRoom,
    leaveTradeRoom,
  };
}
