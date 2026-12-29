import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getSpecies } from '../data/pokemon151';
import { TYPE_COLORS } from '../data/typeChart';
import { buildPokeBallMesh, buildPokemonModel, buildRaidEggMesh } from '../three/PokemonModelBuilder';
import { soundFx } from '../utils/soundFx';
import type { BallType } from '../types/game';

export type StageMode = 'inspect' | 'catch' | 'battle' | 'egg';
export type ThrowAccuracy = 'normal' | 'nice' | 'great' | 'excellent';

export interface AttackVfxTrigger {
  seq: number;
  color: string;
  direction: 'playerToEnemy' | 'enemyToPlayer';
  isCharged: boolean;
}

export interface ThrowBallTrigger {
  seq: number;
  ballType: BallType;
  isCurveball: boolean;
}

export interface BallImpactPayload {
  throwBonus: ThrowAccuracy;
  isCurveball: boolean;
}

export interface BallImpactOutcome {
  result: 'caught' | 'escaped';
  wobbles: number;
}

export interface BallResolvedPayload {
  hit: boolean;
  throwBonus: ThrowAccuracy;
  isCurveball: boolean;
  result: 'caught' | 'escaped' | 'missed';
}

interface ThreePokemonStageProps {
  mode: StageMode;
  speciesId: number;
  opponentSpeciesId?: number;
  isShiny?: boolean;
  opponentIsShiny?: boolean;
  raidTier?: 1 | 3 | 4 | 5 | 6;
  attackVfx?: AttackVfxTrigger | null;
  throwTrigger?: ThrowBallTrigger | null;
  activeBallType?: BallType;
  canThrow?: boolean;
  ringScale?: number; // 0.30 .. 1.0 in catch mode
  ringColor?: string;
  onBallHoldChange?: (holding: boolean, isCurveball: boolean) => void;
  onManualThrowStart?: (isCurveball: boolean) => void;
  onBallImpact?: (payload: BallImpactPayload) => BallImpactOutcome;
  onBallResolved?: (payload: BallResolvedPayload) => void;
  onTapPokemon?: () => void;
  hidePedestal?: boolean;
  className?: string;
}

// Detect software WebGL once (per Three.js skill guidelines)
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

interface PointerSample {
  x: number;
  y: number;
  t: number;
}

