import * as THREE from 'three';
import { getSpeciesPalette } from '../data/shinyPalettes';
import type { BallType, PokemonSpecies } from '../types/game';

// Shared 3-band anime cel-shading gradient map for crisp anime 3D lighting!
let cachedToonGradient: THREE.DataTexture | null = null;
function getAnimeToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([
    155, 155, 155, 255, // crisp anime shadow band
    220, 220, 220, 255, // clean midtone band
    255, 255, 255, 255, // bright highlight band
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

// Shared reusable GPU materials (drastically cuts WebGL shader compiles & state switches!)
const SHARED_TOON_MATS = new Map<string, THREE.MeshToonMaterial>();
const SHARED_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x111827,
  side: THREE.BackSide,
});
SHARED_OUTLINE_MAT.userData.shared = true;

const SHARED_WHITE_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
SHARED_WHITE_MAT.userData.shared = true;

const SHARED_DARK_MAT = new THREE.MeshBasicMaterial({ color: 0x09090b });
SHARED_DARK_MAT.userData.shared = true;

const SHARED_PINK_MAT = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
SHARED_PINK_MAT.userData.shared = true;

function animeMat(
  hex: string,
  opts: { emissive?: string; emissiveIntensity?: number; transparent?: boolean; opacity?: number } = {},
) {
  const key = `${hex}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 0}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}`;
  const cached = SHARED_TOON_MATS.get(key);
  if (cached) return cached;
  const mat = new THREE.MeshToonMaterial({
    color: new THREE.Color(hex),
    gradientMap: getAnimeToonGradient(),
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  mat.userData.shared = true;
  SHARED_TOON_MATS.set(key, mat);
  return mat;
}

/**
 * Attaches an animated 3D orbiting cluster of golden & diamond-white star sparkles
 * around any Shiny Pokémon (rotated & twinkled in ThreePokemonStage and WorldMap3D).
 */
function attachShinySparkles(root: THREE.Group): void {
  const sparkleGroup = new THREE.Group();
  sparkleGroup.name = 'animated_shiny_sparkles';

  const goldStarMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.4,
  });
  const diamondStarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.8,
    roughness: 0.08,
    metalness: 0.25,
  });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const radius = 0.88 + (i % 2) * 0.24;
    const y = 0.45 + ((i * 0.27) % 1.45);
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(i % 2 === 0 ? 0.085 : 0.06, 0),
      i % 2 === 0 ? goldStarMat : diamondStarMat,
    );
    star.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    star.scale.set(0.7, 1.55, 0.7);
    star.userData = { baseY: y, phase: i * 0.9 };
    sparkleGroup.add(star);
  }

  root.add(sparkleGroup);
}

function pbrMat(hex: string, opts: { roughness?: number; metalness?: number; emissive?: string; emissiveIntensity?: number } = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness: opts.roughness ?? 0.25,
    metalness: opts.metalness ?? 0.6,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

/**
 * Adds a subtle inverted-hull dark ink outline around major silhouettes for authentic 3D anime linework.
 */
function addOutlinedMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
  rot: [number, number, number] = [0, 0, 0],
  outlineScale = 1.032,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...pos);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  parent.add(mesh);

  if (outlineScale > 1.0) {
    const outline = new THREE.Mesh(geometry, SHARED_OUTLINE_MAT);
    outline.position.set(...pos);
    outline.scale.set(scale[0] * outlineScale, scale[1] * outlineScale, scale[2] * outlineScale);
    outline.rotation.set(...rot);
    parent.add(outline);
  }
  return mesh;
}

/**
 * Expressive 3D Anime Eyes with colored iris, deep pupil, crisp white specular catchlights,
 * optional fierce brows, cute nose, and smiling/grinning mouth!
 */
function addAnimeFace(
  parent: THREE.Group,
  opts: {
    y: number;
    z: number;
    sep: number;
    eyeSize: number;
    irisHex: string;
    fierce?: boolean;
    closed?: boolean;
    mouth?: 'smile' | 'cat' | 'grin' | 'open' | 'none';
    mouthYOffset?: number;
    noseHex?: string;
    cheekHex?: string;
    cheekOffset?: [number, number, number];
  },
) {
  const whiteMat = SHARED_WHITE_MAT;
  const irisMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(opts.irisHex) });
  const darkMat = SHARED_DARK_MAT;
  const pinkMat = SHARED_PINK_MAT;

  if (opts.closed) {
    // Peaceful curved closed anime eyes (Snorlax / Jigglypuff sleep)
    const barGeo = new THREE.CapsuleGeometry(opts.eyeSize * 0.2, opts.eyeSize * 1.4, 4, 8);
    [-1, 1].forEach((side) => {
      const lid = new THREE.Mesh(barGeo, darkMat);
      lid.position.set(side * opts.sep, opts.y, opts.z);
      lid.rotation.z = Math.PI / 2;
      parent.add(lid);
    });
  } else {
    const scleraGeo = new THREE.SphereGeometry(opts.eyeSize, 14, 12);
    const irisGeo = new THREE.SphereGeometry(opts.eyeSize * 0.72, 12, 10);
    const pupilGeo = new THREE.SphereGeometry(opts.eyeSize * 0.44, 10, 8);
    const glintGeo = new THREE.SphereGeometry(opts.eyeSize * 0.24, 8, 8);
    const glint2Geo = new THREE.SphereGeometry(opts.eyeSize * 0.12, 8, 8);

    [-1, 1].forEach((side) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * opts.sep, opts.y, opts.z);

      const sclera = new THREE.Mesh(scleraGeo, whiteMat);
      sclera.scale.set(0.86, 1.18, 0.48);
      eyeGroup.add(sclera);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(0.84, 1.14, 0.48);
      iris.position.set(-side * opts.eyeSize * 0.08, -opts.eyeSize * 0.02, opts.eyeSize * 0.24);
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, darkMat);
      pupil.scale.set(0.8, 1.1, 0.46);
      pupil.position.set(-side * opts.eyeSize * 0.08, -opts.eyeSize * 0.02, opts.eyeSize * 0.36);
      eyeGroup.add(pupil);

      // Iconic anime white specular sparkle catchlights!
      const glint = new THREE.Mesh(glintGeo, whiteMat);
      glint.position.set(side * opts.eyeSize * 0.22, opts.eyeSize * 0.34, opts.eyeSize * 0.48);
      eyeGroup.add(glint);

      const glint2 = new THREE.Mesh(glint2Geo, whiteMat);
      glint2.position.set(-side * opts.eyeSize * 0.2, -opts.eyeSize * 0.28, opts.eyeSize * 0.46);
      eyeGroup.add(glint2);

      if (opts.fierce) {
        const brow = new THREE.Mesh(
          new THREE.BoxGeometry(opts.eyeSize * 1.9, opts.eyeSize * 0.32, opts.eyeSize * 0.45),
          darkMat,
        );
        brow.position.set(0, opts.eyeSize * 0.96, opts.eyeSize * 0.22);
        brow.rotation.z = side * 0.38;
        eyeGroup.add(brow);
      }

      parent.add(eyeGroup);
    });
  }

  // Optional tiny anime nose
  if (opts.noseHex) {
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(opts.eyeSize * 0.32, opts.eyeSize * 0.4, 3),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(opts.noseHex) }),
    );
    nose.position.set(0, opts.y - opts.eyeSize * 0.55, opts.z + opts.eyeSize * 0.52);
    nose.rotation.x = Math.PI;
    parent.add(nose);
  }

  // Optional glowing cheeks (Pikachu / Raichu / Clefairy)
  if (opts.cheekHex && opts.cheekOffset) {
    const cMat = animeMat(opts.cheekHex, { emissive: opts.cheekHex, emissiveIntensity: 0.25 });
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(opts.eyeSize * 1.18, 12, 10), cMat);
      cheek.position.set(
        side * opts.cheekOffset![0],
        opts.y + opts.cheekOffset![1],
        opts.z + opts.cheekOffset![2],
      );
      cheek.scale.set(1.0, 0.92, 0.42);
      parent.add(cheek);
    });
  }

  // Expressive anime mouth
  const my = opts.y - (opts.mouthYOffset ?? opts.eyeSize * 1.45);
  const mz = opts.z + opts.eyeSize * 0.38;
  if (opts.mouth === 'smile') {
    const smile = new THREE.Mesh(new THREE.TorusGeometry(opts.eyeSize * 1.05, opts.eyeSize * 0.14, 8, 16, Math.PI), darkMat);
    smile.position.set(0, my + opts.eyeSize * 0.35, mz);
    smile.rotation.z = Math.PI;
    parent.add(smile);
  } else if (opts.mouth === 'cat') {
    [-1, 1].forEach((side) => {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(opts.eyeSize * 0.52, opts.eyeSize * 0.12, 8, 12, Math.PI), darkMat);
      arc.position.set(side * opts.eyeSize * 0.5, my + opts.eyeSize * 0.15, mz);
      arc.rotation.z = Math.PI;
      parent.add(arc);
    });
  } else if (opts.mouth === 'open') {
    const mouthBg = new THREE.Mesh(new THREE.SphereGeometry(opts.eyeSize * 0.95, 12, 10), pinkMat);
    mouthBg.scale.set(1.15, 0.72, 0.35);
    mouthBg.position.set(0, my, mz - 0.02);
    parent.add(mouthBg);
    const topLip = new THREE.Mesh(new THREE.BoxGeometry(opts.eyeSize * 2.1, opts.eyeSize * 0.18, opts.eyeSize * 0.2), darkMat);
    topLip.position.set(0, my + opts.eyeSize * 0.34, mz + 0.02);
    parent.add(topLip);
  } else if (opts.mouth === 'grin') {
    // Iconic Gengar wide white crescent grin with tooth dividers
    const grin = new THREE.Mesh(new THREE.TorusGeometry(opts.eyeSize * 2.6, opts.eyeSize * 0.52, 8, 22, Math.PI * 0.85), whiteMat);
    grin.position.set(0, my + opts.eyeSize * 1.15, mz - 0.05);
    grin.rotation.z = Math.PI * 1.075;
    parent.add(grin);
    for (let i = -2; i <= 2; i++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(opts.eyeSize * 0.14, opts.eyeSize * 0.85, opts.eyeSize * 0.3), darkMat);
      line.position.set(i * opts.eyeSize * 0.82, my - opts.eyeSize * 1.2 + Math.abs(i) * opts.eyeSize * 0.28, mz + opts.eyeSize * 0.32);
      parent.add(line);
    }
  }
}

/**
 * Builds an anime cel-shaded composite 3D sculpture for all 151 Generation 1 Pokémon.
 * Grounded at y = 0 with iconic 1-to-1 anime-inspired silhouettes, eyes, markings & outlines.
 */
export function buildPokemonModel(species: PokemonSpecies, isShiny = false): THREE.Group {
  const root = buildPokemonBody(species, isShiny);
  if (isShiny) {
    attachShinySparkles(root);
  }
  return root;
}

