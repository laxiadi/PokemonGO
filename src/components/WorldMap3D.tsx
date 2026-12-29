import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Crosshair, Route } from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import {
  buildGymTower3D,
  buildPokeStop3D,
  buildTrainerAvatar3D,
  buildWildPokemonMarker3D,
} from '../three/WorldEntitiesBuilder';
import { haversineMeters } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { buildProceduralFallback } from '../utils/proceduralMap';
import { isStaticHost } from '../utils/staticHost';
import type { AppLanguage, GymData, PokeStopData, TeamId, WildSpawn } from '../types/game';

interface MapFeaturePayload {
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

interface FloatingTag {
  id: string;
  kind: 'gym';
  x: number;
  y: number;
  title: string;
  subtitle?: string;
  accent: 'mewtwo' | 'raid' | 'egg';
}

interface WorldMap3DProps {
  playerLat: number;
  playerLng: number;
  playerTeam: TeamId;
  trainerName: string;
  stops: PokeStopData[];
  gyms: GymData[];
  spawns: WildSpawn[];
  spunStopTimes: Record<string, number>;
  explorerMode: boolean;
  controlsEnabled?: boolean;
  paused?: boolean;
  onStepExplorer: (dLat: number, dLng: number) => void;
  onRequestGps: () => void;
  onSelectSpawn: (spawn: WildSpawn) => void;
  onSelectStop: (stop: PokeStopData) => void;
  onSelectGym: (gym: GymData) => void;
  lang: AppLanguage;
}

// Software WebGL detector (per Three.js skill)
const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function latLngToWorldXZ(lat: number, lng: number, originLat: number, originLng: number): [number, number] {
  const cosLat = Math.cos((originLat * Math.PI) / 180);
  const x = (lng - originLng) * cosLat * 111320;
  const z = -(lat - originLat) * 111320;
  return [x, z];
}

/**
 * Generates an authentic luminous Pokémon GO pastel lemon-mint vector terrain texture
 * with subtle pale park stipple dots (matching classic Pokémon GO cartography).
 */
function createMeadowTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#c2f79d');
  grad.addColorStop(0.5, '#aef294');
  grad.addColorStop(1, '#9eed92');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit pastel lime-cream lawn variations
  for (let i = 0; i < 65; i++) {
    const x = (i * 97 + 29) % 512;
    const y = (i * 163 + 47) % 512;
    const r = 18 + (i % 5) * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 255, 212, 0.34)' : 'rgba(116, 236, 152, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle vector botanical map stipple clusters (clean & flat like classic Pokémon GO parks)
  for (let i = 0; i < 90; i++) {
    const gx = (i * 73 + 19) % 496 + 8;
    const gy = (i * 131 + 37) % 496 + 8;
    const r = 1.8 + (i % 3) * 1.1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 214, 138, 0.34)' : 'rgba(234, 255, 224, 0.42)';
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an iconic vivid cobalt-cerulean Pokémon GO harbor water texture with crisp wave glints.
 */
function createWaterTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#1378d6');
  grad.addColorStop(0.5, '#1d8ce8');
  grad.addColorStop(1, '#1572cc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle crisp diagonal water shimmer streaks
  ctx.strokeStyle = 'rgba(155, 226, 255, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let row = 0; row < 12; row++) {
    const y = row * 22 + 8;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4 + row * 1.15) * 3.0;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.045, 0.045);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Smoothly subdivides a polyline via Catmull-Rom spline so winding park trails flow naturally.
 */
function smoothPolylineXZ(points: [number, number][], subdivisionsPerSeg = 4): [number, number][] {
  if (points.length <= 2) return points;
  const vecs = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);
  const totalSamples = Math.min(96, Math.max(points.length * 2, (points.length - 1) * subdivisionsPerSeg));
  return curve.getPoints(totalSamples).map((v) => [v.x, v.z]);
}

/**
 * Builds crisp dashed rectangular trail markings along a polyline for marked walking trails.
 */
function buildDashedTrailGeometry(
  points: [number, number][],
  dashWidth: number,
  dashLength: number,
  gapLength: number,
  y: number,
): THREE.BufferGeometry | null {
  if (points.length < 2) return null;
  const positions: number[] = [];
  const indices: number[] = [];
  let vCount = 0;
  const halfW = dashWidth / 2;
  const cycle = dashLength + gapLength;
  let distAcc = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.15) continue;

    const ux = dx / segLen;
    const uz = dz / segLen;
    const nx = -uz * halfW;
    const nz = ux * halfW;

    let local = 0;
    while (local < segLen) {
      const phase = (distAcc + local) % cycle;
      if (phase < dashLength) {
        const remDash = Math.min(dashLength - phase, segLen - local);
        if (remDash > 0.2) {
          const sx = x0 + ux * local;
          const sz = z0 + uz * local;
          const ex = x0 + ux * (local + remDash);
          const ez = z0 + uz * (local + remDash);
          positions.push(
            sx + nx, y, sz + nz,
            sx - nx, y, sz - nz,
            ex + nx, y, ez + nz,
            ex - nx, y, ez - nz,
          );
          indices.push(vCount, vCount + 1, vCount + 2, vCount + 1, vCount + 3, vCount + 2);
          vCount += 4;
        }
        local += Math.max(0.2, remDash);
      } else {
        const remGap = cycle - phase;
        local += Math.max(0.2, remGap);
      }
    }
    distAcc += segLen;
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a seamless flat road ribbon with rounded vertex joint caps so every bend and intersection merges cleanly.
 */
function buildRoadRibbonGeometry(points: [number, number][], width: number, y: number): THREE.BufferGeometry | null {
  if (points.length < 2) return null;
  const positions: number[] = [];
  const indices: number[] = [];
  const half = width / 2;
  let vCount = 0;

  // Segment quads
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) continue;

    const nx = (-dz / len) * half;
    const nz = (dx / len) * half;

    positions.push(
      x0 + nx, y, z0 + nz,
      x0 - nx, y, z0 - nz,
      x1 + nx, y, z1 + nz,
      x1 - nx, y, z1 - nz,
    );
    indices.push(vCount, vCount + 1, vCount + 2, vCount + 1, vCount + 3, vCount + 2);
    vCount += 4;
  }

  // Smooth circular joint caps at every vertex (eliminates all corner notches & intersection gaps!)
  const capSegs = 10;
  for (let i = 0; i < points.length; i++) {
    const [cx, cz] = points[i];
    const centerIdx = vCount;
    positions.push(cx, y, cz);
    vCount += 1;
    for (let s = 0; s <= capSegs; s++) {
      const a = (s / capSegs) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * half, y, cz + Math.sin(a) * half);
      vCount += 1;
    }
    for (let s = 0; s < capSegs; s++) {
      indices.push(centerIdx, centerIdx + 1 + s, centerIdx + 2 + s);
    }
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildPolygonShape(poly: [number, number][]): THREE.Shape | null {
  if (poly.length < 3) return null;
  const shape = new THREE.Shape();
  // Note: when rotated by -PI/2 around X, shape (x, y) maps to world (x, 0, -y), so pass (x, -z)!
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();
  return shape;
}

/**
 * Creates a group of stylized low-poly white Pokémon GO horizon clouds.
 */
function createHorizonCloudsGroup(): THREE.Group {
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.86,
    fog: false,
    depthWrite: false,
  });

  const puffGeo = new THREE.SphereGeometry(1, 10, 8);

  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.14;
    const radius = 165 + (i % 4) * 28;
    const y = 58 + (i % 5) * 6.5;
    cloud.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    cloud.userData = {
      angle,
      radius,
      baseY: y,
      speed: 0.008 + (i % 4) * 0.003,
    };

    const puffs = [
      { x: 0, y: 1.5, z: 0, sx: 14, sy: 6.2, sz: 7.5 },
      { x: -11, y: -0.4, z: 1.5, sx: 10.5, sy: 4.8, sz: 6.5 },
      { x: 11.5, y: -0.2, z: -1, sx: 11, sy: 5.0, sz: 6.2 },
      { x: 4.5, y: 3.4, z: 1.2, sx: 8.5, sy: 4.5, sz: 5.8 },
    ];
    for (const p of puffs) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(p.sx, p.sy, p.sz);
      cloud.add(m);
    }
    cloud.lookAt(0, y, 0);
    clouds.add(cloud);
  }
  return clouds;
}

function disposeGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      const meshOrLine = obj as THREE.Mesh | THREE.LineSegments | THREE.Line;
      if ((meshOrLine as THREE.Mesh).isMesh || (meshOrLine as THREE.LineSegments).isLineSegments || (meshOrLine as THREE.Line).isLine) {
        meshOrLine.geometry?.dispose();
        const mat = meshOrLine.material;
        if (Array.isArray(mat)) {
          mat.forEach((mm) => {
            if (!mm.userData?.shared) mm.dispose();
          });
        } else if (mat && !mat.userData?.shared) {
          mat.dispose();
        }
      }
    });
  }
}

export const WorldMap3D: React.FC<WorldMap3DProps> = ({
  playerLat,
  playerLng,
  playerTeam,
  stops,
  gyms,
  spawns,
  spunStopTimes,
  explorerMode,
  controlsEnabled = true,
  paused = false,
  onStepExplorer,
  onRequestGps,
  onSelectSpawn,
  onSelectStop,
  onSelectGym,
  lang,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const compassNeedleRef = useRef<HTMLDivElement | null>(null);
  const resetNorthRef = useRef<() => void>(() => {});
  const resumeLoopRef = useRef<() => void>(() => {});
  const joystickPadRef = useRef<HTMLDivElement | null>(null);
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joystickPointerIdRef = useRef<number | null>(null);
  const [joystickActive, setJoystickActive] = useState(false);
  const [showMarkedRoutes, setShowMarkedRoutes] = useState(true);
  const [mapFeatures, setMapFeatures] = useState<MapFeaturePayload | null>(null);
  const [floatingTags, setFloatingTags] = useState<FloatingTag[]>([]);
  const [hatchEpoch, setHatchEpoch] = useState(0);

  // Keep latest reactive props inside ref for the 60fps Three.js loop
  const stateRef = useRef({
    playerLat,
    playerLng,
    playerTeam,
    stops,
    gyms,
    spawns,
    spunStopTimes,
    mapFeatures,
    showMarkedRoutes,
    controlsEnabled,
    paused,
    onStepExplorer,
    onSelectSpawn,
    onSelectStop,
    onSelectGym,
    lang,
  });
  stateRef.current = {
    playerLat,
    playerLng,
    playerTeam,
    stops,
    gyms,
    spawns,
    spunStopTimes,
    mapFeatures,
    showMarkedRoutes,
    controlsEnabled,
    paused,
    onStepExplorer,
    onSelectSpawn,
    onSelectStop,
    onSelectGym,
    lang,
  };

  // Wake up the 3D render loop immediately when an overlay/modal closes
  useEffect(() => {
    if (!paused) resumeLoopRef.current();
  }, [paused]);

  // World origin anchored when sector changes (>180m from origin)
  const originRef = useRef({ lat: playerLat, lng: playerLng });
  const featuresVersionRef = useRef(0);
  const entitiesVersionRef = useRef(0);
  const teamVersionRef = useRef(0);
  const lastTeamRef = useRef(playerTeam);
  if (lastTeamRef.current !== playerTeam) {
    lastTeamRef.current = playerTeam;
    teamVersionRef.current += 1;
  }

  // Schedule a single lightweight timeout ONLY for the next Raid Egg hatch (zero 1Hz React re-renders!)
  useEffect(() => {
    const nowMs = Date.now();
    let soonestMs = Infinity;
    for (const g of gyms) {
      if (g.raid && g.raid.eggHatchesAt > nowMs) {
        soonestMs = Math.min(soonestMs, g.raid.eggHatchesAt - nowMs + 120);
      }
    }
    if (!Number.isFinite(soonestMs)) return;
    const id = window.setTimeout(() => setHatchEpoch((v) => v + 1), Math.min(soonestMs, 60 * 60_000));
    return () => clearTimeout(id);
  }, [gyms, hatchEpoch]);

  // Fetch real OSM roads, buildings, parks, and water from our server proxy around GPS.
  // On the static GitHub Pages build there is no server.ts, so use local procedural terrain.
  const lastFetchedSectorRef = useRef<string>('');
  useEffect(() => {
    const sectorLat = Math.round(playerLat * 500) / 500;
    const sectorLng = Math.round(playerLng * 500) / 500;
    const sectorKey = `${sectorLat.toFixed(3)},${sectorLng.toFixed(3)}`;
    if (sectorKey === lastFetchedSectorRef.current) return;
    lastFetchedSectorRef.current = sectorKey;

    const applyFeatures = (data: MapFeaturePayload) => {
      originRef.current = { lat: data.originLat, lng: data.originLng };
      setMapFeatures(data);
      featuresVersionRef.current += 1;
      entitiesVersionRef.current += 1;
    };

    if (isStaticHost()) {
      applyFeatures(buildProceduralFallback(sectorLat, sectorLng));
      return;
    }

    let cancelled = false;
    const apiUrl = `${import.meta.env.BASE_URL}api/map-features?lat=${encodeURIComponent(playerLat)}&lng=${encodeURIComponent(playerLng)}`;
    fetch(apiUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: MapFeaturePayload | null) => {
        if (cancelled) return;
        applyFeatures(data ?? buildProceduralFallback(sectorLat, sectorLng));
      })
      .catch(() => {
        if (!cancelled) applyFeatures(buildProceduralFallback(sectorLat, sectorLng));
      });

    return () => {
      cancelled = true;
    };
  }, [playerLat, playerLng]);

  // Trigger 3D entity rebuild when spawns, stops, gyms, cooldowns, or raid hatch state changes
  const hatchKey = gyms
    .map((g) => {
      const r = g.raid;
      if (!r) return `${g.id}:${g.team}:none`;
      const nowMs = Date.now();
      const phase = r.eggHatchesAt > nowMs ? 'egg' : r.endsAt > nowMs ? 'boss' : 'done';
      return `${g.id}:${g.team}:${phase}:${hatchEpoch}`;
    })
    .join('|');

  const stopStateKey = stops
    .map((s) => {
      const cool = Date.now() - (spunStopTimes[s.id] ?? 0) < 5 * 60_000 ? '1' : '0';
      const inRange = haversineMeters(playerLat, playerLng, s.lat, s.lng) <= 180 ? '1' : '0';
      return `${s.id}:${cool}:${inRange}`;
    })
    .join('|');

  const spawnKey = spawns.map((s) => s.spawnId).join('|');

  useEffect(() => {
    entitiesVersionRef.current += 1;
  }, [hatchKey, stopStateKey, spawnKey, showMarkedRoutes]);

  // Main Three.js 3D Pokémon GO Overworld Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth || 390;
    const height = container.clientHeight || window.innerHeight || 844;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x63ddf4);
    scene.fog = new THREE.Fog(0xadf6ee, 165, 360);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 520);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const isCompactMobile = width <= 640;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCompactMobile ? 1.5 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Crisp Bright Pokémon GO Daylight Lighting + Clean Env Reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xecfeff, 0x9ef59b, 1.45);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffef5, 1.38);
    sunLight.position.set(68, 132, 54);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(isCompactMobile ? 512 : 1024, isCompactMobile ? 512 : 1024);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 270;
    sunLight.shadow.camera.left = -100;
    sunLight.shadow.camera.right = 100;
    sunLight.shadow.camera.top = 100;
    sunLight.shadow.camera.bottom = -100;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.48);
    fillLight.position.set(-60, 52, -65);
    scene.add(fillLight);

    // Horizon Sky Gradient Dome (Crisp Pokémon GO Cerulean -> Luminous Cyan-Mint Horizon)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const sCtx = skyCanvas.getContext('2d')!;
    const sGrad = sCtx.createLinearGradient(0, 0, 0, 256);
    sGrad.addColorStop(0.0, '#1ca0ea');
    sGrad.addColorStop(0.28, '#4bd0f5');
    sGrad.addColorStop(0.47, '#89eef8');
    sGrad.addColorStop(0.56, '#c4fbf2');
    sGrad.addColorStop(0.68, '#b5f396');
    sGrad.addColorStop(1.0, '#9eed92');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(410, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    scene.add(skyDome);

    // Drifting Stylized White Pokémon GO Clouds along the Horizon Sky
    const cloudsGroup = createHorizonCloudsGroup();
    scene.add(cloudsGroup);

    // Vibrant Pastel Lemon-Mint Meadow Ground Plane
    const meadowTex = createMeadowTexture(maxAniso);
    const waterTex = createWaterTexture(maxAniso);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(390, 56),
      new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.92, metalness: 0.0 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Layered World Groups
    const terrainGroup = new THREE.Group();
    const routeTrailsGroup = new THREE.Group();
    const entitiesGroup = new THREE.Group();
    const trainerGroup = new THREE.Group();
    scene.add(terrainGroup, routeTrailsGroup, entitiesGroup, trainerGroup);

    // Trainer Avatar + Iconic Pokémon GO Violet-Blue Action Circle & Pulsing Radar Wave
    let trainerMesh = buildTrainerAvatar3D(stateRef.current.playerTeam);
    trainerGroup.add(trainerMesh);
    let trainerLimbs = {
      legL: trainerMesh.getObjectByName('leg_left'),
      legR: trainerMesh.getObjectByName('leg_right'),
      armL: trainerMesh.getObjectByName('arm_left'),
      armR: trainerMesh.getObjectByName('arm_right'),
    };

    const ACTION_RADIUS = 30;

    // Soft translucent inner action zone disc
    const rangeDisc = new THREE.Mesh(
      new THREE.CircleGeometry(ACTION_RADIUS, 64),
      new THREE.MeshBasicMaterial({
        color: 0xc7d2fe,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }),
    );
    rangeDisc.rotation.x = -Math.PI / 2;
    rangeDisc.position.y = 0.28;
    trainerGroup.add(rangeDisc);

    // Crisp outer indigo-violet & white action ring boundary (matching the trainer ring in the screenshot!)
    const rangeBorder = new THREE.Mesh(
      new THREE.RingGeometry(ACTION_RADIUS - 0.85, ACTION_RADIUS + 0.18, 72),
      new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rangeBorder.rotation.x = -Math.PI / 2;
    rangeBorder.position.y = 0.3;
    trainerGroup.add(rangeBorder);

    // Iconic Pokémon GO Pulsing Violet-Cyan Primary Radar Wave
    const radarPulse = new THREE.Mesh(
      new THREE.RingGeometry(0.91, 1.0, 56),
      new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.76,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    radarPulse.rotation.x = -Math.PI / 2;
    radarPulse.position.y = 0.32;
    trainerGroup.add(radarPulse);

    // Soft sky-cyan secondary echo wave trailing behind
    const radarEcho = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.0, 56),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    radarEcho.rotation.x = -Math.PI / 2;
    radarEcho.position.y = 0.31;
    trainerGroup.add(radarEcho);

    // Track current smoothly interpolated player position in world meters
    const initXZ = latLngToWorldXZ(
      stateRef.current.playerLat,
      stateRef.current.playerLng,
      originRef.current.lat,
      originRef.current.lng,
    );
    const playerPos = new THREE.Vector3(initXZ[0], 0, initXZ[1]);
    let trackedOriginLat = originRef.current.lat;
    let trackedOriginLng = originRef.current.lng;
    let playerHeading = 0;
    let walkActivity = 0;

    // Keyboard WASD / Arrow movement state (uses physical e.code so Hebrew & English layouts both work)
    const heldCodes = new Set<string>();
    let accumKeyDx = 0;
    let accumKeyDz = 0;
    let lastKeyFlushMs = 0;
    let keyReleaseGraceUntil = 0;

    const flushKeyMovementToGps = (nowMs: number) => {
      if (Math.abs(accumKeyDx) < 0.001 && Math.abs(accumKeyDz) < 0.001) return;
      const curLat = stateRef.current.playerLat;
      const cosLat = Math.max(0.2, Math.cos((curLat * Math.PI) / 180));
      const dLat = -accumKeyDz / 111320;
      const dLng = accumKeyDx / (111320 * cosLat);
      accumKeyDx = 0;
      accumKeyDz = 0;
      lastKeyFlushMs = nowMs;
      keyReleaseGraceUntil = nowMs + 160;
      stateRef.current.onStepExplorer(dLat, dLng);
    };

    const isMoveCode = (code: string) =>
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight';

    const onKeyDown = (e: KeyboardEvent) => {
      if (!stateRef.current.controlsEnabled) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!isMoveCode(e.code)) return;
      if (e.code.startsWith('Arrow')) e.preventDefault();
      if (!heldCodes.has(e.code)) {
        heldCodes.add(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!heldCodes.has(e.code)) return;
      heldCodes.delete(e.code);
      const stillMoving =
        heldCodes.has('KeyW') ||
        heldCodes.has('KeyA') ||
        heldCodes.has('KeyS') ||
        heldCodes.has('KeyD') ||
        heldCodes.has('ArrowUp') ||
        heldCodes.has('ArrowDown') ||
        heldCodes.has('ArrowLeft') ||
        heldCodes.has('ArrowRight');
      if (!stillMoving) {
        flushKeyMovementToGps(performance.now());
      }
    };

    const onWindowBlur = () => {
      if (heldCodes.size > 0) {
        heldCodes.clear();
        flushKeyMovementToGps(performance.now());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    // Rebuild 1-to-1 Classic Pokémon GO Vector 3D Terrain:
    // Bright spring-mint parks, ice-mint athletic plazas, cobalt harbor, yellow-bordered teal roads,
    // marked curving park footpaths with dashed center trails, roundabouts, and crisp low-relief mint buildings!
    let builtFeaturesVer = -1;
    const rebuildTerrain = () => {
      disposeGroup(terrainGroup);
      const data = stateRef.current.mapFeatures;
      builtFeaturesVer = featuresVersionRef.current;
      if (!data) return;

      // 1. Layered Sunlit Parks & Pale Ice-Mint Athletic Field Quads
      const parkMat = new THREE.MeshBasicMaterial({ color: 0x7df2a4 });
      const fieldMat = new THREE.MeshBasicMaterial({ color: 0xdffce0 });
      const parkEdgeMat = new THREE.LineBasicMaterial({ color: 0xd0ffdc, transparent: true, opacity: 0.85 });
      for (const park of data.parks) {
        const shape = buildPolygonShape(park.polygon);
        if (!shape) continue;
        const shapeGeo = new THREE.ShapeGeometry(shape);
        const mesh = new THREE.Mesh(shapeGeo, park.kind === 'field' ? fieldMat : parkMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.024;
        terrainGroup.add(mesh);

        const edgeLines = new THREE.LineSegments(new THREE.EdgesGeometry(shapeGeo, 20), parkEdgeMat);
        edgeLines.rotation.x = -Math.PI / 2;
        edgeLines.position.y = 0.032;
        terrainGroup.add(edgeLines);
      }

      // 1B. Pale White-Mint Stadium Ovals / Baseball Park Plazas (classic screenshot landmark detail!)
      if (data.plazas && data.plazas.length > 0) {
        const plazaFillMat = new THREE.MeshBasicMaterial({ color: 0xebfff2 });
        const plazaRingMat = new THREE.MeshBasicMaterial({ color: 0x9cf2d2, side: THREE.DoubleSide });
        for (const pl of data.plazas) {
          const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 28), plazaFillMat);
          disc.rotation.x = -Math.PI / 2;
          disc.rotation.z = pl.rot ?? 0;
          disc.scale.set(pl.rx, pl.rz, 1);
          disc.position.set(pl.x, 0.036, pl.z);
          terrainGroup.add(disc);

          const rim = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 28), plazaRingMat);
          rim.rotation.x = -Math.PI / 2;
          rim.rotation.z = pl.rot ?? 0;
          rim.scale.set(pl.rx, pl.rz, 1);
          rim.position.set(pl.x, 0.04, pl.z);
          terrainGroup.add(rim);
        }
      }

      // 2. Sparkling Cobalt-Blue Harbor & Waterways with Crisp Pale-Cyan Shoreline Rim
      const waterMat = new THREE.MeshBasicMaterial({
        map: waterTex,
        color: 0xffffff,
      });
      const shoreLineMat = new THREE.LineBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.96 });
      for (const water of data.waters) {
        const shape = buildPolygonShape(water.polygon);
        if (!shape) continue;
        const shapeGeo = new THREE.ShapeGeometry(shape);
        const mesh = new THREE.Mesh(shapeGeo, waterMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.046;
        terrainGroup.add(mesh);

        const shore = new THREE.LineSegments(new THREE.EdgesGeometry(shapeGeo, 15), shoreLineMat);
        shore.rotation.x = -Math.PI / 2;
        shore.position.y = 0.056;
        terrainGroup.add(shore);
      }

      // 3. Marked Curving Park Footpaths & Walking Trails ("שבילים מסומנים"):
      // Bright lemon-yellow outer trim + crisp teal-green trail surface + clear white-gold dashed trail markers!
      const trailYellowBorderMat = new THREE.MeshBasicMaterial({ color: 0xf4ff6b });
      const trailFillMat = new THREE.MeshBasicMaterial({ color: 0x4aa896 });
      const trailDashMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
      const trailNodeOuterMat = new THREE.MeshBasicMaterial({ color: 0xf4ff6b });
      const trailNodeInnerMat = new THREE.MeshBasicMaterial({ color: 0xecfeff });

      for (const p of data.paths) {
        const smoothPts = smoothPolylineXZ(p.points, 4);
        const borderGeo = buildRoadRibbonGeometry(smoothPts, 3.35, 0.064);
        if (borderGeo) terrainGroup.add(new THREE.Mesh(borderGeo, trailYellowBorderMat));

        const fillGeo = buildRoadRibbonGeometry(smoothPts, 2.05, 0.072);
        if (fillGeo) terrainGroup.add(new THREE.Mesh(fillGeo, trailFillMat));

        // Crisp center dashed trail markings so every footpath is clearly marked!
        const dashGeo = buildDashedTrailGeometry(smoothPts, 0.42, 2.6, 2.2, 0.08);
        if (dashGeo) terrainGroup.add(new THREE.Mesh(dashGeo, trailDashMat));

        // Subtle circular trailhead waypoint rings at footpath start & end
        for (const endIdx of [0, smoothPts.length - 1]) {
          const [ex, ez] = smoothPts[endIdx];
          const outerDot = new THREE.Mesh(new THREE.CircleGeometry(1.75, 16), trailNodeOuterMat);
          outerDot.rotation.x = -Math.PI / 2;
          outerDot.position.set(ex, 0.076, ez);
          terrainGroup.add(outerDot);

          const innerDot = new THREE.Mesh(new THREE.CircleGeometry(0.95, 14), trailNodeInnerMat);
          innerDot.rotation.x = -Math.PI / 2;
          innerDot.position.set(ex, 0.082, ez);
          terrainGroup.add(innerDot);
        }
      }

      // 4. Iconic 1-to-1 Pokémon GO Roads: Luminous Teal-Green Roads + Electric Lemon-Yellow Outer Outlines!
      const yellowEdgeMat = new THREE.MeshBasicMaterial({ color: 0xeeff62 });
      const roadTealMat = new THREE.MeshBasicMaterial({ color: 0x3f9a8a });
      const centerLineMat = new THREE.MeshBasicMaterial({ color: 0xf6ff8e });

      for (const road of data.roads) {
        const smoothRoad = road.points.length >= 4 ? smoothPolylineXZ(road.points, 3) : road.points;
        // Signature bright lemon-yellow road curb borders (matching screenshot 1-to-1!)
        const borderGeo = buildRoadRibbonGeometry(smoothRoad, road.width + 2.25, 0.088);
        if (borderGeo) terrainGroup.add(new THREE.Mesh(borderGeo, yellowEdgeMat));

        // Classic teal-green Pokémon GO road interior
        const asphaltGeo = buildRoadRibbonGeometry(smoothRoad, road.width, 0.102);
        if (asphaltGeo) {
          terrainGroup.add(new THREE.Mesh(asphaltGeo, roadTealMat));
        }

        // Crisp luminous yellow lane divider on major avenues & curved boulevards
        if (road.isMajor) {
          const lineGeo = buildRoadRibbonGeometry(smoothRoad, 0.52, 0.114);
          if (lineGeo) terrainGroup.add(new THREE.Mesh(lineGeo, centerLineMat));
        }
      }

      // 4B. Crisp Roundabout Intersections (teal loop + bright yellow inner/outer borders + mint center!)
      if (data.roundabouts && data.roundabouts.length > 0) {
        const islandMat = new THREE.MeshBasicMaterial({ color: 0xdffce0 });
        for (const rb of data.roundabouts) {
          const outerYellow = new THREE.Mesh(new THREE.CircleGeometry(rb.radius + 1.25, 28), yellowEdgeMat);
          outerYellow.rotation.x = -Math.PI / 2;
          outerYellow.position.set(rb.x, 0.094, rb.z);
          terrainGroup.add(outerYellow);

          const roadRing = new THREE.Mesh(new THREE.CircleGeometry(rb.radius, 28), roadTealMat);
          roadRing.rotation.x = -Math.PI / 2;
          roadRing.position.set(rb.x, 0.108, rb.z);
          terrainGroup.add(roadRing);

          const innerYellow = new THREE.Mesh(new THREE.CircleGeometry(rb.radius * 0.52, 24), yellowEdgeMat);
          innerYellow.rotation.x = -Math.PI / 2;
          innerYellow.position.set(rb.x, 0.116, rb.z);
          terrainGroup.add(innerYellow);

          const centerIsland = new THREE.Mesh(new THREE.CircleGeometry(rb.radius * 0.36, 22), islandMat);
          centerIsland.rotation.x = -Math.PI / 2;
          centerIsland.position.set(rb.x, 0.122, rb.z);
          terrainGroup.add(centerIsland);
        }
      }

      // 5. Crisp Pastel Mint-Aqua Architectural Building Footprints (clean low-relief slabs like classic Pokémon GO!)
      const bldgRoofMat = new THREE.MeshStandardMaterial({
        color: 0x99f5e4,
        emissive: 0x5eead4,
        emissiveIntensity: 0.16,
        roughness: 0.35,
        metalness: 0.02,
      });
      const bldgWallMat = new THREE.MeshStandardMaterial({
        color: 0x59d8c6,
        roughness: 0.45,
        metalness: 0.02,
        transparent: true,
        opacity: 0.94,
      });
      const bldgEdgeMat = new THREE.LineBasicMaterial({
        color: 0xf0fffd,
        transparent: true,
        opacity: 0.92,
      });

      for (const b of data.buildings) {
        const shape = buildPolygonShape(b.polygon);
        if (!shape) continue;
        try {
          const slabHeight = Math.max(0.85, Math.min(2.6, b.height * 0.36));
          const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
            depth: slabHeight,
            bevelEnabled: false,
          });
          extrudeGeo.rotateX(-Math.PI / 2);
          const mesh = new THREE.Mesh(extrudeGeo, [bldgRoofMat, bldgWallMat]);
          mesh.position.y = 0.05;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          terrainGroup.add(mesh);

          // Crisp luminous white-aqua architectural edge outline
          const edgeGeo = new THREE.EdgesGeometry(extrudeGeo, 25);
          const outline = new THREE.LineSegments(edgeGeo, bldgEdgeMat);
          outline.position.y = 0.056;
          terrainGroup.add(outline);
        } catch {
          // Skip degenerate OSM footprints safely
        }
      }
    };

    // Rebuild 3D Interactive Landmarks (PokéStops, Gym/Raid Towers, Wild Pokémon)
    let builtEntitiesVer = -1;
    let builtTeamVer = teamVersionRef.current;
    const entityTrackers: Array<{
      id: string;
      kind: 'gym';
      obj: THREE.Object3D;
      yOffset: number;
      title: string;
      subtitle?: string;
      accent: FloatingTag['accent'];
    }> = [];

    // Cached references for zero-traversal 60 FPS animations!
    const animatedStops: Array<{ head?: THREE.Object3D; outerBeacon?: THREE.Mesh; idx: number }> = [];
    const animatedGyms: Array<{ pinnacle?: THREE.Object3D; aura?: THREE.Object3D; beam?: THREE.Mesh; idx: number }> = [];
    const animatedSpawns: Array<{
      model?: THREE.Object3D;
      sparkles?: THREE.Object3D;
      ripple?: THREE.Mesh;
      rippleOuter?: THREE.Mesh;
      idx: number;
    }> = [];

    const animatedRouteDots: Array<{ mesh: THREE.Mesh; phase: number }> = [];

    const rebuildEntities = () => {
      disposeGroup(entitiesGroup);
      disposeGroup(routeTrailsGroup);
      entityTrackers.length = 0;
      animatedStops.length = 0;
      animatedGyms.length = 0;
      animatedSpawns.length = 0;
      animatedRouteDots.length = 0;

      const s = stateRef.current;
      const nowMs = Date.now();
      const { lat: oLat, lng: oLng } = originRef.current;

      // Marked Pokémon GO Walking Route Trails connecting PokéStops & Gyms!
      if (s.showMarkedRoutes) {
        const landmarkNodes: Array<{ x: number; z: number; kind: 'stop' | 'gym' }> = [];
        for (const st of s.stops) {
          const [x, z] = latLngToWorldXZ(st.lat, st.lng, oLat, oLng);
          if (Math.hypot(x - playerPos.x, z - playerPos.z) <= 230) {
            landmarkNodes.push({ x, z, kind: 'stop' });
          }
        }
        for (const gm of s.gyms) {
          const [x, z] = latLngToWorldXZ(gm.lat, gm.lng, oLat, oLng);
          if (Math.hypot(x - playerPos.x, z - playerPos.z) <= 230) {
            landmarkNodes.push({ x, z, kind: 'gym' });
          }
        }

        // Build a nearest-neighbor scenic walking loop starting near the Trainer through up to 7 landmarks
        if (landmarkNodes.length >= 2) {
          const remaining = [...landmarkNodes];
          const routePts: [number, number][] = [];
          let curX = playerPos.x;
          let curZ = playerPos.z;
          while (remaining.length > 0 && routePts.length < 7) {
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let i = 0; i < remaining.length; i++) {
              const d = Math.hypot(remaining[i].x - curX, remaining[i].z - curZ);
              if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
              }
            }
            const next = remaining.splice(bestIdx, 1)[0];
            routePts.push([next.x, next.z]);
            curX = next.x;
            curZ = next.z;
          }

          if (routePts.length >= 2) {
            const smoothRoute = smoothPolylineXZ(routePts, 6);

            // Soft glowing cyan-white trail halo ribbon
            const routeHaloGeo = buildRoadRibbonGeometry(smoothRoute, 2.8, 0.2);
            if (routeHaloGeo) {
              routeTrailsGroup.add(
                new THREE.Mesh(
                  routeHaloGeo,
                  new THREE.MeshBasicMaterial({
                    color: 0x38bdf8,
                    transparent: true,
                    opacity: 0.34,
                    depthWrite: false,
                  }),
                ),
              );
            }

            // Crisp bright blue-cyan & white dashed marked Route Trail strip (classic Pokémon GO Route line!)
            const routeDashGeo = buildDashedTrailGeometry(smoothRoute, 1.05, 3.2, 2.1, 0.22);
            if (routeDashGeo) {
              routeTrailsGroup.add(
                new THREE.Mesh(
                  routeDashGeo,
                  new THREE.MeshBasicMaterial({
                    color: 0x0284c7,
                    transparent: true,
                    opacity: 0.88,
                    depthWrite: false,
                  }),
                ),
              );
            }

            const routeCoreDashGeo = buildDashedTrailGeometry(smoothRoute, 0.42, 3.0, 2.3, 0.24);
            if (routeCoreDashGeo) {
              routeTrailsGroup.add(
                new THREE.Mesh(
                  routeCoreDashGeo,
                  new THREE.MeshBasicMaterial({
                    color: 0xe0f2fe,
                    transparent: true,
                    opacity: 0.96,
                    depthWrite: false,
                  }),
                ),
              );
            }

            // Animated glowing breadcrumb beads spaced evenly along the marked walking trail
            const dotGeo = new THREE.CircleGeometry(0.62, 12);
            const step = Math.max(1, Math.floor(smoothRoute.length / 18));
            for (let i = 0; i < smoothRoute.length; i += step) {
              const [dx, dz] = smoothRoute[i];
              const dot = new THREE.Mesh(
                dotGeo,
                new THREE.MeshBasicMaterial({
                  color: 0xfef08a,
                  transparent: true,
                  opacity: 0.92,
                  depthWrite: false,
                }),
              );
              dot.rotation.x = -Math.PI / 2;
              dot.position.set(dx, 0.26, dz);
              routeTrailsGroup.add(dot);
              animatedRouteDots.push({ mesh: dot, phase: i * 0.45 });
            }
          }
        }
      }

      // 3D Pokémon GO PokéStops
      let entIdx = 0;
      for (const stop of s.stops) {
        const [x, z] = latLngToWorldXZ(stop.lat, stop.lng, oLat, oLng);
        const onCooldown = nowMs - (s.spunStopTimes[stop.id] ?? 0) < 5 * 60_000;
        const inRange = haversineMeters(s.playerLat, s.playerLng, stop.lat, stop.lng) <= 180;
        const mesh = buildPokeStop3D(stop.id, inRange, onCooldown);
        mesh.position.set(x, 0, z);
        entitiesGroup.add(mesh);
        animatedStops.push({
          head: mesh.getObjectByName('pokestop_head'),
          outerBeacon: mesh.getObjectByName('pokestop_beacon_outer') as THREE.Mesh | undefined,
          idx: entIdx++,
        });
      }

      // Tall 3D Gym & Raid Towers (ONLY show crisp countdown badge when an Active Raid or Egg is present — authentic Pokémon GO cleanliness!)
      for (const gym of s.gyms) {
        const [x, z] = latLngToWorldXZ(gym.lat, gym.lng, oLat, oLng);
        const mesh = buildGymTower3D(gym, nowMs);
        mesh.position.set(x, 0, z);
        entitiesGroup.add(mesh);
        animatedGyms.push({
          pinnacle: mesh.getObjectByName('gym_pinnacle'),
          aura: mesh.getObjectByName('raid_aura_ring'),
          beam: mesh.getObjectByName('gym_beam') as THREE.Mesh | undefined,
          idx: entIdx++,
        });

        const raid = gym.raid;
        const isEgg = Boolean(raid && raid.eggHatchesAt > nowMs);
        const isActiveRaid = Boolean(raid && raid.eggHatchesAt <= nowMs && raid.endsAt > nowMs);
        const bossSp = raid ? getSpecies(raid.bossSpeciesId) : null;

        if (isActiveRaid && raid && bossSp) {
          const sec = Math.max(0, Math.floor((raid.endsAt - nowMs) / 1000));
          const isArmored = raid.bossSpeciesId === 1500;
          entityTrackers.push({
            id: gym.id,
            kind: 'gym',
            obj: mesh,
            yOffset: 21.8,
            title: isArmored
              ? s.lang === 'he' ? '★5 מיוטו משוריין' : '★5 Armored Mewtwo'
              : `${raid.isExMewtwo ? 'EX ' : ''}${bossSp.name}`,
            subtitle: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`,
            accent: isArmored || raid.isExMewtwo ? 'mewtwo' : 'raid',
          });
        } else if (isEgg && raid) {
          const sec = Math.max(0, Math.floor((raid.eggHatchesAt - nowMs) / 1000));
          entityTrackers.push({
            id: gym.id,
            kind: 'gym',
            obj: mesh,
            yOffset: 21.4,
            title: s.lang === 'he' ? `★${raid.tier} ביצת Raid` : `★${raid.tier} Raid Egg`,
            subtitle: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`,
            accent: 'egg',
          });
        }
      }

      // Wild 3D Pokémon Spawns standing cleanly on the meadow with dual white/gold Pokémon GO rings (no cluttered text pills!)
      for (const spawn of s.spawns) {
        const [x, z] = latLngToWorldXZ(spawn.lat, spawn.lng, oLat, oLng);
        const mesh = buildWildPokemonMarker3D(spawn);
        mesh.position.set(x, 0, z);
        mesh.rotation.y = Math.atan2(playerPos.x - x, playerPos.z - z);
        entitiesGroup.add(mesh);
        const model = mesh.getObjectByName('wild_model');
        animatedSpawns.push({
          model,
          sparkles: model?.getObjectByName('animated_shiny_sparkles'),
          ripple: mesh.getObjectByName('spawn_ripple') as THREE.Mesh | undefined,
          rippleOuter: mesh.getObjectByName('spawn_ripple_outer') as THREE.Mesh | undefined,
          idx: entIdx++,
        });
      }

      builtEntitiesVer = entitiesVersionRef.current;
    };

    // Camera Orbit, Zoom, Pinch-to-Zoom & Tap Raycasting (sweeping cartographic Pokémon GO overview!)
    let cameraYaw = 0.28;
    let targetYaw = 0.28;
    let cameraDist = 56;
    let targetDist = 56;
    let dragging = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastPointerX = 0;
    let totalDragPx = 0;
    let lastPinchDist = 0;

    resetNorthRef.current = () => {
      // Smoothly snap back to true North (closest multiple of 2*PI)
      const turns = Math.round(targetYaw / (Math.PI * 2));
      targetYaw = turns * Math.PI * 2;
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const findClickableAncestor = (obj: THREE.Object3D | null): { kind: string; id: string } | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur.userData && typeof cur.userData.kind === 'string' && typeof cur.userData.id === 'string') {
          return { kind: cur.userData.kind, id: cur.userData.id };
        }
        cur = cur.parent;
      }
      return null;
    };

    const tryPickAt = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(entitiesGroup.children, true);
      for (const hit of hits) {
        const picked = findClickableAncestor(hit.object);
        if (!picked) continue;
        const s = stateRef.current;
        if (picked.kind === 'spawn') {
          const spw = s.spawns.find((x) => x.spawnId === picked.id);
          if (spw) {
            haptics.tap();
            s.onSelectSpawn(spw);
            return true;
          }
        } else if (picked.kind === 'stop') {
          const st = s.stops.find((x) => x.id === picked.id);
          if (st) {
            haptics.tap();
            s.onSelectStop(st);
            return true;
          }
        } else if (picked.kind === 'gym') {
          const gm = s.gyms.find((x) => x.id === picked.id);
          if (gm) {
            haptics.tap();
            s.onSelectGym(gm);
            return true;
          }
        }
      }
      return false;
    };

    const handleTapAt = (clientX: number, clientY: number) => {
      // Exact tap first, then gentle finger-radius fallback ring for mobile thumbs
      if (tryPickAt(clientX, clientY)) return;
      const offsets: [number, number][] = [
        [0, -14],
        [14, 0],
        [-14, 0],
        [0, 14],
      ];
      for (const [ox, oy] of offsets) {
        if (tryPickAt(clientX + ox, clientY + oy)) return;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (lastPinchDist > 0) return;
      dragging = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastPointerX = e.clientX;
      totalDragPx = 0;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || lastPinchDist > 0) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      totalDragPx = Math.max(totalDragPx, Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY));
      targetYaw -= dx * 0.0085;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (dragging && totalDragPx < 10 && lastPinchDist === 0) {
        handleTapAt(e.clientX, e.clientY);
      }
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetDist = THREE.MathUtils.clamp(targetDist + e.deltaY * 0.04, 26, 96);
    };

    // Two-finger pinch-to-zoom on touch screens (like real Pokémon GO!)
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        dragging = false;
        lastPinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && lastPinchDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
        const delta = lastPinchDist - dist;
        lastPinchDist = dist;
        targetDist = THREE.MathUtils.clamp(targetDist + delta * 0.14, 26, 96);
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        lastPinchDist = 0;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });
    renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: true });

    // Animation Loop (auto-pauses cleanly whenever a full-screen overlay/catch/battle is open or tab is hidden!)
    let frameId = 0;
    let disposed = false;
    let loopRunning = false;
    let lastTagPush = 0;
    let lastTagSignature = '';
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl?.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync && gl) {
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tick = () => {
      if (disposed) return;
      const s = stateRef.current;
      // Pause background WebGL rendering completely while covered by full-screen modal or hidden tab!
      if (s.paused || (typeof document !== 'undefined' && document.hidden)) {
        loopRunning = false;
        return;
      }
      loopRunning = true;
      const dt = Math.min(0.08, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      if (builtFeaturesVer !== featuresVersionRef.current) rebuildTerrain();
      if (builtEntitiesVer !== entitiesVersionRef.current) rebuildEntities();
      if (builtTeamVer !== teamVersionRef.current) {
        builtTeamVer = teamVersionRef.current;
        trainerGroup.remove(trainerMesh);
        trainerMesh = buildTrainerAvatar3D(s.playerTeam);
        trainerGroup.add(trainerMesh);
        trainerLimbs = {
          legL: trainerMesh.getObjectByName('leg_left'),
          legR: trainerMesh.getObjectByName('leg_right'),
          armL: trainerMesh.getObjectByName('arm_left'),
          armR: trainerMesh.getObjectByName('arm_right'),
        };
      }

      // Keep water shimmering smoothly across lakes & rivers
      waterTex.offset.x += dt * 0.032;
      waterTex.offset.y += dt * 0.018;

      // If map sector origin shifted (e.g. walked >250m), keep playerPos aligned in the new local frame
      if (
        originRef.current.lat !== trackedOriginLat ||
        originRef.current.lng !== trackedOriginLng
      ) {
        const [oldOriginInNewX, oldOriginInNewZ] = latLngToWorldXZ(
          trackedOriginLat,
          trackedOriginLng,
          originRef.current.lat,
          originRef.current.lng,
        );
        playerPos.x += oldOriginInNewX;
        playerPos.z += oldOriginInNewZ;
        trackedOriginLat = originRef.current.lat;
        trackedOriginLng = originRef.current.lng;
      }

      // Clear any held keys/joystick if a modal / catch scene / battle opened
      if (!s.controlsEnabled) {
        if (heldCodes.size > 0) {
          heldCodes.clear();
          flushKeyMovementToGps(performance.now());
        }
        if (joystickVecRef.current.x !== 0 || joystickVecRef.current.y !== 0) {
          joystickVecRef.current = { x: 0, y: 0 };
          joystickPointerIdRef.current = null;
          if (joystickKnobRef.current) {
            joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
          }
          flushKeyMovementToGps(performance.now());
        }
      }

      // Combined Camera-Relative WASD/Arrow + Mobile Virtual Touch Joystick Walking
      const keyFwd =
        (heldCodes.has('KeyW') || heldCodes.has('ArrowUp') ? 1 : 0) -
        (heldCodes.has('KeyS') || heldCodes.has('ArrowDown') ? 1 : 0);
      const keyRight =
        (heldCodes.has('KeyD') || heldCodes.has('ArrowRight') ? 1 : 0) -
        (heldCodes.has('KeyA') || heldCodes.has('ArrowLeft') ? 1 : 0);
      const joy = joystickVecRef.current;
      const fwdInput = THREE.MathUtils.clamp(keyFwd + joy.y, -1, 1);
      const rightInput = THREE.MathUtils.clamp(keyRight + joy.x, -1, 1);
      const inputMag = Math.min(1, Math.hypot(fwdInput, rightInput));
      const isManualWalking = s.controlsEnabled && inputMag > 0.08;
      const nowPerfMove = performance.now();

      if (isManualWalking) {
        const inputLen = Math.hypot(fwdInput, rightInput) || 1;
        const normFwd = fwdInput / inputLen;
        const normRight = rightInput / inputLen;

        const sinY = Math.sin(cameraYaw);
        const cosY = Math.cos(cameraYaw);
        const dirX = -sinY * normFwd + cosY * normRight;
        const dirZ = -cosY * normFwd - sinY * normRight;

        const isSprinting = heldCodes.has('ShiftLeft') || heldCodes.has('ShiftRight');
        const walkSpeedMps = (isSprinting ? 40 : 25) * inputMag;
        const stepX = dirX * walkSpeedMps * dt;
        const stepZ = dirZ * walkSpeedMps * dt;

        playerPos.x += stepX;
        playerPos.z += stepZ;
        accumKeyDx += stepX;
        accumKeyDz += stepZ;

        const desiredHeading = Math.atan2(dirX, dirZ);
        let diff = desiredHeading - playerHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerHeading += diff * Math.min(1, dt * 15);
        walkActivity = Math.min(1, walkActivity + dt * 8);

        if (nowPerfMove - lastKeyFlushMs >= 90) {
          flushKeyMovementToGps(nowPerfMove);
        }
      } else {
        if (Math.abs(accumKeyDx) > 0.001 || Math.abs(accumKeyDz) > 0.001) {
          flushKeyMovementToGps(nowPerfMove);
        }

        const [targetX, targetZ] = latLngToWorldXZ(
          s.playerLat,
          s.playerLng,
          originRef.current.lat,
          originRef.current.lng,
        );
        const dx = targetX - playerPos.x;
        const dz = targetZ - playerPos.z;
        const moveDist = Math.hypot(dx, dz);

        if (moveDist > 60) {
          playerPos.set(targetX, 0, targetZ);
        } else if (nowPerfMove >= keyReleaseGraceUntil && moveDist > 0.08) {
          playerPos.x = THREE.MathUtils.damp(playerPos.x, targetX, 8.5, dt);
          playerPos.z = THREE.MathUtils.damp(playerPos.z, targetZ, 8.5, dt);
          const desiredHeading = Math.atan2(dx, dz);
          let diff = desiredHeading - playerHeading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerHeading += diff * Math.min(1, dt * 13);
          walkActivity = Math.min(1, walkActivity + dt * 6);
        } else {
          walkActivity = Math.max(0, walkActivity - dt * 6);
        }
      }

      trainerGroup.position.copy(playerPos);
      trainerMesh.rotation.y = playerHeading;
      skyDome.position.set(playerPos.x, 0, playerPos.z);
      cloudsGroup.position.set(playerPos.x, 0, playerPos.z);
      ground.position.set(playerPos.x, 0, playerPos.z);
      sunLight.position.set(playerPos.x + 68, 125, playerPos.z + 58);
      sunLight.target.position.copy(playerPos);
      sunLight.target.updateMatrixWorld();

      // Drift horizon clouds slowly around the sky dome
      cloudsGroup.children.forEach((cloud) => {
        const ud = cloud.userData as { angle: number; radius: number; baseY: number; speed: number };
        const a = ud.angle + elapsed * ud.speed;
        cloud.position.set(Math.cos(a) * ud.radius, ud.baseY, Math.sin(a) * ud.radius);
        cloud.lookAt(0, ud.baseY, 0);
      });

      // Trainer walking stride + idle breathing (cached limb refs — zero scene traversal!)
      const stride = Math.sin(elapsed * 13.5) * 0.68 * walkActivity;
      if (trainerLimbs.legL) trainerLimbs.legL.rotation.x = stride;
      if (trainerLimbs.legR) trainerLimbs.legR.rotation.x = -stride;
      if (trainerLimbs.armL) trainerLimbs.armL.rotation.x = -stride * 0.8;
      if (trainerLimbs.armR) trainerLimbs.armR.rotation.x = stride * 0.8;
      trainerMesh.position.y = Math.abs(Math.sin(elapsed * 13.5)) * 0.14 * walkActivity;

      // Iconic Pokémon GO Pulsing Pink-Magenta Radar Wave + Trailing Echo
      const pulseT = (elapsed * 0.45) % 1;
      const pulseRadius = 2.0 + pulseT * (ACTION_RADIUS - 2.3);
      radarPulse.scale.setScalar(pulseRadius);
      (radarPulse.material as THREE.MeshBasicMaterial).opacity = Math.sin(pulseT * Math.PI) * 0.72;

      const echoT = (elapsed * 0.45 + 0.86) % 1;
      const echoRadius = 2.0 + echoT * (ACTION_RADIUS - 2.3);
      radarEcho.scale.setScalar(echoRadius);
      (radarEcho.material as THREE.MeshBasicMaterial).opacity = Math.sin(echoT * Math.PI) * 0.36;

      // Animate 3D PokéStops, Gym/Raid Towers, and Wild Pokémon via cached refs (0 getObjectByName calls!)
      for (const st of animatedStops) {
        if (st.head) {
          st.head.rotation.y = elapsed * 1.35 + st.idx;
          st.head.position.y = 8.85 + Math.sin(elapsed * 2.2 + st.idx) * 0.38;
        }
        if (st.outerBeacon) {
          const bt = (elapsed * 0.6 + st.idx * 0.2) % 1;
          st.outerBeacon.scale.setScalar(0.85 + bt * 0.45);
          (st.outerBeacon.material as THREE.MeshBasicMaterial).opacity = (1 - bt) * 0.55;
        }
      }
      for (const gm of animatedGyms) {
        if (gm.pinnacle) {
          gm.pinnacle.rotation.y = elapsed * 0.72 + gm.idx;
          gm.pinnacle.position.y = 14.3 + Math.sin(elapsed * 2.0 + gm.idx) * 0.48;
        }
        if (gm.aura) gm.aura.rotation.z = elapsed * 1.8;
        if (gm.beam) {
          (gm.beam.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(elapsed * 3.0 + gm.idx) * 0.06;
        }
      }
      for (const sp of animatedSpawns) {
        if (sp.model) {
          sp.model.position.y = Math.abs(Math.sin(elapsed * 2.5 + sp.idx * 1.3)) * 0.3;
          if (sp.sparkles) {
            sp.sparkles.rotation.y = elapsed * 1.8 + sp.idx;
            for (const star of sp.sparkles.children) {
              const phase = (star.userData?.phase as number) ?? 0;
              const baseY = (star.userData?.baseY as number) ?? 0.8;
              star.position.y = baseY + Math.sin(elapsed * 3.8 + phase) * 0.16;
              const pulse = 0.75 + Math.abs(Math.sin(elapsed * 4.5 + phase)) * 0.75;
              star.scale.set(0.75 * pulse, 1.65 * pulse, 0.75 * pulse);
            }
          }
        }
        if (sp.ripple) {
          const rt = (elapsed * 0.72 + sp.idx * 0.23) % 1;
          sp.ripple.scale.setScalar(0.65 + rt * 1.25);
          (sp.ripple.material as THREE.MeshBasicMaterial).opacity = (1 - rt) * 0.92;
        }
        if (sp.rippleOuter) {
          const rt2 = (elapsed * 0.72 + sp.idx * 0.23 + 0.5) % 1;
          sp.rippleOuter.scale.setScalar(0.65 + rt2 * 1.25);
          (sp.rippleOuter.material as THREE.MeshBasicMaterial).opacity = (1 - rt2) * 0.72;
        }
      }

      // Gently pulse breadcrumb trail markers along marked walking routes
      for (const rd of animatedRouteDots) {
        const wave = 0.65 + 0.45 * Math.sin(elapsed * 3.4 - rd.phase);
        rd.mesh.scale.setScalar(wave);
        (rd.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.5 * wave;
      }

      // Sweeping Classic Pokémon GO Cartographic Oblique Camera (~41° pitch showcasing city grid, trails & turquoise horizon!)
      cameraYaw = THREE.MathUtils.damp(cameraYaw, targetYaw, 8, dt);
      cameraDist = THREE.MathUtils.damp(cameraDist, targetDist, 8, dt);
      const camHeight = cameraDist * 0.78;
      const horizDist = cameraDist * 0.88;

      camera.position.set(
        playerPos.x + Math.sin(cameraYaw) * horizDist,
        camHeight,
        playerPos.z + Math.cos(cameraYaw) * horizDist,
      );
      // Look ahead across the yellow-bordered grid & marked trails with a bright cyan sky band at the top
      camera.lookAt(
        playerPos.x - Math.sin(cameraYaw) * 20,
        2.6,
        playerPos.z - Math.cos(cameraYaw) * 20,
      );

      // Update live rotating Pokémon GO Compass needle with zero React re-renders
      if (compassNeedleRef.current) {
        const deg = (cameraYaw * 180) / Math.PI;
        compassNeedleRef.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      }

      renderer.render(scene, camera);

      // Update projected Active Raid / Raid Egg badges (~5Hz with diff guard so React only renders on real change!)
      const nowPerf = performance.now();
      if (nowPerf - lastTagPush > 190) {
        lastTagPush = nowPerf;
        const cw = container.clientWidth || width;
        const ch = container.clientHeight || height;
        const nextTags: FloatingTag[] = [];
        const nowMs = Date.now();
        let sig = '';

        for (const tr of entityTrackers) {
          projVec.set(tr.obj.position.x, tr.yOffset, tr.obj.position.z);
          const distToPlayer = Math.hypot(tr.obj.position.x - playerPos.x, tr.obj.position.z - playerPos.z);
          if (distToPlayer > 250) continue;

          projVec.project(camera);
          if (projVec.z > 1 || projVec.z < -1) continue;
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          if (sx < 16 || sx > cw - 16 || sy < 52 || sy > ch - 115) continue;

          let subtitle = tr.subtitle;
          const gm = s.gyms.find((g) => g.id === tr.id);
          const r = gm?.raid;
          if (r) {
            const targetMs = r.eggHatchesAt > nowMs ? r.eggHatchesAt : r.endsAt;
            const sec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
            subtitle = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
          }

          const rx = Math.round(sx);
          const ry = Math.round(sy);
          sig += `${tr.id}:${rx},${ry},${subtitle}|`;
          nextTags.push({
            id: tr.id,
            kind: tr.kind,
            x: rx,
            y: ry,
            title: tr.title,
            subtitle,
            accent: tr.accent,
          });
        }
        if (sig !== lastTagSignature) {
          lastTagSignature = sig;
          setFloatingTags(nextTags);
        }
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const resumeLoop = () => {
      if (disposed || loopRunning) return;
      if (stateRef.current.paused || (typeof document !== 'undefined' && document.hidden)) return;
      clock.getDelta(); // reset delta so there is zero time jump on resume
      tick();
    };
    resumeLoopRef.current = resumeLoop;

    const onVisibilityChange = () => {
      if (!document.hidden) resumeLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    tick();

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('touchend', onTouchEnd);
      disposeGroup(terrainGroup);
      disposeGroup(routeTrailsGroup);
      disposeGroup(entitiesGroup);
      disposeGroup(trainerGroup);
      disposeGroup(cloudsGroup);
      meadowTex.dispose();
      waterTex.dispose();
      skyTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  const handleTagClick = (tag: FloatingTag) => {
    haptics.tap();
    const gm = gyms.find((x) => x.id === tag.id);
    if (gm) onSelectGym(gm);
  };

  // Virtual 360° Mobile Thumb Joystick Handlers
  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const pad = joystickPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(maxR, dist);
    const angle = Math.atan2(rawDy, rawDx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;

    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    }
    // Screen right -> +x, screen up -> +y (forward)
    joystickVecRef.current = {
      x: kx / maxR,
      y: -ky / maxR,
    };
  };

  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joystickPointerIdRef.current = e.pointerId;
    setJoystickActive(true);
    haptics.tap();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoystickRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    joystickPointerIdRef.current = null;
    joystickVecRef.current = { x: 0, y: 0 };
    setJoystickActive(false);
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#b5f396]">
      {/* Live 1-to-1 3D Pokémon GO World Canvas */}
      <div ref={mountRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />

      {/* Crisp Projected Active Raid & Raid Egg Timer Badges (authentic Pokémon GO style) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {floatingTags.map((tag) => {
          const pillStyle =
            tag.accent === 'mewtwo'
              ? 'bg-gradient-to-r from-purple-700/95 to-fuchsia-600/95 border-white text-white shadow-[0_4px_14px_rgba(192,38,211,0.55)]'
              : tag.accent === 'raid'
                ? 'bg-gradient-to-r from-rose-600/95 to-pink-500/95 border-white text-white shadow-[0_4px_14px_rgba(244,63,94,0.5)]'
                : 'bg-gradient-to-r from-amber-500/95 to-orange-500/95 border-white text-white shadow-[0_4px_14px_rgba(245,158,11,0.5)]';

          return (
            <button
              key={`${tag.kind}_${tag.id}`}
              type="button"
              onClick={() => handleTagClick(tag)}
              style={{ transform: `translate(-50%, -100%) translate3d(${tag.x}px, ${tag.y}px, 0)` }}
              className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded-full border-2 text-[10px] font-black whitespace-nowrap flex items-center gap-1.5 active:scale-95 transition-transform ${pillStyle}`}
            >
              <span>{tag.title}</span>
              {tag.subtitle && (
                <span className="font-mono-num text-[10px] bg-black/25 px-1.5 py-0.2 rounded-full">
                  {tag.subtitle}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Right-Side Iconic Pokémon GO Rotating Red/White Compass + GPS Recenter (44px+ mobile touch targets) */}
      <div className="absolute right-3 top-[calc(env(safe-area-inset-top,0px)+4.35rem)] z-20 flex flex-col items-end gap-2">
        {/* Authentic Pokémon GO Rotating Red/White Compass Button */}
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            resetNorthRef.current();
          }}
          title={lang === 'he' ? 'יישר מצפן לצפון' : 'Snap Compass North'}
          aria-label={lang === 'he' ? 'מצפן' : 'Compass'}
          className="w-11 h-11 rounded-full bg-white/94 border-2 border-white shadow-[0_4px_14px_rgba(15,23,42,0.22)] flex items-center justify-center active:scale-90 transition-transform"
        >
          <div ref={compassNeedleRef} className="w-6 h-6 flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-5 h-5">
              <polygon points="12,2 15.6,12 12,10.6 8.4,12" fill="#ef4444" />
              <polygon points="12,22 15.6,12 12,13.4 8.4,12" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.6" />
              <circle cx="12" cy="12" r="1.5" fill="#ffffff" stroke="#475569" strokeWidth="0.9" />
            </svg>
          </div>
        </button>

        {/* GPS Live Recenter Button */}
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onRequestGps();
          }}
          title={lang === 'he' ? 'מרכז על מיקום GPS אמיתי' : 'Center on Live GPS'}
          aria-label={lang === 'he' ? 'מיקום GPS' : 'Live GPS'}
          className="w-11 h-11 rounded-full bg-white/94 text-sky-600 border-2 border-white shadow-[0_4px_14px_rgba(15,23,42,0.22)] flex items-center justify-center active:scale-90 transition-transform"
        >
          <Crosshair className="w-5 h-5" />
        </button>

        {/* Marked Trails / Routes Toggle Button */}
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setShowMarkedRoutes((v) => !v);
          }}
          title={lang === 'he' ? 'הצג/הסתר מסלולי שבילים מסומנים' : 'Toggle Marked Route Trails'}
          aria-label={lang === 'he' ? 'שבילים מסומנים' : 'Marked Trails'}
          className={`w-11 h-11 rounded-full border-2 border-white shadow-[0_4px_14px_rgba(15,23,42,0.22)] flex items-center justify-center active:scale-90 transition-all ${
            showMarkedRoutes
              ? 'bg-sky-500 text-white'
              : 'bg-white/94 text-slate-500'
          }`}
        >
          <Route className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile-First Ergonomic 360° Virtual Analog Thumb Joystick (Lower-Left Thumb Zone when Explorer Walk Mode is active) */}
      {explorerMode && (
        <div
          dir="ltr"
          className="absolute left-3.5 bottom-[calc(env(safe-area-inset-bottom,0px)+8.2rem)] z-20 flex flex-col items-center gap-1 select-none"
        >
          <div
            ref={joystickPadRef}
            onPointerDown={handleJoystickDown}
            onPointerMove={handleJoystickMove}
            onPointerUp={handleJoystickRelease}
            onPointerCancel={handleJoystickRelease}
            aria-label={lang === 'he' ? 'ג׳ויסטיק הליכה' : 'Walk Joystick'}
            className={`w-24 h-24 rounded-full touch-none border-2 shadow-[0_8px_24px_rgba(15,23,42,0.24)] relative flex items-center justify-center transition-colors ${
              joystickActive
                ? 'bg-white/55 border-white'
                : 'bg-white/38 border-white/85'
            }`}
          >
            {/* Subtle directional ticks */}
            <span className="absolute top-1.5 text-[9px] font-black text-white/90 pointer-events-none drop-shadow">▲</span>
            <span className="absolute bottom-1.5 text-[9px] font-black text-white/90 pointer-events-none drop-shadow">▼</span>
            <span className="absolute left-2 text-[9px] font-black text-white/90 pointer-events-none drop-shadow">◀</span>
            <span className="absolute right-2 text-[9px] font-black text-white/90 pointer-events-none drop-shadow">▶</span>

            {/* Draggable Analog Thumb Knob */}
            <div
              ref={joystickKnobRef}
              className={`w-10 h-10 rounded-full border-2 border-white shadow-[0_4px_12px_rgba(15,23,42,0.32)] pointer-events-none transition-colors ${
                joystickActive
                  ? 'bg-gradient-to-br from-emerald-400 to-teal-500'
                  : 'bg-white/95'
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
