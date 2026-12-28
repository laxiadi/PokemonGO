import * as THREE from 'three';
import { getSpecies } from '../data/pokemon151';
import { buildPokemonModel, buildRaidEggMesh } from './PokemonModelBuilder';
import type { GymData, TeamId, WildSpawn } from '../types/game';

const TEAM_HEX: Record<TeamId, number> = {
  valor: 0xef4444,
  mystic: 0x2563eb,
  instinct: 0xfacc15,
  neutral: 0x94a3b8,
};

/**
 * Stylized 3D Pokémon GO Trainer Avatar with animated limbs, team jacket, backpack & curved cap.
 * Grounded at y = 0, facing +Z.
 */
export function buildTrainerAvatar3D(team: TeamId): THREE.Group {
  const root = new THREE.Group();
  root.name = 'trainer_avatar';

  const teamColor = TEAM_HEX[team] ?? 0x2563eb;
  const jacketMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.42, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c7a1, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });

  // Soft ground shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 24),
    new THREE.MeshBasicMaterial({ color: 0x064e3b, transparent: true, opacity: 0.34, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Legs with hip pivots for walk cycle
  [-1, 1].forEach((side) => {
    const legPivot = new THREE.Group();
    legPivot.name = side < 0 ? 'leg_left' : 'leg_right';
    legPivot.position.set(side * 0.28, 1.15, 0);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.72, 6, 12), pantsMat);
    leg.position.y = -0.45;
    leg.castShadow = true;
    legPivot.add(leg);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.52), trimMat);
    shoe.position.set(0, -0.98, 0.09);
    legPivot.add(shoe);

    const shoeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.38), jacketMat);
    shoeAccent.position.set(0, -1.03, 0.12);
    legPivot.add(shoeAccent);

    root.add(legPivot);
  });

  // Torso (Team sport jacket)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.72, 8, 16), jacketMat);
  torso.scale.set(1.05, 1.0, 0.78);
  torso.position.y = 1.82;
  torso.castShadow = true;
  root.add(torso);

  // White chest stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.75), trimMat);
  stripe.position.set(0, 1.82, 0.04);
  root.add(stripe);

  // Explorer Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.36), bagMat);
  pack.position.set(0, 1.86, -0.48);
  pack.castShadow = true;
  root.add(pack);
  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.38), jacketMat);
  packStripe.position.set(0, 2.02, -0.5);
  root.add(packStripe);

  // Arms with shoulder pivots
  [-1, 1].forEach((side) => {
    const armPivot = new THREE.Group();
    armPivot.name = side < 0 ? 'arm_left' : 'arm_right';
    armPivot.position.set(side * 0.62, 2.24, 0);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.68, 6, 10), jacketMat);
    sleeve.position.y = -0.38;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
    hand.position.y = -0.82;
    armPivot.add(hand);

    root.add(armPivot);
  });

  // Head + Hair + Iconic Curved Baseball Cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 16), skinMat);
  head.position.set(0, 2.86, 0);
  head.castShadow = true;
  root.add(head);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), hairMat);
  hairBack.position.set(0, 2.9, -0.1);
  root.add(hairBack);

  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    jacketMat,
  );
  capDome.position.set(0, 2.94, 0);
  root.add(capDome);

  const capEmblem = new THREE.Mesh(new THREE.CircleGeometry(0.14, 14), trimMat);
  capEmblem.position.set(0, 3.12, 0.45);
  root.add(capEmblem);

  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84), trimMat);
  capBrim.position.set(0, 2.98, 0.24);
  capBrim.rotation.x = 0.16;
  root.add(capBrim);

  root.scale.setScalar(1.15);
  return root;
}

/**
 * 1-to-1 Pokémon GO 3D Blue PokéStop Landmark:
 * Glowing dual concentric ground beacon rings, slender luminous blue spire,
 * floating tilted 3D diamond cube (far) that morphs into a circular Photo Disc (in range),
 * turning royal purple when spun on cooldown.
 */