function buildPokemonBody(species: PokemonSpecies, isShiny = false): THREE.Group {
  const root = new THREE.Group();
  root.name = `pokemon_${species.id}`;

  const pal = getSpeciesPalette(species, isShiny);
  const primary = animeMat(pal.primary);
  const secondary = animeMat(pal.secondary);
  const accent = animeMat(pal.accent);
  const darkMat = animeMat('#18181b');
  const whiteMat = animeMat('#ffffff');
  const creamMat = animeMat('#fef3c7');
  const glowAccent = animeMat(pal.accent, {
    emissive: pal.accent,
    emissiveIntensity: 0.7,
  });

  const id = species.id;

  // =========================================================================
  // SPECIAL RESEARCH STANDALONE 3D SCULPTURE: #778 Mimikyu
  // =========================================================================
  if (id === 778) {
    const clothMat = animeMat(isShiny ? '#d4d4d8' : '#e8deb5');
    const clothShadowMat = animeMat(isShiny ? '#a1a1aa' : '#cfc28f');
    const shadowBodyMat = animeMat('#18181b');
    const crayonBlackMat = animeMat('#1e1b24');
    const cheekMat = animeMat(isShiny ? '#9ca3af' : '#f97316');
    const woodMat = animeMat('#8b5a2b');
    const eyeGlowMat = animeMat('#fef08a', { emissive: '#fde047', emissiveIntensity: 0.9 });

    // Dark shadowy wispy base peeking beneath the cloth hem
    const shadowBase = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 14), shadowBodyMat);
    shadowBase.position.set(0, 0.16, 0);
    root.add(shadowBase);

    // Ragged cream cloth cloak torso
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.32, 0.48, 0.72, 16), clothMat, [0, 0.56, 0], [1.0, 1.0, 0.92]);

    // Tattered cloth hem scallops around bottom edge
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const flap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 6), i % 2 === 0 ? clothMat : clothShadowMat);
      flap.position.set(Math.cos(a) * 0.41, 0.22, Math.sin(a) * 0.38);
      flap.rotation.z = Math.PI;
      root.add(flap);
    }

    // Mimikyu's real glowing dark-ringed eyes peeking through the torso cloth
    [-0.12, 0.12].forEach((ex) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), shadowBodyMat);
      socket.scale.set(0.85, 1.15, 0.55);
      socket.position.set(ex, 0.58, 0.38);
      root.add(socket);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeGlowMat);
      glint.position.set(ex, 0.59, 0.425);
      root.add(glint);
    });

    // Crooked Pikachu-rag head group (signature head tilt!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0.04, 1.18, 0.04);
    headGroup.rotation.z = -0.18;

    addOutlinedMesh(headGroup, new THREE.SphereGeometry(0.42, 20, 18), clothMat, [0, 0, 0], [1.06, 0.94, 0.96]);

    // Left ear (upright, slightly crooked, black tip)
    const leftEar = new THREE.Group();
    leftEar.position.set(-0.24, 0.34, 0);
    leftEar.rotation.z = 0.28;
    addOutlinedMesh(leftEar, new THREE.ConeGeometry(0.115, 0.56, 12), clothMat, [0, 0.22, 0]);
    const leftTip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.22, 12), crayonBlackMat);
    leftTip.position.set(0, 0.41, 0);
    leftEar.add(leftTip);
    headGroup.add(leftEar);

    // Right ear (signature bent / floppy ear!)
    const rightEar = new THREE.Group();
    rightEar.position.set(0.24, 0.32, 0);
    rightEar.rotation.z = -0.82;
    addOutlinedMesh(rightEar, new THREE.ConeGeometry(0.115, 0.58, 12), clothMat, [0, 0.23, 0]);
    const rightTip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.22, 12), crayonBlackMat);
    rightTip.position.set(0, 0.42, 0);
    rightEar.add(rightTip);
    headGroup.add(rightEar);

    // Hand-drawn crayon scribble eyes on cloth head
    [-0.16, 0.16].forEach((cx, idx) => {
      const scribbleEye = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.02, 8, 16), crayonBlackMat);
      scribbleEye.position.set(cx, 0.06, 0.39);
      scribbleEye.scale.set(0.85, 1.25, 0.6);
      scribbleEye.rotation.z = idx === 0 ? 0.18 : -0.15;
      headGroup.add(scribbleEye);

      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), crayonBlackMat);
      dot.position.set(cx, 0.06, 0.395);
      headGroup.add(dot);
    });

    // Orange crayon scribbled cheeks
    [-0.27, 0.27].forEach((cx) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), cheekMat);
      cheek.scale.set(1.05, 0.85, 0.35);
      cheek.position.set(cx, -0.08, 0.34);
      headGroup.add(cheek);
    });

    // Zig-zag crayon mouth
    for (let i = -2; i <= 2; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.02), crayonBlackMat);
      seg.position.set(i * 0.052, -0.12 + (i % 2 === 0 ? 0.018 : -0.018), 0.4);
      seg.rotation.z = i % 2 === 0 ? 0.55 : -0.55;
      headGroup.add(seg);
    }

    root.add(headGroup);

    // Iconic wooden lightning-bolt stick tail!
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0.02, 0.38, -0.4);
    tailGroup.rotation.y = 0.25;
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.05), woodMat);
    t1.position.set(0, 0.1, -0.06);
    t1.rotation.x = -0.55;
    tailGroup.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.3, 0.05), woodMat);
    t2.position.set(0.08, 0.26, -0.18);
    t2.rotation.z = -0.55;
    t2.rotation.x = -0.3;
    tailGroup.add(t2);
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.05), woodMat);
    t3.position.set(0.14, 0.5, -0.26);
    t3.rotation.z = 0.25;
    t3.rotation.x = -0.22;
    tailGroup.add(t3);
    root.add(tailGroup);

    // Subtle spectral Ghost/Fairy violet aura ring beneath Mimikyu
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.022, 10, 32),
      animeMat('#a855f7', { emissive: '#a855f7', emissiveIntensity: 0.9, transparent: true, opacity: 0.65 }),
    );
    aura.rotation.x = Math.PI / 2;
    aura.position.y = 0.08;
    aura.name = 'animated_aura';
    root.add(aura);

    root.scale.setScalar(1.06);
    return root;
  }

  // =========================================================================
  // ICONIC DEDICATED 3D ANIME SCULPTURES (GENERATION 1)
  // =========================================================================

  // #001 Bulbasaur / #002 Ivysaur / #003 Venusaur
  if (id === 1 || id === 2 || id === 3) {
    const scale = id === 1 ? 0.94 : id === 2 ? 1.06 : 1.24;
    const skinMat = animeMat(isShiny ? pal.primary : '#5ec9b0');
    const spotMat = animeMat(isShiny ? '#4d7c0f' : '#157a6e');
    const bulbMat = animeMat(isShiny ? pal.secondary : '#43a047');
    const flowerMat = animeMat(isShiny ? pal.accent : '#f43f5e');

    addOutlinedMesh(root, new THREE.SphereGeometry(0.68, 22, 18), skinMat, [0, 0.58, -0.04], [1.08, 0.78, 1.22]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.48, 20, 18), skinMat, [0, 0.72, 0.68], [1.14, 0.86, 0.94]);

    // Iconic dark-teal forehead & body spots
    [
      [0.14, 1.02, 0.96, 0.11],
      [-0.22, 0.96, 0.88, 0.08],
      [0.48, 0.66, 0.25, 0.12],
      [-0.48, 0.68, 0.18, 0.11],
    ].forEach(([sx, sy, sz, sr]) => {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(sr, 10, 8), spotMat);
      spot.scale.set(1, 1, 0.35);
      spot.position.set(sx, sy, sz);
      root.add(spot);
    });

    addAnimeFace(root, {
      y: 0.76,
      z: 1.08,
      sep: 0.22,
      eyeSize: 0.105,
      irisHex: '#dc2626',
      fierce: id >= 2,
      mouth: 'open',
      mouthYOffset: 0.18,
    });

    // Triangular pointed ears
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.32, 10), skinMat, [s * 0.34, 1.08, 0.62], [1, 1, 0.7], [0.1, 0, -s * 0.42]);
    });

    // 4 stout clawed legs
    [
      [-0.42, 0.24, 0.44],
      [0.42, 0.24, 0.44],
      [-0.46, 0.24, -0.4],
      [0.46, 0.24, -0.4],
    ].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.16, 0.19, 0.48, 12), skinMat, [lx, ly, lz]);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 6), whiteMat);
        claw.position.set(lx + c * 0.06, 0.05, lz + 0.18);
        claw.rotation.x = Math.PI / 2.2;
        root.add(claw);
      }
    });

    // Ribbed Bulbasaur Garlic Bulb / Ivysaur Bud / Venusaur Palm Flower
    addOutlinedMesh(root, new THREE.SphereGeometry(0.54, 16, 14), bulbMat, [0, 1.06, -0.18], [1.05, 0.92, 1.05]);
    addOutlinedMesh(root, new THREE.ConeGeometry(0.46, 0.65, 10), bulbMat, [0, 1.44, -0.22], [1, 1, 1], [-0.18, 0, 0]);

    if (id >= 2) {
      // Broad green leaves radiating beneath the flower
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        addOutlinedMesh(
          root,
          new THREE.SphereGeometry(0.32, 10, 8),
          bulbMat,
          [Math.cos(ang) * 0.52, 1.24, -0.18 + Math.sin(ang) * 0.52],
          [1.55, 0.18, 0.72],
          [0, -ang, 0.25],
          1.02,
        );
      }
      // Blooming pink-red petals
      const petalCount = id === 3 ? 6 : 5;
      for (let i = 0; i < petalCount; i++) {
        const ang = (i / petalCount) * Math.PI * 2;
        addOutlinedMesh(
          root,
          new THREE.SphereGeometry(id === 3 ? 0.34 : 0.22, 12, 10),
          flowerMat,
          [Math.cos(ang) * (id === 3 ? 0.54 : 0.32), id === 3 ? 1.66 : 1.56, -0.2 + Math.sin(ang) * (id === 3 ? 0.54 : 0.32)],
          [1.35, 0.22, 0.95],
          [0, -ang, id === 3 ? 0.15 : 0.55],
          1.02,
        );
      }
      if (id === 3) {
        const stamen = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 12), animeMat('#facc15'));
        stamen.position.set(0, 1.72, -0.2);
        root.add(stamen);
      }
    }
    root.scale.setScalar(scale);
    return root;
  }

  // #004 Charmander / #005 Charmeleon / #006 Charizard (Shiny Charizard = Iconic Jet-Black + Crimson Wings!)
  if (id === 4 || id === 5 || id === 6) {
    const isCharizard = id === 6;
    const isCharmeleon = id === 5;
    const bodyHex = isShiny ? pal.primary : isCharmeleon ? '#dc2626' : '#f97316';
    const skinMat = animeMat(bodyHex);
    const wingInnerMat = animeMat(isShiny ? pal.secondary : '#0d9488');

    // Pear-shaped anime lizard torso + curved neck
    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 20, 18), skinMat, [0, 0.72, 0], [0.95, 1.18, 0.92]);
    if (isCharizard) {
      // Longer regal Charizard neck
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.2, 0.28, 0.65, 14), skinMat, [0, 1.45, 0.08], [1, 1, 1], [0.18, 0, 0]);
    }

    // Cream underbelly patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 14), creamMat);
    belly.scale.set(0.92, 1.16, 0.52);
    belly.position.set(0, 0.7, 0.24);
    root.add(belly);

    // Sculpted anime head & muzzle snout
    const headY = isCharizard ? 1.88 : 1.42;
    const headZ = isCharizard ? 0.2 : 0.14;
    addOutlinedMesh(root, new THREE.SphereGeometry(0.35, 18, 16), skinMat, [0, headY, headZ], [0.95, 0.92, 1.05]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.26, 16, 14), skinMat, [0, headY - 0.05, headZ + 0.28], [0.95, 0.72, 1.15]);

    addAnimeFace(root, {
      y: headY + 0.05,
      z: headZ + 0.34,
      sep: 0.17,
      eyeSize: 0.088,
      irisHex: '#0d9488',
      fierce: id >= 5,
      mouth: 'smile',
      mouthYOffset: 0.18,
    });

    // Muscular legs + clawed arms
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.15, 0.26, 8, 12), skinMat, [s * 0.28, 0.26, 0.06]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.16, 12, 10), skinMat, [s * 0.28, 0.09, 0.18], [0.9, 0.55, 1.35]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.1, 0.28, 8, 10), skinMat, [s * 0.44, 0.98, 0.16], [1, 1, 1], [-0.35, 0, s * 0.58]);
      for (let c = -1; c <= 1; c++) {
        const toe = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), whiteMat);
        toe.position.set(s * 0.28 + c * 0.055, 0.07, 0.36);
        toe.rotation.x = Math.PI / 2;
        root.add(toe);
      }
    });

    // Sweeping anime tail with bright layered flickering flame!
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.44, -0.26),
      new THREE.Vector3(0, 0.38, -0.78),
      new THREE.Vector3(0.26, 0.76, -1.08),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(tailCurve, 16, 0.12, 10, false), skinMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);

    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.54, 12),
      animeMat('#f97316', { emissive: '#ff4500', emissiveIntensity: 1.1 }),
    );
    flameOuter.position.set(0.26, 1.04, -1.08);
    flameOuter.name = 'animated_flame';
    root.add(flameOuter);

    const flameCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 10),
      animeMat('#fef08a', { emissive: '#facc15', emissiveIntensity: 1.4 }),
    );
    flameCore.position.set(0.26, 0.92, -1.08);
    root.add(flameCore);

    if (isCharizard) {
      // Iconic anime Charizard teal-green inner wings with orange top bone ridge!
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(1.38, 0.88);
      wingShape.lineTo(1.18, -0.18);
      wingShape.lineTo(0.78, 0.04);
      wingShape.lineTo(0.45, -0.32);
      wingShape.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018 });
      [-1, 1].forEach((s) => {
        const wingGroup = new THREE.Group();
        wingGroup.position.set(s * 0.22, 1.2, -0.28);
        wingGroup.rotation.y = -s * 0.35;
        wingGroup.name = s === -1 ? 'wing_left' : 'wing_right';

        const membrane = new THREE.Mesh(wingGeo, wingInnerMat);
        membrane.scale.x = s;
        wingGroup.add(membrane);

        // Orange upper wing arm + horn tip
        const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1.45, 6, 10), skinMat);
        ridge.position.set(s * 0.66, 0.44, 0.04);
        ridge.rotation.z = -s * 0.98;
        wingGroup.add(ridge);
        root.add(wingGroup);

        // Twin swept dragon horns
        addOutlinedMesh(root, new THREE.ConeGeometry(0.065, 0.42, 8), skinMat, [s * 0.18, headY + 0.34, headZ - 0.16], [1, 1, 1], [-0.85, 0, -s * 0.15]);
      });
      root.scale.setScalar(1.18);
    } else if (isCharmeleon) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.38, 8), skinMat, [0, headY + 0.3, headZ - 0.16], [1, 1, 1], [-0.85, 0, 0]);
      root.scale.setScalar(1.04);
    } else {
      root.scale.setScalar(0.92);
    }
    return root;
  }

  // #007 Squirtle / #008 Wartortle / #009 Blastoise (Shiny = Violet-Blue + Bright Emerald Shell!)
  if (id === 7 || id === 8 || id === 9) {
    const scale = id === 7 ? 0.92 : id === 8 ? 1.06 : 1.24;
    const blueHex = isShiny ? pal.primary : id === 7 ? '#5cc8f0' : id === 8 ? '#6388f5' : '#2563eb';
    const skinMat = animeMat(blueHex);
    const shellMat = animeMat(isShiny ? pal.secondary : '#9a4e26');

    // Front cream plastron belly + back brown armored shell with crisp white rim
    addOutlinedMesh(root, new THREE.SphereGeometry(0.52, 20, 16), creamMat, [0, 0.78, 0.1], [0.96, 1.12, 0.78]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.58, 20, 16), shellMat, [0, 0.82, -0.16], [1.02, 1.16, 0.78]);

    const shellRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 10, 26), whiteMat);
    shellRim.position.set(0, 0.82, -0.02);
    shellRim.scale.set(1.0, 1.14, 1.0);
    root.add(shellRim);

    // Rounded cute Squirtle head
    addOutlinedMesh(root, new THREE.SphereGeometry(0.38, 20, 18), skinMat, [0, 1.44, 0.18], [1.02, 0.96, 1.05]);
    addAnimeFace(root, {
      y: 1.48,
      z: 0.52,
      sep: 0.16,
      eyeSize: 0.09,
      irisHex: '#8b2e16',
      fierce: id === 9,
      mouth: 'smile',
      mouthYOffset: 0.16,
    });

    // Legs & arms
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.15, 0.26, 8, 12), skinMat, [s * 0.28, 0.24, 0.06]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.12, 0.28, 8, 10), skinMat, [s * 0.52, 0.94, 0.16], [1, 1, 1], [-0.2, 0, s * 0.55]);
    });

    // Swirled squirrel-like tail (fluffy cloud white for Wartortle!)
    const tailMat = id === 8 ? animeMat('#dbeafe') : skinMat;
    addOutlinedMesh(root, new THREE.TorusGeometry(0.26, 0.12, 10, 20, Math.PI * 1.55), tailMat, [0, 0.48, -0.66], [1, 1, 1], [0, Math.PI / 2, 0]);

    if (id === 8) {
      // Wartortle feathery wing ears
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.45, 6), animeMat('#dbeafe'), [s * 0.42, 1.64, 0.08], [0.5, 1, 1.2], [-0.35, 0, -s * 0.65]);
      });
    }

    if (id === 9) {
      // Blastoise gleaming twin metallic hydro cannons
      const steel = pbrMat('#cbd5e1', { metalness: 0.88, roughness: 0.16 });
      const bore = darkMat;
      [-1, 1].forEach((s) => {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.62, 16), steel);
        cannon.position.set(s * 0.38, 1.48, -0.12);
        cannon.rotation.x = 0.68;
        cannon.rotation.z = -s * 0.18;
        root.add(cannon);

        const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 14), bore);
        muzzle.position.set(s * 0.43, 1.7, 0.07);
        muzzle.rotation.x = 0.68;
        muzzle.rotation.z = -s * 0.18;
        root.add(muzzle);
      });
    }
    root.scale.setScalar(scale);
    return root;
  }

  // #025 Pikachu / #026 Raichu (Shiny = Rich Golden-Orange!)
  if (id === 25 || id === 26) {
    const isRaichu = id === 26;
    const bodyMat = animeMat(isShiny ? pal.primary : isRaichu ? '#f59e0b' : '#facc15');
    const brownMat = animeMat('#78350f');

    // Plump pear-shaped Pikachu body
    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 22, 18), bodyMat, [0, 0.58, 0], [0.98, 1.18, 0.9]);
    if (isRaichu) {
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), whiteMat);
      belly.scale.set(0.92, 1.05, 0.48);
      belly.position.set(0, 0.56, 0.24);
      root.add(belly);
    } else {
      // Pikachu's two iconic brown back stripes!
      [0.48, 0.72].forEach((sy) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.16), brownMat);
        stripe.position.set(0, sy, -0.36);
        root.add(stripe);
      });
    }

    // Round expressive anime head
    addOutlinedMesh(root, new THREE.SphereGeometry(0.41, 22, 20), bodyMat, [0, 1.18, 0.05], [1.04, 0.96, 0.98]);

    addAnimeFace(root, {
      y: 1.24,
      z: 0.42,
      sep: 0.16,
      eyeSize: 0.082,
      irisHex: '#09090b',
      noseHex: '#18181b',
      mouth: 'cat',
      mouthYOffset: 0.14,
      cheekHex: isRaichu ? '#fde047' : '#ef4444',
      cheekOffset: [0.28, -0.1, -0.06],
    });

    // Long pointed black-tipped Pikachu ears + arms + feet
    [-1, 1].forEach((s) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(s * 0.22, 1.48, 0.0);
      earPivot.rotation.z = -s * (s === 1 ? 0.48 : 0.28); // Cute asymmetrical anime tilt!
      addOutlinedMesh(earPivot, new THREE.ConeGeometry(0.11, 0.58, 12), bodyMat, [0, 0.26, 0]);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.23, 12), darkMat);
      tip.position.set(0, 0.46, 0);
      earPivot.add(tip);
      root.add(earPivot);

      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.085, 0.2, 8, 10), bodyMat, [s * 0.4, 0.76, 0.24], [1, 1, 1], [-0.45, 0, s * 0.5]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.13, 12, 10), bodyMat, [s * 0.22, 0.08, 0.16], [0.82, 0.52, 1.55]);
    });

    // Iconic Lightning-Bolt Tail (brown base + bright yellow bolt!)
    const bolt = new THREE.Shape();
    bolt.moveTo(0, 0);
    bolt.lineTo(0.14, 0.36);
    bolt.lineTo(-0.04, 0.4);
    bolt.lineTo(0.2, 0.94);
    bolt.lineTo(0.56, 0.78);
    bolt.lineTo(0.28, 0.44);
    bolt.lineTo(0.4, 0.38);
    bolt.lineTo(0.18, -0.02);
    bolt.closePath();
    const tailGeo = new THREE.ExtrudeGeometry(bolt, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
    addOutlinedMesh(root, tailGeo, bodyMat, [0.06, 0.36, -0.44], [1, 1, 1], [0, -Math.PI / 2.25, 0], 1.03);
    const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), brownMat);
    tailBase.position.set(0, 0.4, -0.45);
    root.add(tailBase);

    root.scale.setScalar(isRaichu ? 1.12 : 0.95);
    return root;
  }

  // #133 Eevee & Eeveelutions (Shiny: Silver Eevee, Magenta Vaporeon, Lime Jolteon, Gold Flareon!)
  if (id >= 133 && id <= 136) {
    const coatHex = isShiny ? pal.primary : id === 133 ? '#c0844b' : id === 134 ? '#38bdf8' : id === 135 ? '#facc15' : '#f97316';
    const ruffHex = isShiny ? pal.secondary : id === 133 ? '#fef3c7' : id === 134 ? '#e0f2fe' : id === 135 ? '#ffffff' : '#fde047';
    const coatMat = animeMat(coatHex);
    const ruffMat = animeMat(ruffHex);

    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.32, 0.56, 12, 16), coatMat, [0, 0.62, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    // Fluffy iconic neck ruff / collar
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      addOutlinedMesh(
        root,
        new THREE.SphereGeometry(0.22, 12, 10),
        ruffMat,
        [Math.cos(ang) * 0.26, 0.84 + Math.sin(ang) * 0.14, 0.36],
        [1.1, 1.1, 0.85],
        [0, 0, 0],
        1.02,
      );
    }

    addOutlinedMesh(root, new THREE.SphereGeometry(0.35, 18, 16), coatMat, [0, 1.1, 0.54]);
    addAnimeFace(root, {
      y: 1.14,
      z: 0.86,
      sep: 0.14,
      eyeSize: 0.082,
      irisHex: id === 133 ? '#78350f' : '#1e293b',
      noseHex: '#18181b',
      mouth: 'cat',
      mouthYOffset: 0.14,
    });

    // Huge expressive fox ears
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.58, 10), coatMat, [s * 0.28, 1.54, 0.48], [1, 1, 0.45], [0, 0, -s * 0.46]);
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 8), darkMat);
      innerEar.position.set(s * 0.28, 1.52, 0.53);
      innerEar.rotation.z = -s * 0.46;
      root.add(innerEar);
    });

    // 4 slender legs
    [
      [-0.22, 0.26, 0.32],
      [0.22, 0.26, 0.32],
      [-0.22, 0.26, -0.32],
      [0.22, 0.26, -0.32],
    ].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.085, 0.34, 8, 10), coatMat, [lx, ly, lz]);
    });

    // Fluffy cream-tipped fox tail (or Vaporeon mermaid tail!)
    addOutlinedMesh(root, new THREE.ConeGeometry(0.28, 0.82, 12), coatMat, [0, 0.92, -0.72], [1, 1, 1], [-0.72, 0, 0]);
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 10), ruffMat);
    tailTip.position.set(0, 1.18, -0.96);
    tailTip.rotation.x = -0.72;
    root.add(tailTip);

    root.scale.setScalar(id === 133 ? 0.94 : 1.06);
    return root;
  }

  // #092 Gastly / #093 Haunter / #094 Gengar (Shiny: Cyan Gas & Silver-White Gengar!)
  if (id === 92 || id === 93 || id === 94) {
    const ghostMat = animeMat(isShiny ? pal.primary : id === 94 ? '#581c87' : id === 93 ? '#6b21a8' : '#1e1b4b');
    const gasColor = isShiny ? '#38bdf8' : '#a855f7';
    const gasMat = animeMat(gasColor, { emissive: isShiny ? '#0284c7' : '#9333ea', emissiveIntensity: 0.75, transparent: true, opacity: 0.45 });

    addOutlinedMesh(root, new THREE.SphereGeometry(id === 94 ? 0.68 : 0.56, 22, 18), ghostMat, [0, id === 94 ? 0.88 : 1.12, 0], [1.08, id === 94 ? 1.05 : 1.0, 0.98]);

    addAnimeFace(root, {
      y: id === 94 ? 1.02 : 1.2,
      z: id === 94 ? 0.62 : 0.52,
      sep: 0.24,
      eyeSize: 0.115,
      irisHex: '#ef4444',
      fierce: true,
      mouth: 'grin',
      mouthYOffset: 0.22,
    });

    if (id === 92) {
      // Gastly swirling purple gas aura
      const aura = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.14, 10, 28), gasMat);
      aura.position.set(0, 1.12, -0.1);
      aura.name = 'animated_aura';
      root.add(aura);
    } else {
      // Sharp pointed ears + spiky crown
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.18, 0.56, 10), ghostMat, [s * 0.48, id === 94 ? 1.56 : 1.65, -0.05], [1, 1, 0.75], [0, 0, -s * 0.45]);
      });
      for (let i = -1; i <= 1; i++) {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.34, 8), ghostMat, [i * 0.16, id === 94 ? 1.6 : 1.68, -0.12], [1, 1, 1], [-0.25, 0, -i * 0.2]);
      }
      if (id === 94) {
        // Gengar stubby legs, arms, and tail
        [-1, 1].forEach((s) => {
          addOutlinedMesh(root, new THREE.CapsuleGeometry(0.17, 0.28, 8, 10), ghostMat, [s * 0.38, 0.24, 0.08]);
          addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.32, 8, 10), ghostMat, [s * 0.68, 0.88, 0.14], [1, 1, 1], [0, 0, s * 0.65]);
        });
        addOutlinedMesh(root, new THREE.ConeGeometry(0.24, 0.52, 10), ghostMat, [0, 0.42, -0.72], [1, 1, 1], [-1.15, 0, 0]);
      } else {
        // Haunter floating detached clawed hands!
        [-1, 1].forEach((s) => {
          addOutlinedMesh(root, new THREE.SphereGeometry(0.18, 10, 10), ghostMat, [s * 0.88, 0.92, 0.42]);
        });
      }
    }
    return root;
  }

  // #039 Jigglypuff / #040 Wigglytuff (Shiny = Lilac-Pink + Emerald Green Eyes!)
  if (id === 39 || id === 40) {
    const pinkMat = animeMat(isShiny ? pal.primary : '#f9a8d4');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.62, 24, 20), pinkMat, [0, 0.72, 0], [1, id === 40 ? 1.24 : 1.0, 0.98]);
    // Signature forehead hair curl!
    addOutlinedMesh(root, new THREE.TorusGeometry(0.18, 0.09, 10, 18, Math.PI * 1.45), pinkMat, [0, id === 40 ? 1.48 : 1.32, 0.24]);
    addAnimeFace(root, {
      y: id === 40 ? 0.95 : 0.8,
      z: 0.58,
      sep: 0.23,
      eyeSize: 0.14,
      irisHex: isShiny ? '#22c55e' : '#06b6d4',
      mouth: 'smile',
      mouthYOffset: 0.24,
    });
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.16, id === 40 ? 0.65 : 0.34, 10), pinkMat, [s * 0.42, id === 40 ? 1.6 : 1.22, 0.04], [1, 1, 0.6], [0, 0, -s * 0.45]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.14, 10, 10), pinkMat, [s * 0.56, 0.68, 0.24]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.16, 10, 10), pinkMat, [s * 0.26, 0.1, 0.16], [0.8, 0.5, 1.4]);
    });
    return root;
  }

  // #115 Kangaskhan — 1-to-1 Sculpted 3D Volume matching official artwork (armored dark skull cap,
  // notched shoulder epaulets, blocky leg plates, jagged dorsal tail, and smiling lavender baby in pouch!)
  if (id === 115) {
    const skinMat = animeMat(isShiny ? pal.primary : '#ba8766');
    const plateMat = animeMat(isShiny ? '#9e9288' : '#a87658');
    const skullMat = animeMat(isShiny ? '#55635d' : '#4a504e');
    const bellyMat = animeMat(isShiny ? pal.secondary : '#ece3a7');
    const pouchMat = animeMat(isShiny ? '#b5c294' : '#e0d592');
    const pouchInsideMat = animeMat('#5e4c36');
    const clawMat = animeMat('#f2f0db');
    const babyBodyMat = animeMat(isShiny ? '#a7b6d4' : '#8d80b4');
    const babyCapMat = animeMat(isShiny ? '#6b6e58' : '#5e4936');
    const babyBellyMat = animeMat('#f4eed0');
    const babyMouthMat = animeMat('#b94860');
    const redIrisMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

    // --- 1. MAIN TORSO, CREAM BELLY & SCULPTED 3D KANGAROO POUCH ---
    // Heavy muscular kangaroo torso + wide lower hips
    addOutlinedMesh(root, new THREE.SphereGeometry(0.62, 20, 18), skinMat, [0, 0.98, -0.05], [1.04, 1.16, 0.92]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.56, 18, 16), skinMat, [0, 0.64, -0.06], [1.14, 0.85, 0.94]);

    // Upper cream-yellow chest oval (behind the baby)
    const upperBelly = new THREE.Mesh(new THREE.SphereGeometry(0.49, 18, 16), bellyMat);
    upperBelly.position.set(0, 1.06, 0.25);
    upperBelly.scale.set(0.88, 1.02, 0.62);
    root.add(upperBelly);

    // Dark recessed interior behind the front pouch rim so the baby sits inside real 3D depth!
    const pouchHollow = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.22, 16), pouchInsideMat);
    pouchHollow.position.set(0, 0.84, 0.44);
    pouchHollow.scale.set(1.12, 1.0, 0.56);
    root.add(pouchHollow);

    // Rounded bulging lower front pouch pocket + crisp curved pouch lip rim!
    addOutlinedMesh(
      root,
      new THREE.SphereGeometry(0.5, 20, 16, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54),
      pouchMat,
      [0, 0.85, 0.28],
      [0.98, 0.94, 0.86],
      [0.08, 0, 0],
      1.025,
    );
    const pouchRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.036, 8, 22, Math.PI),
      pouchMat,
    );
    pouchRim.position.set(0, 0.87, 0.36);
    pouchRim.scale.set(1.06, 0.72, 0.82);
    pouchRim.rotation.set(Math.PI * 0.54, 0, Math.PI);
    root.add(pouchRim);

    // --- 2. ADORABLE LAVENDER BABY KANGASKHAN PEEKING OUT OF THE POUCH! ---
    const baby = new THREE.Group();
    baby.position.set(0.06, 0.86, 0.5);
    baby.rotation.y = 0.22;

    // Baby plump torso & bright cream belly patch
    addOutlinedMesh(baby, new THREE.SphereGeometry(0.165, 14, 12), babyBodyMat, [0, 0.04, 0], [0.95, 1.15, 0.88], [0, 0, 0], 1.05);
    const babyBelly = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), babyBellyMat);
    babyBelly.position.set(0.02, 0.01, 0.085);
    babyBelly.scale.set(0.84, 1.06, 0.65);
    baby.add(babyBelly);

    // Baby rounded head + snout + iconic dark-brown scalp cap
    addOutlinedMesh(baby, new THREE.SphereGeometry(0.145, 14, 12), babyBodyMat, [0, 0.27, 0.03], [1.05, 0.96, 1.18], [0.06, 0, 0], 1.05);
    addOutlinedMesh(
      baby,
      new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
      babyCapMat,
      [0, 0.295, 0.03],
      [1.06, 0.92, 1.18],
      [-0.1, 0, 0],
      1.04,
    );
    // Baby tiny pointed ears with pale cream inside
    [-1, 1].forEach((s) => {
      addOutlinedMesh(baby, new THREE.ConeGeometry(0.055, 0.12, 8), babyBodyMat, [s * 0.135, 0.35, -0.02], [0.85, 1, 0.65], [0, 0, -s * 0.72], 1.05);
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.08, 6), babyBellyMat);
      innerEar.position.set(s * 0.132, 0.345, 0.015);
      innerEar.rotation.z = -s * 0.72;
      baby.add(innerEar);
    });
    // Baby big glossy dark anime eyes + crisp white sparkle catchlights + happy open smiling mouth!
    [-1, 1].forEach((s) => {
      const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), SHARED_DARK_MAT);
      bEye.position.set(s * 0.068, 0.285, 0.155);
      bEye.scale.set(0.95, 1.12, 0.55);
      baby.add(bEye);
      const bGlint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), SHARED_WHITE_MAT);
      bGlint.position.set(s * 0.058, 0.304, 0.178);
      baby.add(bGlint);
    });
    const bMouth = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), babyMouthMat);
    bMouth.position.set(0.02, 0.205, 0.175);
    bMouth.scale.set(0.92, 1.12, 0.45);
    baby.add(bMouth);

    // Baby joyful waving arms (left arm raised high waving, right arm tucked near chest!)
    addOutlinedMesh(baby, new THREE.CapsuleGeometry(0.042, 0.12, 6, 8), babyBodyMat, [0.16, 0.16, 0.08], [1, 1, 1], [-0.35, 0, -0.78], 1.06);
    addOutlinedMesh(baby, new THREE.CapsuleGeometry(0.044, 0.09, 6, 8), babyBodyMat, [-0.145, 0.11, 0.1], [1, 1, 1], [-0.55, 0, 0.42], 1.06);
    // Tiny cream claw dots on baby hands
    const babyClaw1 = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), clawMat);
    babyClaw1.position.set(0.22, 0.24, 0.12);
    baby.add(babyClaw1);
    const babyClaw2 = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), clawMat);
    babyClaw2.position.set(-0.12, 0.14, 0.17);
    baby.add(babyClaw2);
    root.add(baby);

    // --- 3. HEAD, DARK SLATE SKULL HELMET, CREAM EARS, FIERCE RED EYES & FANG ---
    const head = new THREE.Group();
    head.position.set(0, 1.72, 0.18);
    head.rotation.x = 0.08;

    // Warm brown lower head & broad blunt kangaroo snout
    addOutlinedMesh(head, new THREE.SphereGeometry(0.36, 18, 16), skinMat, [0, 0.0, 0.0], [1.04, 0.92, 1.18]);
    addOutlinedMesh(head, new THREE.SphereGeometry(0.24, 16, 14), skinMat, [0, -0.09, 0.28], [1.08, 0.72, 0.92]);

    // Iconic Dark Charcoal-Slate Armored Skull Helmet Cap sloping down into a fierce angled brow!
    addOutlinedMesh(
      head,
      new THREE.SphereGeometry(0.38, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      skullMat,
      [0, 0.055, 0.04],
      [1.06, 0.98, 1.28],
      [0.26, 0, 0],
      1.035,
    );
    // Forward tapered slate brow crest overhanging between the eyes
    addOutlinedMesh(head, new THREE.ConeGeometry(0.26, 0.42, 6), skullMat, [0, 0.07, 0.3], [1.18, 0.65, 1.05], [1.38, 0, 0], 1.03);

    // Iconic Pointed Cream-Yellow Ears jutting out from sides of skull helmet
    [-1, 1].forEach((s) => {
      addOutlinedMesh(
        head,
        new THREE.ConeGeometry(0.115, 0.38, 10),
        bellyMat,
        [s * 0.38, 0.22, -0.02],
        [0.92, 1.0, 0.74],
        [0.18, 0, -s * 0.88],
        1.04,
      );
      // Fierce crimson-red eyes tucked sharply under the dark skull brow
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(s * 0.19, 0.015, 0.33);
      eyeGroup.rotation.y = s * 0.36;
      const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.088, 0.045), SHARED_WHITE_MAT);
      sclera.rotation.z = -s * 0.16;
      eyeGroup.add(sclera);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), redIrisMat);
      iris.position.set(-s * 0.015, -0.005, 0.018);
      iris.scale.set(0.85, 1.1, 0.55);
      eyeGroup.add(iris);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), SHARED_DARK_MAT);
      pupil.position.set(-s * 0.015, -0.005, 0.036);
      eyeGroup.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), SHARED_WHITE_MAT);
      glint.position.set(s * 0.005, 0.014, 0.043);
      eyeGroup.add(glint);
      // Dark upper eyelid line
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.024, 0.055), SHARED_DARK_MAT);
      lid.position.set(0, 0.045, 0.008);
      lid.rotation.z = -s * 0.2;
      eyeGroup.add(lid);
      head.add(eyeGroup);

      // Nostril slit on snout tip
      const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.018), SHARED_DARK_MAT);
      nostril.position.set(s * 0.08, -0.08, 0.49);
      nostril.rotation.z = s * 0.35;
      head.add(nostril);
    });

    // Confident mouth line + iconic peeking sharp white fang!
    const mouthLine = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.012, 6, 16, Math.PI * 0.65), SHARED_DARK_MAT);
    mouthLine.position.set(0, -0.145, 0.29);
    mouthLine.rotation.set(Math.PI * 0.48, 0, Math.PI * 0.17);
    head.add(mouthLine);

    [-1, 1].forEach((s) => {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 6), clawMat);
      fang.position.set(s * 0.14, -0.185, 0.39);
      fang.rotation.x = Math.PI;
      fang.rotation.z = s * 0.12;
      head.add(fang);
    });
    root.add(head);

    // 3 Pointed Dorsal Back-Neck Spines descending down behind the skull
    [0, 1, 2].forEach((idx) => {
      addOutlinedMesh(
        root,
        new THREE.ConeGeometry(0.095 - idx * 0.01, 0.24, 5),
        plateMat,
        [0, 1.66 - idx * 0.22, -0.34 - idx * 0.09],
        [0.65, 1.0, 1.15],
        [-1.08, 0, 0],
        1.04,
      );
    });

    // --- 4. ICONIC NOTCHED SHOULDER ARMOR EPAULETS, POWERFUL ARMS & 3-CLAWED PAWS ---
    [-1, 1].forEach((s) => {
      // Sculpted shoulder armor cap + 3 iconic hanging rectangular tabs (matching the reference!)
      const epaulet = new THREE.Group();
      epaulet.position.set(s * 0.54, 1.44, -0.02);
      epaulet.rotation.z = -s * 0.34;
      addOutlinedMesh(epaulet, new THREE.CylinderGeometry(0.24, 0.3, 0.12, 10), plateMat, [0, 0.06, 0], [1.1, 1, 1.12], [0, 0, 0], 1.04);
      [-0.17, 0, 0.17].forEach((zOff) => {
        addOutlinedMesh(
          epaulet,
          new THREE.BoxGeometry(0.18, 0.2, 0.12),
          plateMat,
          [s * 0.16, -0.06, zOff],
          [1, 1, 1],
          [0, 0, s * 0.24],
          1.04,
        );
      });
      root.add(epaulet);

      // Left arm (s = +1) raised in fighting guard, Right arm (s = -1) angled forward like reference pose!
      const isRaised = s === 1;
      const armGroup = new THREE.Group();
      armGroup.position.set(s * 0.56, 1.24, 0.08);
      if (isRaised) {
        armGroup.rotation.set(-0.62, 0.22, 0.42);
      } else {
        armGroup.rotation.set(-0.78, -0.18, -0.22);
      }

      // Upper arm + muscular forearm + square outer forearm armor plate
      addOutlinedMesh(armGroup, new THREE.CapsuleGeometry(0.16, 0.34, 8, 12), skinMat, [s * 0.08, -0.16, 0.08], [1.05, 1, 1.05], [0.25, 0, s * 0.28]);
      addOutlinedMesh(armGroup, new THREE.BoxGeometry(0.15, 0.2, 0.18), plateMat, [s * 0.22, -0.24, 0.05], [1, 1, 1], [0.1, 0, s * 0.2], 1.04);

      // Broad 3-clawed Kangaskhan paw
      const pawY = isRaised ? -0.34 : -0.44;
      const pawZ = isRaised ? 0.28 : 0.28;
      const pawX = s * (isRaised ? 0.18 : 0.12);
      addOutlinedMesh(armGroup, new THREE.SphereGeometry(0.2, 14, 12), skinMat, [pawX, pawY, pawZ], [1.1, 0.92, 1.08]);
      [-0.12, 0, 0.12].forEach((cOff, ci) => {
        addOutlinedMesh(
          armGroup,
          new THREE.ConeGeometry(0.056, 0.22 + (ci === 1 ? 0.04 : 0), 8),
          clawMat,
          [pawX + cOff * 0.95, pawY - 0.04 + (ci === 1 ? 0.04 : 0), pawZ + 0.18],
          [0.95, 1, 1.1],
          [1.22, cOff * 1.1, 0],
          1.05,
        );
      });
      root.add(armGroup);
    });

    // --- 5. THICK MUSCULAR KANGAROO LEGS, BLOCKY KNEE/SHIN ARMOR PLATES & 3-CLAWED FEET ---
    [-1, 1].forEach((s) => {
      const leg = new THREE.Group();
      leg.position.set(s * 0.46, 0.56, 0.02);

      // Thick rounded thigh + sturdy lower leg
      addOutlinedMesh(leg, new THREE.SphereGeometry(0.32, 16, 14), skinMat, [0, 0.06, 0.0], [0.92, 1.16, 1.08]);
      addOutlinedMesh(leg, new THREE.CylinderGeometry(0.22, 0.26, 0.42, 14), skinMat, [0, -0.28, 0.05]);

      // Iconic 2 blocky rectangular armor plates on the front & outer shin of each leg!
      addOutlinedMesh(leg, new THREE.BoxGeometry(0.22, 0.26, 0.16), plateMat, [s * 0.14, -0.1, 0.21], [1, 1, 1], [-0.12, s * 0.35, 0], 1.04);
      addOutlinedMesh(leg, new THREE.BoxGeometry(0.18, 0.24, 0.18), plateMat, [s * 0.22, -0.24, 0.0], [1, 1, 1], [0, s * 0.1, -s * 0.12], 1.04);

      // Grounded foot + 3 ivory toenail claws (big center claw + 2 flanking side claws!)
      addOutlinedMesh(leg, new THREE.SphereGeometry(0.24, 14, 10), skinMat, [0, -0.46, 0.16], [1.05, 0.52, 1.24]);
      addOutlinedMesh(leg, new THREE.ConeGeometry(0.088, 0.24, 8), clawMat, [0, -0.49, 0.42], [1.05, 1, 0.85], [1.45, 0, 0], 1.04);
      [-1, 1].forEach((ts) => {
        addOutlinedMesh(
          leg,
          new THREE.ConeGeometry(0.056, 0.17, 7),
          clawMat,
          [ts * 0.16, -0.5, 0.34],
          [0.95, 1, 0.85],
          [1.42, ts * 0.36, 0],
          1.05,
        );
      });
      root.add(leg);
    });

    // --- 6. HEAVY CURVED KANGAROO TAIL WITH 3 JAGGED DORSAL SPIKES ---
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.5, -0.34),
      new THREE.Vector3(-0.08, 0.36, -0.82),
      new THREE.Vector3(-0.16, 0.52, -1.24),
      new THREE.Vector3(-0.18, 0.84, -1.48),
    ]);
    // Tapered overlapping tail segments for smooth organic 3D kangaroo tail volume
    const tailSteps = 8;
    for (let i = 0; i < tailSteps; i++) {
      const t = i / (tailSteps - 1);
      const pt = tailCurve.getPoint(t);
      const r = THREE.MathUtils.lerp(0.32, 0.08, t);
      addOutlinedMesh(root, new THREE.SphereGeometry(r, 12, 10), skinMat, [pt.x, pt.y, pt.z], [0.95, 0.92, 1.15], [0, 0, 0], 1.035);
    }
    // 3 iconic dorsal tail spikes/notches along the top ridge of the tail
    [0.36, 0.62, 0.84].forEach((t, idx) => {
      const pt = tailCurve.getPoint(t);
      addOutlinedMesh(
        root,
        new THREE.ConeGeometry(0.095 - idx * 0.015, 0.24 - idx * 0.03, 5),
        plateMat,
        [pt.x, pt.y + 0.16 - idx * 0.02, pt.z - 0.02],
        [0.65, 1.0, 1.15],
        [-0.45, 0, 0],
        1.04,
      );
    });

    root.scale.setScalar(1.06);
    return root;
  }

  // #130 Gyarados (Shiny = Iconic Crimson Red Gyarados with Golden Crest!)
  if (id === 130) {
    const gyaraBlue = animeMat(isShiny ? pal.primary : '#0284c7');
    const crestMat = animeMat(isShiny ? pal.secondary : '#38bdf8');
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.7, 0.25, -0.65),
      new THREE.Vector3(0.65, 0.38, -0.35),
      new THREE.Vector3(-0.55, 0.88, 0.1),
      new THREE.Vector3(0.32, 1.42, 0.05),
      new THREE.Vector3(0, 1.82, 0.32),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(curve, 36, 0.24, 14, false), gyaraBlue, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.38, 18, 16), gyaraBlue, [0, 1.85, 0.46], [1.05, 0.9, 1.25]);
    addAnimeFace(root, {
      y: 1.94,
      z: 0.86,
      sep: 0.2,
      eyeSize: 0.088,
      irisHex: '#ef4444',
      fierce: true,
      mouth: 'open',
      mouthYOffset: 0.22,
    });
    // Iconic 3-fin fan head crest + long curved barbels
    [-0.45, 0, 0.45].forEach((ang) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.55, 6), crestMat, [Math.sin(ang) * 0.34, 2.28, 0.36], [0.5, 1, 1], [-0.25, 0, -ang]);
    });
    [-1, 1].forEach((s) => {
      const whisker = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.65, 6, 8), creamMat);
      whisker.position.set(s * 0.48, 1.72, 0.68);
      whisker.rotation.z = s * 0.9;
      root.add(whisker);
    });
    return root;
  }

  // #131 Lapras (Shiny = Royal Purple!)
  if (id === 131) {
    const laprasMat = animeMat(isShiny ? pal.primary : '#38bdf8');
    const shellMat = animeMat(isShiny ? '#a8a29e' : '#94a3b8');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.65, 20, 16), laprasMat, [0, 0.45, 0], [1.05, 0.68, 1.35]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.58, 18, 14), shellMat, [0, 0.72, -0.15], [1.02, 0.85, 1.12]);
    // Graceful long neck + head
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.56, 0.55),
      new THREE.Vector3(0, 1.15, 0.68),
      new THREE.Vector3(0, 1.65, 0.62),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(neckCurve, 14, 0.2, 12, false), laprasMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.03);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), laprasMat, [0, 1.72, 0.68], [0.95, 0.9, 1.25]);
    addAnimeFace(root, { y: 1.76, z: 1.0, sep: 0.15, eyeSize: 0.08, irisHex: '#78350f', mouth: 'smile', mouthYOffset: 0.14 });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.07, 0.24, 8), laprasMat, [0, 2.02, 0.72], [1, 1, 1], [0.35, 0, 0]);
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(0.34, 12, 10), laprasMat, [s * 0.78, 0.24, 0.35], [1.45, 0.22, 0.75], [0, -s * 0.3, -s * 0.12]);
    });
    return root;
  }

  // #143 Snorlax (Shiny = Deep Royal Blue!)
  if (id === 143) {
    const tealMat = animeMat(isShiny ? pal.primary : '#1e5b70');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.84, 24, 20), tealMat, [0, 0.92, 0], [1.08, 1.12, 0.96]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 18), creamMat);
    belly.scale.set(0.98, 1.02, 0.56);
    belly.position.set(0, 0.88, 0.46);
    root.add(belly);

    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 20, 18), tealMat, [0, 1.84, 0.08]);
    const facePatch = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), creamMat);
    facePatch.scale.set(1.0, 0.88, 0.58);
    facePatch.position.set(0, 1.8, 0.34);
    root.add(facePatch);

    addAnimeFace(root, { y: 1.88, z: 0.58, sep: 0.16, eyeSize: 0.09, irisHex: '#09090b', closed: true, mouth: 'smile', mouthYOffset: 0.16 });

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.15, 0.32, 10), tealMat, [s * 0.32, 2.24, 0.06], [1, 1, 0.75], [0, 0, -s * 0.32]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.18, 0.42, 10, 12), tealMat, [s * 0.86, 1.14, 0.16], [1, 1, 1], [-0.25, 0, s * 0.55]);
      // Big iconic cream Snorlax feet pads!
      addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 14, 12), creamMat, [s * 0.44, 0.22, 0.44], [0.95, 1.05, 0.52]);
      const pawCenter = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), animeMat('#b45309'));
      pawCenter.position.set(s * 0.44, 0.2, 0.6);
      root.add(pawCenter);
    });
    return root;
  }

  // #144 Articuno / #145 Zapdos / #146 Moltres (Legendary Raid Birds!)
  if (id === 144 || id === 145 || id === 146) {
    const birdMat = animeMat(isShiny ? pal.primary : id === 144 ? '#38bdf8' : id === 145 ? '#facc15' : '#f59e0b');
    const trimMat =
      id === 146
        ? animeMat(isShiny ? '#facc15' : '#f97316', { emissive: isShiny ? '#f59e0b' : '#ff4500', emissiveIntensity: 0.95 })
        : id === 145
          ? animeMat('#18181b')
          : animeMat(isShiny ? '#e0f2fe' : '#bae6fd');

    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 20, 16), birdMat, [0, 1.02, 0], [0.92, 1.15, 1.18]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), birdMat, [0, 1.56, 0.24]);
    addAnimeFace(root, { y: 1.6, z: 0.52, sep: 0.14, eyeSize: 0.08, irisHex: '#dc2626', fierce: true, mouth: 'none' });

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, id === 145 ? 0.52 : 0.34, 8), animeMat(id === 144 ? '#94a3b8' : '#f97316'));
    beak.position.set(0, 1.5, 0.64);
    beak.rotation.x = Math.PI / 2;
    root.add(beak);

    // Majestic swept legendary wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(1.55, 0.78);
    wingShape.lineTo(1.32, 0.15);
    wingShape.lineTo(1.42, -0.18);
    wingShape.lineTo(0.85, -0.32);
    wingShape.lineTo(0.28, -0.15);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 });
    [-1, 1].forEach((s) => {
      const wing = new THREE.Mesh(wingGeo, id === 146 ? trimMat : birdMat);
      wing.position.set(s * 0.26, 1.2, -0.05);
      wing.scale.x = s * 1.15;
      wing.rotation.y = -s * 0.25;
      wing.name = s === -1 ? 'wing_left' : 'wing_right';
      root.add(wing);

      const talon = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.42, 8), animeMat('#d97706'));
      talon.position.set(s * 0.22, 0.24, 0.06);
      root.add(talon);
    });

    // Head crest & flowing tail
    for (let i = -1; i <= 1; i++) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.08, 0.46, 6), trimMat, [i * 0.12, 1.94, 0.18], [1, 1, 1], [-0.45, 0, -i * 0.25]);
    }
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.82, -0.45),
      new THREE.Vector3(0.2, 0.65, -1.15),
      new THREE.Vector3(-0.18, 0.92, -1.78),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(tailCurve, 20, id === 144 ? 0.1 : 0.16, 8, false), id === 144 ? animeMat('#2563eb') : trimMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.03);
    root.scale.setScalar(1.12);
    return root;
  }

  // #149 Dragonite (Shiny = Iconic Emerald-Green Dragonite with Purple Inner Wings!)
  if (id === 149) {
    const orangeMat = animeMat(isShiny ? pal.primary : '#f59e0b');
    const wingMat = animeMat(isShiny ? pal.secondary : '#0d9488');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.56, 22, 18), orangeMat, [0, 0.78, 0], [1.0, 1.22, 0.98]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), creamMat);
    belly.scale.set(0.95, 1.14, 0.56);
    belly.position.set(0, 0.75, 0.3);
    root.add(belly);

    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), orangeMat, [0, 1.56, 0.16], [0.95, 0.95, 1.15]);
    addAnimeFace(root, { y: 1.62, z: 0.52, sep: 0.16, eyeSize: 0.085, irisHex: '#0f172a', mouth: 'smile', mouthYOffset: 0.16 });

    // Iconic long curly golden antennae + little head horn
    [-1, 1].forEach((s) => {
      const ant = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.14, 1.88, 0.16),
        new THREE.Vector3(s * 0.32, 2.25, 0.25),
        new THREE.Vector3(s * 0.48, 2.35, 0.05),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(ant, 12, 0.028, 6, false), animeMat('#fde047')));

      const w = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), wingMat);
      w.scale.set(1.55, 0.95, 0.15);
      w.position.set(s * 0.72, 1.22, -0.35);
      w.rotation.y = -s * 0.4;
      w.name = s === -1 ? 'wing_left' : 'wing_right';
      root.add(w);

      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.16, 0.28, 8, 12), orangeMat, [s * 0.3, 0.25, 0.08]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.28, 8, 10), orangeMat, [s * 0.52, 1.02, 0.18], [1, 1, 1], [-0.3, 0, s * 0.55]);
    });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.28, 1.05, 12), orangeMat, [0, 0.42, -0.82], [1, 1, 1], [-1.25, 0, 0]);
    root.scale.setScalar(1.16);
    return root;
  }

  // #150 Mewtwo (Shiny = Iconic Silver-White & Neon Lime-Green Tail!)
  if (id === 150) {
    const paleMat = animeMat(isShiny ? pal.primary : '#e2d9f3');
    const purpleMat = animeMat(isShiny ? pal.secondary : '#9333ea');

    // Sculpted athletic upper chest + narrow waist + purple lower pelvis
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), paleMat, [0, 1.52, 0.06], [1.08, 0.76, 0.88]);
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.2, 0.26, 0.58, 14), paleMat, [0, 1.15, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.42, 20, 16), purpleMat, [0, 0.76, 0], [1.02, 0.88, 1.0]);

    // Iconic Mewtwo back-of-neck bio-tube!
    const neckTube = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.92, -0.14),
      new THREE.Vector3(0, 1.76, -0.34),
      new THREE.Vector3(0, 1.54, -0.2),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(neckTube, 12, 0.065, 8, false), paleMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.05);

    // Sleek feline-psychic head + blunt twin horns + narrow fierce purple anime eyes
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 20, 18), paleMat, [0, 2.02, 0.08], [0.92, 1.0, 1.16]);
    addAnimeFace(root, { y: 2.04, z: 0.42, sep: 0.14, eyeSize: 0.075, irisHex: '#7e22ce', fierce: true, mouth: 'none' });

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.055, 0.095, 0.3, 10), paleMat, [s * 0.21, 2.34, 0.0], [1, 1, 1], [0, 0, -s * 0.24]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 14, 12), paleMat, [s * 0.28, 0.62, 0.06], [0.85, 1.25, 0.9]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.38, 8, 12), paleMat, [s * 0.28, 0.26, 0.08]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.08, 0.52, 8, 12), paleMat, [s * 0.48, 1.44, 0.2], [1, 1, 1], [-0.45, 0, s * 0.48]);
      // Rounded psychic fingertips
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), paleMat);
      hand.position.set(s * 0.66, 1.24, 0.38);
      root.add(hand);
    });

    // Long powerful sweeping purple tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.7, -0.25),
      new THREE.Vector3(0.42, 0.62, -0.98),
      new THREE.Vector3(-0.14, 1.38, -1.24),
      new THREE.Vector3(0.3, 1.98, -0.82),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(tailCurve, 26, 0.12, 12, false), purpleMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);

    // Orbiting glowing Psystrike energy ring (emerald green for Shiny Mewtwo!)
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.98, 0.036, 10, 48),
      animeMat(isShiny ? '#86efac' : '#d8b4fe', { emissive: isShiny ? '#22c55e' : '#a855f7', emissiveIntensity: 1.3 }),
    );
    auraRing.position.set(0, 1.26, 0);
    auraRing.rotation.x = Math.PI / 2.6;
    auraRing.name = 'animated_aura';
    root.add(auraRing);

    root.scale.setScalar(1.08);
    return root;
  }

  // #1500 Armored Mewtwo (Authentic Pokémon GO Special Tier 5 Raid Boss Form!)
  if (id === 1500) {
    const paleMat = animeMat('#e2d9f3');
    const purpleMat = animeMat('#7e22ce');
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: '#dce4ee',
      metalness: 0.72,
      roughness: 0.24,
    });
    const plateAccentMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.68,
      roughness: 0.28,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.65,
      roughness: 0.34,
    });
    const cyanGlowMat = animeMat('#38bdf8', { emissive: '#0ea5e9', emissiveIntensity: 1.55 });
    const violetGlowMat = animeMat('#e879f9', { emissive: '#a855f7', emissiveIntensity: 1.4 });

    // Under-body: athletic Mewtwo torso, narrow waist & deep purple pelvis
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), paleMat, [0, 1.5, 0.04], [1.06, 0.78, 0.88]);
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.21, 0.26, 0.56, 14), paleMat, [0, 1.14, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.42, 20, 16), purpleMat, [0, 0.76, 0], [1.04, 0.88, 1.0]);

    // Heavy Titanium Chest Breastplate & Dorsal Stabilizer Pack
    addOutlinedMesh(root, new THREE.BoxGeometry(0.74, 0.44, 0.54), titaniumMat, [0, 1.52, 0.08], [1, 1, 1], [0.08, 0, 0], 1.04);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.56, 0.36, 0.28), plateAccentMat, [0, 1.52, -0.24], [1, 1, 1], [-0.12, 0, 0], 1.04);
    // Glowing central Psystrike Chest Reactor Core
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.14, 0.16, 0.12, 8), gunmetalMat, [0, 1.53, 0.36], [1, 1, 1], [Math.PI / 2, 0, 0], 1.03);
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), cyanGlowMat);
    chestCore.position.set(0, 1.53, 0.41);
    root.add(chestCore);

    // Armored Abdominal Rib Bands & Pelvic Restraint Belt
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.25, 0.27, 0.14, 14), plateAccentMat, [0, 1.24, 0.02], [1.04, 1, 0.96], [0, 0, 0], 1.04);
    addOutlinedMesh(root, new THREE.TorusGeometry(0.36, 0.065, 10, 24), titaniumMat, [0, 0.96, 0.02], [1.08, 1, 1.04], [Math.PI / 2, 0, 0], 1.03);
    const beltGem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), violetGlowMat);
    beltGem.position.set(0, 0.96, 0.4);
    root.add(beltGem);

    // Armored Dorsal Bio-Tube Spine with 3 Metallic Clamp Rings
    const neckTube = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.94, -0.15),
      new THREE.Vector3(0, 1.78, -0.38),
      new THREE.Vector3(0, 1.56, -0.26),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(neckTube, 12, 0.072, 8, false), gunmetalMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.05);
    [0.25, 0.55, 0.82].forEach((t) => {
      const pt = neckTube.getPoint(t);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16), titaniumMat);
      ring.position.copy(pt);
      ring.rotation.x = Math.PI / 2.4;
      root.add(ring);
    });

    // Iconic Sculpted Silver-Titanium Cyber Helmet, Crest & Visor
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 20, 18), titaniumMat, [0, 2.04, 0.08], [0.96, 1.04, 1.2], [0, 0, 0], 1.04);
    // Forehead armored ridge fin
    addOutlinedMesh(root, new THREE.BoxGeometry(0.11, 0.28, 0.56), gunmetalMat, [0, 2.31, 0.06], [1, 1, 1], [-0.14, 0, 0], 1.03);
    // Armored brow visor & jaw guard
    addOutlinedMesh(root, new THREE.BoxGeometry(0.54, 0.16, 0.24), gunmetalMat, [0, 2.05, 0.36], [1, 1, 1], [0.06, 0, 0], 1.03);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.42, 0.14, 0.26), plateAccentMat, [0, 1.85, 0.3], [1, 1, 1], [0.16, 0, 0], 1.03);

    // Fierce glowing cyan-violet eyes gleaming inside the cyber visor + cheek vents
    [-1, 1].forEach((s) => {
      const eyeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.04), violetGlowMat);
      eyeGlow.position.set(s * 0.135, 2.05, 0.485);
      eyeGlow.rotation.z = -s * 0.22;
      root.add(eyeGlow);

      const pupilGlow = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), cyanGlowMat);
      pupilGlow.position.set(s * 0.125, 2.05, 0.505);
      root.add(pupilGlow);

      // Swept angular armored helmet horns
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.52, 6), titaniumMat, [s * 0.27, 2.42, -0.04], [0.85, 1, 1.15], [-0.36, 0, -s * 0.34], 1.04);
      const hornVent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.05), cyanGlowMat);
      hornVent.position.set(s * 0.24, 2.28, 0.08);
      hornVent.rotation.z = -s * 0.32;
      root.add(hornVent);

      // Massive Layered Spiked Titanium Shoulder Pauldrons (Armored Mewtwo's signature!)
      addOutlinedMesh(root, new THREE.BoxGeometry(0.44, 0.34, 0.46), titaniumMat, [s * 0.54, 1.66, 0.04], [1, 1, 1], [0.08, 0, -s * 0.26], 1.04);
      addOutlinedMesh(root, new THREE.ConeGeometry(0.16, 0.44, 5), plateAccentMat, [s * 0.74, 1.84, 0.0], [1, 1, 1.15], [0, 0, -s * 0.85], 1.04);
      const shoulderLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.14), cyanGlowMat);
      shoulderLight.position.set(s * 0.58, 1.78, 0.21);
      shoulderLight.rotation.z = -s * 0.25;
      root.add(shoulderLight);

      // Athletic Arms + Armored Forearm Gauntlets + Psychic Fingertips
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.085, 0.46, 8, 12), paleMat, [s * 0.56, 1.36, 0.18], [1, 1, 1], [-0.45, 0, s * 0.42]);
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.12, 0.1, 0.28, 10), titaniumMat, [s * 0.68, 1.24, 0.32], [1, 1, 1], [-0.45, 0, s * 0.42], 1.04);
      const gauntletRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 16), cyanGlowMat);
      gauntletRing.position.set(s * 0.72, 1.18, 0.38);
      gauntletRing.rotation.set(0.9, 0, s * 0.4);
      root.add(gauntletRing);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), paleMat);
      hand.position.set(s * 0.75, 1.14, 0.42);
      root.add(hand);

      // Powerful Thighs + Titanium Knee & Shin Greaves
      addOutlinedMesh(root, new THREE.SphereGeometry(0.25, 14, 12), paleMat, [s * 0.28, 0.62, 0.06], [0.88, 1.24, 0.92]);
      addOutlinedMesh(root, new THREE.BoxGeometry(0.2, 0.16, 0.2), titaniumMat, [s * 0.28, 0.52, 0.22], [1, 1, 1], [0.18, 0, 0], 1.03);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.115, 0.38, 8, 12), plateAccentMat, [s * 0.28, 0.26, 0.08], [1, 1, 1], [0, 0, 0], 1.04);
      addOutlinedMesh(root, new THREE.BoxGeometry(0.22, 0.12, 0.32), titaniumMat, [s * 0.28, 0.07, 0.16], [1, 1, 1], [0, 0, 0], 1.03);
    });

    // Sweeping Purple Tail locked with 4 Heavy Titanium Inhibitor Rings!
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.7, -0.25),
      new THREE.Vector3(0.45, 0.64, -1.0),
      new THREE.Vector3(-0.14, 1.4, -1.26),
      new THREE.Vector3(0.32, 2.02, -0.84),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(tailCurve, 26, 0.12, 12, false), purpleMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
    [0.24, 0.46, 0.68, 0.88].forEach((t) => {
      const pt = tailCurve.getPoint(t);
      const tangent = tailCurve.getTangent(t);
      const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.036, 8, 18), titaniumMat);
      clamp.position.copy(pt);
      clamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent.normalize());
      root.add(clamp);
    });

    // Dual Orbiting Cyber-Psychic Psystrike Aura Rings (cyan + violet!)
    const outerAura = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.036, 10, 48),
      cyanGlowMat,
    );
    outerAura.position.set(0, 1.32, 0);
    outerAura.rotation.x = Math.PI / 2.55;
    outerAura.name = 'animated_aura';
    root.add(outerAura);

    const innerAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.026, 8, 40),
      violetGlowMat,
    );
    innerAura.position.set(0, 1.32, 0);
    innerAura.rotation.set(Math.PI / 2.1, 0.35, -0.35);
    root.add(innerAura);

    root.scale.setScalar(1.1);
    return root;
  }

  // #151 Mew (Shiny = Iconic Bright Baby-Blue Mew!)
  if (id === 151) {
    const mewPink = animeMat(isShiny ? pal.primary : '#fbcfe8');
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.24, 0.38, 12, 18), mewPink, [0, 1.14, 0], [1, 1, 1], [0.25, 0, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 20, 18), mewPink, [0, 1.56, 0.1], [1.05, 0.94, 0.96]);
    addAnimeFace(root, { y: 1.58, z: 0.38, sep: 0.14, eyeSize: 0.095, irisHex: '#0284c7', mouth: 'cat', mouthYOffset: 0.14 });

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.1, 0.26, 10), mewPink, [s * 0.24, 1.86, 0.06], [1, 1, 0.65], [0, 0, -s * 0.45]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.055, 0.16, 6, 8), mewPink, [s * 0.24, 1.24, 0.24], [1, 1, 1], [-0.4, 0, s * 0.4]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.095, 0.28, 8, 10), mewPink, [s * 0.2, 0.82, 0.16], [1, 1, 1], [-0.5, 0, 0]);
    });

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.95, -0.2),
      new THREE.Vector3(0.48, 1.12, -0.68),
      new THREE.Vector3(-0.38, 1.78, -0.78),
      new THREE.Vector3(0.22, 2.08, -0.35),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(tailCurve, 26, 0.045, 10, false), mewPink, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.05);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.12, 12, 12), mewPink, [0.22, 2.08, -0.35]);

    const bubble = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.025, 8, 36),
      animeMat(isShiny ? '#7dd3fc' : '#f9a8d4', { emissive: isShiny ? '#0ea5e9' : '#f472b6', emissiveIntensity: 1.1 }),
    );
    bubble.position.set(0, 1.32, 0);
    bubble.rotation.x = Math.PI / 3;
    bubble.name = 'animated_aura';
    root.add(bubble);
    return root;
  }

  // #010 Caterpie / #012 Butterfree
  if (id === 10 || id === 12) {
    if (id === 10) {
      const greenMat = animeMat(pal.primary);
      for (let i = 0; i < 5; i++) {
        const r = i === 0 ? 0.34 : Math.max(0.16, 0.28 - i * 0.03);
        addOutlinedMesh(root, new THREE.SphereGeometry(r, 16, 14), greenMat, [0, i === 0 ? 0.56 : 0.28 + Math.sin(i) * 0.04, 0.44 - i * 0.32]);
        if (i > 0) {
          const ring = new THREE.Mesh(new THREE.SphereGeometry(r * 0.42, 10, 8), animeMat(pal.secondary));
          ring.position.set(r * 0.85, 0.3, 0.44 - i * 0.32);
          root.add(ring);
          const ringL = ring.clone();
          ringL.position.x = -r * 0.85;
          root.add(ringL);
        }
      }
      addAnimeFace(root, { y: 0.62, z: 0.74, sep: 0.16, eyeSize: 0.088, irisHex: '#09090b', mouth: 'smile', mouthYOffset: 0.16 });
      // Iconic bright red-orange Y-antenna horn
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.CapsuleGeometry(0.045, 0.24, 6, 8), animeMat(pal.accent), [s * 0.1, 0.96, 0.52], [1, 1, 1], [0.25, 0, -s * 0.45]);
      });
      return root;
    }
    // #012 Butterfree (Large stylized 3D patterned butterfly wings + red compound eyes!)
    const bodyMat = animeMat(pal.primary);
    const wingMat = animeMat(isShiny ? pal.secondary : '#f8fafc');
    const veinMat = animeMat('#1e293b');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), bodyMat, [0, 1.05, 0], [0.95, 1.18, 0.92]);
    addAnimeFace(root, { y: 1.18, z: 0.34, sep: 0.16, eyeSize: 0.125, irisHex: isShiny ? '#22c55e' : '#ef4444', mouth: 'smile', mouthYOffset: 0.18 });
    [-1, 1].forEach((s) => {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(s * 0.22, 1.12, -0.14);
      wingGrp.name = s === -1 ? 'wing_left' : 'wing_right';
      const upper = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 14), wingMat);
      upper.scale.set(1.25, 0.95, 0.08);
      upper.position.set(s * 0.68, 0.38, 0);
      upper.rotation.z = s * 0.28;
      wingGrp.add(upper);
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), veinMat);
      spot.scale.set(1.1, 0.85, 0.11);
      spot.position.set(s * 0.72, 0.4, 0.03);
      wingGrp.add(spot);
      const lower = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), wingMat);
      lower.scale.set(1.05, 1.0, 0.08);
      lower.position.set(s * 0.46, -0.26, 0);
      wingGrp.add(lower);
      root.add(wingGrp);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.035, 0.36, 6, 8), bodyMat, [s * 0.14, 1.58, 0.12], [1, 1, 1], [0.2, 0, -s * 0.35]);
    });
    return root;
  }

  // #037 Vulpix / #038 Ninetales (Fanning 3D Fox Multi-Tails!)
  if (id === 37 || id === 38) {
    const isNine = id === 38;
    const furMat = animeMat(pal.primary);
    const tipMat = animeMat(pal.accent);
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.28, 0.56, 12, 16), furMat, [0, 0.64, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), furMat, [0, 1.15, 0.52]);
    addAnimeFace(root, { y: 1.18, z: 0.82, sep: 0.14, eyeSize: 0.08, irisHex: isNine ? '#dc2626' : '#78350f', fierce: isNine, noseHex: '#18181b', mouth: 'cat', mouthYOffset: 0.14 });
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.42, 10), furMat, [s * 0.22, 1.54, 0.48], [1, 1, 0.55], [0, 0, -s * 0.38]);
    });
    [[-0.2, 0.24, 0.32], [0.2, 0.24, 0.32], [-0.2, 0.24, -0.32], [0.2, 0.24, -0.32]].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.075, 0.36, 8, 10), furMat, [lx, ly, lz]);
    });
    const tailCount = isNine ? 9 : 6;
    for (let t = 0; t < tailCount; t++) {
      const fan = ((t / (tailCount - 1)) - 0.5) * 1.9;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.62, -0.38),
        new THREE.Vector3(Math.sin(fan) * 0.55, 0.96 + Math.cos(fan) * 0.25, -0.95),
        new THREE.Vector3(Math.sin(fan) * 0.95, 1.38 + Math.cos(fan) * 0.35, -0.78),
      ]);
      addOutlinedMesh(root, new THREE.TubeGeometry(curve, 14, isNine ? 0.08 : 0.1, 8, false), furMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.03);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), tipMat);
      tip.position.set(Math.sin(fan) * 0.95, 1.38 + Math.cos(fan) * 0.35, -0.78);
      root.add(tip);
    }
    root.scale.setScalar(isNine ? 1.08 : 0.92);
    return root;
  }

  // #054 Psyduck (Plump Duck + Wide Bill + 3 Black Head Hairs + Headache Pose!)
  if (id === 54) {
    const duckMat = animeMat(pal.primary);
    const billMat = animeMat(isShiny ? pal.secondary : '#fef3c7');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.5, 22, 18), duckMat, [0, 0.64, 0], [1.02, 1.15, 0.96]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.4, 20, 18), duckMat, [0, 1.32, 0.05]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 16, 12), billMat, [0, 1.22, 0.44], [1.22, 0.48, 1.25]);
    addAnimeFace(root, { y: 1.44, z: 0.42, sep: 0.16, eyeSize: 0.095, irisHex: '#09090b', mouth: 'none' });
    [-0.14, 0, 0.14].forEach((a) => {
      const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.28, 6), darkMat);
      hair.position.set(a * 0.5, 1.82, 0.02);
      hair.rotation.z = -a * 1.4;
      root.add(hair);
    });
    [-1, 1].forEach((s) => {
      // Classic hands-on-head headache pose!
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.1, 0.34, 8, 10), duckMat, [s * 0.46, 1.28, 0.14], [1, 1, 1], [0, 0, -s * 0.65]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.18, 12, 10), billMat, [s * 0.25, 0.08, 0.14], [1.1, 0.45, 1.45]);
    });
    return root;
  }

  // #058 Growlithe / #059 Arcanine (Striped Tiger Coat + Fluffy Cream Mane!)
  if (id === 58 || id === 59) {
    const isArc = id === 59;
    const coatMat = animeMat(pal.primary);
    const maneMat = animeMat(isShiny ? pal.secondary : '#fef3c7');
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.36, 0.68, 12, 16), coatMat, [0, 0.72, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 12, 10), maneMat, [Math.cos(ang) * 0.32, 0.96 + Math.sin(ang) * 0.18, 0.38]);
    }
    // Tiger stripes along back
    [-0.18, 0.06, -0.4].forEach((sz) => {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 6, 16, Math.PI), darkMat);
      stripe.position.set(0, 0.74, sz);
      stripe.rotation.y = Math.PI / 2;
      root.add(stripe);
    });
    addOutlinedMesh(root, new THREE.SphereGeometry(0.35, 18, 16), coatMat, [0, 1.24, 0.56]);
    addAnimeFace(root, { y: 1.28, z: 0.88, sep: 0.15, eyeSize: 0.085, irisHex: '#0f172a', fierce: isArc, noseHex: '#18181b', mouth: 'open', mouthYOffset: 0.16 });
    [[-0.25, 0.3, 0.36], [0.25, 0.3, 0.36], [-0.25, 0.3, -0.36], [0.25, 0.3, -0.36]].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.4, 8, 10), coatMat, [lx, ly, lz]);
    });
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 14, 12), maneMat, [0, 1.05, -0.78], [0.85, 1.25, 1.35]);
    root.scale.setScalar(isArc ? 1.18 : 0.92);
    return root;
  }

  // #063 Abra / #064 Kadabra / #065 Alakazam (Twin Gleaming Spoons + Mustache!)
  if (id >= 63 && id <= 65) {
    const bodyMat = animeMat(pal.primary);
    const armorMat = animeMat(pal.secondary);
    const spoonMat = pbrMat('#e2e8f0', { metalness: 0.92, roughness: 0.12 });
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.28, 0.58, 10, 14), bodyMat, [0, 0.88, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 14, 12), armorMat, [0, 1.04, 0.06], [1.1, 0.72, 0.9]);
    addOutlinedMesh(root, new THREE.ConeGeometry(0.36, 0.62, 6), bodyMat, [0, 1.58, 0.12], [1, 1, 1], [Math.PI, 0, 0]);
    addAnimeFace(root, { y: 1.62, z: 0.36, sep: 0.14, eyeSize: 0.075, irisHex: '#18181b', closed: id === 63, fierce: id >= 64, mouth: 'none' });
    if (id >= 64) {
      [-1, 1].forEach((s) => {
        // Long sweeping mustache + psychic spoons!
        addOutlinedMesh(root, new THREE.ConeGeometry(0.08, 0.62, 8), bodyMat, [s * 0.3, 1.44, 0.36], [1, 1, 0.5], [0, 0, -s * 1.18]);
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 8), spoonMat);
        handle.position.set(s * 0.68, 1.18, 0.42);
        handle.rotation.z = s * 0.25;
        root.add(handle);
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), spoonMat);
        bowl.scale.set(0.75, 1.35, 0.35);
        bowl.position.set(s * 0.62, 1.48, 0.42);
        root.add(bowl);
      });
    }
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.45, 6), bodyMat, [s * 0.28, 1.94, 0.02], [1, 1, 0.6], [0, 0, -s * 0.45]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.09, 0.38, 8, 10), bodyMat, [s * 0.46, 1.12, 0.18], [1, 1, 1], [-0.4, 0, s * 0.55]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.1, 0.36, 8, 10), bodyMat, [s * 0.22, 0.28, 0.06]);
    });
    return root;
  }

  // #066 Machop / #067 Machoke / #068 Machamp (4-Armed Champion Fighter!)
  if (id >= 66 && id <= 68) {
    const skinMat = animeMat(pal.primary);
    const beltMat = animeMat('#18181b');
    const goldMat = pbrMat('#facc15', { metalness: 0.85, roughness: 0.2 });
    addOutlinedMesh(root, new THREE.SphereGeometry(0.5, 18, 16), skinMat, [0, 1.05, 0], [1.18, 1.05, 0.86]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), skinMat, [0, 1.68, 0.12]);
    addAnimeFace(root, { y: 1.72, z: 0.42, sep: 0.14, eyeSize: 0.08, irisHex: '#dc2626', fierce: true, mouth: 'grin', mouthYOffset: 0.15 });
    // Championship belt
    if (id >= 67) {
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.2, 18), beltMat);
      belt.position.set(0, 0.62, 0);
      root.add(belt);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.12), goldMat);
      buckle.position.set(0, 0.62, 0.42);
      root.add(buckle);
    }
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.15, 0.44, 8, 12), skinMat, [s * 0.68, 1.18, 0.12], [1, 1, 1], [-0.2, 0, s * 0.45]);
      if (id === 68) {
        // Iconic upper second pair of Machamp arms!
        addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.48, 8, 12), skinMat, [s * 0.66, 1.56, -0.06], [1, 1, 1], [0.15, 0, -s * 0.68]);
      }
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.16, 0.36, 8, 12), skinMat, [s * 0.28, 0.28, 0.06]);
    });
    for (let i = -1; i <= 1; i++) {
      addOutlinedMesh(root, new THREE.BoxGeometry(0.08, 0.24, 0.38), animeMat(pal.accent), [i * 0.11, 2.0, 0.08]);
    }
    root.scale.setScalar(id === 68 ? 1.18 : id === 67 ? 1.06 : 0.9);
    return root;
  }

  // #077 Ponyta / #078 Rapidash (Blazing Fire Mane — Electric Blue when Shiny!)
  if (id === 77 || id === 78) {
    const isRap = id === 78;
    const coatMat = animeMat(pal.primary);
    const flameMat = animeMat(pal.secondary, { emissive: pal.accent, emissiveIntensity: 1.0 });
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.32, 0.72, 12, 16), coatMat, [0, 0.88, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.16, 0.24, 0.56, 12), coatMat, [0, 1.32, 0.46], [1, 1, 1], [0.32, 0, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 18, 16), coatMat, [0, 1.62, 0.62], [0.88, 0.92, 1.32]);
    addAnimeFace(root, { y: 1.66, z: 0.92, sep: 0.13, eyeSize: 0.075, irisHex: '#0f172a', fierce: isRap, mouth: 'smile', mouthYOffset: 0.14 });
    if (isRap) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.065, 0.54, 10), animeMat('#e2e8f0'), [0, 1.98, 0.72], [1, 1, 1], [0.42, 0, 0]);
    }
    // Blazing 3D mane & tail flames!
    for (let f = 0; f < 5; f++) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.46, 10), flameMat);
      fl.position.set(0, 1.88 - f * 0.14, 0.44 - f * 0.14);
      fl.rotation.x = -0.55;
      fl.name = f === 0 ? 'animated_flame' : '';
      root.add(fl);
    }
    const tailFlame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.85, 12), flameMat);
    tailFlame.position.set(0, 1.02, -0.84);
    tailFlame.rotation.x = -0.85;
    tailFlame.name = 'animated_flame';
    root.add(tailFlame);
    [[-0.22, 0.36, 0.38], [0.22, 0.36, 0.38], [-0.22, 0.36, -0.38], [0.22, 0.36, -0.38]].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.075, 0.56, 8, 10), coatMat, [lx, ly, lz]);
    });
    root.scale.setScalar(isRap ? 1.12 : 0.94);
    return root;
  }

  // #095 Onix (Articulated Chain of Towering Boulders!)
  if (id === 95) {
    const rockMat = animeMat(pal.primary);
    const pts: [number, number, number, number][] = [
      [0, 1.85, 0.36, 0.42],
      [0.14, 1.38, 0.08, 0.38],
      [-0.22, 0.98, -0.18, 0.35],
      [0.32, 0.62, -0.45, 0.32],
      [-0.25, 0.36, -0.78, 0.28],
      [0.24, 0.26, -1.06, 0.22],
      [-0.08, 0.2, -1.32, 0.16],
    ];
    pts.forEach(([x, y, z, r]) => {
      addOutlinedMesh(root, new THREE.DodecahedronGeometry(r, 0), rockMat, [x, y, z], [1.05, 0.92, 1.1]);
    });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.58, 6), rockMat, [0, 2.38, 0.46], [1, 1, 1], [0.3, 0, 0]);
    addAnimeFace(root, { y: 1.92, z: 0.78, sep: 0.18, eyeSize: 0.085, irisHex: '#0f172a', fierce: true, mouth: 'grin', mouthYOffset: 0.2 });
    return root;
  }

  // #100 Voltorb / #101 Electrode (Glossy Poké Ball-Like Anime Spheres!)
  if (id === 100 || id === 101) {
    const isElec = id === 101;
    const topHex = isElec ? pal.secondary : pal.primary;
    const botHex = isElec ? pal.primary : pal.secondary;
    const topHalf = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), animeMat(topHex));
    const botHalf = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), animeMat(botHex));
    topHalf.position.y = 0.72;
    botHalf.position.y = 0.72;
    root.add(topHalf, botHalf);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.66, 20, 16), animeMat(topHex, { transparent: true, opacity: 0.01 }), [0, 0.72, 0], [1, 1, 1], [0, 0, 0], 1.035);
    addAnimeFace(root, { y: 0.88, z: 0.62, sep: 0.22, eyeSize: 0.095, irisHex: '#0f172a', fierce: !isElec, mouth: isElec ? 'grin' : 'none', mouthYOffset: 0.24 });
    return root;
  }

  // #104 Cubone / #105 Marowak (Skull Helmet + Bone Club!)
  if (id === 104 || id === 105) {
    const bodyMat = animeMat(pal.primary);
    const skullMat = animeMat('#f8fafc');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.42, 18, 16), bodyMat, [0, 0.66, 0], [0.95, 1.15, 0.92]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), creamMat);
    belly.scale.set(0.9, 1.08, 0.48);
    belly.position.set(0, 0.66, 0.22);
    root.add(belly);
    // Iconic Ivory Skull Helmet + snout
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), skullMat, [0, 1.32, 0.1], [1.02, 0.96, 1.15]);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.42, 0.26, 0.38), skullMat, [0, 1.24, 0.42]);
    addAnimeFace(root, { y: 1.36, z: 0.58, sep: 0.16, eyeSize: 0.085, irisHex: '#0f172a', fierce: true, mouth: 'none' });
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.08, 0.34, 8), skullMat, [s * 0.26, 1.68, -0.05], [1, 1, 1], [-0.45, 0, -s * 0.35]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.28, 8, 10), bodyMat, [s * 0.44, 0.86, 0.16], [1, 1, 1], [-0.3, 0, s * 0.55]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.13, 0.26, 8, 10), bodyMat, [s * 0.24, 0.22, 0.06]);
    });
    // Bone Club held in right hand!
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.72, 10), skullMat);
    bone.position.set(0.64, 1.05, 0.32);
    bone.rotation.z = -0.35;
    root.add(bone);
    [0.36, -0.36].forEach((by) => {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skullMat);
      knob.position.set(0.64 + by * 0.33, 1.05 + by * 0.92, 0.32);
      root.add(knob);
    });
    root.scale.setScalar(id === 105 ? 1.08 : 0.92);
    return root;
  }

  // #129 Magikarp (Iconic Flopping Koi — SOLID GOLD when Shiny!)
  if (id === 129) {
    const koiMat = animeMat(pal.primary);
    const finMat = animeMat(isShiny ? '#fef08a' : '#facc15');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.54, 22, 18), koiMat, [0, 0.76, 0], [0.75, 1.02, 1.25]);
    addAnimeFace(root, { y: 0.9, z: 0.64, sep: 0.26, eyeSize: 0.115, irisHex: '#09090b', mouth: 'open', mouthYOffset: 0.22 });
    // Iconic 3-point golden dorsal crown fin & tail fin
    for (let i = -1; i <= 1; i++) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.38, 6), finMat, [0, 1.4, i * 0.18], [0.35, 1, 1], [-i * 0.25, 0, 0]);
    }
    addOutlinedMesh(root, new THREE.ConeGeometry(0.36, 0.62, 6), whiteMat, [0, 0.78, -0.88], [0.22, 1, 1], [Math.PI / 2, 0, 0]);
    [-1, 1].forEach((s) => {
      const barb = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.56, 6, 8), finMat);
      barb.position.set(s * 0.42, 0.66, 0.54);
      barb.rotation.z = s * 0.95;
      root.add(barb);
    });
    return root;
  }

  // #132 Ditto (Glossy Squishy Blob — ELECTRIC SKY BLUE when Shiny!)
  if (id === 132) {
    const blobMat = animeMat(pal.primary);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.68, 24, 18), blobMat, [0, 0.48, 0], [1.18, 0.76, 1.05]);
    [[-0.48, 0.62, 0.12], [0.46, 0.66, 0.08], [-0.24, 0.88, -0.05], [0.22, 0.92, 0.04]].forEach(([bx, by, bz]) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 14, 12), blobMat, [bx, by, bz]);
    });
    // Classic Ditto tiny dot eyes & wide cheerful smile
    [-1, 1].forEach((s) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), darkMat);
      dot.position.set(s * 0.16, 0.66, 0.68);
      root.add(dot);
    });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 18, Math.PI), darkMat);
    smile.position.set(0, 0.56, 0.68);
    smile.rotation.z = Math.PI;
    root.add(smile);
    return root;
  }

  // #147 Dratini / #148 Dragonair (Graceful S-Coiled Dragon Serpent + Crystal Orbs!)
  if (id === 147 || id === 148) {
    const isAir = id === 148;
    const dragMat = animeMat(pal.primary);
    const orbMat = pbrMat(isShiny ? '#facc15' : '#38bdf8', { metalness: 0.4, roughness: 0.08, emissive: isShiny ? '#f59e0b' : '#0ea5e9', emissiveIntensity: 0.9 });
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.48, 0.22, -0.62),
      new THREE.Vector3(0.45, 0.26, -0.25),
      new THREE.Vector3(-0.36, 0.65, 0.14),
      new THREE.Vector3(0.12, 1.24, 0.18),
      new THREE.Vector3(0, 1.62, 0.28),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(curve, 32, 0.19, 14, false), dragMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), dragMat, [0, 1.66, 0.34], [0.95, 0.92, 1.2]);
    addAnimeFace(root, { y: 1.72, z: 0.68, sep: 0.14, eyeSize: 0.085, irisHex: '#0f172a', mouth: 'smile', mouthYOffset: 0.14 });
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.12, isAir ? 0.52 : 0.34, 6), whiteMat, [s * 0.34, 1.76, 0.26], [0.45, 1, 1.1], [-0.25, 0, -s * 0.75]);
    });
    if (isAir) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), orbMat);
      orb.position.set(0, 1.32, 0.36);
      root.add(orb);
    }
    return root;
  }

  // =========================================================================
  // GENERATION 2 (JOHTO #152–#251) DEDICATED VOLUMETRIC 3D ANIME MODELS
  // =========================================================================

  // #251 Celebi (Mythical Time-Travel Forest Sprite — Shiny = Cherry-Blossom Pink!)
  if (id === 251) {
    const bodyMat = animeMat(pal.primary);
    const crestMat = animeMat(pal.secondary);
    const tipMat = animeMat(pal.accent, { emissive: pal.accent, emissiveIntensity: 0.45 });
    const wingMat = animeMat(isShiny ? '#fce7f3' : '#ecfeff', { transparent: true, opacity: 0.72, emissive: isShiny ? '#f472b6' : '#67e8f9', emissiveIntensity: 0.35 });
    const lashMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    // Petite floating woodland body
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.18, 0.34, 10, 14), bodyMat, [0, 1.06, 0], [0.95, 1.05, 0.9], [0.16, 0, 0]);
    // Iconic onion/teardrop green (or cherry-blossom pink!) head with sweeping top point
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 20, 18), bodyMat, [0, 1.54, 0.06], [1.05, 0.96, 1.02]);
    addOutlinedMesh(root, new THREE.ConeGeometry(0.24, 0.48, 16), crestMat, [0, 1.88, -0.06], [1.0, 1.0, 1.05], [-0.42, 0, 0]);

    // Huge sparkling sky-blue eyes with dark rim markings (Celebi's signature look!)
    [-1, 1].forEach((s) => {
      const rim = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), lashMat);
      rim.position.set(s * 0.14, 1.54, 0.31);
      rim.scale.set(0.95, 1.24, 0.38);
      root.add(rim);
    });
    addAnimeFace(root, { y: 1.54, z: 0.34, sep: 0.14, eyeSize: 0.095, irisHex: isShiny ? '#0284c7' : '#0ea5e9', mouth: 'smile', mouthYOffset: 0.15 });

    // Twin curling woodland antennae with glowing sky-blue tips
    [-1, 1].forEach((s) => {
      const antCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.12, 1.76, 0.14),
        new THREE.Vector3(s * 0.24, 2.02, 0.3),
        new THREE.Vector3(s * 0.32, 1.96, 0.46),
      ]);
      addOutlinedMesh(root, new THREE.TubeGeometry(antCurve, 12, 0.026, 8, false), crestMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.05);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), tipMat);
      tip.position.set(s * 0.32, 1.96, 0.46);
      root.add(tip);

      // Translucent fluttering fairy wings
      const wingGrp = new THREE.Group();
      wingGrp.position.set(s * 0.16, 1.2, -0.15);
      wingGrp.name = s === -1 ? 'wing_left' : 'wing_right';
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), wingMat);
      wing.scale.set(1.35, 0.72, 0.08);
      wing.position.set(s * 0.34, 0.14, -0.06);
      wing.rotation.z = s * 0.36;
      wingGrp.add(wing);
      root.add(wingGrp);

      // Petite arms & pointed sprite feet
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.05, 0.22, 6, 8), bodyMat, [s * 0.24, 1.18, 0.16], [1, 1, 1], [-0.45, 0, s * 0.55]);
      addOutlinedMesh(root, new THREE.ConeGeometry(0.065, 0.28, 8), bodyMat, [s * 0.11, 0.72, 0.05], [1, 1, 1], [Math.PI + 0.2, 0, s * 0.12]);
    });

    // Floating time-ripple forest ring (Cherry-blossom pink aura for Shiny Celebi!)
    const timeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.028, 10, 40),
      animeMat(isShiny ? '#fbcfe8' : '#bbf7d0', { emissive: isShiny ? '#ec4899' : '#22c55e', emissiveIntensity: 1.2 }),
    );
    timeRing.position.set(0, 1.28, 0);
    timeRing.rotation.x = Math.PI / 2.8;
    timeRing.name = 'animated_aura';
    root.add(timeRing);

    return root;
  }

  // #249 Lugia (Guardian of the Seas — Shiny = Ruby-Crimson Mask & Belly!)
  if (id === 249) {
    const silverMat = animeMat(pal.primary);
    const maskMat = animeMat(pal.secondary);
    const bellyMat = animeMat(isShiny ? pal.accent : '#93c5fd');

    // Sleek sweeping neck, plump aerodynamic chest, long dragon tail
    addOutlinedMesh(root, new THREE.SphereGeometry(0.56, 20, 18), silverMat, [0, 0.94, 0], [0.92, 1.18, 1.22]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), bellyMat);
    belly.scale.set(0.88, 1.12, 0.65);
    belly.position.set(0, 0.9, 0.34);
    root.add(belly);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.32, 0.22),
      new THREE.Vector3(0, 1.72, 0.36),
      new THREE.Vector3(0, 2.02, 0.44),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(neckCurve, 14, 0.17, 12, false), silverMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 18, 16), silverMat, [0, 2.08, 0.54], [0.95, 0.88, 1.38]);
    addAnimeFace(root, { y: 2.1, z: 0.88, sep: 0.14, eyeSize: 0.072, irisHex: isShiny ? '#dc2626' : '#1e3a8a', fierce: true, mouth: 'none' });

    // Iconic Lugia swept-back eye masks + dorsal spine plates
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.44, 8), maskMat, [s * 0.2, 2.14, 0.42], [0.65, 1, 1.2], [-1.05, 0, -s * 0.45]);
      // Hand-like sweeping wings!
      const wingGrp = new THREE.Group();
      wingGrp.position.set(s * 0.42, 1.2, -0.05);
      wingGrp.name = s === -1 ? 'wing_left' : 'wing_right';
      addOutlinedMesh(wingGrp, new THREE.BoxGeometry(1.18, 0.32, 0.08), silverMat, [s * 0.58, 0.22, -0.04], [1, 1, 1], [0, -s * 0.18, s * 0.24]);
      for (let f = 0; f < 4; f++) {
        addOutlinedMesh(wingGrp, new THREE.ConeGeometry(0.09, 0.48, 8), silverMat, [s * (1.16 + f * 0.06), 0.48 - f * 0.18, -0.14], [1, 1, 0.5], [0, 0, -s * (1.25 + f * 0.18)]);
      }
      root.add(wingGrp);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.34, 8, 10), silverMat, [s * 0.34, 0.32, 0.12]);
    });

    for (let p = 0; p < 4; p++) {
      addOutlinedMesh(root, new THREE.BoxGeometry(0.16, 0.24, 0.14), maskMat, [0, 1.32 - p * 0.14, -0.45 - p * 0.22], [1, 1, 1], [-0.4, 0, 0]);
    }
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.62, -0.46),
      new THREE.Vector3(0, 0.54, -1.18),
      new THREE.Vector3(0, 0.84, -1.62),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(tailCurve, 16, 0.13, 10, false), silverMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.09, 0.36, 8), maskMat, [s * 0.12, 0.94, -1.7], [1, 1, 0.6], [-0.8, 0, -s * 0.5]);
    });
    root.scale.setScalar(1.06);
    return root;
  }

  // #250 Ho-Oh (Rainbow Phoenix — Shiny = Gleaming Golden-Silver Phoenix!)
  if (id === 250) {
    const bodyMat = animeMat(pal.primary);
    const goldMat = animeMat(pal.secondary, { emissive: pal.secondary, emissiveIntensity: 0.35 });
    const greenMat = animeMat(pal.accent);
    const whiteMat = animeMat('#f8fafc');

    addOutlinedMesh(root, new THREE.SphereGeometry(0.5, 20, 16), bodyMat, [0, 0.98, 0], [0.94, 1.15, 1.24]);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.72, 12), whiteMat);
    neck.position.set(0, 1.62, 0.24);
    neck.rotation.x = 0.24;
    root.add(neck);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 18, 16), bodyMat, [0, 2.02, 0.36]);
    addAnimeFace(root, { y: 2.04, z: 0.64, sep: 0.14, eyeSize: 0.072, irisHex: '#dc2626', fierce: true, mouth: 'none' });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.38, 8), goldMat, [0, 1.94, 0.74], [1, 1, 1], [Math.PI / 2, 0, 0]);
    // Majestic 4-plume golden phoenix crown
    for (let c = 0; c < 4; c++) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.06, 0.44 - c * 0.05, 8), goldMat, [0, 2.32 - c * 0.05, 0.26 - c * 0.1], [1, 1, 0.6], [-0.55 - c * 0.2, 0, 0]);
    }
    // Layered crimson / white / emerald-tip rainbow wings
    [-1, 1].forEach((s) => {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(s * 0.38, 1.18, 0);
      wingGrp.name = s === -1 ? 'wing_left' : 'wing_right';
      addOutlinedMesh(wingGrp, new THREE.BoxGeometry(1.1, 0.48, 0.08), bodyMat, [s * 0.56, 0.24, -0.05], [1, 1, 1], [0, -s * 0.18, s * 0.22]);
      addOutlinedMesh(wingGrp, new THREE.BoxGeometry(0.92, 0.26, 0.07), whiteMat, [s * 0.72, 0.02, -0.08], [1, 1, 1], [0, -s * 0.18, s * 0.22]);
      addOutlinedMesh(wingGrp, new THREE.BoxGeometry(0.84, 0.2, 0.07), greenMat, [s * 0.88, -0.16, -0.1], [1, 1, 1], [0, -s * 0.18, s * 0.22]);
      root.add(wingGrp);
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.06, 0.08, 0.44, 8), goldMat, [s * 0.22, 0.26, 0.06]);
    });
    // Radiant fan of golden tail plumes
    for (let t = -2; t <= 2; t++) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.92, 8), goldMat, [t * 0.18, 0.82 + Math.abs(t) * 0.06, -0.84], [1, 1, 0.4], [-1.15, 0, -t * 0.22]);
    }
    const rainbowAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.032, 10, 44),
      animeMat('#fde047', { emissive: '#f59e0b', emissiveIntensity: 1.25 }),
    );
    rainbowAura.position.set(0, 1.22, 0);
    rainbowAura.rotation.x = Math.PI / 2.6;
    rainbowAura.name = 'animated_aura';
    root.add(rainbowAura);
    root.scale.setScalar(1.06);
    return root;
  }

  // #152 Chikorita / #153 Bayleef / #154 Meganium
  if (id === 152 || id === 153 || id === 154) {
    const bodyMat = animeMat(pal.primary);
    const leafMat = animeMat(pal.secondary);
    const accentMat = animeMat(pal.accent);
    const isBig = id === 154;
    const isMid = id === 153;

    addOutlinedMesh(root, new THREE.CapsuleGeometry(isBig ? 0.42 : 0.34, isBig ? 0.72 : 0.46, 12, 16), bodyMat, [0, 0.64, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    const neckH = isBig ? 0.76 : isMid ? 0.56 : 0.28;
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.22, 0.28, neckH, 14), bodyMat, [0, 0.84 + neckH * 0.45, 0.32], [1, 1, 1], [0.22, 0, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(isBig ? 0.32 : 0.34, 18, 16), bodyMat, [0, 0.96 + neckH, 0.42], [1.0, 0.94, 1.15]);
    addAnimeFace(root, { y: 1.0 + neckH, z: 0.78, sep: 0.14, eyeSize: 0.088, irisHex: isBig ? '#ca8a04' : '#dc2626', mouth: 'smile', mouthYOffset: 0.15 });

    // Neck buds / giant Meganium flower collar!
    const petalCount = isBig ? 8 : 6;
    for (let i = 0; i < petalCount; i++) {
      const ang = (i / petalCount) * Math.PI * 2;
      addOutlinedMesh(
        root,
        isBig ? new THREE.SphereGeometry(0.22, 12, 10) : new THREE.SphereGeometry(0.085, 10, 8),
        isBig ? accentMat : leafMat,
        [Math.cos(ang) * (isBig ? 0.46 : 0.28), 0.98 + neckH * 0.35, 0.32 + Math.sin(ang) * (isBig ? 0.42 : 0.26)],
        isBig ? [1.3, 0.28, 0.85] : [1, 1, 1],
      );
    }

    if (id !== 154) {
      // Iconic sweeping giant head leaf!
      const leafCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.24 + neckH, 0.42),
        new THREE.Vector3(0, 1.62 + neckH, 0.18),
        new THREE.Vector3(0, 1.54 + neckH, -0.42),
      ]);
      addOutlinedMesh(root, new THREE.TubeGeometry(leafCurve, 14, 0.11, 8, false), leafMat, [0, 0, 0], [1.5, 0.55, 1], [0, 0, 0], 1.04);
    } else {
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.CapsuleGeometry(0.03, 0.45, 6, 8), accentMat, [s * 0.14, 1.98, 0.56], [1, 1, 1], [0.45, 0, -s * 0.3]);
      });
    }

    [[-0.24, 0.26, 0.26], [0.24, 0.26, 0.26], [-0.24, 0.26, -0.26], [0.24, 0.26, -0.26]].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.1, 0.32, 8, 10), bodyMat, [lx, ly, lz]);
    });
    return root;
  }

  // #155 Cyndaquil / #156 Quilava / #157 Typhlosion
  if (id === 155 || id === 156 || id === 157) {
    const backMat = animeMat(pal.primary);
    const bellyMat = animeMat(pal.secondary);
    const flameMat = animeMat(pal.accent, { emissive: pal.accent, emissiveIntensity: 0.95 });
    const isTyph = id === 157;

    addOutlinedMesh(root, new THREE.SphereGeometry(isTyph ? 0.54 : 0.42, 20, 16), backMat, [0, isTyph ? 0.88 : 0.62, 0], [0.96, isTyph ? 1.32 : 1.05, 0.96]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(isTyph ? 0.44 : 0.34, 16, 14), bellyMat);
    belly.scale.set(0.92, isTyph ? 1.24 : 1.0, 0.62);
    belly.position.set(0, isTyph ? 0.86 : 0.6, 0.24);
    root.add(belly);

    addOutlinedMesh(root, new THREE.SphereGeometry(isTyph ? 0.34 : 0.32, 18, 16), backMat, [0, isTyph ? 1.66 : 1.12, 0.2], [0.95, 0.92, 1.32]);
    addAnimeFace(root, {
      y: isTyph ? 1.7 : 1.16,
      z: 0.56,
      sep: 0.14,
      eyeSize: 0.08,
      irisHex: '#dc2626',
      closed: id === 155,
      fierce: isTyph,
      mouth: isTyph ? 'open' : 'smile',
      mouthYOffset: 0.16,
    });

    // Blazing multi-cone Fire Ruff along back/shoulders!
    const flameCount = isTyph ? 7 : 5;
    for (let i = 0; i < flameCount; i++) {
      const ang = ((i / (flameCount - 1)) - 0.5) * 1.85;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, isTyph ? 0.72 : 0.56, 8), flameMat);
      flame.position.set(Math.sin(ang) * (isTyph ? 0.48 : 0.34), isTyph ? 1.56 : 1.02, -0.34 - Math.cos(ang) * 0.16);
      flame.rotation.set(-0.68, 0, -ang * 0.55);
      flame.name = i === Math.floor(flameCount / 2) ? 'animated_flame' : '';
      root.add(flame);
    }

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.12, 0.34, 8, 10), bellyMat, [s * 0.46, isTyph ? 1.08 : 0.68, 0.2], [1, 1, 1], [-0.35, 0, s * 0.5]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.28, 8, 10), bellyMat, [s * 0.28, 0.24, 0.08]);
    });
    return root;
  }

  // #158 Totodile / #159 Croconaw / #160 Feraligatr
  if (id === 158 || id === 159 || id === 160) {
    const bodyMat = animeMat(pal.primary);
    const bellyMat = animeMat(pal.secondary);
    const ridgeMat = animeMat(pal.accent);
    const isGatr = id === 160;

    addOutlinedMesh(root, new THREE.SphereGeometry(isGatr ? 0.56 : 0.44, 20, 16), bodyMat, [0, isGatr ? 0.88 : 0.68, 0], [1.0, 1.24, 0.96]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(isGatr ? 0.42 : 0.32, 16, 14), bellyMat);
    belly.scale.set(0.95, 1.12, 0.52);
    belly.position.set(0, isGatr ? 0.86 : 0.66, 0.28);
    root.add(belly);

    // Big crocodile head & wide snapping snout
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), bodyMat, [0, isGatr ? 1.62 : 1.28, 0.12]);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.5, 0.28, 0.52), bodyMat, [0, isGatr ? 1.52 : 1.18, 0.48]);
    addAnimeFace(root, { y: isGatr ? 1.72 : 1.38, z: 0.48, sep: 0.16, eyeSize: 0.085, irisHex: '#dc2626', fierce: isGatr, mouth: 'grin', mouthYOffset: 0.22 });

    // Dorsal red/blue jagged crocodile spikes
    for (let i = 0; i < 4; i++) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.12, 0.36, 6), ridgeMat, [0, (isGatr ? 1.66 : 1.28) - i * 0.26, -0.34 - i * 0.08], [0.55, 1, 1.1], [-0.85, 0, 0]);
    }
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.38, 8, 10), bodyMat, [s * 0.52, isGatr ? 1.06 : 0.78, 0.22], [1, 1, 1], [-0.4, 0, s * 0.5]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.16, 0.28, 8, 10), bodyMat, [s * 0.3, 0.24, 0.08]);
    });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.24, 0.86, 10), bodyMat, [0, 0.46, -0.76], [1, 1, 1], [-1.25, 0, 0]);
    return root;
  }

  // #175 Togepi (Cracked Spotted Eggshell + Spiky Fairy Crown!)
  if (id === 175) {
    const shellMat = animeMat(pal.primary);
    const headMat = animeMat(pal.secondary);
    const redMat = animeMat(isShiny ? '#3b82f6' : '#ef4444');
    const blueMat = animeMat(isShiny ? '#ef4444' : '#3b82f6');

    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 20, 18), shellMat, [0, 0.56, 0], [1.0, 0.96, 1.0]);
    // Signature red & blue egg triangles/rings
    [[0.26, 0.58, 0.38, redMat], [-0.28, 0.52, 0.36, blueMat], [0, 0.42, 0.44, redMat], [0.34, 0.54, -0.26, blueMat]].forEach(([x, y, z, mat]) => {
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.14, 3), mat as THREE.Material);
      tri.position.set(x as number, y as number, z as number);
      root.add(tri);
    });
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), headMat, [0, 1.04, 0.04]);
    addAnimeFace(root, { y: 1.06, z: 0.35, sep: 0.13, eyeSize: 0.08, irisHex: '#09090b', mouth: 'smile', mouthYOffset: 0.14 });
    // 5-point crown spikes
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.34, 8), headMat, [Math.cos(ang) * 0.2, 1.38, Math.sin(ang) * 0.2], [1, 1, 1], [Math.sin(ang) * 0.38, 0, -Math.cos(ang) * 0.38]);
    }
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(0.12, 10, 10), headMat, [s * 0.24, 0.12, 0.16]);
    });
    return root;
  }

  // #196 Espeon & #197 Umbreon (Iconic Johto Eeveelutions!)
  if (id === 196 || id === 197) {
    const isUmbreon = id === 197;
    const coatMat = animeMat(pal.primary);
    const glowMat = animeMat(isUmbreon ? pal.secondary : pal.accent, {
      emissive: isUmbreon ? pal.secondary : pal.accent,
      emissiveIntensity: isUmbreon ? 1.15 : 0.75,
    });

    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.28, 0.62, 12, 16), coatMat, [0, 0.68, 0], [0.92, 1, 1], [Math.PI / 2, 0, 0]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.3, 18, 16), coatMat, [0, 1.18, 0.48]);
    addAnimeFace(root, {
      y: 1.2,
      z: 0.78,
      sep: 0.13,
      eyeSize: 0.082,
      irisHex: isUmbreon ? (isShiny ? '#facc15' : '#ef4444') : '#581c87',
      noseHex: '#18181b',
      mouth: 'cat',
      mouthYOffset: 0.14,
    });

    // Forehead gem (Espeon) OR glowing luminous moon ring (Umbreon — gold normal, electric cyan Shiny!)
    if (isUmbreon) {
      const headRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 20), glowMat);
      headRing.position.set(0, 1.36, 0.74);
      root.add(headRing);
    } else {
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), glowMat);
      gem.position.set(0, 1.34, 0.76);
      root.add(gem);
    }

    // Sleek long ears & legs
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.56, 10), coatMat, [s * 0.22, 1.58, 0.44], [0.85, 1, 0.55], [0, 0, -s * 0.32]);
      if (isUmbreon) {
        const earBand = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), glowMat);
        earBand.position.set(s * 0.24, 1.62, 0.44);
        earBand.rotation.set(Math.PI / 2, 0, -s * 0.32);
        root.add(earBand);
      }
    });
    [[-0.2, 0.28, 0.34], [0.2, 0.28, 0.34], [-0.2, 0.28, -0.34], [0.2, 0.28, -0.34]].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.078, 0.42, 8, 10), coatMat, [lx, ly, lz]);
      if (isUmbreon) {
        const legRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.02, 8, 14), glowMat);
        legRing.position.set(lx, 0.42, lz);
        legRing.rotation.x = Math.PI / 2;
        root.add(legRing);
      }
    });

    // Tail: glowing Umbreon ring tail OR Espeon forked psychic tail
    if (isUmbreon) {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.58, 10, 12), coatMat, [0, 0.94, -0.68], [1, 1, 1], [-0.75, 0, 0]);
      const tailRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 8, 16), glowMat);
      tailRing.position.set(0, 1.06, -0.78);
      tailRing.rotation.x = 0.8;
      root.add(tailRing);
    } else {
      [-1, 1].forEach((s) => {
        const fork = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.72, -0.44),
          new THREE.Vector3(s * 0.1, 1.02, -0.78),
          new THREE.Vector3(s * 0.28, 1.24, -0.96),
        ]);
        addOutlinedMesh(root, new THREE.TubeGeometry(fork, 12, 0.048, 8, false), coatMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
      });
    }
    return root;
  }

  // #208 Steelix (Colossal Metallic Steel Serpent — Shiny = Solid 24k Gold!)
  if (id === 208) {
    const steelMat = pbrMat(pal.primary, { metalness: 0.85, roughness: 0.2 });
    const darkMat = pbrMat(pal.secondary, { metalness: 0.7, roughness: 0.35 });
    const pts = [
      [0, 1.66, 0.42, 0.38],
      [0.24, 1.22, 0.16, 0.34],
      [-0.3, 0.82, -0.05, 0.32],
      [0.34, 0.46, -0.25, 0.28],
      [-0.25, 0.32, -0.55, 0.24],
      [-0.56, 0.52, -0.82, 0.18],
    ];
    pts.forEach(([x, y, z, r], idx) => {
      addOutlinedMesh(root, new THREE.DodecahedronGeometry(r, 0), idx % 2 === 0 ? steelMat : darkMat, [x, y, z]);
      if (idx === 1 || idx === 3) {
        [-1, 1].forEach((s) => {
          addOutlinedMesh(root, new THREE.ConeGeometry(0.09, 0.44, 6), steelMat, [x + s * (r + 0.14), y + 0.08, z], [1, 1, 1], [0, 0, -s * 1.1]);
        });
      }
    });
    // Heavy metallic jaw & fierce crimson eyes
    addOutlinedMesh(root, new THREE.BoxGeometry(0.62, 0.32, 0.56), steelMat, [0, 1.54, 0.64]);
    addAnimeFace(root, { y: 1.76, z: 0.78, sep: 0.18, eyeSize: 0.085, irisHex: '#dc2626', fierce: true, mouth: 'grin', mouthYOffset: 0.24 });
    return root;
  }

  // #212 Scizor (Metallic Crimson/Lime Mantis with Giant Crab Pincers!)
  if (id === 212) {
    const armorMat = pbrMat(pal.primary, { metalness: 0.72, roughness: 0.24 });
    const darkMat = animeMat(pal.secondary);
    const wingMat = animeMat('#e0f2fe', { transparent: true, opacity: 0.65 });

    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), armorMat, [0, 1.08, 0], [0.95, 1.18, 0.9]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 16, 14), armorMat, [0, 0.62, -0.06], [1.05, 0.9, 1.1]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 18, 16), armorMat, [0, 1.62, 0.08], [0.95, 1.0, 1.12]);
    addAnimeFace(root, { y: 1.64, z: 0.38, sep: 0.13, eyeSize: 0.075, irisHex: '#facc15', fierce: true, mouth: 'none' });
    // 3 head crests + giant eye-spot pincers + wings
    [-0.2, 0, 0.2].forEach((cx) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.08, 0.34, 6), armorMat, [cx, 1.94, 0.02], [0.7, 1, 1], [-0.25, 0, -cx * 1.4]);
    });
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.08, 0.44, 8, 10), darkMat, [s * 0.46, 1.16, 0.18], [1, 1, 1], [-0.45, 0, s * 0.45]);
      // Iconic oversized crab pincer claw!
      addOutlinedMesh(root, new THREE.SphereGeometry(0.28, 16, 14), armorMat, [s * 0.68, 1.06, 0.5], [1.0, 0.92, 1.35]);
      const eyeSpot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), animeMat('#facc15'));
      eyeSpot.position.set(s * 0.72, 1.12, 0.76);
      root.add(eyeSpot);

      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), wingMat);
      wing.scale.set(1.25, 0.48, 0.08);
      wing.position.set(s * 0.44, 1.24, -0.32);
      wing.rotation.z = s * 0.4;
      wing.name = s === -1 ? 'wing_left' : 'wing_right';
      root.add(wing);

      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.42, 8, 10), armorMat, [s * 0.24, 0.28, 0.06]);
    });
    return root;
  }

  // #248 Tyranitar (Armored Mountain Kaiju Dinosaur!)
  if (id === 248) {
    const scaleMat = animeMat(pal.primary);
    const chestMat = animeMat(pal.secondary);
    const darkMat = animeMat('#1e293b');

    addOutlinedMesh(root, new THREE.SphereGeometry(0.62, 22, 18), scaleMat, [0, 0.94, 0], [1.08, 1.26, 1.02]);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), chestMat);
    chest.scale.set(0.9, 1.05, 0.48);
    chest.position.set(0, 0.94, 0.44);
    root.add(chest);

    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), scaleMat, [0, 1.72, 0.14], [1.0, 0.96, 1.22]);
    addAnimeFace(root, { y: 1.78, z: 0.56, sep: 0.16, eyeSize: 0.082, irisHex: '#dc2626', fierce: true, mouth: 'grin', mouthYOffset: 0.2 });

    // Crown & dorsal Kaiju spikes
    for (let i = 0; i < 6; i++) {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.13, 0.46, 6), i === 0 ? scaleMat : darkMat, [0, 2.08 - i * 0.24, -0.05 - i * 0.14], [0.7, 1, 1], [-0.55 - i * 0.1, 0, 0]);
    }
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.18, 0.44, 8, 12), scaleMat, [s * 0.62, 1.12, 0.22], [1, 1, 1], [-0.4, 0, s * 0.52]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.22, 0.34, 8, 12), scaleMat, [s * 0.36, 0.26, 0.08]);
    });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.32, 1.15, 10), scaleMat, [0, 0.48, -0.92], [1, 1, 1], [-1.3, 0, 0]);
    root.scale.setScalar(1.1);
    return root;
  }

  // #244 Entei (Volcano Legendary Beast — Johto Gen 2!)
  if (id === 244) {
    const coatMat = animeMat(pal.primary);
    const maneMat = animeMat(isShiny ? '#451a03' : '#6b2f12');
    const smokeMat = animeMat(pal.secondary);
    const maskMat = animeMat(pal.accent, { emissive: pal.accent, emissiveIntensity: 0.28 });
    const crestGoldMat = animeMat(isShiny ? '#38bdf8' : '#facc15', {
      emissive: isShiny ? '#0ea5e9' : '#f59e0b',
      emissiveIntensity: 0.35,
    });
    const plateMat = animeMat('#475569');
    const muzzleMat = animeMat('#f1f5f9');

    // Muscular leonine torso & chest
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.39, 0.84, 14, 18), coatMat, [0, 0.82, -0.02], [1.05, 1.0, 1.0], [Math.PI / 2, 0, 0]);
    // Dark steel dorsal armor plates along the back
    [-0.22, 0.04, 0.28].forEach((zOff, idx) => {
      addOutlinedMesh(root, new THREE.BoxGeometry(0.46 - idx * 0.04, 0.14, 0.22), plateMat, [0, 1.18, zOff], [1, 1, 1], [-0.12, 0, 0]);
    });

    // Iconic billowing light-grey volcanic smoke cloud cape over shoulders & back!
    const smokePuffs: [number, number, number, number][] = [
      [0, 1.38, -0.08, 0.36],
      [-0.28, 1.32, -0.18, 0.28],
      [0.28, 1.32, -0.18, 0.28],
      [0, 1.48, -0.44, 0.34],
      [-0.26, 1.34, -0.56, 0.26],
      [0.26, 1.34, -0.56, 0.26],
      [0, 1.56, -0.78, 0.3],
      [0, 1.36, -0.98, 0.24],
    ];
    smokePuffs.forEach(([sx, sy, sz, sr]) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(sr, 16, 14), smokeMat, [sx, sy, sz], [1.08, 0.92, 1.08], [0, 0, 0], 1.03);
    });

    // Thick shaggy dark-brown lion mane around neck & throat
    addOutlinedMesh(root, new THREE.SphereGeometry(0.48, 18, 16), maneMat, [0, 1.16, 0.34], [1.14, 1.04, 0.96]);
    [-0.36, 0.36].forEach((mx) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.22, 0.46, 8), maneMat, [mx, 1.04, 0.38], [1, 1, 0.8], [0.25, 0, mx < 0 ? 0.55 : -0.55]);
    });

    // Fierce leonine head, white mustache muzzle & black snout stripe
    addOutlinedMesh(root, new THREE.SphereGeometry(0.35, 18, 16), coatMat, [0, 1.28, 0.62], [1.04, 0.96, 1.04]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 16, 14), muzzleMat, [0, 1.16, 0.84], [1.26, 0.72, 0.78]);
    // Signature dark cheek/mustache flares on white snout
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.11, 0.34, 6), muzzleMat, [s * 0.28, 1.13, 0.8], [1, 1, 0.6], [0, 0, s * -1.25]);
    });
    // Fierce glowing red eyes
    addAnimeFace(root, { y: 1.33, z: 0.94, sep: 0.16, eyeSize: 0.082, irisHex: '#dc2626', fierce: true, mouth: 'none' });

    // Iconic crimson star-shaped cheek fins flaring from both sides of the face!
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.16, 0.46, 5), maskMat, [s * 0.42, 1.28, 0.66], [0.9, 1, 0.42], [0.1, s * -0.25, s * -1.15]);
      addOutlinedMesh(root, new THREE.ConeGeometry(0.12, 0.36, 5), maskMat, [s * 0.38, 1.12, 0.68], [0.85, 1, 0.4], [0.15, s * -0.2, s * -1.65]);
    });

    // Iconic three-pronged golden forehead crown crest!
    addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.56, 6), crestGoldMat, [0, 1.72, 0.7], [1.1, 1, 0.38], [-0.15, 0, 0]);
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.1, 0.42, 6), crestGoldMat, [s * 0.2, 1.62, 0.68], [0.95, 1, 0.36], [-0.1, 0, s * -0.45]);
    });

    // Four muscular legs with iconic dark-grey ankle cuff rings & sturdy paws!
    [
      [-0.3, 0.34, 0.4],
      [0.3, 0.34, 0.4],
      [-0.3, 0.34, -0.42],
      [0.3, 0.34, -0.42],
    ].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.125, 0.46, 10, 12), coatMat, [lx, ly, lz]);
      // Ankle metallic cuff band
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.145, 0.145, 0.11, 14), plateMat, [lx, 0.18, lz]);
      // Sturdy dark paw
      addOutlinedMesh(root, new THREE.SphereGeometry(0.14, 12, 10), maneMat, [lx, 0.08, lz + 0.06], [1.05, 0.65, 1.28]);
    });

    root.scale.setScalar(1.1);
    return root;
  }

  // #243 Raikou / #245 Suicune (Legendary Johto Beasts!)
  if (id === 243 || id === 245) {
    const coatMat = animeMat(pal.primary);
    const maneMat = animeMat(pal.secondary);
    const crestMat = animeMat(pal.accent, { emissive: pal.accent, emissiveIntensity: 0.35 });

    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.36, 0.78, 12, 16), coatMat, [0, 0.78, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    // Majestic mane / thundercloud / crystal aura cape
    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 18, 16), maneMat, [0, 1.16, 0.12], [1.12, 0.92, 1.25]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.34, 18, 16), coatMat, [0, 1.22, 0.58]);
    addAnimeFace(root, { y: 1.26, z: 0.9, sep: 0.15, eyeSize: 0.078, irisHex: '#dc2626', fierce: true, mouth: 'none' });
    // Signature legendary forehead crest
    addOutlinedMesh(root, new THREE.ConeGeometry(0.18, 0.54, 6), crestMat, [0, 1.66, 0.62], [1.2, 1, 0.45]);
    [[-0.28, 0.3, 0.38], [0.28, 0.3, 0.38], [-0.28, 0.3, -0.38], [0.28, 0.3, -0.38]].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.1, 0.44, 8, 10), coatMat, [lx, ly, lz]);
    });
    // Flowing twin ribbons for Suicune / lightning tail for Raikou
    [-1, 1].forEach((s) => {
      const rib = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.14, 0.94, -0.48),
        new THREE.Vector3(s * 0.54, 1.18, -0.96),
        new THREE.Vector3(s * 0.32, 1.56, -1.24),
      ]);
      addOutlinedMesh(root, new THREE.TubeGeometry(rib, 14, id === 245 ? 0.055 : 0.075, 8, false), id === 245 ? animeMat('#f8fafc') : crestMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.03);
    });
    root.scale.setScalar(1.06);
    return root;
  }

  // #181 Ampharos / #183 Marill / #184 Azumarill / #202 Wobbuffet
  if (id === 181 || id === 183 || id === 184 || id === 202) {
    const bodyMat = animeMat(pal.primary);
    const secMat = animeMat(pal.secondary);
    const accMat = animeMat(pal.accent, { emissive: id === 181 ? pal.accent : '#000000', emissiveIntensity: id === 181 ? 1.1 : 0 });

    if (id === 202) {
      // Wobbuffet tall squishy blue/pink punching-bag + black eye-tail!
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.42, 0.88, 14, 18), bodyMat, [0, 0.88, 0]);
      addAnimeFace(root, { y: 1.24, z: 0.42, sep: 0.16, eyeSize: 0.09, irisHex: '#0f172a', closed: true, mouth: 'smile', mouthYOffset: 0.16 });
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.42, 8, 10), bodyMat, [s * 0.48, 0.94, 0.1], [1, 1, 1], [0, 0, s * 0.5]);
      });
      addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 14, 12), animeMat('#18181b'), [0, 0.42, -0.58]);
      return root;
    }

    if (id === 183 || id === 184) {
      // Marill / Azumarill round aquatic mouse-bunny + zigzag bubble tail!
      addOutlinedMesh(root, new THREE.SphereGeometry(0.5, 22, 18), bodyMat, [0, 0.72, 0], [1.0, id === 184 ? 1.24 : 1.0, 0.98]);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), secMat);
      belly.position.set(0, 0.56, 0.28);
      belly.scale.set(0.92, 0.88, 0.55);
      root.add(belly);
      addAnimeFace(root, { y: 0.92, z: 0.48, sep: 0.18, eyeSize: 0.088, irisHex: '#0f172a', mouth: 'smile', mouthYOffset: 0.16 });
      [-1, 1].forEach((s) => {
        addOutlinedMesh(
          root,
          id === 184 ? new THREE.CapsuleGeometry(0.11, 0.42, 8, 10) : new THREE.SphereGeometry(0.22, 14, 12),
          bodyMat,
          [s * 0.36, id === 184 ? 1.48 : 1.18, 0.02],
          [1, 1, 0.55],
          [0, 0, -s * 0.32],
        );
      });
      addOutlinedMesh(root, new THREE.SphereGeometry(0.2, 14, 12), bodyMat, [0, 0.78, -0.78]);
      return root;
    }

    // #181 Ampharos lighthouse beacon dragon-sheep
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.38, 0.72, 12, 16), bodyMat, [0, 0.82, 0]);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), secMat);
    belly.position.set(0, 0.72, 0.24);
    belly.scale.set(0.95, 1.1, 0.55);
    root.add(belly);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.3, 18, 16), bodyMat, [0, 1.56, 0.12]);
    addAnimeFace(root, { y: 1.58, z: 0.42, sep: 0.13, eyeSize: 0.08, irisHex: '#0f172a', mouth: 'smile', mouthYOffset: 0.14 });
    // Glowing red lighthouse orbs on forehead & tail tip!
    const headOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), accMat);
    headOrb.position.set(0, 1.76, 0.32);
    root.add(headOrb);
    addOutlinedMesh(root, new THREE.ConeGeometry(0.18, 0.92, 10), bodyMat, [0, 0.56, -0.66], [1, 1, 1], [-1.15, 0, 0]);
    const tailOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), accMat);
    tailOrb.position.set(0, 0.78, -1.08);
    root.add(tailOrb);
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.1, 0.36, 8), animeMat('#18181b'), [s * 0.26, 1.76, 0.02], [1, 1, 1], [0, 0, -s * 0.6]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.11, 0.36, 8, 10), bodyMat, [s * 0.44, 1.0, 0.16], [1, 1, 1], [-0.25, 0, s * 0.55]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.26, 8, 10), bodyMat, [s * 0.26, 0.22, 0.08]);
    });
    return root;
  }

  // =========================================================================
  // GENERATION 3 (HOENN #252–#386) DEDICATED VOLUMETRIC 3D ANIME MODELS
  // =========================================================================

  // #384 Rayquaza (Sky High Legendary Serpent — Shiny = Iconic Obsidian-Black & Gold!)
  if (id === 384) {
    const bodyCol = isShiny ? '#1c1f24' : '#16a34a';
    const ringCol = isShiny ? '#facc15' : '#fde047';
    const trimCol = '#ef4444';
    const bodyMat = animeMat(bodyCol);
    const ringMat = animeMat(ringCol, { emissive: isShiny ? '#ca8a04' : '#eab308', emissiveIntensity: 0.25 });
    const trimMat = animeMat(trimCol);
    const bellyMat = animeMat(isShiny ? '#2d323b' : '#22c55e');

    // Majestic floating S-coiled serpentine spine
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.56, 0.36),
      new THREE.Vector3(0.08, 1.32, 0.08),
      new THREE.Vector3(0.46, 0.96, -0.05),
      new THREE.Vector3(0.32, 0.56, -0.34),
      new THREE.Vector3(-0.28, 0.42, -0.44),
      new THREE.Vector3(-0.56, 0.72, -0.22),
      new THREE.Vector3(-0.36, 1.06, -0.52),
      new THREE.Vector3(0.14, 0.88, -0.84),
      new THREE.Vector3(0.48, 0.58, -1.04),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(spineCurve, 34, 0.19, 12, false), bodyMat, [0, 0, 0]);

    // Iconic glowing gold ring glyphs & lateral crimson-trimmed stabilizer fins along the coils
    const ringTs = [0.16, 0.32, 0.48, 0.64, 0.78, 0.9];
    const tmpTan = new THREE.Vector3();
    const tmpUp = new THREE.Vector3(0, 1, 0);
    const tmpQuat = new THREE.Quaternion();
    ringTs.forEach((t, idx) => {
      const pt = spineCurve.getPoint(t);
      spineCurve.getTangent(t, tmpTan).normalize();
      tmpQuat.setFromUnitVectors(tmpUp, tmpTan);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.032, 8, 18), ringMat);
      ring.position.copy(pt);
      ring.quaternion.copy(tmpQuat);
      ring.rotateX(Math.PI / 2);
      root.add(ring);

      // Paired aerodynamic rudder fins at shoulders, mid-coil & tail
      if (idx === 0 || idx === 2 || idx === 5) {
        const finLen = idx === 0 ? 0.52 : idx === 2 ? 0.44 : 0.48;
        [-1, 1].forEach((side) => {
          const fin = addOutlinedMesh(
            root,
            new THREE.BoxGeometry(finLen, 0.045, 0.22),
            bodyMat,
            [pt.x + side * (finLen * 0.52 + 0.12), pt.y + 0.04, pt.z - 0.04],
            [1, 1, 1],
            [0.12, -side * 0.35, side * 0.28],
          );
          const edge = new THREE.Mesh(new THREE.BoxGeometry(finLen * 0.92, 0.052, 0.048), trimMat);
          edge.position.set(0, 0, -0.095);
          fin.add(edge);
        });
      }
    });

    // Sculpted dragon head with upper & lower swept horn crests and crimson-lined jaws
    const head = new THREE.Group();
    head.position.set(0, 1.62, 0.44);
    addOutlinedMesh(head, new THREE.BoxGeometry(0.42, 0.26, 0.54), bodyMat, [0, 0.04, 0.06]);
    addOutlinedMesh(head, new THREE.BoxGeometry(0.36, 0.12, 0.48), bellyMat, [0, -0.1, 0.1]);
    // Crimson jaw outline & peeking ivory fangs
    const gumLine = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.04, 0.48), trimMat);
    gumLine.position.set(0, -0.04, 0.11);
    head.add(gumLine);
    [-1, 1].forEach((side) => {
      addOutlinedMesh(head, new THREE.ConeGeometry(0.036, 0.11, 6), SHARED_WHITE_MAT, [side * 0.13, -0.08, 0.28], [1, 1, 1], [Math.PI, 0, 0]);
      // Swept upper dragon horns + lower cheek horns
      addOutlinedMesh(head, new THREE.ConeGeometry(0.065, 0.56, 8), bodyMat, [side * 0.18, 0.22, -0.22], [1, 1, 1], [-1.05, 0, -side * 0.32]);
      addOutlinedMesh(head, new THREE.ConeGeometry(0.045, 0.36, 8), bodyMat, [side * 0.24, -0.02, -0.14], [1, 1, 1], [-1.3, 0, -side * 0.5]);
      // Fierce glowing gold dragon eyes
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), ringMat);
      eye.position.set(side * 0.16, 0.09, 0.25);
      eye.scale.set(0.85, 0.65, 0.5);
      head.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.065, 0.04), SHARED_DARK_MAT);
      pupil.position.set(side * 0.165, 0.09, 0.28);
      head.add(pupil);
    });
    // Forehead gold glyph
    const glyph = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), ringMat);
    glyph.position.set(0, 0.17, 0.16);
    glyph.rotation.x = Math.PI / 2;
    head.add(glyph);
    root.add(head);

    // Muscular clawed dragon forelimbs tucked forward
    [-1, 1].forEach((side) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.075, 0.28, 6, 10), bodyMat, [side * 0.26, 1.24, 0.28], [1, 1, 1], [0.55, 0, side * 0.42]);
      [-0.045, 0, 0.045].forEach((off) => {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.022, 0.1, 6), SHARED_WHITE_MAT, [side * 0.32 + off, 1.12, 0.45], [1, 1, 1], [1.25, 0, 0]);
      });
    });

    // Subtle emerald/gold atmospheric ozone ring aura
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.018, 6, 28),
      animeMat(isShiny ? '#facc15' : '#4ade80', { transparent: true, opacity: 0.45, emissive: isShiny ? '#facc15' : '#22c55e', emissiveIntensity: 0.55 }),
    );
    aura.position.set(0, 0.98, -0.15);
    aura.rotation.set(1.25, 0.28, 0.18);
    root.add(aura);
    return root;
  }

  // #383 Groudon (Continent-Shaping Armored Kaiju — Shiny = Olive-Gold!)
  if (id === 383) {
    const armorMat = animeMat(isShiny ? '#a3a824' : '#dc2626');
    const underMat = animeMat('#cbd5e1');
    const seamMat = animeMat('#18181b');
    const eyeMat = animeMat(isShiny ? '#22c55e' : '#facc15', { emissive: isShiny ? '#22c55e' : '#eab308', emissiveIntensity: 0.4 });
    // Massive torso & layered plate armor
    addOutlinedMesh(root, new THREE.SphereGeometry(0.62, 18, 16), armorMat, [0, 0.88, -0.05], [1.1, 1.12, 1.15]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 16, 14), underMat, [0, 0.72, 0.28], [0.95, 1.05, 0.65]);
    // Iconic tectonic black seam lines across chest & shoulders
    addOutlinedMesh(root, new THREE.BoxGeometry(0.98, 0.07, 0.18), seamMat, [0, 1.06, 0.36]);
    // Armored horned head
    addOutlinedMesh(root, new THREE.BoxGeometry(0.56, 0.38, 0.64), armorMat, [0, 1.54, 0.28]);
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.08, 0.42, 6), armorMat, [s * 0.26, 1.72, -0.02], [1, 1, 1], [-0.95, 0, -s * 0.45]);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.05), eyeMat);
      eye.position.set(s * 0.18, 1.58, 0.6);
      root.add(eye);
      // Heavy clawed arms & 4 white mega-claws
      addOutlinedMesh(root, new THREE.BoxGeometry(0.32, 0.54, 0.32), armorMat, [s * 0.72, 1.04, 0.24], [1, 1, 1], [0.45, 0, -s * 0.28]);
      [-0.08, 0, 0.08].forEach((off) => {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.045, 0.22, 6), SHARED_WHITE_MAT, [s * 0.78 + off, 0.78, 0.48], [1, 1, 1], [1.2, 0, 0]);
      });
      // Thick pillar legs & claws
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.24, 0.28, 0.56, 12), armorMat, [s * 0.38, 0.28, 0.05]);
      addOutlinedMesh(root, new THREE.ConeGeometry(0.06, 0.18, 6), SHARED_WHITE_MAT, [s * 0.38, 0.08, 0.32], [1, 1, 1], [1.45, 0, 0]);
    });
    // Dorsal spikes
    [0.2, -0.1, -0.4].forEach((zOff, i) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.1, 0.36, 6), seamMat, [0, 1.38 - i * 0.18, zOff - 0.25], [1, 1, 1], [-0.75, 0, 0]);
    });
    // Iconic broad 4-blade fanned kaiju tail
    addOutlinedMesh(root, new THREE.BoxGeometry(0.46, 0.22, 0.92), armorMat, [0, 0.42, -0.84], [1, 1, 1], [0.15, 0, 0]);
    [-0.18, -0.06, 0.06, 0.18].forEach((xOff) => {
      addOutlinedMesh(root, new THREE.BoxGeometry(0.08, 0.08, 0.36), armorMat, [xOff, 0.48, -1.36], [1, 1, 1], [0.22, 0, 0]);
    });
    return root;
  }

  // #382 Kyogre (Ocean Basin Leviathan — Shiny = Vivid Magenta-Pink!)
  if (id === 382) {
    const bodyMat = animeMat(isShiny ? '#c026d3' : '#1d4ed8');
    const chinMat = animeMat('#f8fafc');
    const runeMat = animeMat(isShiny ? '#f472b6' : '#ef4444', { emissive: '#ef4444', emissiveIntensity: 0.3 });
    const eyeMat = animeMat('#facc15', { emissive: '#eab308', emissiveIntensity: 0.35 });
    // Sleek whale-leviathan main body
    addOutlinedMesh(root, new THREE.SphereGeometry(0.58, 20, 16), bodyMat, [0, 0.96, 0.02], [1.18, 0.72, 1.72]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 16, 14), chinMat, [0, 0.74, 0.22], [1.05, 0.42, 1.38]);
    // Massive winged pectoral flippers with glowing crimson stripes & 4 white claw tips
    [-1, 1].forEach((s) => {
      const fin = addOutlinedMesh(root, new THREE.BoxGeometry(1.18, 0.12, 0.56), bodyMat, [s * 0.96, 0.94, 0.12], [1, 1, 1], [0.1, -s * 0.18, s * 0.16]);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.09), runeMat);
      stripe.position.set(0, 0, 0.06);
      fin.add(stripe);
      [-0.14, -0.04, 0.06, 0.16].forEach((zOff) => {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 6), chinMat);
        tip.position.set(s * 0.62, 0, zOff);
        tip.rotation.z = -s * Math.PI / 2;
        fin.add(tip);
      });
      // Glowing facial bands & golden eyes
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeMat);
      eye.position.set(s * 0.42, 1.02, 0.78);
      root.add(eye);
      const faceMark = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.28), runeMat);
      faceMark.position.set(s * 0.34, 1.24, 0.52);
      root.add(faceMark);
    });
    // Ribbon-forked ocean tail fluke
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.BoxGeometry(0.46, 0.08, 0.62), bodyMat, [s * 0.26, 0.98, -1.16], [1, 1, 1], [0.24, s * 0.36, s * 0.15]);
    });
    return root;
  }

  // #385 Jirachi (Mythical Wish-Maker Star Sprite!)
  if (id === 385) {
    const whiteMat = animeMat('#f8fafc');
    const starMat = animeMat('#facc15');
    const tagMat = animeMat(isShiny ? '#ef4444' : '#38bdf8');
    // Flowing white star-tunic body
    addOutlinedMesh(root, new THREE.ConeGeometry(0.36, 0.76, 16), whiteMat, [0, 0.68, 0]);
    // Cute round head + smiling face
    addOutlinedMesh(root, new THREE.SphereGeometry(0.3, 18, 16), whiteMat, [0, 1.26, 0.02]);
    addAnimeFace(root, { y: 1.26, z: 0.31, sep: 0.11, eyeSize: 0.065, irisHex: '#0f172a', mouth: 'smile', mouthYOffset: 0.11 });
    // Iconic 3-pointed golden star crown with hanging blue/red wish ribbons!
    [0, -1, 1].forEach((dir) => {
      const rx = dir === 0 ? 0 : 0;
      const rz = dir === 0 ? 0 : -dir * 1.15;
      const px = dir === 0 ? 0 : dir * 0.42;
      const py = dir === 0 ? 1.66 : 1.38;
      addOutlinedMesh(root, new THREE.ConeGeometry(0.18, 0.54, 6), starMat, [px, py, -0.02], [1, 1, 0.65], [rx, 0, rz]);
      // Hanging wish tag (tanzaku) at each star tip
      addOutlinedMesh(root, new THREE.BoxGeometry(0.09, 0.24, 0.03), tagMat, [px + dir * 0.22, py + (dir === 0 ? 0.26 : -0.14), 0.02], [1, 1, 1], [0, 0, dir * 0.22]);
    });
    // Flowing twin white wish-streamers behind back
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.BoxGeometry(0.16, 0.68, 0.05), whiteMat, [s * 0.34, 0.82, -0.26], [1, 1, 1], [0.22, 0, -s * 0.35]);
    });
    return root;
  }

  // #386 Deoxys (DNA Space Virus Mythical!)
  if (id === 386) {
    const redMat = animeMat(isShiny ? '#facc15' : '#ef4444');
    const tealMat = animeMat(isShiny ? '#2dd4bf' : '#0d9488');
    const orbMat = animeMat(isShiny ? '#38bdf8' : '#a855f7', { emissive: isShiny ? '#0284c7' : '#9333ea', emissiveIntensity: 0.65 });
    // Sleek alien torso + glowing purple/cyan DNA core crystal
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.24, 0.58, 10, 14), redMat, [0, 1.02, 0]);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), orbMat);
    core.position.set(0, 1.08, 0.22);
    root.add(core);
    // Triangular space-visor head
    addOutlinedMesh(root, new THREE.ConeGeometry(0.32, 0.44, 6), redMat, [0, 1.66, 0.02], [1.2, 1, 0.75]);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.34, 0.16, 0.18), tealMat, [0, 1.54, 0.18]);
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), SHARED_WHITE_MAT);
      eye.position.set(s * 0.09, 1.54, 0.28);
      root.add(eye);
      // Iconic double-helix coiled ribbon arms!
      for (let k = 0; k < 4; k++) {
        const t = k / 3;
        addOutlinedMesh(
          root,
          new THREE.TorusGeometry(0.085, 0.035, 6, 12),
          k % 2 === 0 ? redMat : tealMat,
          [s * (0.34 + t * 0.42), 1.18 - t * 0.18, 0.08 + Math.sin(k * 1.4) * 0.1],
          [1, 1, 1],
          [0.4, s * 0.5, 0.8],
        );
      }
      // Agile tapered legs
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.09, 0.48, 8, 10), redMat, [s * 0.18, 0.36, 0], [1, 1, 1], [0, 0, -s * 0.12]);
    });
    return root;
  }

  // #376 Metagross (Four-Legged Steel Supercomputer — Shiny = Iconic Silver & Gold X!)
  if (id === 376) {
    const steelMat = pbrMat(isShiny ? '#e2e8f0' : '#2563eb', { metalness: 0.45, roughness: 0.25 });
    const crossMat = pbrMat(isShiny ? '#facc15' : '#cbd5e1', { metalness: 0.6, roughness: 0.2 });
    const eyeMat = animeMat('#ef4444', { emissive: '#dc2626', emissiveIntensity: 0.45 });
    // Armored saucer body core
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.68, 0.56, 0.42, 16), steelMat, [0, 0.78, 0]);
    // Iconic metallic X faceplate
    addOutlinedMesh(root, new THREE.BoxGeometry(0.76, 0.13, 0.12), crossMat, [0, 0.82, 0.6], [1, 1, 1], [0, 0, 0.62]);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.76, 0.13, 0.12), crossMat, [0, 0.82, 0.6], [1, 1, 1], [0, 0, -0.62]);
    // Glowing crimson eyes peeking beside the X
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), eyeMat);
      eye.position.set(s * 0.28, 0.84, 0.62);
      root.add(eye);
    });
    // Four massive spider-walker steel crusher legs with 3 metallic claws each
    [
      [-0.78, 0.52],
      [0.78, 0.52],
      [-0.78, -0.52],
      [0.78, -0.52],
    ].forEach(([lx, lz]) => {
      addOutlinedMesh(
        root,
        new THREE.CylinderGeometry(0.14, 0.24, 0.76, 10),
        steelMat,
        [lx, 0.4, lz],
        [1, 1, 1],
        [lz > 0 ? 0.28 : -0.28, 0, lx > 0 ? -0.32 : 0.32],
      );
      addOutlinedMesh(root, new THREE.SphereGeometry(0.16, 10, 10), crossMat, [lx * 0.82, 0.72, lz * 0.82]);
    });
    return root;
  }

  // #282 Gardevoir (Graceful Gown Psychic — Shiny = Sky-Blue Hair!)
  if (id === 282) {
    const gownMat = animeMat('#f8fafc');
    const hairMat = animeMat(isShiny ? '#38bdf8' : '#22c55e');
    const finMat = animeMat(isShiny ? '#f97316' : '#ef4444');
    // Flowing flared ballgown & colored inner lining
    addOutlinedMesh(root, new THREE.ConeGeometry(0.62, 1.18, 20), gownMat, [0, 0.62, 0]);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.92, 16), hairMat);
    inner.position.set(0, 0.48, 0.05);
    root.add(inner);
    // Slender torso + iconic crimson chest fin
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.15, 0.32, 8, 12), gownMat, [0, 1.24, 0]);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.06, 0.28, 0.34), finMat, [0, 1.24, 0.14]);
    // Head with bobbed emerald/sky-blue helmet hair & side curls
    addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 16, 16), gownMat, [0, 1.64, 0.02]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.26, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, [0, 1.68, -0.02]);
    addAnimeFace(root, { y: 1.62, z: 0.25, sep: 0.09, eyeSize: 0.052, irisHex: isShiny ? '#f97316' : '#dc2626', mouth: 'smile', mouthYOffset: 0.09 });
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.09, 0.32, 8), hairMat, [s * 0.24, 1.54, 0.06], [1, 1, 1], [0, 0, s * 0.35]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.055, 0.46, 6, 10), hairMat, [s * 0.34, 1.18, 0.12], [1, 1, 1], [0.25, 0, s * 0.55]);
    });
    return root;
  }

  // #373 Salamence (Sweeping Crimson-Winged Dragon — Shiny = Emerald Green!)
  if (id === 373) {
    const bodyMat = animeMat(isShiny ? '#22c55e' : '#2563eb');
    const wingMat = animeMat(isShiny ? '#f97316' : '#ef4444');
    const bellyMat = animeMat('#e2e8f0');
    addOutlinedMesh(root, new THREE.SphereGeometry(0.48, 18, 16), bodyMat, [0, 0.68, 0], [1.0, 0.85, 1.55]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.38, 14, 12), bellyMat, [0, 0.52, 0.12], [0.92, 0.55, 1.25]);
    // Dragon neck & horned head
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.18, 0.24, 0.48, 12), bodyMat, [0, 1.06, 0.52], [1, 1, 1], [0.35, 0, 0]);
    addOutlinedMesh(root, new THREE.BoxGeometry(0.36, 0.26, 0.48), bodyMat, [0, 1.32, 0.72]);
    addAnimeFace(root, { y: 1.36, z: 0.96, sep: 0.12, eyeSize: 0.06, irisHex: '#facc15', fierce: true, mouth: 'grin', mouthYOffset: 0.1 });
    // Iconic massive double-crescent crimson wings!
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(1.35, 0.62);
    wingShape.lineTo(1.05, -0.35);
    wingShape.lineTo(0.28, -0.25);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.06, bevelEnabled: false });
    [-1, 1].forEach((s) => {
      const w = addOutlinedMesh(root, wingGeo, wingMat, [s * 0.24, 0.98, 0.05], [s, 1, 1], [-0.15, -s * 0.22, s * 0.18]);
      void w;
      // 3 swept crimson cheek-fins
      addOutlinedMesh(root, new THREE.ConeGeometry(0.05, 0.26, 6), wingMat, [s * 0.24, 1.32, 0.66], [1, 1, 1], [0, 0, -s * 1.1]);
      // 4 sturdy dragon legs
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.13, 0.34, 8, 10), bodyMat, [s * 0.38, 0.28, 0.36]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.13, 0.34, 8, 10), bodyMat, [s * 0.38, 0.28, -0.36]);
    });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.16, 0.95, 10), bodyMat, [0, 0.62, -0.98], [1, 1, 1], [-1.35, 0, 0]);
    return root;
  }

  // Hoenn Starters: #252 Treecko, #255 Torchic, #258 Mudkip
  if (id === 252 || id === 255 || id === 258) {
    const bodyMat = animeMat(pal.primary);
    const secMat = animeMat(pal.secondary);
    const accMat = animeMat(pal.accent);
    if (id === 252) {
      // Treecko: sleek gecko biped, crimson belly, big twin-leaf tail & yellow eyes
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.24, 0.44, 10, 14), bodyMat, [0, 0.62, 0]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.21, 14, 12), secMat, [0, 0.58, 0.14], [0.95, 1.15, 0.55]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), bodyMat, [0, 1.18, 0.08], [1.05, 0.88, 1.15]);
      addAnimeFace(root, { y: 1.22, z: 0.41, sep: 0.14, eyeSize: 0.095, irisHex: pal.accent, mouth: 'smile', mouthYOffset: 0.13 });
      // Twin-lobed deep green gecko tail
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.SphereGeometry(0.2, 14, 12), animeMat(isShiny ? '#dc2626' : '#15803d'), [s * 0.14, 0.64, -0.56], [0.75, 1.35, 1.45], [-0.45, s * 0.25, 0]);
        addOutlinedMesh(root, new THREE.CapsuleGeometry(0.07, 0.24, 6, 8), bodyMat, [s * 0.28, 0.72, 0.12], [1, 1, 1], [0.2, 0, s * 0.5]);
        addOutlinedMesh(root, new THREE.CapsuleGeometry(0.08, 0.24, 6, 8), bodyMat, [s * 0.18, 0.22, 0.04]);
      });
      return root;
    }
    if (id === 255) {
      // Torchic: fluffy orange chick with golden 3-feather flame head crest & neck ruff!
      addOutlinedMesh(root, new THREE.SphereGeometry(0.34, 18, 16), bodyMat, [0, 0.56, 0]);
      addOutlinedMesh(root, new THREE.TorusGeometry(0.26, 0.1, 8, 16), secMat, [0, 0.82, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), bodyMat, [0, 1.16, 0.04]);
      addAnimeFace(root, { y: 1.18, z: 0.39, sep: 0.14, eyeSize: 0.08, irisHex: '#0f172a', mouth: 'none' });
      addOutlinedMesh(root, new THREE.ConeGeometry(0.07, 0.16, 6), secMat, [0, 1.08, 0.44], [1, 1, 1], [Math.PI / 2, 0, 0]);
      [-0.38, 0, 0.38].forEach((ang, idx) => {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.09, idx === 1 ? 0.4 : 0.3, 8), secMat, [Math.sin(ang) * 0.14, 1.56, -0.02], [1, 1, 0.6], [0, 0, -ang]);
      });
      [-1, 1].forEach((s) => {
        addOutlinedMesh(root, new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8), secMat, [s * 0.14, 0.16, 0.04]);
      });
      return root;
    }
    // #258 Mudkip: adorable blue axolotl-mudfish with tall head fin, orange cheek gills & light-blue tail fin!
    addOutlinedMesh(root, new THREE.SphereGeometry(0.34, 18, 16), bodyMat, [0, 0.48, -0.05], [0.95, 0.82, 1.25]);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.36, 18, 16), bodyMat, [0, 0.92, 0.26]);
    addAnimeFace(root, { y: 0.96, z: 0.61, sep: 0.15, eyeSize: 0.072, irisHex: '#0f172a', mouth: 'smile', mouthYOffset: 0.12 });
    // Iconic vertical head radar fin
    addOutlinedMesh(root, new THREE.BoxGeometry(0.07, 0.46, 0.26), bodyMat, [0, 1.38, 0.24], [1, 1, 1], [-0.18, 0, 0]);
    // Star-spiked orange cheek gills
    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(0.12, 10, 10), secMat, [s * 0.38, 0.88, 0.3], [0.7, 1.0, 0.7]);
      [-0.35, 0.35].forEach((a) => {
        addOutlinedMesh(root, new THREE.ConeGeometry(0.045, 0.18, 6), secMat, [s * 0.48, 0.88 + a * 0.14, 0.3], [1, 1, 1], [0, 0, -s * (1.57 - a)]);
      });
      // 4 sturdy blue paws
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.085, 0.18, 6, 8), bodyMat, [s * 0.22, 0.16, 0.22]);
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.085, 0.18, 6, 8), bodyMat, [s * 0.22, 0.16, -0.22]);
    });
    // Broad pale-blue mudfish tail fin
    addOutlinedMesh(root, new THREE.BoxGeometry(0.07, 0.56, 0.38), accMat, [0, 0.68, -0.62], [1, 1, 1], [-0.32, 0, 0]);
    return root;
  }

  // =========================================================================
  // GENERATION 5 (UNOVA) — 1-TO-1 VOLUMETRIC 3D SCULPTURE: #643 Reshiram
  // Matches official artwork proportions & silhouette with rich 3D PBR volume!
  // =========================================================================
  if (id === 643) {
    // Rich volumetric PBR materials (varied roughness/metalness per Three.js studio standards)
    const furMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isShiny ? '#fffbeb' : '#f8fafc'),
      roughness: 0.58,
      metalness: 0.04,
    });
    const furShadeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isShiny ? '#fef3c7' : '#e2e9f6'),
      roughness: 0.64,
      metalness: 0.06,
    });
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(isShiny ? '#f59e0b' : '#cfd7ea'),
      roughness: isShiny ? 0.18 : 0.24,
      metalness: isShiny ? 0.88 : 0.72,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color(isShiny ? '#b45309' : '#64748b'),
      emissiveIntensity: isShiny ? 0.22 : 0.06,
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isShiny ? '#d6cfc0' : '#b6c2da'),
      roughness: 0.3,
      metalness: 0.52,
    });
    const seamMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isShiny ? '#85583a' : '#8b98b5'),
      roughness: 0.48,
      metalness: 0.38,
    });
    const eyeIrisMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isShiny ? '#a855f7' : '#0ea5e9'),
      emissive: new THREE.Color(isShiny ? '#9333ea' : '#38bdf8'),
      emissiveIntensity: 0.75,
      roughness: 0.12,
      metalness: 0.1,
    });
    const turboCoreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(isShiny ? '#ef4444' : '#fb923c'),
      emissive: new THREE.Color(isShiny ? '#dc2626' : '#f97316'),
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });

    // Helper for tapered organic 3D feathers / fur spikes (elliptical cross-section with crisp ink hull)
    const addFeatherBlade = (
      parent: THREE.Group,
      mat: THREE.Material,
      pos: [number, number, number],
      radius: number,
      length: number,
      rot: [number, number, number],
      scale: [number, number, number] = [1, 1, 0.45],
      outline = 1.032,
    ) => {
      const geo = new THREE.ConeGeometry(radius, length, 10);
      geo.translate(0, length * 0.5, 0); // pivot cleanly at base!
      return addOutlinedMesh(parent, geo, mat, pos, scale, rot, outline);
    };

    // Helper for smooth continuous tapered 3D organic tube along a CatmullRomCurve3 (flowing mane & flame tail!)
    const createTaperedTubeGeo = (
      curve: THREE.CatmullRomCurve3,
      tubularSegments: number,
      radialSegments: number,
      rStart: number,
      rEnd: number,
      bulge = 0.15,
      inflate = 1.0,
    ): THREE.BufferGeometry => {
      const frames = curve.computeFrenetFrames(tubularSegments, false);
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const p = new THREE.Vector3();
      const v = new THREE.Vector3();

      for (let i = 0; i <= tubularSegments; i++) {
        const t = i / tubularSegments;
        curve.getPointAt(t, p);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const r = Math.max(0.008, THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85)) * (1 + Math.sin(t * Math.PI) * bulge)) * inflate;

        for (let j = 0; j <= radialSegments; j++) {
          const u = j / radialSegments;
          const theta = u * Math.PI * 2;
          const sin = Math.sin(theta);
          const cos = -Math.cos(theta);
          v.x = p.x + r * (cos * N.x + sin * B.x);
          v.y = p.y + r * (cos * N.y + sin * B.y);
          v.z = p.z + r * (cos * N.z + sin * B.z);
          positions.push(v.x, v.y, v.z);
          uvs.push(t, u);
        }
      }

      const stride = radialSegments + 1;
      for (let i = 0; i < tubularSegments; i++) {
        for (let j = 0; j < radialSegments; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const addTaperedPlume = (
      parent: THREE.Group,
      mat: THREE.Material,
      pts: THREE.Vector3[],
      rStart: number,
      rEnd: number,
      steps = 20,
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = createTaperedTubeGeo(curve, steps, 12, rStart, rEnd, 0.16, 1.0);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      parent.add(mesh);
      // True normal-inflated BackSide ink outline (no origin-scale offset drift!)
      const outlineGeo = createTaperedTubeGeo(curve, steps, 12, rStart, rEnd, 0.16, 1.09);
      parent.add(new THREE.Mesh(outlineGeo, SHARED_OUTLINE_MAT));
    };

    // -----------------------------------------------------------------------
    // 1. PROUD STREAMLINED TORSO, CHEST FUR TUFT & LOWER PELVIS FUR KEEL
    // -----------------------------------------------------------------------
    // Lower pelvis & hips core
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 20, 18), furMat, [0, 0.72, -0.02], [0.92, 1.06, 1.08], [0.1, 0, 0], 1.028);
    // Mid waist bridge
    addOutlinedMesh(root, new THREE.CylinderGeometry(0.24, 0.29, 0.46, 18), furMat, [0, 0.96, 0.06], [0.92, 1.0, 0.96], [0.22, 0, 0], 1.028);
    // Proud rounded avian-dragon breast thrust forward
    addOutlinedMesh(root, new THREE.SphereGeometry(0.33, 22, 18), furMat, [0, 1.12, 0.16], [0.88, 1.16, 1.04], [0.18, 0, 0], 1.028);
    // Upper shoulder mantle
    addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 18, 16), furMat, [0, 1.36, 0.11], [1.06, 0.84, 0.92], [0, 0, 0], 1.028);

    // Iconic jagged V-shaped white chest fur tufts rising up the front chest
    addFeatherBlade(root, furMat, [0, 1.12, 0.44], 0.105, 0.34, [0.18, 0, 0], [0.95, 1.0, 0.42]);
    [-1, 1].forEach((s) => {
      addFeatherBlade(root, furMat, [s * 0.11, 1.08, 0.41], 0.092, 0.29, [0.22, s * 0.25, -s * 0.26], [0.9, 1.0, 0.42]);
      addFeatherBlade(root, furShadeMat, [s * 0.19, 1.03, 0.34], 0.078, 0.22, [0.26, s * 0.42, -s * 0.42], [0.85, 1.0, 0.4]);
    });

    // Iconic forward-downward pointed white fur keel under the pelvis (between legs!)
    addFeatherBlade(root, furMat, [0, 0.56, 0.12], 0.155, 0.42, [2.15, 0, 0], [0.72, 1.0, 0.72], 1.032);
    addFeatherBlade(root, furShadeMat, [0, 0.5, 0.06], 0.11, 0.28, [2.45, 0, 0], [0.7, 1.0, 0.65], 1.03);

    // -----------------------------------------------------------------------
    // 2. LONG GRACEFUL NECK & DUAL METALLIC NECK RINGS
    // -----------------------------------------------------------------------
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.34, 0.11),
      new THREE.Vector3(0, 1.54, 0.17),
      new THREE.Vector3(0, 1.74, 0.20),
      new THREE.Vector3(0, 1.94, 0.23),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(neckCurve, 18, 0.115, 14, false), furMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.032);

    // Spiky white fur tufts right at base & above the neck rings
    [-1, 1].forEach((s) => {
      addFeatherBlade(root, furMat, [s * 0.09, 1.36, 0.19], 0.055, 0.18, [0.3, 0, -s * 0.28], [0.8, 1, 0.5]);
      addFeatherBlade(root, furMat, [s * 0.075, 1.72, 0.15], 0.05, 0.19, [-0.18, 0, -s * 0.22], [0.8, 1, 0.5]);
    });
    addFeatherBlade(root, furMat, [0, 1.74, 0.12], 0.058, 0.2, [-0.28, 0, 0], [0.85, 1, 0.45]);

    // Iconic TWO parallel metallic rings wrapped tightly around the mid-neck!
    [
      { y: 1.52, z: 0.165, rTop: 0.144, rBot: 0.152, h: 0.072, tilt: 0.28 },
      { y: 1.635, z: 0.19, rTop: 0.136, rBot: 0.143, h: 0.068, tilt: 0.22 },
    ].forEach((ring) => {
      const rg = new THREE.Group();
      rg.position.set(0, ring.y, ring.z);
      rg.rotation.x = ring.tilt;
      addOutlinedMesh(rg, new THREE.CylinderGeometry(ring.rTop, ring.rBot, ring.h, 24), ringMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.038);
      // Beveled metallic top & bottom highlight rims
      const rimTop = new THREE.Mesh(new THREE.TorusGeometry(ring.rTop * 0.99, 0.012, 8, 24), ringMat);
      rimTop.rotation.x = Math.PI / 2;
      rimTop.position.y = ring.h * 0.46;
      rg.add(rimTop);
      const rimBot = new THREE.Mesh(new THREE.TorusGeometry(ring.rBot * 0.99, 0.012, 8, 24), ringMat);
      rimBot.rotation.x = Math.PI / 2;
      rimBot.position.y = -ring.h * 0.46;
      rg.add(rimBot);
      root.add(rg);
    });

    // -----------------------------------------------------------------------
    // 3. NOBLE LUPINE-DRAGON HEAD, PIERCING BLUE EYES & FLOWING MANE PLUMES
    // -----------------------------------------------------------------------
    const head = new THREE.Group();
    head.position.set(0, 1.98, 0.25);
    head.rotation.x = 0.03;

    // Sleek cranium & upper forehead dome
    addOutlinedMesh(head, new THREE.SphereGeometry(0.165, 18, 16), furMat, [0, 0.02, -0.02], [0.88, 0.84, 1.15], [0, 0, 0], 1.035);

    // Tapered wolf-dragon snout (narrow dorsal bridge + rounded nose tip + angular lower jaw!)
    const snoutGeo = new THREE.ConeGeometry(0.125, 0.34, 14);
    snoutGeo.rotateX(Math.PI / 2);
    addOutlinedMesh(head, snoutGeo, furMat, [0, -0.005, 0.16], [0.88, 0.72, 1.0], [0.06, 0, 0], 1.035);
    // Blunt nose tip pad
    addOutlinedMesh(head, new THREE.SphereGeometry(0.052, 12, 10), furMat, [0, -0.015, 0.305], [0.95, 0.78, 0.92], [0, 0, 0], 1.035);
    // Lower sleek jawline & chin
    addOutlinedMesh(head, new THREE.SphereGeometry(0.115, 14, 12), furShadeMat, [0, -0.065, 0.11], [0.78, 0.54, 1.28], [0.08, 0, 0], 1.032);

    // Subtle dark noble mouth line & nostrils
    const mouthLine = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.007, 6, 16, Math.PI * 0.72), SHARED_DARK_MAT);
    mouthLine.position.set(0, -0.055, 0.175);
    mouthLine.rotation.set(Math.PI * 0.52, 0, Math.PI * 0.14);
    head.add(mouthLine);

    // Iconic swept-back crown tuft & spiky cheek fur flares
    addFeatherBlade(head, furMat, [0, 0.12, -0.03], 0.072, 0.28, [-0.95, 0, 0], [0.68, 1.0, 1.15], 1.035);
    [-1, 1].forEach((s) => {
      // Cheek spiky fur blades flaring back & down beneath the eyes
      addFeatherBlade(head, furMat, [s * 0.115, -0.045, 0.04], 0.056, 0.19, [-0.32, s * 0.28, -s * 1.18], [0.75, 1.0, 0.55], 1.035);
      addFeatherBlade(head, furMat, [s * 0.085, -0.085, 0.01], 0.044, 0.15, [-0.2, s * 0.18, -s * 1.78], [0.75, 1.0, 0.55], 1.035);

      // Nostril slit
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), SHARED_DARK_MAT);
      nostril.position.set(s * 0.032, -0.004, 0.328);
      nostril.scale.set(0.7, 1.2, 0.6);
      head.add(nostril);

      // Iconic piercing narrow turquoise-blue eyes (violet on Shiny!) framed in dark liner
      const eyeGrp = new THREE.Group();
      eyeGrp.position.set(s * 0.095, 0.035, 0.135);
      eyeGrp.rotation.y = s * 0.54;
      eyeGrp.rotation.z = -s * 0.22;

      const liner = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), SHARED_DARK_MAT);
      liner.scale.set(1.55, 0.54, 0.32);
      eyeGrp.add(liner);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeIrisMat);
      iris.scale.set(1.38, 0.44, 0.34);
      iris.position.set(0, 0, 0.009);
      eyeGrp.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), SHARED_DARK_MAT);
      pupil.scale.set(0.95, 0.72, 0.36);
      pupil.position.set(s * 0.006, 0, 0.017);
      eyeGrp.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), SHARED_WHITE_MAT);
      glint.position.set(-s * 0.014, 0.007, 0.022);
      eyeGrp.add(glint);

      head.add(eyeGrp);
    });

    // Iconic Billowing Cloud-Hood & Flowing Twin White Hair-Mane Ribbons trailing behind the head!
    // Plush billowing hood curving over & behind the crown
    addOutlinedMesh(head, new THREE.SphereGeometry(0.18, 18, 16), furMat, [0, 0.06, -0.15], [1.08, 0.92, 1.38], [-0.24, 0, 0], 1.032);
    addOutlinedMesh(head, new THREE.SphereGeometry(0.15, 16, 14), furShadeMat, [0, -0.02, -0.32], [1.04, 0.86, 1.28], [-0.32, 0, 0], 1.032);

    // Primary flowing sinuous white hair-mane ribbon streaming far behind the shoulders (just like in the artwork!)
    addTaperedPlume(
      head,
      furMat,
      [
        new THREE.Vector3(0, 0.0, -0.26),
        new THREE.Vector3(0, -0.18, -0.52),
        new THREE.Vector3(0.04, -0.34, -0.78),
        new THREE.Vector3(-0.03, -0.26, -1.04),
        new THREE.Vector3(0.02, -0.36, -1.28),
      ],
      0.135,
      0.016,
      22,
    );
    // Secondary softer undulating mane locks flanking the main plume for full 3D hair volume!
    [-1, 1].forEach((s) => {
      addTaperedPlume(
        head,
        furShadeMat,
        [
          new THREE.Vector3(s * 0.09, -0.02, -0.22),
          new THREE.Vector3(s * 0.16, -0.24, -0.44),
          new THREE.Vector3(s * 0.12, -0.34, -0.68),
          new THREE.Vector3(s * 0.06, -0.38, -0.88),
        ],
        0.092,
        0.014,
        16,
      );
    });
    root.add(head);

    // -----------------------------------------------------------------------
    // 4. MASSIVE ANGELIC ARM-WINGS WITH 4 SILVER WRIST CLAWS & 5 PRIMARY BLADES
    // -----------------------------------------------------------------------
    // Build positive-scale extruded shapes per side so triangle winding & BackSide outlines stay 100% crisp on BOTH wings!
    const makeWingSailGeo = (s: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.quadraticCurveTo(s * 0.24, 0.42, s * 0.48, 0.56);
      sh.quadraticCurveTo(s * 0.88, 0.78, s * 1.32, 0.62);
      sh.lineTo(s * 1.22, 0.24);
      sh.quadraticCurveTo(s * 0.88, 0.04, s * 0.56, 0.08);
      sh.quadraticCurveTo(s * 0.26, -0.08, 0, -0.14);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, {
        depth: 0.075,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.024,
        bevelSegments: 3,
      });
      geo.translate(0, 0, -0.0375);
      return geo;
    };

    const makeBladeGeo = (s: number, lenScale: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.068);
      sh.quadraticCurveTo(s * 0.45 * lenScale, -0.055, s * 0.92 * lenScale, 0.0);
      sh.quadraticCurveTo(s * 0.45 * lenScale, 0.068, 0, 0.072);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -0.018);
      return geo;
    };

    [-1, 1].forEach((s) => {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(s * 0.22, 1.34, 0.06);
      wingPivot.name = s === -1 ? 'wing_left' : 'wing_right';

      // Inner sub-group sweeps the wings majestically outward & backward (+s * 0.44 sweeps BOTH sides toward -Z!)
      const wingBody = new THREE.Group();
      wingBody.rotation.set(-0.06, s * 0.44, s * 0.14);

      // Muscular upper wing-arm rising from shoulder to wrist knuckle
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.24, 0.28, 0.05),
        new THREE.Vector3(s * 0.48, 0.56, 0.08),
      ]);
      addOutlinedMesh(wingBody, new THREE.TubeGeometry(armCurve, 12, 0.095, 12, false), furMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.035);

      // Prominent wrist/knuckle joint
      addOutlinedMesh(wingBody, new THREE.SphereGeometry(0.115, 14, 12), furMat, [s * 0.49, 0.58, 0.08], [1.05, 1.0, 0.95], [0, 0, 0], 1.035);

      // ICONIC 4 SHARP SILVER WRIST CLAWS (exact 1-to-1 match to the 4 claws on each wing edge!)
      const clawSpecs = [
        { ox: 0.02, oy: 0.12, oz: 0.05, rx: 0.35, rz: -0.68, len: 0.22 },
        { ox: 0.04, oy: 0.05, oz: 0.08, rx: 0.45, rz: -0.92, len: 0.25 },
        { ox: 0.03, oy: -0.02, oz: 0.07, rx: 0.52, rz: -1.16, len: 0.21 },
        { ox: -0.01, oy: -0.08, oz: 0.05, rx: 0.58, rz: -1.38, len: 0.16 },
      ];
      clawSpecs.forEach((c) => {
        const cGeo = new THREE.ConeGeometry(0.026, c.len, 8);
        cGeo.translate(0, c.len * 0.5, 0);
        addOutlinedMesh(
          wingBody,
          cGeo,
          clawMat,
          [s * (0.49 + c.ox), 0.58 + c.oy, 0.08 + c.oz],
          [1, 1, 0.78],
          [c.rx, s * 0.22, s * c.rz],
          1.05,
        );
      });

      // Arched thick upper feather ridge sweeping outward from wrist
      const sparCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.49, 0.58, 0.06),
        new THREE.Vector3(s * 0.88, 0.73, -0.04),
        new THREE.Vector3(s * 1.32, 0.60, -0.14),
      ]);
      addOutlinedMesh(wingBody, new THREE.TubeGeometry(sparCurve, 14, 0.082, 12, false), furMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.032);

      // Volumetric 3D beveled main feathered wing sail (positive scale on BOTH sides!)
      const sideSailGeo = makeWingSailGeo(s);
      addOutlinedMesh(
        wingBody,
        sideSailGeo,
        furMat,
        [0, 0, -0.02],
        [1, 1, 1],
        [0, 0, 0],
        1.022,
      );

      // Secondary layered plush feather coverts along mid-wing for rich 3D depth
      addOutlinedMesh(
        wingBody,
        sideSailGeo,
        furShadeMat,
        [s * 0.12, -0.08, -0.055],
        [0.78, 0.72, 0.75],
        [0, 0, s * 0.04],
        1.02,
      );

      // 5 LONG SEPARATED PRIMARY WING FEATHER BLADES fanning dramatically outward!
      const primaryFeathers = [
        { x: 1.24, y: 0.58, z: -0.11, rotZ: -0.16, lenScale: 0.96, mat: furMat },
        { x: 1.18, y: 0.45, z: -0.13, rotZ: -0.34, lenScale: 0.88, mat: furMat },
        { x: 1.06, y: 0.31, z: -0.14, rotZ: -0.52, lenScale: 0.78, mat: furShadeMat },
        { x: 0.92, y: 0.19, z: -0.15, rotZ: -0.68, lenScale: 0.66, mat: furMat },
        { x: 0.76, y: 0.10, z: -0.14, rotZ: -0.84, lenScale: 0.52, mat: furShadeMat },
      ];
      primaryFeathers.forEach((pf) => {
        addOutlinedMesh(
          wingBody,
          makeBladeGeo(s, pf.lenScale),
          pf.mat,
          [s * pf.x, pf.y, pf.z],
          [1, 1, 1],
          [0.06, s * 0.12, s * pf.rotZ],
          1.032,
        );
      });

      wingPivot.add(wingBody);
      root.add(wingPivot);
    });

    // -----------------------------------------------------------------------
    // 5. POWERFUL DIGITIGRADE HIND LEGS, ICONIC HIP FEATHER FANS & 3-TOED CLAWS
    // -----------------------------------------------------------------------
    [-1, 1].forEach((s) => {
      // Muscular rounded upper thigh
      addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 18, 16), furMat, [s * 0.27, 0.68, -0.02], [0.88, 1.15, 1.14], [0.16, 0, -s * 0.08], 1.03);

      // ICONIC HIP WING-FEATHER FAN (4 sharp long white feathers radiating up & back from each hip!)
      const hipFeathers = [
        { len: 0.58, rx: -0.62, ry: s * 0.16, rz: -s * 0.28, y: 0.80, z: -0.08, mat: furMat },
        { len: 0.66, rx: -0.96, ry: s * 0.20, rz: -s * 0.34, y: 0.77, z: -0.12, mat: furMat },
        { len: 0.58, rx: -1.26, ry: s * 0.22, rz: -s * 0.38, y: 0.72, z: -0.14, mat: furShadeMat },
        { len: 0.44, rx: -1.52, ry: s * 0.22, rz: -s * 0.40, y: 0.67, z: -0.15, mat: furMat },
      ];
      hipFeathers.forEach((hf) => {
        addFeatherBlade(root, hf.mat, [s * 0.34, hf.y, hf.z], 0.072, hf.len, [hf.rx, hf.ry, hf.rz], [0.55, 1.0, 1.05], 1.032);
      });

      // Digitigrade upper shin → angled hock → sleek lower ankle
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.27, 0.64, 0.02),
        new THREE.Vector3(s * 0.28, 0.46, 0.09),
        new THREE.Vector3(s * 0.28, 0.31, -0.06),
        new THREE.Vector3(s * 0.27, 0.10, 0.05),
      ]);
      addOutlinedMesh(root, new THREE.TubeGeometry(legCurve, 14, 0.095, 12, false), furMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.032);

      // Broad sculpted foot pad grounded flush at y = 0
      addOutlinedMesh(root, new THREE.SphereGeometry(0.145, 16, 12), furMat, [s * 0.27, 0.072, 0.09], [1.04, 0.5, 1.38], [0, s * 0.14, 0], 1.032);

      // 3 LARGE FORWARD METALLIC SILVER FOOT CLAWS (wide central claw + 2 flanking claws!)
      const footClaws = [
        { dx: 0.0, dz: 0.23, ry: 0, rad: 0.054, len: 0.25 },
        { dx: -0.088, dz: 0.20, ry: -0.26, rad: 0.044, len: 0.21 },
        { dx: 0.088, dz: 0.20, ry: 0.26, rad: 0.044, len: 0.21 },
      ];
      footClaws.forEach((fc) => {
        const fcGeo = new THREE.ConeGeometry(fc.rad, fc.len, 8);
        fcGeo.rotateX(Math.PI / 2);
        fcGeo.translate(0, 0, fc.len * 0.46);
        addOutlinedMesh(
          root,
          fcGeo,
          clawMat,
          [s * 0.27 + fc.dx, 0.048, fc.dz],
          [1.0, 0.56, 1.0],
          [0.08, fc.ry + s * 0.1, 0],
          1.045,
        );
      });

      // Sharp rear heel spur / dewclaw pointing backward!
      const heelGeo = new THREE.ConeGeometry(0.036, 0.17, 8);
      heelGeo.rotateX(-Math.PI / 2);
      heelGeo.translate(0, 0, -0.08);
      addOutlinedMesh(root, heelGeo, clawMat, [s * 0.27, 0.055, -0.06], [1, 0.65, 1], [-0.14, s * 0.12, 0], 1.045);
    });

    // -----------------------------------------------------------------------
    // 6. ICONIC JET-ENGINE TURBINE TAIL, DUAL METALLIC RINGS & RISING FLAME PLUME
    // -----------------------------------------------------------------------
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.64, -0.18);
    tailGroup.rotation.x = 0.06;

    // Smooth white tail root connecting pelvis to turbine
    const rootGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.34, 18);
    rootGeo.rotateX(Math.PI / 2);
    addOutlinedMesh(tailGroup, rootGeo, furMat, [0, 0, -0.16], [1, 0.96, 1], [0, 0, 0], 1.03);

    // Massive ribbed cylindrical-conical jet-engine turbine core
    const turbineGeo = new THREE.CylinderGeometry(0.23, 0.275, 0.68, 24);
    turbineGeo.rotateX(Math.PI / 2);
    addOutlinedMesh(tailGroup, turbineGeo, furShadeMat, [0, 0.01, -0.58], [1, 0.98, 1], [0, 0, 0], 1.028);

    // 8 longitudinal mechanical turbine vent ribs around the jet engine barrel
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.052, 0.62), seamMat);
      rib.position.set(Math.cos(ang) * 0.245, 0.01 + Math.sin(ang) * 0.245, -0.58);
      rib.rotation.z = ang;
      tailGroup.add(rib);
    }

    // TWO MASSIVE THICK METALLIC TURBINE RINGS wrapped tightly around the tail engine!
    [
      { z: -0.44, rTop: 0.296, rBot: 0.304, h: 0.115 },
      { z: -0.71, rTop: 0.276, rBot: 0.286, h: 0.112 },
    ].forEach((tr) => {
      const rg = new THREE.Group();
      rg.position.set(0, 0.01, tr.z);
      rg.rotation.x = Math.PI / 2;
      addOutlinedMesh(rg, new THREE.CylinderGeometry(tr.rTop, tr.rBot, tr.h, 28), ringMat, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.032);
      const rEdge1 = new THREE.Mesh(new THREE.TorusGeometry(tr.rTop * 0.99, 0.015, 8, 28), ringMat);
      rEdge1.rotation.x = Math.PI / 2;
      rEdge1.position.y = tr.h * 0.45;
      rg.add(rEdge1);
      const rEdge2 = new THREE.Mesh(new THREE.TorusGeometry(tr.rBot * 0.99, 0.015, 8, 28), ringMat);
      rEdge2.rotation.x = Math.PI / 2;
      rEdge2.position.y = -tr.h * 0.45;
      rg.add(rEdge2);
      tailGroup.add(rg);
    });

    // Rear jet nozzle exhaust feather-stabilizer fins flaring straight backward!
    [-1, 1].forEach((s) => {
      // Wide lateral white stabilizer feather fins (just like the sharp white side blades on the tail in the artwork!)
      addFeatherBlade(tailGroup, furMat, [s * 0.21, 0.02, -0.76], 0.105, 0.56, [-Math.PI / 2 + 0.05, s * 0.16, 0], [0.46, 1.0, 1.08], 1.032);
      // Lower rear angled stabilizer plumes under the turbine rings
      addFeatherBlade(tailGroup, furShadeMat, [s * 0.11, -0.22, -0.62], 0.068, 0.44, [-Math.PI / 2 - 0.22, s * 0.14, 0], [0.55, 1.0, 0.9], 1.032);
    });
    // Bottom central stabilizer spike
    addFeatherBlade(tailGroup, furMat, [0, -0.23, -0.72], 0.082, 0.46, [-Math.PI / 2 - 0.18, 0, 0], [0.75, 1.0, 0.52], 1.032);

    // Subtle recessed dark turbine exhaust + warm pulsing reactor ember core deep inside nozzle
    const nozzleRecess = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.14, 0.12, 18), seamMat);
    nozzleRecess.rotation.x = Math.PI / 2;
    nozzleRecess.position.set(0, 0.01, -0.90);
    tailGroup.add(nozzleRecess);

    const turboCore = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), turboCoreMat);
    turboCore.position.set(0, 0.01, -0.92);
    turboCore.scale.set(0.95, 0.95, 0.6);
    turboCore.name = 'animated_flame';
    tailGroup.add(turboCore);

    // ICONIC BILLOWING UPWARD-CURLING WHITE FLAME-CLOUD TAIL PLUME!
    addTaperedPlume(
      tailGroup,
      furMat,
      [
        new THREE.Vector3(0, 0.02, -0.90),
        new THREE.Vector3(0, 0.12, -1.18),
        new THREE.Vector3(0, 0.36, -1.32),
        new THREE.Vector3(0, 0.66, -1.24),
        new THREE.Vector3(0, 0.96, -1.34),
      ],
      0.165,
      0.024,
      20,
    );
    // Sharp twin-forked wavy flame-plume tips crowning the rising tail!
    addFeatherBlade(tailGroup, furMat, [0, 0.88, -1.32], 0.068, 0.32, [-0.28, 0, 0.06], [0.72, 1.0, 0.85], 1.035);
    addFeatherBlade(tailGroup, furShadeMat, [0, 0.78, -1.28], 0.055, 0.24, [-0.55, 0, -0.14], [0.68, 1.0, 0.8], 1.035);

    root.add(tailGroup);

    // Frame majestically at grounded y = 0 inside ThreePokemonStage & 3D World Map
    root.scale.setScalar(0.95);
    return root;
  }

  // =========================================================================
  // UPGRADED CEL-SHADED ANIME ARCHETYPE BUILDERS (ALL REMAINING SPECIES)
  // =========================================================================
  const arch = species.archetype;

  if (arch === 'avian' || arch === 'dragon') {
    addOutlinedMesh(root, new THREE.SphereGeometry(0.48, 18, 16), primary, [0, 0.95, 0], [0.95, 1.15, 1.25]);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), secondary);
    chest.position.set(0, 0.92, 0.25);
    root.add(chest);

    addOutlinedMesh(root, new THREE.SphereGeometry(0.34, 18, 16), primary, [0, 1.5, 0.24]);
    addAnimeFace(root, { y: 1.56, z: 0.54, sep: 0.15, eyeSize: 0.078, irisHex: species.accentColor, fierce: true, mouth: 'none' });

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 8), accent);
    beak.position.set(0, 1.44, 0.64);
    beak.rotation.x = Math.PI / 2;
    root.add(beak);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(1.22, 0.58);
    wingShape.lineTo(1.02, -0.25);
    wingShape.lineTo(0.35, -0.2);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
    [-1, 1].forEach((s) => {
      const wing = new THREE.Mesh(wingGeo, secondary);
      wing.position.set(s * 0.26, 1.12, -0.08);
      wing.scale.x = s * 0.98;
      wing.rotation.y = -s * 0.25;
      wing.name = s === -1 ? 'wing_left' : 'wing_right';
      root.add(wing);

      const talon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.38, 8), accent);
      talon.position.set(s * 0.2, 0.24, 0.05);
      root.add(talon);
    });

    addOutlinedMesh(root, new THREE.ConeGeometry(0.24, 0.85, 8), secondary, [0, 0.72, -0.78], [1, 1, 1], [-1.25, 0, 0]);
    return root;
  }

  if (arch === 'quadruped') {
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.38, 0.72, 12, 16), primary, [0, 0.68, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    addOutlinedMesh(root, new THREE.TorusGeometry(0.34, 0.14, 10, 18), secondary, [0, 0.86, 0.42], [1, 1, 1], [0.4, 0, 0], 1.02);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.35, 18, 16), primary, [0, 1.08, 0.62]);
    addAnimeFace(root, { y: 1.12, z: 0.94, sep: 0.15, eyeSize: 0.075, irisHex: '#111827', noseHex: '#18181b', mouth: 'cat', mouthYOffset: 0.14 });

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.ConeGeometry(0.12, 0.44, 10), primary, [s * 0.24, 1.46, 0.56], [1, 1, 0.65], [0, 0, -s * 0.35]);
    });

    [
      [-0.28, 0.28, 0.36],
      [0.28, 0.28, 0.36],
      [-0.28, 0.28, -0.36],
      [0.28, 0.28, -0.36],
    ].forEach(([lx, ly, lz]) => {
      addOutlinedMesh(root, new THREE.CapsuleGeometry(0.1, 0.34, 8, 10), primary, [lx, ly, lz]);
    });

    addOutlinedMesh(root, new THREE.ConeGeometry(0.24, 0.72, 10), secondary, [0, 0.86, -0.78], [1, 1, 1], [-0.85, 0, 0]);
    return root;
  }

  if (arch === 'serpent') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.55, 0.22, -0.45),
      new THREE.Vector3(0.55, 0.35, -0.2),
      new THREE.Vector3(-0.4, 0.72, 0.15),
      new THREE.Vector3(0.22, 1.18, 0.1),
      new THREE.Vector3(0, 1.56, 0.35),
    ]);
    addOutlinedMesh(root, new THREE.TubeGeometry(curve, 32, 0.24, 14, false), primary, [0, 0, 0], [1, 1, 1], [0, 0, 0], 1.04);
    addOutlinedMesh(root, new THREE.SphereGeometry(0.32, 18, 16), primary, [0, 1.62, 0.48], [1.05, 0.85, 1.3]);
    addAnimeFace(root, { y: 1.68, z: 0.84, sep: 0.16, eyeSize: 0.075, irisHex: species.accentColor, fierce: true, mouth: 'smile', mouthYOffset: 0.15 });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.45, 8), accent, [0, 1.96, 0.36], [1, 1, 1], [-0.45, 0, 0]);
    return root;
  }

  if (arch === 'ghost' || arch === 'psychic') {
    addOutlinedMesh(root, new THREE.SphereGeometry(0.58, 22, 18), primary, [0, 1.05, 0]);
    addAnimeFace(root, { y: 1.14, z: 0.56, sep: 0.2, eyeSize: 0.095, irisHex: species.accentColor, fierce: true, mouth: 'smile', mouthYOffset: 0.2 });

    for (let i = 0; i < 5; i++) {
      const ang = ((i - 2) / 2) * 0.7;
      addOutlinedMesh(root, new THREE.ConeGeometry(0.14, 0.44, 8), primary, [Math.sin(ang) * 0.42, 1.65 - Math.abs(i - 2) * 0.08, -0.06], [1, 1, 1], [0, 0, -ang * 0.75]);
    }

    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.04, 10, 36), glowAccent);
    aura.position.set(0, 1.05, 0);
    aura.rotation.x = Math.PI / 2.4;
    aura.name = 'animated_aura';
    root.add(aura);
    return root;
  }

  if (arch === 'aquatic') {
    addOutlinedMesh(root, new THREE.SphereGeometry(0.52, 20, 16), primary, [0, 0.88, 0], [0.88, 0.92, 1.38]);
    addAnimeFace(root, { y: 0.98, z: 0.66, sep: 0.22, eyeSize: 0.085, irisHex: '#0f172a', mouth: 'open', mouthYOffset: 0.18 });
    addOutlinedMesh(root, new THREE.ConeGeometry(0.18, 0.55, 6), secondary, [0, 1.48, -0.05], [0.35, 1, 1.4], [-0.35, 0, 0]);
    addOutlinedMesh(root, new THREE.ConeGeometry(0.36, 0.58, 6), secondary, [0, 0.88, -0.92], [0.28, 1, 1.2], [-Math.PI / 2, 0, 0]);

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(0.24, 12, 10), accent, [s * 0.54, 0.74, 0.1], [1.5, 0.25, 0.8], [0, 0, -s * 0.25]);
    });
    return root;
  }

  if (arch === 'rock' || arch === 'sphere') {
    const geo = arch === 'rock' ? new THREE.DodecahedronGeometry(0.62, 1) : new THREE.SphereGeometry(0.58, 24, 20);
    addOutlinedMesh(root, geo, primary, [0, 0.78, 0]);
    addAnimeFace(root, { y: 0.9, z: 0.56, sep: 0.2, eyeSize: 0.09, irisHex: '#111827', fierce: arch === 'rock', mouth: 'smile', mouthYOffset: 0.18 });

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 10, 24), secondary);
    band.position.set(0, 0.78, 0);
    band.rotation.x = Math.PI / 2;
    root.add(band);

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.DodecahedronGeometry(0.22, 0), secondary, [s * 0.72, 0.82, 0.14]);
      addOutlinedMesh(root, new THREE.CylinderGeometry(0.16, 0.2, 0.26, 10), accent, [s * 0.26, 0.13, 0.06]);
    });
    return root;
  }

  if (arch === 'plant' || arch === 'insect') {
    addOutlinedMesh(root, new THREE.SphereGeometry(0.46, 18, 16), primary, [0, 0.65, 0], [0.95, 1.05, 1.05]);
    addAnimeFace(root, { y: 0.76, z: 0.46, sep: 0.16, eyeSize: 0.085, irisHex: species.accentColor, mouth: 'smile', mouthYOffset: 0.16 });

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      addOutlinedMesh(root, new THREE.ConeGeometry(0.18, 0.62, 8), secondary, [Math.cos(ang) * 0.22, 1.25, Math.sin(ang) * 0.22], [1, 1, 1], [Math.sin(ang) * 0.45, 0, Math.cos(ang) * 0.45]);
    }

    [-1, 1].forEach((s) => {
      addOutlinedMesh(root, new THREE.SphereGeometry(0.15, 10, 10), accent, [s * 0.24, 0.14, 0.08]);
    });
    return root;
  }

  // Default Cel-Shaded Anime Biped (Meowth, Psyduck, Machamp, Cubone, etc.)
  addOutlinedMesh(root, new THREE.SphereGeometry(0.48, 22, 18), primary, [0, 0.82, 0], [1.02, 1.18, 0.94]);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), secondary);
  belly.scale.set(0.95, 1.05, 0.55);
  belly.position.set(0, 0.8, 0.26);
  root.add(belly);

  addOutlinedMesh(root, new THREE.SphereGeometry(0.37, 20, 18), primary, [0, 1.46, 0.08]);
  addAnimeFace(root, { y: 1.5, z: 0.44, sep: 0.16, eyeSize: 0.082, irisHex: '#111827', mouth: 'smile', mouthYOffset: 0.16 });

  // Meowth golden forehead Koban coin!
  if (id === 52) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 14), pbrMat('#facc15', { metalness: 0.85, roughness: 0.15 }));
    coin.position.set(0, 1.72, 0.42);
    coin.rotation.x = Math.PI / 2;
    coin.scale.set(0.85, 1, 1.35);
    root.add(coin);
  }

  [-1, 1].forEach((s) => {
    addOutlinedMesh(root, new THREE.ConeGeometry(0.12, 0.3, 10), primary, [s * 0.28, 1.82, 0.04], [1, 1, 0.7], [0, 0, -s * 0.3]);
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.14, 0.36, 8, 12), primary, [s * 0.54, 0.96, 0.14], [1, 1, 1], [-0.2, 0, s * 0.5]);
    addOutlinedMesh(root, new THREE.CapsuleGeometry(0.16, 0.28, 8, 12), primary, [s * 0.32, 0.24, 0.08]);
  });

  return root;
}

