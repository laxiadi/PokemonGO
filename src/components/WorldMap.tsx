import React, { useEffect, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from '@vis.gl/react-google-maps';
import { Compass, Crosshair, Navigation, Sparkles, Swords } from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { haversineMeters } from '../utils/gameMath';
import { PokemonPortrait } from './PokemonPortrait';
import type { AppLanguage, GymData, PokeStopData, TeamId, WildSpawn } from '../types/game';

interface WorldMapProps {
  playerLat: number;
  playerLng: number;
  playerTeam: TeamId;
  trainerName: string;
  stops: PokeStopData[];
  gyms: GymData[];
  spawns: WildSpawn[];
  spunStopTimes: Record<string, number>;
  explorerMode: boolean;
  onStepExplorer: (dLat: number, dLng: number) => void;
  onRequestGps: () => void;
  onSelectSpawn: (spawn: WildSpawn) => void;
  onSelectStop: (stop: PokeStopData) => void;
  onSelectGym: (gym: GymData) => void;
  lang: AppLanguage;
}

const TEAM_RING_COLORS: Record<TeamId, string> = {
  valor: '#ef4444',
  mystic: '#3b82f6',
  instinct: '#facc15',
  neutral: '#94a3b8',
};

const MapCameraFollower: React.FC<{ lat: number; lng: number; followSignal: number }> = ({
  lat,
  lng,
  followSignal,
}) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng, followSignal]);
  return null;
};