export function buildPokeStop3D(stopId: string, inRange: boolean, onCooldown: boolean): THREE.Group {
  const root = new THREE.Group();
  root.userData = { kind: 'stop', id: stopId };

  const primaryHex = onCooldown ? 0xa855f7 : 0x0ea5e9;
  const brightHex = onCooldown ? 0xd8b4fe : 0x38bdf8;
  const paleHex = onCooldown ? 0xf3e8ff : 0xe0f2fe;

  const spireMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    emissive: brightHex,
    emissiveIntensity: 0.48,
    roughness: 0.18,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: brightHex,
    emissive: primaryHex,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const whiteGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: paleHex,
    emissiveIntensity: 0.85,
    roughness: 0.1,
  });

  // Dual concentric glowing Pokémon GO ground beacon rings
  const innerBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 32),
    new THREE.MeshBasicMaterial({ color: paleHex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  innerBeacon.rotation.x = -Math.PI / 2;
  innerBeacon.position.y = 0.08;
  root.add(innerBeacon);

  const outerBeacon = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.25, 32),
    new THREE.MeshBasicMaterial({ color: brightHex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  outerBeacon.rotation.x = -Math.PI / 2;
  outerBeacon.position.y = 0.07;
  root.add(outerBeacon);

  // Sleek flared base & tall slender needle pillar
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.82, 0.65, 16), whiteGlowMat);
  pedestal.position.y = 0.34;
  root.add(pedestal);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 6.8, 12), spireMat);
  pole.position.y = 3.85;
  pole.castShadow = true;
  root.add(pole);

  // Mid-pillar white collar accent ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 20), whiteGlowMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 6.95;
  root.add(collar);

  // Floating interactive head: Morphs from tilted 3D cube (far) into circular Photo Disc (in range!)
  const head = new THREE.Group();
  head.name = 'pokestop_head';
  head.position.y = 8.9;

  if (inRange && !onCooldown) {
    // Iconic Open Pokémon GO Circular Photo Disc + Floating Outer Ring
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.2, 12, 36), whiteGlowMat);
    head.add(outerRing);

    const blueBand = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.14, 10, 32), glassMat);
    head.add(blueBand);

    const innerDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.18, 28), glassMat);
    innerDisc.rotation.x = Math.PI / 2;
    head.add(innerDisc);

    // Center Poké Ball emblem line across Photo Disc
    const centerBar = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 0.24), whiteGlowMat);
    head.add(centerBar);
    const centerDot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18), whiteGlowMat);
    centerDot.rotation.x = Math.PI / 2;
    head.add(centerDot);

    const orbitalHalo = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.07, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.78 }),
    );
    orbitalHalo.rotation.x = Math.PI / 2;
    head.add(orbitalHalo);
  } else {
    // Classic Iconic Floating Tilted 3D Blue PokéStop Cube with luminous white wireframe rim
    const cubeGeo = new THREE.BoxGeometry(1.95, 1.95, 1.95);
    const cube = new THREE.Mesh(cubeGeo, glassMat);
    cube.rotation.set(Math.PI / 4, Math.PI / 4, 0);
    cube.castShadow = true;
    head.add(cube);

    const cubeEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cubeGeo),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    );
    cubeEdges.rotation.copy(cube.rotation);
    head.add(cubeEdges);

    const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.08, 8, 32), whiteGlowMat);
    coreHalo.rotation.x = Math.PI / 2;
    head.add(coreHalo);
  }
  root.add(head);

  // Generous invisible touch hitbox for effortless mobile tapping
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.9, 2.9, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 5.8;
  hitMesh.userData = { kind: 'stop', id: stopId };
  root.add(hitMesh);

  return root;
}

/**
 * 1-to-1 Pokémon GO Tall Futuristic Multi-Tiered Gym & Raid Stadium Tower
 * with glowing team-colored arena decks, floating energy rings, vertical stadium beams,
 * and floating Raid Egg, Raid Boss, or Gym Defender crowned on top!
 */