let cachedMasterMTexture: THREE.CanvasTexture | null = null;
function getMasterBallMTexture(): THREE.CanvasTexture {
  if (cachedMasterMTexture) return cachedMasterMTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 102);
    ctx.lineTo(22, 26);
    ctx.lineTo(64, 72);
    ctx.lineTo(106, 26);
    ctx.lineTo(106, 102);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedMasterMTexture = tex;
  return tex;
}

/**
 * Museum-grade Hinged 3D Poké Ball (Poké, Great, Ultra, Master, Premier):
 * - Hinged upper shell (`ball_top_hinge`) opens cleanly on impact to absorb the Pokémon
 * - Recessed inner dark metallic chamber + glowing capture core (`ball_capture_core`)
 * - Authentic raised 3D emblems (Great fins, Ultra golden H-band, Master bumps + M crest)
 * - Orbiting 3D Curveball Sparkle ring (`curve_sparkles`) animated during spin throws
 */
export function buildPokeBallMesh(ballType: BallType): THREE.Group {
  const group = new THREE.Group();
  const radius = 0.31;

  const topColor: Record<BallType, string> = {
    pokeball: '#ef4444',
    greatball: '#2563eb',
    ultraball: '#18181b',
    masterball: '#7c3aed',
    premierball: '#ffffff',
  };

  const topMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(topColor[ballType]),
    roughness: ballType === 'ultraball' ? 0.24 : 0.14,
    metalness: ballType === 'masterball' ? 0.38 : 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const bottomMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf8fafc),
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(ballType === 'premierball' ? '#ef4444' : '#0f172a'),
    roughness: 0.3,
    metalness: 0.55,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.85,
  });

  // Recessed interior dark metallic core + glowing red-white capture light (revealed when lid opens!)
  const innerCore = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.9, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4, metalness: 0.7 }),
  );
  group.add(innerCore);

  const captureCore = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.62, 16, 14),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xff3b5c,
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.0,
    }),
  );
  captureCore.name = 'ball_capture_core';
  group.add(captureCore);

  // Lower fixed hemisphere
  const botHalf = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 28, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    bottomMat,
  );
  botHalf.castShadow = true;
  group.add(botHalf);

  // Equatorial recessed band + front release button assembly
  const band = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.995, 0.028, 12, 36), bandMat);
  band.rotation.x = Math.PI / 2;
  group.add(band);

  const btnOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.045, 22), bandMat);
  btnOuter.rotation.x = Math.PI / 2;
  btnOuter.position.set(0, 0, radius - 0.015);
  group.add(btnOuter);

  const btnBezel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 10, 22), chromeMat);
  btnBezel.position.set(0, 0, radius + 0.008);
  group.add(btnBezel);

  const btnCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.052, 22),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: ballType === 'premierball' ? 0xef4444 : 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.15,
    }),
  );
  btnCore.rotation.x = Math.PI / 2;
  btnCore.position.set(0, 0, radius - 0.01);
  btnCore.name = 'ball_button';
  group.add(btnCore);

  // Hinged Upper Dome (pivots around back hinge at z = -radius so it swings open cleanly!)
  const topHinge = new THREE.Group();
  topHinge.position.set(0, 0, -radius);
  topHinge.name = 'ball_top_hinge';

  const topLid = new THREE.Group();
  topLid.position.set(0, 0, radius);
  topHinge.add(topLid);

  const topHalf = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2),
    topMat,
  );
  topHalf.castShadow = true;
  topLid.add(topHalf);

  // Authentic 3D raised crests per Poké Ball type
  if (ballType === 'greatball') {
    const finMat = new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.18, metalness: 0.15, clearcoat: 0.9 });
    [-1, 1].forEach((s) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.19, 0.18), finMat);
      fin.position.set(s * 0.175, 0.195, 0.09);
      fin.rotation.z = -s * 0.62;
      fin.rotation.y = s * 0.25;
      topLid.add(fin);
    });
  } else if (ballType === 'ultraball') {
    const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.35, clearcoat: 0.8 });
    [-1, 1].forEach((s) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.026, 10, 28, Math.PI), goldMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.x = s * 0.115;
      topLid.add(arch);
    });
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.09), goldMat);
    crossBar.position.set(0, radius * 0.95, 0.05);
    topLid.add(crossBar);
  } else if (ballType === 'masterball') {
    const bumpMat = new THREE.MeshPhysicalMaterial({ color: 0xec4899, roughness: 0.18, metalness: 0.25, clearcoat: 0.95 });
    [-1, 1].forEach((s) => {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), bumpMat);
      bump.scale.set(1.0, 0.85, 1.15);
      bump.position.set(s * 0.18, 0.19, 0.1);
      topLid.add(bump);
    });
    const mDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.16),
      new THREE.MeshBasicMaterial({ map: getMasterBallMTexture(), transparent: true, depthWrite: false }),
    );
    mDecal.position.set(0, 0.17, 0.268);
    mDecal.rotation.x = -0.56;
    topLid.add(mDecal);
  }

  group.add(topHinge);

  // Orbiting 3D Curveball Sparkle Ring (hidden until player spins the ball!)
  const curveGroup = new THREE.Group();
  curveGroup.name = 'curve_sparkles';
  curveGroup.visible = false;
  const sparkMatA = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.8, roughness: 0.1 });
  const sparkMatB = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.6, roughness: 0.1 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const sp = new THREE.Mesh(
      new THREE.OctahedronGeometry(i % 2 === 0 ? 0.048 : 0.034, 0),
      i % 2 === 0 ? sparkMatA : sparkMatB,
    );
    sp.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.05);
    curveGroup.add(sp);
  }
  group.add(curveGroup);

  return group;
}

export function buildRaidEggMesh(tier: 1 | 3 | 4 | 5 | 6): THREE.Group {
  const group = new THREE.Group();
  const baseHex = tier === 6 ? '#581c87' : tier === 5 ? '#0f172a' : tier === 4 ? '#4c1d95' : tier === 3 ? '#d97706' : '#f472b6';
  const spotHex = tier === 6 ? '#c084fc' : tier === 5 ? '#38bdf8' : tier === 4 ? '#fbbf24' : tier === 3 ? '#fef08a' : '#fbcfe8';

  const eggGeo = new THREE.SphereGeometry(0.65, 24, 20);
  const eggMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(baseHex),
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  const egg = new THREE.Mesh(eggGeo, eggMat);
  egg.scale.set(0.86, 1.22, 0.86);
  egg.position.set(0, 0.92, 0);
  egg.castShadow = true;
  group.add(egg);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.04, 12, 48),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spotHex),
      emissive: new THREE.Color(spotHex),
      emissiveIntensity: 1.4,
    }),
  );
  ring.position.set(0, 0.92, 0);
  ring.rotation.x = Math.PI / 2.6;
  ring.name = 'animated_aura';
  group.add(ring);

  return group;
}