export const WorldMap: React.FC<WorldMapProps> = ({
  playerLat,
  playerLng,
  playerTeam,
  trainerName,
  stops,
  gyms,
  spawns,
  spunStopTimes,
  explorerMode,
  onStepExplorer,
  onRequestGps,
  onSelectSpawn,
  onSelectStop,
  onSelectGym,
  lang,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [followSignal, setFollowSignal] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const formatCountdown = (targetMs: number) => {
    const diff = Math.max(0, Math.floor((targetMs - now) / 1000));
    const m = Math.floor(diff / 60);
    const s = diff % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden">
      <APIProvider apiKey={apiKey} libraries={['marker']} language={lang === 'he' ? 'he' : 'en'}>
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat: playerLat, lng: playerLng }}
          defaultZoom={17}
          gestureHandling="greedy"
          disableDefaultUI
          clickableIcons={false}
          className="w-full h-full"
        >
          <MapCameraFollower lat={playerLat} lng={playerLng} followSignal={followSignal} />

          {/* Live Player Avatar Marker */}
          <AdvancedMarker position={{ lat: playerLat, lng: playerLng }} zIndex={50} title={trainerName}>
            <div className="relative flex flex-col items-center pointer-events-none select-none">
              <div
                className="w-24 h-24 rounded-full border-2 opacity-30 absolute -top-7"
                style={{
                  borderColor: TEAM_RING_COLORS[playerTeam],
                  backgroundColor: `${TEAM_RING_COLORS[playerTeam]}22`,
                }}
              />
              <div
                className="w-10 h-10 rounded-full border-[3px] border-white shadow-xl flex items-center justify-center relative z-10"
                style={{ backgroundColor: TEAM_RING_COLORS[playerTeam] }}
              >
                <Navigation className="w-5 h-5 text-white fill-white" />
              </div>
              <div className="mt-1 px-2 py-0.5 rounded bg-slate-950/90 text-[10px] font-bold text-white border border-white/15 whitespace-nowrap">
                {trainerName}
              </div>
            </div>
          </AdvancedMarker>

          {/* PokéStop Markers */}
          {stops.map((stop) => {
            const lastSpun = spunStopTimes[stop.id] ?? 0;
            const onCooldown = now - lastSpun < 5 * 60_000;
            const distM = Math.round(haversineMeters(playerLat, playerLng, stop.lat, stop.lng));
            const inRange = distM <= 180;
            return (
              <AdvancedMarker
                key={stop.id}
                position={{ lat: stop.lat, lng: stop.lng }}
                zIndex={20}
                onClick={() => onSelectStop(stop)}
                title={stop.name}
              >
                <button
                  type="button"
                  onClick={() => onSelectStop(stop)}
                  className="group flex flex-col items-center cursor-pointer focus:outline-none"
                >
                  <div
                    className={`w-10 h-10 rounded-xl rotate-45 border-2 shadow-lg flex items-center justify-center transition-transform group-hover:scale-110 ${
                      onCooldown
                        ? 'bg-purple-600/90 border-purple-300'
                        : inRange
                          ? 'bg-sky-500 border-white ring-4 ring-sky-400/40'
                          : 'bg-sky-600/90 border-sky-200'
                    }`}
                  >
                    <div className="-rotate-45 w-3.5 h-3.5 rounded-full bg-white shadow-inner" />
                  </div>
                  <span className="mt-1.5 px-1.5 py-0.5 rounded bg-slate-950/85 text-[10px] font-mono-num text-sky-200 border border-sky-400/30 whitespace-nowrap">
                    {distM}m
                  </span>
                </button>
              </AdvancedMarker>
            );
          })}

          {/* Gym + Raid Egg / Boss Markers */}
          {gyms.map((gym) => {
            const raid = gym.raid;
            const isEgg = raid && raid.eggHatchesAt > now;
            const isActiveRaid = raid && raid.eggHatchesAt <= now && raid.endsAt > now;
            const bossSp = raid ? getSpecies(raid.bossSpeciesId) : null;
            return (
              <AdvancedMarker
                key={gym.id}
                position={{ lat: gym.lat, lng: gym.lng }}
                zIndex={35}
                onClick={() => onSelectGym(gym)}
                title={gym.name}
              >
                <button
                  type="button"
                  onClick={() => onSelectGym(gym)}
                  className="flex flex-col items-center cursor-pointer focus:outline-none transition-transform hover:scale-105"
                >
                  {isActiveRaid && bossSp ? (
                    <div
                      className={`relative p-1 rounded-2xl border-2 shadow-2xl ${
                        raid.isExMewtwo
                          ? 'bg-purple-950/95 border-fuchsia-400 ring-4 ring-purple-500/40'
                          : 'bg-slate-900/95 border-amber-400'
                      }`}
                    >
                      <PokemonPortrait speciesId={bossSp.id} size={44} />
                      <div className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-bold text-white shadow">
                        {raid.isExMewtwo ? 'EX' : `★${raid.tier}`}
                      </div>
                    </div>
                  ) : isEgg && raid ? (
                    <div className="px-2.5 py-1.5 rounded-2xl bg-amber-950/95 border-2 border-amber-400 shadow-xl flex flex-col items-center">
                      <div className="w-6 h-8 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border border-amber-100 shadow-inner" />
                      <span className="mt-1 text-[10px] font-mono-num font-bold text-amber-200">
                        {formatCountdown(raid.eggHatchesAt)}
                      </span>
                    </div>
                  ) : (
                    <div
                      className="w-11 h-11 rounded-2xl border-2 border-white shadow-xl flex items-center justify-center"
                      style={{ backgroundColor: TEAM_RING_COLORS[gym.team] }}
                    >
                      <Swords className="w-5 h-5 text-white" />
                    </div>
                  )}
                  <span className="mt-1 px-2 py-0.5 rounded bg-slate-950/90 text-[10px] font-semibold text-white border border-white/15 whitespace-nowrap max-w-[120px] truncate">
                    {isActiveRaid && bossSp
                      ? `${bossSp.name} ${formatCountdown(raid.endsAt)}`
                      : isEgg
                        ? lang === 'he'
                          ? 'ביצת Raid'
                          : 'Raid Egg'
                        : gym.name}
                  </span>
                </button>
              </AdvancedMarker>
            );
          })}

          {/* Wild Pokémon Spawns */}
          {spawns.map((spawn) => {
            const sp = getSpecies(spawn.speciesId);
            return (
              <AdvancedMarker
                key={spawn.spawnId}
                position={{ lat: spawn.lat, lng: spawn.lng }}
                zIndex={30}
                onClick={() => onSelectSpawn(spawn)}
                title={sp.name}
              >
                <button
                  type="button"
                  onClick={() => onSelectSpawn(spawn)}
                  className="flex flex-col items-center cursor-pointer animate-float-slow focus:outline-none group"
                >
                  <div className="relative p-1 rounded-full bg-slate-950/80 border border-white/25 shadow-xl group-hover:scale-110 transition-transform">
                    <PokemonPortrait speciesId={spawn.speciesId} size={44} isShiny={spawn.isShiny} />
                    {spawn.isShiny && (
                      <Sparkles className="w-3.5 h-3.5 text-amber-300 absolute -top-1 -right-1" />
                    )}
                  </div>
                  <div
                    dir="ltr"
                    className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/90 text-[10px] font-mono-num font-bold text-emerald-300 border border-emerald-400/25 whitespace-nowrap"
                  >
                    {sp.name} · CP {spawn.cp}
                  </div>
                </button>
              </AdvancedMarker>
            );
          })}
        </GoogleMap>
      </APIProvider>

      {/* Compact Right-Side GPS Recenter & Explorer Walk Controls */}
      <div className="absolute left-3 bottom-24 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            onRequestGps();
            setFollowSignal((s) => s + 1);
          }}
          title={lang === 'he' ? 'מרכז על מיקום GPS' : 'Center on GPS'}
          className="w-11 h-11 rounded-2xl bg-slate-900/95 border border-white/15 text-sky-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        >
          <Crosshair className="w-5 h-5" />
        </button>

        {/* Optional Explorer Walk Pad (for indoors or desktop play) */}
        {explorerMode && (
          <div className="p-1.5 rounded-2xl bg-slate-900/95 border border-white/15 shadow-xl grid grid-cols-3 gap-1 w-28">
            <div />
            <button
              type="button"
              onClick={() => onStepExplorer(0.00022, 0)}
              aria-label="Walk North"
              className="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center active:scale-95"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onClick={() => onStepExplorer(0, -0.00025)}
              aria-label="Walk West"
              className="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center active:scale-95"
            >
              ◀
            </button>
            <div className="h-8 rounded-lg bg-slate-950/80 flex items-center justify-center">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <button
              type="button"
              onClick={() => onStepExplorer(0, 0.00025)}
              aria-label="Walk East"
              className="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center active:scale-95"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onClick={() => onStepExplorer(-0.00022, 0)}
              aria-label="Walk South"
              className="h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center active:scale-95"
            >
              ▼
            </button>
            <div />
          </div>
        )}
      </div>
    </div>
  );
};