export function buildGymTower3D(gym: GymData, now: number): THREE.Group {
  const root = new THREE.Group();
  root.userData = { kind: 'gym', id: gym.id };

  const raid = gym.raid;
  const isEgg = Boolean(raid && raid.eggHatchesAt > now);
  const isActiveRaid = Boolean(raid && raid.eggHatchesAt <= now && raid.endsAt > now);

  const isArmoredMewtwo = raid?.bossSpeciesId === 1500;
  const teamHex = isArmoredMewtwo ? 0x6366f1 : raid?.isExMewtwo ? 0xc026d3 : TEAM_HEX[gym.team] ?? 0x2563eb;
  const accentHex = isArmoredMewtwo ? 0x38bdf8 : isActiveRaid || isEgg ? 0xfbbf24 : teamHex;

  const teamGlassMat = new THREE.MeshPhysicalMaterial({
    color: teamHex,
    emissive: teamHex,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.28,
    clearcoat: 1.0,
  });
  const silverDeckMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.2,
    metalness: 0.55,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.5,
  });
  const glowRingMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.95,
    roughness: 0.12,
  });

  // Concentric team-colored ground arena beacon rings
  const groundOuter = new THREE.Mesh(
    new THREE.RingGeometry(3.8, 5.1, 40),
    new THREE.MeshBasicMaterial({ color: teamHex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
  );
  groundOuter.rotation.x = -Math.PI / 2;
  groundOuter.position.y = 0.08;
  root.add(groundOuter);

  const groundInner = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.2, 40),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
  );
  groundInner.rotation.x = -Math.PI / 2;
  groundInner.position.y = 0.09;
  root.add(groundInner);

  // Iconic Sleek Circular Stepped Pokémon GO Stadium Base
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 1.15, 24), silverDeckMat);
  base1.position.y = 0.58;
  base1.castShadow = true;
  root.add(base1);

  const baseStripe = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.55, 24), teamGlassMat);
  baseStripe.position.y = 1.42;
  root.add(baseStripe);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.15, 0.9, 24), silverDeckMat);
  base2.position.y = 2.15;
  root.add(base2);

  // Tall translucent team energy core + 3 curved silver exterior ribs
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.75, 9.6, 16), teamGlassMat);
  core.position.y = 7.4;
  core.castShadow = true;
  root.add(core);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9.8, 0.65), silverDeckMat);
    rib.position.set(Math.cos(a) * 1.55, 7.4, Math.sin(a) * 1.55);
    rib.rotation.y = -a;
    root.add(rib);
  }

  // Iconic Floating Stacked Circular Gym Stadium Tier Decks
  [4.8, 7.6, 10.4].forEach((y, i) => {
    const r = 2.65 - i * 0.25;
    const deck = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 10, 32), silverDeckMat);
    deck.rotation.x = Math.PI / 2;
    deck.position.y = y;
    root.add(deck);

    const glowEdge = new THREE.Mesh(new THREE.TorusGeometry(r + 0.14, 0.07, 8, 32), glowRingMat);
    glowEdge.rotation.x = Math.PI / 2;
    glowEdge.position.y = y;
    root.add(glowEdge);
  });

  // Summit Stadium Dish Platform + Glowing Crown Rim
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 1.75, 1.05, 24), darkTrimMat);
  crownBase.position.y = 12.6;
  root.add(crownBase);

  const crownTop = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.2, 0.35, 24), silverDeckMat);
  crownTop.position.y = 13.25;
  root.add(crownTop);

  const crownRim = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.22, 10, 36), glowRingMat);
  crownRim.rotation.x = Math.PI / 2;
  crownRim.position.y = 13.45;
  root.add(crownRim);

  // Subtle vertical luminous sky beam when an Active Raid or Egg is present!
  if (isActiveRaid || isEgg) {
    const skyBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.5, 16, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: isArmoredMewtwo ? 0x38bdf8 : raid?.isExMewtwo ? 0xe879f9 : isActiveRaid ? 0xf43f5e : 0xfbbf24,
        transparent: true,
        opacity: isArmoredMewtwo ? 0.22 : 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    skyBeam.position.y = 20.5;
    root.add(skyBeam);
  }

  // Floating 3D Pinnacle: Raid Egg, Hatched Raid Boss, or Gym Defender
  const pinnacle = new THREE.Group();
  pinnacle.name = 'gym_pinnacle';
  pinnacle.position.y = 13.9;

  if (isEgg && raid) {
    const egg = buildRaidEggMesh(raid.tier);
    egg.scale.setScalar(2.7);
    pinnacle.add(egg);
  } else if (isActiveRaid && raid) {
    const boss = buildPokemonModel(getSpecies(raid.bossSpeciesId), false);
    boss.scale.setScalar(isArmoredMewtwo || raid.isExMewtwo ? 2.65 : 2.35);
    pinnacle.add(boss);

    const raidRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.95, 0.16, 8, 36),
      new THREE.MeshBasicMaterial({
        color: isArmoredMewtwo ? 0x38bdf8 : raid.isExMewtwo ? 0xe879f9 : 0xfbbf24,
        transparent: true,
        opacity: 0.92,
      }),
    );
    raidRing.position.y = 2.5;
    raidRing.rotation.x = Math.PI / 3;
    raidRing.name = 'raid_aura_ring';
    pinnacle.add(raidRing);
  } else {
    const def = buildPokemonModel(getSpecies(gym.defenderSpeciesId), false);
    def.scale.setScalar(1.9);
    pinnacle.add(def);
  }
  root.add(pinnacle);

  // Generous clickable hitbox covering the entire Gym & Raid Tower
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.6, 22, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 11;
  hitMesh.userData = { kind: 'gym', id: gym.id };
  root.add(hitMesh);

  return root;
}