export const ThreePokemonStage: React.FC<ThreePokemonStageProps> = ({
  mode,
  speciesId,
  opponentSpeciesId,
  isShiny = false,
  opponentIsShiny = false,
  raidTier = 5,
  attackVfx = null,
  throwTrigger = null,
  activeBallType = 'pokeball',
  canThrow = true,
  ringScale = 0.8,
  ringColor = '#22c55e',
  onBallHoldChange,
  onManualThrowStart,
  onBallImpact,
  onBallResolved,
  onTapPokemon,
  hidePedestal = false,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    mode,
    speciesId,
    opponentSpeciesId,
    isShiny,
    opponentIsShiny,
    raidTier,
    attackVfx,
    throwTrigger,
    activeBallType,
    canThrow,
    ringScale,
    ringColor,
    onBallHoldChange,
    onManualThrowStart,
    onBallImpact,
    onBallResolved,
    onTapPokemon,
  });
  propsRef.current = {
    mode,
    speciesId,
    opponentSpeciesId,
    isShiny,
    opponentIsShiny,
    raidTier,
    attackVfx,
    throwTrigger,
    activeBallType,
    canThrow,
    ringScale,
    ringColor,
    onBallHoldChange,
    onManualThrowStart,
    onBallImpact,
    onBallResolved,
    onTapPokemon,
  };

  const rebuildVersionRef = useRef(0);
  const lastModelKeyRef = useRef('');
  const lastAttackSeqRef = useRef(0);
  const lastThrowSeqRef = useRef(0);

  const modelKey = `${mode}:${speciesId}:${opponentSpeciesId ?? 0}:${isShiny ? 1 : 0}:${opponentIsShiny ? 1 : 0}:${raidTier}:${activeBallType}`;
  if (modelKey !== lastModelKeyRef.current) {
    lastModelKeyRef.current = modelKey;
    rebuildVersionRef.current += 1;
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b1224, 0.042);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 2.05, 5.1);
    camera.lookAt(0, 1.0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const isCompactStage = width <= 520;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCompactStage ? 1.5 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio RoomEnvironment reflection map (makes 3D Poké Balls gleam like lacquer!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.75);
    keyLight.position.set(3.5, 6.5, 4.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isCompactStage ? 512 : 1024, isCompactStage ? 512 : 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-4, 3.5, -4);
    scene.add(rimLight);

    // Ground Arena Pedestal + Contact Shadow
    const arenaGroup = new THREE.Group();
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.55, 0.22, 42),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.28 }),
    );
    pedestal.position.y = -0.11;
    pedestal.receiveShadow = true;
    pedestal.visible = !hidePedestal;
    arenaGroup.add(pedestal);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.32, 0.038, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, roughness: 0.2 }),
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    pedRing.visible = !hidePedestal;
    arenaGroup.add(pedRing);

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(hidePedestal ? 0.92 : 1.1, 32),
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: hidePedestal ? 0.22 : 0.45,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    arenaGroup.add(shadowDisc);
    scene.add(arenaGroup);

    // Dynamic Containers
    const actorsGroup = new THREE.Group();
    scene.add(actorsGroup);

    let mainActor: THREE.Group | null = null;
    let mainActorBaseScale = 1;
    let secondActor: THREE.Group | null = null;
    let throwBall: THREE.Group | null = null;
    let outerCatchRing: THREE.Mesh | null = null;
    let catchRing: THREE.Mesh | null = null;
    let captureBeam: THREE.Mesh | null = null;

    // 3D Ball Flight Trail dots (reusable pool — zero GC in render loop!)
    const trailGroup = new THREE.Group();
    scene.add(trailGroup);
    const trailDots: THREE.Mesh[] = [];
    const trailMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.65 });
    const trailGeo = new THREE.SphereGeometry(0.055, 8, 8);
    for (let i = 0; i < 12; i++) {
      const dot = new THREE.Mesh(trailGeo, trailMat.clone());
      dot.visible = false;
      trailGroup.add(dot);
      trailDots.push(dot);
    }
    let trailIdx = 0;
    let trailTimer = 0;

    // 3D Golden Star Capture Burst Pool (fountain of 12 stars on Catch Success!)
    const burstGroup = new THREE.Group();
    scene.add(burstGroup);
    const burstStars: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
    const burstGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        burstGeo,
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xfde047 : 0xffffff,
          emissive: 0xfacc15,
          emissiveIntensity: 1.8,
          roughness: 0.1,
        }),
      );
      m.visible = false;
      burstGroup.add(m);
      burstStars.push({ mesh: m, vel: new THREE.Vector3() });
    }
    let burstTime = 0;

    // VFX projectile pool (for battle mode)
    const vfxGroup = new THREE.Group();
    scene.add(vfxGroup);
    let vfxTimer = 0;
    let vfxDir: 'playerToEnemy' | 'enemyToPlayer' = 'playerToEnemy';
    let vfxBall: THREE.Mesh | null = null;

    // =========================================================================
    // TRUE POKÉMON GO 3D POKÉ BALL PHYSICS & CAPTURE STATE MACHINE
    // =========================================================================
    type ThrowPhase = 'idle' | 'holding' | 'flying' | 'missed' | 'absorbing' | 'dropping' | 'wobbling' | 'caught' | 'escaped';
    const BALL_REST = new THREE.Vector3(0, 0.56, 3.05);
    const TARGET_CENTER = new THREE.Vector3(0, 1.05, -0.6);

    let throwPhase: ThrowPhase = 'idle';
    let phaseTime = 0;
    const ballPos = BALL_REST.clone();
    const ballVel = new THREE.Vector3();
    let ballCurveAccelX = 0;
    let ballSpinVelZ = 0;
    let ballIsCurve = false;
    let ballThrowBonus: ThrowAccuracy = 'normal';
    let ballOutcome: BallImpactOutcome = { result: 'caught', wobbles: 3 };
    let wobbleCountPlayed = 0;
    let dropBounced = false;
    let resolvedFired = false;

    // Interactive Grab & Spin tracking
    let holdingBall = false;
    const pointerSamples: PointerSample[] = [];
    let holdCentroidX = 0;
    let holdCentroidY = 0;
    let lastAngle = 0;
    let hasLastAngle = false;
    let cumulativeSpin = 0;
    let spinDir = 1; // +1 or -1
    let lastSpinSfxAt = 0;
    let lastReportedCurve = false;
    const holdTargetPos = BALL_REST.clone();

    // Drag-to-orbit state (for inspect mode)
    let yaw = 0;
    let targetYaw = 0;
    let draggingInspect = false;
    let dragStartX = 0;
    let dragMoved = false;

    const resetBallToIdle = () => {
      throwPhase = 'idle';
      phaseTime = 0;
      holdingBall = false;
      ballIsCurve = false;
      lastReportedCurve = false;
      cumulativeSpin = 0;
      hasLastAngle = false;
      resolvedFired = false;
      ballPos.copy(BALL_REST);
      ballVel.set(0, 0, 0);
      ballCurveAccelX = 0;
      ballSpinVelZ = 0;
      trailDots.forEach((d) => {
        d.visible = false;
      });
      if (captureBeam) captureBeam.visible = false;
      if (mainActor) {
        mainActor.visible = true;
        mainActor.scale.setScalar(mainActorBaseScale);
        mainActor.position.set(0, 0, -0.6);
      }
      if (throwBall) {
        const hinge = throwBall.getObjectByName('ball_top_hinge');
        if (hinge) hinge.rotation.x = 0;
        const core = throwBall.getObjectByName('ball_capture_core') as THREE.Mesh | undefined;
        if (core) (core.material as THREE.MeshStandardMaterial).opacity = 0;
        const sparkles = throwBall.getObjectByName('curve_sparkles');
        if (sparkles) sparkles.visible = false;
      }
    };

    const launchPhysicsThrow = (vx: number, vy: number, vz: number, isCurve: boolean, dir: number, fromManual: boolean) => {
      throwPhase = 'flying';
      phaseTime = 0;
      holdingBall = false;
      resolvedFired = false;
      ballIsCurve = isCurve;
      ballVel.set(vx, vy, vz);
      ballCurveAccelX = isCurve ? -dir * 4.8 : 0;
      ballSpinVelZ = isCurve ? dir * 18 : 0;
      trailIdx = 0;
      trailTimer = 0;
      propsRef.current.onBallHoldChange?.(false, isCurve);
      if (fromManual) {
        propsRef.current.onManualThrowStart?.(isCurve);
      }
    };

    const triggerCaptureBurst = (origin: THREE.Vector3) => {
      burstTime = 0.95;
      burstStars.forEach((s, i) => {
        const angle = (i / burstStars.length) * Math.PI * 2 + (i % 3) * 0.2;
        const spd = 1.6 + (i % 4) * 0.55;
        s.mesh.visible = true;
        s.mesh.position.copy(origin);
        s.mesh.position.y += 0.25;
        s.mesh.scale.setScalar(1);
        s.vel.set(Math.cos(angle) * spd, 3.2 + (i % 3) * 1.1, Math.sin(angle) * spd);
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      const p = propsRef.current;
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (p.mode === 'inspect') {
        draggingInspect = true;
        dragMoved = false;
        dragStartX = e.clientX;
        return;
      }

      if (p.mode === 'catch' && throwPhase === 'idle' && p.canThrow) {
        // If user taps high up directly on Pokémon, play its cry!
        if (ny > 0.25) {
          p.onTapPokemon?.();
          return;
        }
        // Grab the 3D Poké Ball!
        e.preventDefault();
        holdingBall = true;
        throwPhase = 'holding';
        phaseTime = 0;
        pointerSamples.length = 0;
        pointerSamples.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        holdCentroidX = e.clientX;
        holdCentroidY = e.clientY;
        hasLastAngle = false;
        cumulativeSpin = 0;
        ballIsCurve = false;
        lastReportedCurve = false;
        holdTargetPos.set(
          THREE.MathUtils.clamp(nx * 1.55, -1.45, 1.45),
          THREE.MathUtils.clamp(0.65 + (ny + 0.55) * 0.85, 0.38, 1.55),
          3.05,
        );
        p.onBallHoldChange?.(true, false);
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unavailable
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const p = propsRef.current;
      if (p.mode === 'inspect') {
        if (!draggingInspect) return;
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 4) dragMoved = true;
        targetYaw += dx * 0.01;
        dragStartX = e.clientX;
        return;
      }

      if (p.mode === 'catch' && holdingBall && throwPhase === 'holding') {
        const rect = renderer.domElement.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        const now = performance.now();

        holdTargetPos.set(
          THREE.MathUtils.clamp(nx * 1.65, -1.5, 1.5),
          THREE.MathUtils.clamp(0.7 + (ny + 0.55) * 1.05, 0.36, 1.85),
          3.05,
        );

        pointerSamples.push({ x: e.clientX, y: e.clientY, t: now });
        if (pointerSamples.length > 14) pointerSamples.shift();

        // Detect circular finger/mouse motion for authentic Pokémon GO Curveball spin!
        holdCentroidX = holdCentroidX * 0.86 + e.clientX * 0.14;
        holdCentroidY = holdCentroidY * 0.86 + e.clientY * 0.14;
        const rx = e.clientX - holdCentroidX;
        const ry = e.clientY - holdCentroidY;
        if (Math.hypot(rx, ry) > 10) {
          const ang = Math.atan2(ry, rx);
          if (hasLastAngle) {
            let delta = ang - lastAngle;
            while (delta > Math.PI) delta -= Math.PI * 2;
            while (delta < -Math.PI) delta += Math.PI * 2;
            if (Math.abs(delta) < 1.2) {
              cumulativeSpin += delta;
              if (Math.abs(cumulativeSpin) > 0.3) {
                spinDir = cumulativeSpin >= 0 ? 1 : -1;
              }
            }
          }
          lastAngle = ang;
          hasLastAngle = true;
        }

        const isCurveNow = Math.abs(cumulativeSpin) >= 2.2;
        ballIsCurve = isCurveNow;
        if (isCurveNow) {
          if (!lastReportedCurve) {
            lastReportedCurve = true;
            p.onBallHoldChange?.(true, true);
          }
          if (now - lastSpinSfxAt > 240) {
            lastSpinSfxAt = now;
            soundFx.playCurveSpin();
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const p = propsRef.current;
      if (p.mode === 'inspect') {
        if (draggingInspect && !dragMoved && p.onTapPokemon) {
          p.onTapPokemon();
        }
        draggingInspect = false;
        return;
      }

      if (p.mode === 'catch' && holdingBall && throwPhase === 'holding') {
        holdingBall = false;
        const now = performance.now();
        // Find sample from ~75–130ms ago for responsive flick velocity
        let refSample = pointerSamples[0];
        for (let i = pointerSamples.length - 1; i >= 0; i--) {
          if (now - pointerSamples[i].t >= 45) {
            refSample = pointerSamples[i];
            break;
          }
        }
        const dtMs = Math.max(25, now - (refSample?.t ?? now));
        const dxPx = e.clientX - (refSample?.x ?? e.clientX);
        const dyUpPx = (refSample?.y ?? e.clientY) - e.clientY; // positive = flicked UP!

        const vxPxSec = (dxPx / dtMs) * 1000;
        const vyUpPxSec = (dyUpPx / dtMs) * 1000;

        // Require a genuine upward flick; otherwise gently return ball to cradle (zero balls wasted!)
        if (vyUpPxSec < 220 || dyUpPx < 24) {
          throwPhase = 'idle';
          ballIsCurve = false;
          cumulativeSpin = 0;
          p.onBallHoldChange?.(false, false);
          return;
        }

        // Convert screen flick into 3D Pokémon GO throw physics!
        const speedNorm = THREE.MathUtils.clamp(vyUpPxSec / 1050, 0.52, 1.32);
        const vz = -(5.9 + speedNorm * 2.5);
        const flightTime = (ballPos.z - TARGET_CENTER.z) / Math.abs(vz);
        // Parabolic gravity compensation so natural flicks arc right into the target ring!
        const gravity = 13.5;
        const idealVy = (TARGET_CENTER.y - ballPos.y + 0.5 * gravity * flightTime * flightTime) / flightTime;
        const vyOffset = (speedNorm - 0.88) * 2.1;
        const vy = THREE.MathUtils.clamp(idealVy + vyOffset, 3.2, 8.8);

        let vx = THREE.MathUtils.clamp((vxPxSec / 560) * 2.1, -3.2, 3.2);
        if (ballIsCurve) {
          // Authentic Pokémon GO curveball: launch slightly outward, then Magnus force arcs it back into the ring!
          vx = vx * 0.72 + spinDir * 1.48;
        } else {
          // Gentle centering assist from release position so slightly off-center grabs feel great
          vx -= ballPos.x * 0.52;
        }

        launchPhysicsThrow(vx, vy, vz, ballIsCurve, spinDir, true);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    let builtVersion = -1;

    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        const obj = g.children[0];
        g.remove(obj);
        obj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            m.geometry?.dispose();
            if (Array.isArray(m.material)) {
              m.material.forEach((mm) => {
                if (!mm.userData?.shared) mm.dispose();
              });
            } else if (m.material && !m.material.userData?.shared) {
              m.material.dispose();
            }
          }
        });
      }
    };

    const rebuildActors = () => {
      clearGroup(actorsGroup);
      mainActor = null;
      secondActor = null;
      throwBall = null;
      outerCatchRing = null;
      catchRing = null;
      captureBeam = null;

      const p = propsRef.current;
      const sp = getSpecies(p.speciesId);
      const ringHex = p.isShiny || p.opponentIsShiny ? '#facc15' : TYPE_COLORS[sp.types[0]].hex;
      (pedRing.material as THREE.MeshStandardMaterial).color.set(ringHex);
      (pedRing.material as THREE.MeshStandardMaterial).emissive.set(ringHex);

      if (p.mode === 'egg') {
        mainActor = buildRaidEggMesh(p.raidTier ?? 5);
        actorsGroup.add(mainActor);
        camera.position.set(0, 1.9, 4.4);
        camera.lookAt(0, 1.0, 0);
      } else if (p.mode === 'battle' && p.opponentSpeciesId) {
        const opp = getSpecies(p.opponentSpeciesId);
        mainActor = buildPokemonModel(sp, p.isShiny);
        mainActor.position.set(-0.95, 0, 1.25);
        mainActor.rotation.y = Math.PI * 0.78;
        mainActor.scale.multiplyScalar(0.82);
        actorsGroup.add(mainActor);

        secondActor = buildPokemonModel(opp, p.opponentIsShiny);
        secondActor.position.set(0.85, 0, -1.1);
        secondActor.rotation.y = -Math.PI * 0.22;
        if (opp.id === 150 || opp.rarity === 'legendary') {
          secondActor.scale.multiplyScalar(1.25);
        }
        actorsGroup.add(secondActor);

        camera.position.set(-1.3, 2.35, 4.9);
        camera.lookAt(0.2, 1.0, -0.1);
      } else {
        mainActor = buildPokemonModel(sp, p.isShiny);
        mainActorBaseScale = mainActor.scale.x;
        actorsGroup.add(mainActor);

        if (p.mode === 'catch') {
          mainActor.position.set(0, 0, -0.6);

          // Pokémon GO Outer White Static Boundary Ring
          outerCatchRing = new THREE.Mesh(
            new THREE.RingGeometry(0.75, 0.80, 48),
            new THREE.MeshBasicMaterial({
              color: 0xffffff,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.72,
              depthWrite: false,
            }),
          );
          outerCatchRing.position.set(0, 1.05, 0.34);
          actorsGroup.add(outerCatchRing);

          // Pokémon GO Inner Shrinking Colored Target Ring
          catchRing = new THREE.Mesh(
            new THREE.RingGeometry(0.70, 0.78, 48),
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(p.ringColor),
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.94,
              depthWrite: false,
            }),
          );
          catchRing.position.set(0, 1.05, 0.36);
          actorsGroup.add(catchRing);

          // Glowing Crimson-White Capture Absorption Beam
          captureBeam = new THREE.Mesh(
            new THREE.ConeGeometry(0.68, 1.35, 18, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xff6b81,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          captureBeam.visible = false;
          actorsGroup.add(captureBeam);

          // Interactive Hinged 3D Poké Ball in foreground
          throwBall = buildPokeBallMesh(p.activeBallType);
          throwBall.position.copy(BALL_REST);
          actorsGroup.add(throwBall);
          resetBallToIdle();

          camera.position.set(0, 1.88, 4.88);
          camera.lookAt(0, 1.04, -0.45);
        } else {
          camera.position.set(0, 1.9, 4.4);
          camera.lookAt(0, 1.0, 0);
        }
      }
      builtVersion = rebuildVersionRef.current;
    };

    rebuildActors();

    // Animation loop with software WebGL fence pacing
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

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
      const dt = Math.min(0.06, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const p = propsRef.current;

      if (builtVersion !== rebuildVersionRef.current) {
        rebuildActors();
      }

      // Check Battle Attack VFX trigger
      if (p.attackVfx && p.attackVfx.seq !== lastAttackSeqRef.current) {
        lastAttackSeqRef.current = p.attackVfx.seq;
        clearGroup(vfxGroup);
        vfxTimer = 0.52;
        vfxDir = p.attackVfx.direction;
        const size = p.attackVfx.isCharged ? 0.52 : 0.24;
        vfxBall = new THREE.Mesh(
          new THREE.IcosahedronGeometry(size, 1),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(p.attackVfx.color),
            emissive: new THREE.Color(p.attackVfx.color),
            emissiveIntensity: 1.8,
            roughness: 0.1,
          }),
        );
        vfxGroup.add(vfxBall);
      }

      // Check Quick Throw button trigger (routes through the exact same 3D physics engine!)
      if (p.throwTrigger && p.throwTrigger.seq !== lastThrowSeqRef.current && p.mode === 'catch') {
        lastThrowSeqRef.current = p.throwTrigger.seq;
        ballPos.copy(BALL_REST);
        const dir = 1;
        const vz = -7.6;
        const flightTime = (ballPos.z - TARGET_CENTER.z) / Math.abs(vz);
        const idealVy = (TARGET_CENTER.y - ballPos.y + 0.5 * 13.5 * flightTime * flightTime) / flightTime;
        const vx = p.throwTrigger.isCurveball ? dir * 1.18 : 0;
        launchPhysicsThrow(vx, idealVy, vz, p.throwTrigger.isCurveball, dir, false);
      }

      // Animate Main Actor
      if (mainActor) {
        const bob = Math.sin(elapsed * 2.8) * 0.06;
        if (p.mode === 'inspect') {
          if (!draggingInspect) targetYaw += dt * 0.45;
          yaw = THREE.MathUtils.damp(yaw, targetYaw, 6, dt);
          mainActor.rotation.y = yaw;
          mainActor.position.y = bob;
        } else if (p.mode === 'egg') {
          mainActor.rotation.y = elapsed * 0.6;
          mainActor.position.y = Math.sin(elapsed * 3.4) * 0.08;
        } else if (p.mode === 'catch') {
          if (throwPhase === 'idle' || throwPhase === 'holding' || throwPhase === 'flying' || throwPhase === 'missed') {
            mainActor.visible = true;
            mainActor.scale.setScalar(mainActorBaseScale);
            mainActor.position.set(0, Math.abs(Math.sin(elapsed * 2.2)) * 0.1, -0.6);
            mainActor.rotation.y = Math.sin(elapsed * 1.1) * 0.18;
          }
        } else if (p.mode === 'battle') {
          mainActor.position.y = bob;
        }

        // Sub-part animations (wings, flame, psychic aura, 3D shiny sparkles)
        mainActor.traverse((child) => {
          if (child.name === 'wing_left') child.rotation.y = 0.25 + Math.sin(elapsed * 7) * 0.28;
          if (child.name === 'wing_right') child.rotation.y = -0.25 - Math.sin(elapsed * 7) * 0.28;
          if (child.name === 'animated_flame') child.scale.setScalar(0.9 + Math.sin(elapsed * 14) * 0.16);
          if (child.name === 'animated_aura') child.rotation.z = elapsed * 1.6;
          if (child.name === 'animated_shiny_sparkles') {
            child.rotation.y = elapsed * 1.45;
            child.children.forEach((star) => {
              const phase = (star.userData?.phase as number) ?? 0;
              const baseY = (star.userData?.baseY as number) ?? 0.8;
              star.position.y = baseY + Math.sin(elapsed * 3.4 + phase) * 0.14;
              const pulse = 0.65 + Math.abs(Math.sin(elapsed * 4.2 + phase)) * 0.75;
              star.scale.set(0.7 * pulse, 1.55 * pulse, 0.7 * pulse);
              star.rotation.y = elapsed * 3.0 + phase;
            });
          }
        });
      }

      if (secondActor) {
        secondActor.position.y = Math.sin(elapsed * 2.4 + 1.2) * 0.07;
        secondActor.traverse((child) => {
          if (child.name === 'wing_left') child.rotation.y = 0.25 + Math.sin(elapsed * 6.5) * 0.28;
          if (child.name === 'wing_right') child.rotation.y = -0.25 - Math.sin(elapsed * 6.5) * 0.28;
          if (child.name === 'animated_aura') child.rotation.z = -elapsed * 1.8;
          if (child.name === 'animated_shiny_sparkles') {
            child.rotation.y = -elapsed * 1.45;
            child.children.forEach((star) => {
              const phase = (star.userData?.phase as number) ?? 0;
              const baseY = (star.userData?.baseY as number) ?? 0.8;
              star.position.y = baseY + Math.sin(elapsed * 3.4 + phase) * 0.14;
              const pulse = 0.65 + Math.abs(Math.sin(elapsed * 4.2 + phase)) * 0.75;
              star.scale.set(0.7 * pulse, 1.55 * pulse, 0.7 * pulse);
            });
          }
        });
      }

      // Pokémon GO Dual Target Rings visibility & smooth shrinking
      const showRings = throwPhase === 'idle' || throwPhase === 'holding';
      if (outerCatchRing) outerCatchRing.visible = showRings;
      if (catchRing) {
        catchRing.visible = showRings;
        catchRing.scale.setScalar(p.ringScale);
        (catchRing.material as THREE.MeshBasicMaterial).color.set(p.ringColor);
      }

      // =========================================================================
      // 3D POKÉ BALL PHYSICS & AUTHENTIC POKÉMON GO CAPTURE SEQUENCE
      // =========================================================================
      if (throwBall && p.mode === 'catch') {
        const topHinge = throwBall.getObjectByName('ball_top_hinge');
        const btnMesh = throwBall.getObjectByName('ball_button') as THREE.Mesh | undefined;
        const captureCore = throwBall.getObjectByName('ball_capture_core') as THREE.Mesh | undefined;
        const curveSparkles = throwBall.getObjectByName('curve_sparkles');

        if (throwPhase === 'idle') {
          ballPos.x = THREE.MathUtils.damp(ballPos.x, BALL_REST.x, 12, dt);
          ballPos.y = THREE.MathUtils.damp(ballPos.y, BALL_REST.y + Math.sin(elapsed * 3.0) * 0.045, 12, dt);
          ballPos.z = THREE.MathUtils.damp(ballPos.z, BALL_REST.z, 12, dt);
          throwBall.position.copy(ballPos);
          throwBall.rotation.x = THREE.MathUtils.damp(throwBall.rotation.x, 0.12, 10, dt);
          throwBall.rotation.y = Math.sin(elapsed * 1.4) * 0.25;
          throwBall.rotation.z = THREE.MathUtils.damp(throwBall.rotation.z, 0, 10, dt);
          throwBall.visible = p.canThrow;
          if (curveSparkles) curveSparkles.visible = false;
        } else if (throwPhase === 'holding') {
          throwBall.visible = true;
          ballPos.x = THREE.MathUtils.damp(ballPos.x, holdTargetPos.x, 22, dt);
          ballPos.y = THREE.MathUtils.damp(ballPos.y, holdTargetPos.y, 22, dt);
          ballPos.z = THREE.MathUtils.damp(ballPos.z, holdTargetPos.z, 22, dt);
          throwBall.position.copy(ballPos);
          if (ballIsCurve) {
            throwBall.rotation.z -= spinDir * dt * 16;
            throwBall.rotation.y += spinDir * dt * 10;
            if (curveSparkles) {
              curveSparkles.visible = true;
              curveSparkles.rotation.z += spinDir * dt * 12;
            }
          } else {
            throwBall.rotation.x = THREE.MathUtils.damp(throwBall.rotation.x, -0.15, 10, dt);
            throwBall.rotation.y = THREE.MathUtils.damp(throwBall.rotation.y, 0, 10, dt);
            throwBall.rotation.z = THREE.MathUtils.damp(throwBall.rotation.z, 0, 10, dt);
            if (curveSparkles) curveSparkles.visible = false;
          }
        } else if (throwPhase === 'flying') {
          phaseTime += dt;
          ballVel.y -= 13.5 * dt;
          ballVel.x += ballCurveAccelX * dt;
          ballPos.addScaledVector(ballVel, dt);
          throwBall.position.copy(ballPos);
          throwBall.rotation.x -= dt * 15;
          throwBall.rotation.z += ballSpinVelZ * dt;

          if (curveSparkles) {
            curveSparkles.visible = ballIsCurve;
            curveSparkles.rotation.z += dt * 14;
          }

          // Spawn sleek 3D parabolic flight trail dots
          trailTimer += dt;
          if (trailTimer > 0.028) {
            trailTimer = 0;
            const d = trailDots[trailIdx % trailDots.length];
            d.visible = true;
            d.position.copy(ballPos);
            d.scale.setScalar(ballIsCurve ? 1.25 : 0.9);
            (d.material as THREE.MeshBasicMaterial).color.set(ballIsCurve ? 0xfde047 : 0xe0f2fe);
            (d.material as THREE.MeshBasicMaterial).opacity = 0.72;
            trailIdx += 1;
          }

          // Check 3D collision with Pokémon plane (z <= -0.35) or early ground hit
          if (ballPos.z <= -0.35) {
            const dx = ballPos.x - TARGET_CENTER.x;
            const dy = ballPos.y - TARGET_CENTER.y;
            const radialDist = Math.hypot(dx, dy);

            if (radialDist <= 1.38) {
              // HIT! Evaluate Nice / Great / Excellent vs live shrinking ring!
              const ringWorldR = p.ringScale * 0.78;
              let acc: ThrowAccuracy = 'normal';
              if (radialDist <= ringWorldR + 0.16) {
                if (p.ringScale < 0.45) acc = 'excellent';
                else if (p.ringScale < 0.68) acc = 'great';
                else acc = 'nice';
              }
              ballThrowBonus = acc;
              ballOutcome = p.onBallImpact?.({ throwBonus: acc, isCurveball: ballIsCurve }) ?? {
                result: 'caught',
                wobbles: 3,
              };
              soundFx.playBallOpen();
              throwPhase = 'absorbing';
              phaseTime = 0;
              wobbleCountPlayed = 0;
              dropBounced = false;
              if (curveSparkles) curveSparkles.visible = false;
            } else {
              // Missed wide or over!
              soundFx.playBallBounce();
              throwPhase = 'missed';
              phaseTime = 0;
              if (curveSparkles) curveSparkles.visible = false;
            }
          } else if (ballPos.y <= 0.31 && ballVel.y < 0) {
            // Fell short on ground!
            ballPos.y = 0.31;
            ballVel.y = Math.abs(ballVel.y) * 0.45;
            ballVel.z *= 0.6;
            soundFx.playBallBounce();
            throwPhase = 'missed';
            phaseTime = 0;
            if (curveSparkles) curveSparkles.visible = false;
          }
        } else if (throwPhase === 'missed') {
          phaseTime += dt;
          ballVel.y -= 13.5 * dt;
          ballPos.addScaledVector(ballVel, dt);
          if (ballPos.y < 0.31) {
            ballPos.y = 0.31;
            ballVel.y = Math.abs(ballVel.y) * 0.35;
            ballVel.x *= 0.85;
            ballVel.z *= 0.85;
          }
          throwBall.position.copy(ballPos);
          throwBall.rotation.x -= dt * 8;
          if (phaseTime >= 0.48) {
            if (!resolvedFired) {
              resolvedFired = true;
              p.onBallResolved?.({ hit: false, throwBonus: 'normal', isCurveball: ballIsCurve, result: 'missed' });
            }
            resetBallToIdle();
          }
        } else if (throwPhase === 'absorbing') {
          phaseTime += dt;
          const t = Math.min(1, phaseTime / 0.36);
          // Ball arcs slightly up & faces Pokémon, hinged top lid opens wide!
          const hopY = 1.48 + Math.sin(t * Math.PI) * 0.48;
          ballPos.set(THREE.MathUtils.lerp(ballPos.x, 0, dt * 10), hopY, THREE.MathUtils.lerp(ballPos.z, -0.35, dt * 10));
          throwBall.position.copy(ballPos);
          throwBall.rotation.set(0.42, 0, 0);

          const openAmt = Math.sin(t * Math.PI);
          if (topHinge) topHinge.rotation.x = -openAmt * 1.35;
          if (captureCore) {
            (captureCore.material as THREE.MeshStandardMaterial).opacity = openAmt * 0.95;
          }
          if (captureBeam) {
            captureBeam.visible = openAmt > 0.15;
            captureBeam.position.set(0, 1.02, -0.52);
            captureBeam.scale.set(1 - t * 0.65, 1, 1 - t * 0.65);
          }
          // Shrink wild Pokémon smoothly into the open 3D Poké Ball!
          if (mainActor) {
            const shrink = Math.max(0.02, 1 - t * 1.15);
            mainActor.scale.setScalar(mainActorBaseScale * shrink);
            mainActor.position.set(0, THREE.MathUtils.lerp(0.1, hopY - 0.15, t), THREE.MathUtils.lerp(-0.6, -0.38, t));
            mainActor.rotation.y += dt * 18;
            if (t > 0.88) mainActor.visible = false;
          }
          if (t >= 1) {
            if (topHinge) topHinge.rotation.x = 0;
            if (captureCore) (captureCore.material as THREE.MeshStandardMaterial).opacity = 0;
            if (captureBeam) captureBeam.visible = false;
            throwPhase = 'dropping';
            phaseTime = 0;
            ballVel.set(0, -1.8, -0.2);
          }
        } else if (throwPhase === 'dropping') {
          phaseTime += dt;
          ballVel.y -= 21 * dt;
          ballPos.y += ballVel.y * dt;
          ballPos.z = THREE.MathUtils.damp(ballPos.z, -0.55, 10, dt);
          if (ballPos.y <= 0.31) {
            ballPos.y = 0.31;
            if (!dropBounced) {
              dropBounced = true;
              ballVel.y = 2.4;
              soundFx.playBallBounce();
            } else {
              ballVel.y = 0;
              throwPhase = 'wobbling';
              phaseTime = 0;
            }
          }
          throwBall.position.copy(ballPos);
          throwBall.rotation.set(0, 0, 0);
        } else if (throwPhase === 'wobbling') {
          phaseTime += dt;
          throwBall.position.set(0, 0.31, -0.55);
          const wobblePeriod = 0.46;
          const idx = Math.floor(phaseTime / wobblePeriod);
          const localT = (phaseTime % wobblePeriod) / wobblePeriod;

          if (idx < ballOutcome.wobbles) {
            if (idx >= wobbleCountPlayed) {
              wobbleCountPlayed = idx + 1;
              soundFx.playWobble();
            }
            // Authentic Pokémon GO crisp shake then settle pause
            const shake = localT < 0.58 ? Math.sin((localT / 0.58) * Math.PI * 2) * 0.48 : 0;
            throwBall.rotation.set(0, 0, shake);
            throwBall.position.x = -shake * 0.14;
            if (btnMesh) {
              const m = btnMesh.material as THREE.MeshStandardMaterial;
              const flash = localT < 0.5 ? 1.5 : 0.2;
              m.emissive.set(0xef4444);
              m.emissiveIntensity = flash;
            }
          } else {
            throwBall.rotation.set(0, 0, 0);
            throwBall.position.x = 0;
            if (ballOutcome.result === 'caught') {
              throwPhase = 'caught';
              phaseTime = 0;
              soundFx.playCatchClick();
              soundFx.playCatchSuccess();
              triggerCaptureBurst(throwBall.position);
              if (btnMesh) {
                const m = btnMesh.material as THREE.MeshStandardMaterial;
                m.emissive.set(0xfacc15);
                m.emissiveIntensity = 1.8;
              }
            } else {
              throwPhase = 'escaped';
              phaseTime = 0;
              soundFx.playEscape();
              if (topHinge) topHinge.rotation.x = -1.3;
              if (mainActor) {
                mainActor.visible = true;
                mainActor.scale.setScalar(mainActorBaseScale * 0.15);
                mainActor.position.set(0, 0.4, -0.6);
              }
            }
          }
        } else if (throwPhase === 'caught') {
          phaseTime += dt;
          throwBall.position.set(0, 0.31, -0.55);
          throwBall.rotation.z = THREE.MathUtils.damp(throwBall.rotation.z, 0, 12, dt);
          if (phaseTime >= 0.48 && !resolvedFired) {
            resolvedFired = true;
            p.onBallResolved?.({
              hit: true,
              throwBonus: ballThrowBonus,
              isCurveball: ballIsCurve,
              result: 'caught',
            });
          }
        } else if (throwPhase === 'escaped') {
          phaseTime += dt;
          const t = Math.min(1, phaseTime / 0.28);
          if (mainActor) {
            mainActor.visible = true;
            mainActor.scale.setScalar(mainActorBaseScale * THREE.MathUtils.lerp(0.15, 1.0, t));
            mainActor.position.set(0, THREE.MathUtils.lerp(0.4, 0, t), -0.6);
          }
          if (t >= 1) {
            if (!resolvedFired) {
              resolvedFired = true;
              p.onBallResolved?.({
                hit: true,
                throwBonus: ballThrowBonus,
                isCurveball: ballIsCurve,
                result: 'escaped',
              });
            }
            resetBallToIdle();
          }
        }
      }

      // Fade 3D trail dots smoothly
      trailDots.forEach((d) => {
        if (!d.visible) return;
        const m = d.material as THREE.MeshBasicMaterial;
        m.opacity -= dt * 1.9;
        d.scale.multiplyScalar(0.95);
        if (m.opacity <= 0.02) d.visible = false;
      });

      // Animate 3D Golden Star Capture Burst Fountain
      if (burstTime > 0) {
        burstTime -= dt;
        burstStars.forEach((s) => {
          if (!s.mesh.visible) return;
          s.vel.y -= 7.5 * dt;
          s.mesh.position.addScaledVector(s.vel, dt);
          s.mesh.rotation.y += dt * 7;
          s.mesh.rotation.x += dt * 5;
          const sc = Math.max(0.01, burstTime / 0.95);
          s.mesh.scale.setScalar(sc);
          if (burstTime <= 0) s.mesh.visible = false;
        });
      }

      // Battle Attack VFX flight
      if (vfxTimer > 0 && vfxBall) {
        vfxTimer -= dt * 1.45;
        const t = 1 - Math.max(0, vfxTimer / 0.52);
        if (vfxDir === 'playerToEnemy') {
          vfxBall.position.set(
            THREE.MathUtils.lerp(-0.7, 0.85, t),
            1.15 + Math.sin(t * Math.PI) * 0.45,
            THREE.MathUtils.lerp(1.0, -1.0, t),
          );
          if (secondActor && t > 0.72) {
            secondActor.position.x = 0.85 + Math.sin(t * 50) * 0.16;
          }
        } else {
          vfxBall.position.set(
            THREE.MathUtils.lerp(0.85, -0.9, t),
            1.2 + Math.sin(t * Math.PI) * 0.4,
            THREE.MathUtils.lerp(-1.0, 1.1, t),
          );
          if (mainActor && t > 0.72) {
            mainActor.position.x = -0.95 + Math.sin(t * 50) * 0.16;
          }
        }
        vfxBall.rotation.x += dt * 12;
        vfxBall.rotation.y += dt * 10;
        if (vfxTimer <= 0) {
          clearGroup(vfxGroup);
          vfxBall = null;
          if (mainActor && p.mode === 'battle') mainActor.position.x = -0.95;
          if (secondActor && p.mode === 'battle') secondActor.position.x = 0.85;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      clearGroup(actorsGroup);
      clearGroup(vfxGroup);
      clearGroup(trailGroup);
      clearGroup(burstGroup);
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full touch-none select-none overflow-hidden ${className}`}
    />
  );
};