/**
 * 1-to-1 Pokémon GO Wild Pokémon standing cleanly right on the meadow grass
 * with dual concentric white pulsing Pokémon GO spawn rings (golden sparkles if Shiny!).
 */
export function buildWildPokemonMarker3D(spawn: WildSpawn): THREE.Group {
  const root = new THREE.Group();
  root.userData = { kind: 'spawn', id: spawn.spawnId };

  const species = getSpecies(spawn.speciesId);

  // Soft natural ground shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 22),
    new THREE.MeshBasicMaterial({ color: 0x0f5132, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  root.add(shadow);

  // Inner static subtle spawn glow ring
  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.52, 28),
    new THREE.MeshBasicMaterial({
      color: spawn.isShiny ? 0xfde047 : 0xffffff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.08;
  root.add(innerRing);

  // Expanding iconic Pokémon GO white concentric spawn ripple ring
  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(1.48, 1.88, 32),
    new THREE.MeshBasicMaterial({
      color: spawn.isShiny ? 0xfef08a : 0xffffff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.1;
  ripple.name = 'spawn_ripple';
  root.add(ripple);

  const model = buildPokemonModel(species, spawn.isShiny);
  model.scale.setScalar(2.05);
  model.name = 'wild_model';
  root.add(model);

  // Generous invisible touch sphere for crisp mobile picking
  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitSphere.position.y = 2.0;
  hitSphere.userData = { kind: 'spawn', id: spawn.spawnId };
  root.add(hitSphere);

  return root;
}

/**
 * Stylized rounded Pokémon GO park tree with sunlit lime-emerald puffy foliage canopy.
 */
export function buildParkTree3D(scale = 1): THREE.Group {
  const tree = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 14),
    new THREE.MeshBasicMaterial({ color: 0x0f5132, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  tree.add(shadow);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.44, 2.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x8a6443, roughness: 0.85 }),
  );
  trunk.position.y = 1.15;
  tree.add(trunk);

  const baseCanopyMat = new THREE.MeshStandardMaterial({ color: 0x1eb970, roughness: 0.62 });
  const midCanopyMat = new THREE.MeshStandardMaterial({ color: 0x43dc84, roughness: 0.56 });
  const topCanopyMat = new THREE.MeshStandardMaterial({ color: 0x74ee97, roughness: 0.52 });

  const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), baseCanopyMat);
  c1.position.set(0, 3.05, 0);
  c1.scale.set(1.12, 0.88, 1.12);
  tree.add(c1);

  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.32, 1), midCanopyMat);
  c2.position.set(0.55, 3.85, 0.35);
  tree.add(c2);

  const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), topCanopyMat);
  c3.position.set(-0.35, 4.4, -0.25);
  tree.add(c3);

  tree.scale.setScalar(scale);
  return tree;
}
