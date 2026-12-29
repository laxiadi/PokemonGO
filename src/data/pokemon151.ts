import type {
  BiomeType,
  BodyArchetype,
  EvolutionTarget,
  PokemonSpecies,
  PokemonType,
  RarityTier,
} from '../types/game';
import { RAW_GEN2 } from './pokemonGen2';
import { RAW_GEN3 } from './pokemonGen3';
import { RAW_GEN4 } from './pokemonGen4';
import { RAW_GEN5 } from './pokemonGen5';
import { RAW_GEN7 } from './pokemonGen7';

type RawTuple = [
  id: number,
  name: string,
  types: [PokemonType] | [PokemonType, PokemonType],
  atk: number,
  def: number,
  sta: number,
  rarity: RarityTier,
  candyFamilyId: number,
  evolvesTo: EvolutionTarget[] | null,
  archetype: BodyArchetype,
  primary: string,
  secondary: string,
  accent: string,
  heightM: number,
  weightKg: number,
  desc: string,
];

const DEFAULT_MOVES_BY_TYPE: Record<PokemonType, { fast: string; charged: string }> = {
  Normal: { fast: 'quick_attack', charged: 'body_slam' },
  Fire: { fast: 'ember', charged: 'flamethrower' },
  Water: { fast: 'water_gun', charged: 'surf' },
  Grass: { fast: 'vine_whip', charged: 'solar_beam' },
  Electric: { fast: 'thunder_shock', charged: 'thunderbolt' },
  Ice: { fast: 'frost_breath', charged: 'ice_beam' },
  Fighting: { fast: 'counter', charged: 'dynamic_punch' },
  Poison: { fast: 'poison_jab', charged: 'sludge_bomb' },
  Ground: { fast: 'mud_shot', charged: 'earthquake' },
  Flying: { fast: 'wing_attack', charged: 'sky_attack' },
  Psychic: { fast: 'confusion', charged: 'psychic' },
  Bug: { fast: 'bug_bite', charged: 'x_scissor' },
  Rock: { fast: 'rock_throw', charged: 'rock_slide' },
  Ghost: { fast: 'shadow_claw', charged: 'shadow_ball' },
  Dragon: { fast: 'dragon_breath', charged: 'dragon_claw' },
  Fairy: { fast: 'charm', charged: 'dazzling_gleam' },
  Dark: { fast: 'snarl', charged: 'dark_pulse' },
  Steel: { fast: 'bullet_punch', charged: 'flash_cannon' },
};

const SIGNATURE_MOVES: Record<number, { fast: string; charged: string }> = {
  3: { fast: 'vine_whip', charged: 'frenzy_plant' },
  6: { fast: 'fire_spin', charged: 'fire_blast' },
  9: { fast: 'water_gun', charged: 'hydro_pump' },
  25: { fast: 'thunder_shock', charged: 'thunderbolt' },
  26: { fast: 'volt_switch', charged: 'thunder' },
  65: { fast: 'psycho_cut', charged: 'psychic' },
  68: { fast: 'counter', charged: 'dynamic_punch' },
  94: { fast: 'shadow_claw', charged: 'shadow_ball' },
  130: { fast: 'waterfall', charged: 'hydro_pump' },
  131: { fast: 'frost_breath', charged: 'blizzard' },
  143: { fast: 'quick_attack', charged: 'hyper_beam' },
  144: { fast: 'frost_breath', charged: 'blizzard' },
  145: { fast: 'thunder_shock', charged: 'thunder' },
  146: { fast: 'fire_spin', charged: 'fire_blast' },
  149: { fast: 'dragon_breath', charged: 'outrage' },
  150: { fast: 'psycho_cut', charged: 'psystrike' },
  151: { fast: 'psycho_cut', charged: 'psychic' },
  // Generation 2 Iconic Signatures
  154: { fast: 'vine_whip', charged: 'frenzy_plant' },
  157: { fast: 'fire_spin', charged: 'blast_burn' },
  160: { fast: 'waterfall', charged: 'hydro_cannon' },
  181: { fast: 'volt_switch', charged: 'thunderbolt' },
  196: { fast: 'confusion', charged: 'psychic' },
  197: { fast: 'snarl', charged: 'dark_pulse' },
  208: { fast: 'metal_claw', charged: 'earthquake' },
  212: { fast: 'bullet_punch', charged: 'x_scissor' },
  214: { fast: 'counter', charged: 'x_scissor' },
  229: { fast: 'snarl', charged: 'flamethrower' },
  230: { fast: 'dragon_breath', charged: 'outrage' },
  243: { fast: 'thunder_shock', charged: 'thunderbolt' },
  244: { fast: 'fire_spin', charged: 'fire_blast' },
  245: { fast: 'waterfall', charged: 'hydro_pump' },
  248: { fast: 'bite', charged: 'crunch' },
  249: { fast: 'psycho_cut', charged: 'aeroblast' },
  250: { fast: 'fire_spin', charged: 'sacred_fire' },
  251: { fast: 'confusion', charged: 'leaf_storm' },
  // Generation 3 Hoenn Iconic Signatures
  254: { fast: 'vine_whip', charged: 'leaf_blade' },
  257: { fast: 'counter', charged: 'blaze_kick' },
  260: { fast: 'mud_shot', charged: 'hydro_cannon' },
  282: { fast: 'charm', charged: 'dazzling_gleam' },
  286: { fast: 'counter', charged: 'frenzy_plant' },
  289: { fast: 'quick_attack', charged: 'body_slam' },
  306: { fast: 'metal_claw', charged: 'rock_slide' },
  330: { fast: 'mud_shot', charged: 'dragon_claw' },
  334: { fast: 'dragon_breath', charged: 'sky_attack' },
  350: { fast: 'waterfall', charged: 'surf' },
  359: { fast: 'snarl', charged: 'dark_pulse' },
  373: { fast: 'dragon_breath', charged: 'outrage' },
  376: { fast: 'bullet_punch', charged: 'meteor_mash' },
  377: { fast: 'rock_throw', charged: 'rock_slide' },
  378: { fast: 'frost_breath', charged: 'blizzard' },
  379: { fast: 'metal_claw', charged: 'flash_cannon' },
  380: { fast: 'dragon_breath', charged: 'psychic' },
  381: { fast: 'dragon_breath', charged: 'dragon_claw' },
  382: { fast: 'waterfall', charged: 'origin_pulse' },
  383: { fast: 'mud_shot', charged: 'precipice_blades' },
  384: { fast: 'dragon_breath', charged: 'dragon_ascent' },
  385: { fast: 'confusion', charged: 'doom_desire' },
  386: { fast: 'psycho_cut', charged: 'psycho_boost' },
  // Generation 4 Sinnoh Iconic Signatures
  389: { fast: 'razor_leaf', charged: 'frenzy_plant' },
  392: { fast: 'fire_spin', charged: 'blast_burn' },
  395: { fast: 'waterfall', charged: 'hydro_cannon' },
  405: { fast: 'volt_switch', charged: 'thunderbolt' },
  407: { fast: 'razor_leaf', charged: 'leaf_storm' },
  409: { fast: 'rock_throw', charged: 'rock_slide' },
  445: { fast: 'mud_shot', charged: 'outrage' },
  448: { fast: 'counter', charged: 'aura_sphere' },
  461: { fast: 'snarl', charged: 'ice_beam' },
  464: { fast: 'mud_shot', charged: 'rock_slide' },
  466: { fast: 'thunder_shock', charged: 'thunderbolt' },
  467: { fast: 'fire_spin', charged: 'fire_blast' },
  468: { fast: 'charm', charged: 'dazzling_gleam' },
  473: { fast: 'frost_breath', charged: 'blizzard' },
  475: { fast: 'confusion', charged: 'leaf_blade' },
  483: { fast: 'dragon_breath', charged: 'roar_of_time' },
  484: { fast: 'dragon_breath', charged: 'spacial_rend' },
  485: { fast: 'fire_spin', charged: 'flamethrower' },
  486: { fast: 'quick_attack', charged: 'hyper_beam' },
  487: { fast: 'shadow_claw', charged: 'shadow_force' },
  488: { fast: 'psycho_cut', charged: 'psychic' },
  491: { fast: 'snarl', charged: 'dark_void' },
  492: { fast: 'vine_whip', charged: 'leaf_storm' },
  493: { fast: 'quick_attack', charged: 'judgment' },
  // Generation 5 Unova Iconic Signatures
  494: { fast: 'quick_attack', charged: 'v_create' },
  497: { fast: 'vine_whip', charged: 'frenzy_plant' },
  500: { fast: 'fire_spin', charged: 'blast_burn' },
  503: { fast: 'waterfall', charged: 'hydro_cannon' },
  530: { fast: 'mud_shot', charged: 'earthquake' },
  534: { fast: 'counter', charged: 'dynamic_punch' },
  553: { fast: 'mud_shot', charged: 'crunch' },
  555: { fast: 'fire_spin', charged: 'flamethrower' },
  571: { fast: 'snarl', charged: 'dark_pulse' },
  609: { fast: 'fire_spin', charged: 'shadow_ball' },
  612: { fast: 'dragon_breath', charged: 'dragon_claw' },
  635: { fast: 'bite', charged: 'dark_pulse' },
  637: { fast: 'fire_spin', charged: 'flamethrower' },
  638: { fast: 'metal_claw', charged: 'sacred_sword' },
  639: { fast: 'rock_throw', charged: 'sacred_sword' },
  640: { fast: 'vine_whip', charged: 'sacred_sword' },
  641: { fast: 'wing_attack', charged: 'sky_attack' },
  642: { fast: 'volt_switch', charged: 'thunderbolt' },
  643: { fast: 'fire_spin', charged: 'fusion_flare' },
  644: { fast: 'dragon_breath', charged: 'fusion_bolt' },
  645: { fast: 'mud_shot', charged: 'earthquake' },
  646: { fast: 'dragon_breath', charged: 'glaciate' },
  647: { fast: 'counter', charged: 'sacred_sword' },
  648: { fast: 'quick_attack', charged: 'psychic' },
  649: { fast: 'metal_claw', charged: 'techno_blast' },
  // Generation 7 Alola Iconic Signatures
  724: { fast: 'vine_whip', charged: 'leaf_blade' },
  727: { fast: 'snarl', charged: 'blast_burn' },
  730: { fast: 'charm', charged: 'hydro_cannon' },
  738: { fast: 'volt_switch', charged: 'x_scissor' },
  745: { fast: 'rock_throw', charged: 'rock_slide' },
  768: { fast: 'shadow_claw', charged: 'x_scissor' },
  778: { fast: 'shadow_claw', charged: 'play_rough' },
  784: { fast: 'dragon_breath', charged: 'dragon_claw' },
  785: { fast: 'volt_switch', charged: 'dazzling_gleam' },
  786: { fast: 'confusion', charged: 'dazzling_gleam' },
  787: { fast: 'bullet_punch', charged: 'dazzling_gleam' },
  788: { fast: 'water_gun', charged: 'surf' },
  791: { fast: 'fire_spin', charged: 'meteor_mash' },
  792: { fast: 'shadow_claw', charged: 'shadow_ball' },
  800: { fast: 'psycho_cut', charged: 'dark_pulse' },
  802: { fast: 'counter', charged: 'shadow_ball' },
  807: { fast: 'volt_switch', charged: 'thunderbolt' },
  809: { fast: 'thunder_shock', charged: 'flash_cannon' },
};

function inferBiomes(types: PokemonType[]): BiomeType[] {
  const set = new Set<BiomeType>();
  for (const t of types) {
    if (t === 'Water' || t === 'Ice') { set.add('water'); set.add('coast'); }
    if (t === 'Grass' || t === 'Bug' || t === 'Fairy') set.add('park');
    if (t === 'Rock' || t === 'Ground' || t === 'Fighting' || t === 'Dragon') set.add('mountain');
    if (t === 'Electric' || t === 'Fire' || t === 'Poison' || t === 'Steel') set.add('industrial');
    if (t === 'Ghost' || t === 'Psychic' || t === 'Dark') set.add('night');
    if (t === 'Normal' || t === 'Flying') set.add('urban');
  }
  if (set.size === 0) set.add('urban');
  return Array.from(set);
}

function catchRateForRarity(rarity: RarityTier): number {
  switch (rarity) {
    case 'common': return 0.52;
    case 'starter': return 0.36;
    case 'uncommon': return 0.38;
    case 'rare': return 0.24;
    case 'epic': return 0.16;
    case 'legendary': return 0.08;
    case 'mythical': return 0.10;
  }
}

// Complete, exact 151 Generation 1 Kanto Pokémon (#001 Bulbasaur .. #151 Mew)
const RAW_GEN1: RawTuple[] = [
  [1, 'Bulbasaur', ['Grass', 'Poison'], 118, 111, 128, 'starter', 1, [{ speciesId: 2, candyCost: 25 }], 'plant', '#65c4a1', '#2f8f5b', '#e63946', 0.7, 6.9, 'A strange seed was planted on its back at birth. The plant sprouts and grows with this Pokémon.'],
  [2, 'Ivysaur', ['Grass', 'Poison'], 151, 143, 155, 'rare', 1, [{ speciesId: 3, candyCost: 100 }], 'plant', '#56b89e', '#2d8a5e', '#f472b6', 1.0, 13.0, 'When the bulb on its back grows large, it appears to lose the ability to stand on its hind legs.'],
  [3, 'Venusaur', ['Grass', 'Poison'], 198, 189, 190, 'epic', 1, null, 'plant', '#48a999', '#2b7a57', '#ec4899', 2.0, 100.0, 'Its plant blooms when it is absorbing solar energy. It stays on the move to seek sunlight.'],
  [4, 'Charmander', ['Fire'], 116, 93, 118, 'starter', 4, [{ speciesId: 5, candyCost: 25 }], 'biped', '#f97316', '#fde047', '#ef4444', 0.6, 8.5, 'Obviously prefers hot places. When it rains, steam is said to spout from the tip of its tail.'],
  [5, 'Charmeleon', ['Fire'], 158, 126, 151, 'rare', 4, [{ speciesId: 6, candyCost: 100 }], 'biped', '#dc2626', '#fef08a', '#f97316', 1.1, 19.0, 'When it swings its burning tail, it elevates the temperature to unbearably high levels.'],
  [6, 'Charizard', ['Fire', 'Flying'], 223, 173, 186, 'epic', 4, null, 'dragon', '#ea580c', '#0d9488', '#facc15', 1.7, 90.5, 'Spits fire that is hot enough to melt boulders. Known to cause forest fires unintentionally.'],
  [7, 'Squirtle', ['Water'], 94, 121, 127, 'starter', 7, [{ speciesId: 8, candyCost: 25 }], 'biped', '#38bdf8', '#92400e', '#fef08a', 0.5, 9.0, 'After birth, its back swells and hardens into a shell. Powerfully sprays foam from its mouth.'],
  [8, 'Wartortle', ['Water'], 126, 155, 153, 'rare', 7, [{ speciesId: 9, candyCost: 100 }], 'biped', '#3b82f6', '#78350f', '#e2e8f0', 1.0, 22.5, 'Often hides in water to stalk unwary prey. For swimming fast, it moves its ears to maintain balance.'],
  [9, 'Blastoise', ['Water'], 171, 207, 188, 'epic', 7, null, 'biped', '#2563eb', '#78350f', '#cbd5e1', 1.6, 85.5, 'A brutal Pokémon with pressurized water jets on its shell used for high-speed tackles.'],
  [10, 'Caterpie', ['Bug'], 55, 55, 128, 'common', 10, [{ speciesId: 11, candyCost: 12 }], 'insect', '#4ade80', '#fef08a', '#ef4444', 0.3, 2.9, 'Its short feet are tipped with suction pads that enable it to tirelessly climb slopes and walls.'],
  [11, 'Metapod', ['Bug'], 45, 80, 137, 'common', 10, [{ speciesId: 12, candyCost: 50 }], 'insect', '#22c55e', '#15803d', '#ffffff', 0.7, 9.9, 'This Pokémon is vulnerable to attack while its shell is soft, exposing its weak and tender body.'],
  [12, 'Butterfree', ['Bug', 'Flying'], 167, 137, 155, 'uncommon', 10, null, 'avian', '#7c3aed', '#f8fafc', '#ef4444', 1.1, 32.0, 'In battle, it flaps its wings at high speed to release highly toxic dust into the air.'],
  [13, 'Weedle', ['Bug', 'Poison'], 63, 50, 120, 'common', 13, [{ speciesId: 14, candyCost: 12 }], 'insect', '#d97706', '#fca5a5', '#f8fafc', 0.3, 3.2, 'Often found in forests, eating leaves. It has a sharp venomous stinger on its head.'],
  [14, 'Kakuna', ['Bug', 'Poison'], 46, 75, 128, 'common', 13, [{ speciesId: 15, candyCost: 50 }], 'insect', '#eab308', '#ca8a04', '#1e293b', 0.6, 10.0, 'Almost incapable of moving, this Pokémon can only harden its shell to protect itself.'],
  [15, 'Beedrill', ['Bug', 'Poison'], 169, 130, 163, 'uncommon', 13, null, 'insect', '#facc15', '#18181b', '#ef4444', 1.0, 29.5, 'Flies at high speed and attacks using its large venomous stingers on its forelegs and tail.'],
  [16, 'Pidgey', ['Normal', 'Flying'], 85, 73, 120, 'common', 16, [{ speciesId: 17, candyCost: 12 }], 'avian', '#a16207', '#fef3c7', '#fb7185', 0.3, 1.8, 'A common sight in forests and woods. It flaps its wings at ground level to kick up blinding sand.'],
  [17, 'Pidgeotto', ['Normal', 'Flying'], 117, 105, 160, 'uncommon', 16, [{ speciesId: 18, candyCost: 50 }], 'avian', '#b45309', '#fef3c7', '#ef4444', 1.1, 30.0, 'Very protective of its sprawling territorial area, this Pokémon will fiercely peck at any intruder.'],
  [18, 'Pidgeot', ['Normal', 'Flying'], 166, 154, 195, 'rare', 16, null, 'avian', '#b45309', '#fde68a', '#dc2626', 1.5, 39.5, 'When hunting, it skims the surface of water at high speed to pick off unwary prey such as Magikarp.'],
  [19, 'Rattata', ['Normal'], 103, 70, 102, 'common', 19, [{ speciesId: 20, candyCost: 25 }], 'quadruped', '#9333ea', '#fef3c7', '#ef4444', 0.3, 3.5, 'Bites anything when it attacks. Small and very quick, it is a common sight in many places.'],
  [20, 'Raticate', ['Normal'], 161, 139, 146, 'uncommon', 19, null, 'quadruped', '#b45309', '#fef3c7', '#f8fafc', 0.7, 18.5, 'It uses its whiskers to maintain its balance. It apparently slows down if they are cut off.'],
  [21, 'Spearow', ['Normal', 'Flying'], 112, 60, 120, 'common', 21, [{ speciesId: 22, candyCost: 50 }], 'avian', '#9a3412', '#f87171', '#fde047', 0.3, 2.0, 'Eats bugs in grassy areas. It has to flap its short wings at high speed to stay airborne.'],
  [22, 'Fearow', ['Normal', 'Flying'], 182, 133, 163, 'uncommon', 21, null, 'avian', '#92400e', '#fef3c7', '#ef4444', 1.2, 38.0, 'With its huge and magnificent wings, it can keep aloft without ever having to land for rest.'],
  [23, 'Ekans', ['Poison'], 110, 97, 111, 'common', 23, [{ speciesId: 24, candyCost: 50 }], 'serpent', '#9333ea', '#facc15', '#ef4444', 2.0, 6.9, 'Moves silently and stealthily. Eats the eggs of birds, such as Pidgey and Spearow, whole.'],
  [24, 'Arbok', ['Poison'], 167, 153, 155, 'uncommon', 23, null, 'serpent', '#7e22ce', '#facc15', '#ef4444', 3.5, 65.0, 'The frightening patterns on its belly have been studied. Six variations have been confirmed.'],
  [25, 'Pikachu', ['Electric'], 112, 96, 111, 'starter', 25, [{ speciesId: 26, candyCost: 50 }], 'biped', '#facc15', '#92400e', '#ef4444', 0.4, 6.0, 'When several of these Pokémon gather, their electricity could build and cause lightning storms.'],
  [26, 'Raichu', ['Electric'], 193, 151, 155, 'rare', 25, null, 'biped', '#f59e0b', '#78350f', '#fef08a', 0.8, 30.0, 'Its long tail serves as a ground to protect itself from its own high-voltage power.'],
  [27, 'Sandshrew', ['Ground'], 126, 120, 137, 'common', 27, [{ speciesId: 28, candyCost: 50 }], 'biped', '#eab308', '#fef3c7', '#1e293b', 0.6, 12.0, 'Burrows deep underground in arid locations far from water. It only emerges to hunt for food.'],
  [28, 'Sandslash', ['Ground'], 182, 175, 181, 'uncommon', 27, null, 'biped', '#ca8a04', '#92400e', '#fef3c7', 1.0, 29.5, 'Curls up into a spiny ball when threatened. It can roll while curled up to attack or escape.'],
  [29, 'Nidoran♀', ['Poison'], 86, 89, 146, 'common', 29, [{ speciesId: 30, candyCost: 25 }], 'quadruped', '#60a5fa', '#dbeafe', '#ef4444', 0.4, 7.0, 'Although small, its venomous barbs render this Pokémon dangerous. The female has smaller horns.'],
  [30, 'Nidorina', ['Poison'], 117, 120, 172, 'uncommon', 29, [{ speciesId: 31, candyCost: 100 }], 'quadruped', '#38bdf8', '#bfdbfe', '#ef4444', 0.8, 20.0, 'The female horn develops slowly. Prefers physical attacks such as clawing and biting.'],
  [31, 'Nidoqueen', ['Poison', 'Ground'], 180, 173, 207, 'rare', 29, null, 'biped', '#2563eb', '#fef3c7', '#ef4444', 1.3, 60.0, 'Its hard scales provide strong protection. It uses its hefty bulk to execute powerful moves.'],
  [32, 'Nidoran♂', ['Poison'], 105, 76, 130, 'common', 32, [{ speciesId: 33, candyCost: 25 }], 'quadruped', '#a855f7', '#e9d5ff', '#22c55e', 0.5, 9.0, 'Stiffens its ears to sense danger. The larger its horns, the more powerful its secreted venom.'],
  [33, 'Nidorino', ['Poison'], 137, 111, 156, 'uncommon', 32, [{ speciesId: 34, candyCost: 100 }], 'quadruped', '#9333ea', '#d8b4fe', '#22c55e', 0.9, 19.5, 'An aggressive Pokémon that is quick to attack. The horn on its head secretes a powerful venom.'],
  [34, 'Nidoking', ['Poison', 'Ground'], 204, 156, 191, 'rare', 32, null, 'biped', '#7e22ce', '#e2e8f0', '#22c55e', 1.4, 62.0, 'It uses its powerful tail in battle to smash, constrict, then break the prey bones.'],
  [35, 'Clefairy', ['Fairy'], 107, 108, 172, 'uncommon', 35, [{ speciesId: 36, candyCost: 50 }], 'biped', '#f9a8d4', '#fbcfe8', '#92400e', 0.6, 7.5, 'Its magical and cute appeal has many admirers. It is rare and found only in certain areas.'],
  [36, 'Clefable', ['Fairy'], 178, 162, 216, 'rare', 35, null, 'biped', '#f472b6', '#fce7f3', '#92400e', 1.3, 40.0, 'A timid fairy Pokémon that is rarely seen. It will run and hide the moment it senses people.'],
  [37, 'Vulpix', ['Fire'], 96, 109, 116, 'uncommon', 37, [{ speciesId: 38, candyCost: 50 }], 'quadruped', '#ea580c', '#fb923c', '#fef08a', 0.6, 9.9, 'At the time of birth, it has just one tail. The tail splits from its tip as it grows older.'],
  [38, 'Ninetales', ['Fire'], 169, 190, 177, 'rare', 37, null, 'quadruped', '#fde68a', '#f59e0b', '#ef4444', 1.1, 19.9, 'Very smart and very vengeful. Grabbing one of its many tails could result in a 1000-year curse.'],
  [39, 'Jigglypuff', ['Normal', 'Fairy'], 80, 41, 251, 'common', 39, [{ speciesId: 40, candyCost: 50 }], 'sphere', '#f9a8d4', '#fbcfe8', '#06b6d4', 0.5, 5.5, 'When its huge eyes light up, it sings a mysteriously soothing melody that lulls its enemies to sleep.'],
  [40, 'Wigglytuff', ['Normal', 'Fairy'], 156, 90, 295, 'uncommon', 39, null, 'sphere', '#f472b6', '#f8fafc', '#06b6d4', 1.0, 12.0, 'The body is soft and rubbery. When angered, it will suck in air and inflate itself to an enormous size.'],
  [41, 'Zubat', ['Poison', 'Flying'], 83, 73, 120, 'common', 41, [{ speciesId: 42, candyCost: 50 }], 'avian', '#3b82f6', '#7e22ce', '#93c5fd', 0.8, 7.5, 'Forms colonies in perpetually dark places. Uses ultrasonic waves to identify and approach targets.'],
  [42, 'Golbat', ['Poison', 'Flying'], 161, 150, 181, 'uncommon', 41, [{ speciesId: 169, candyCost: 100 }], 'avian', '#2563eb', '#6b21a8', '#f8fafc', 1.6, 55.0, 'Once it strikes, it will not stop draining energy from the victim even if it gets too heavy to fly.'],
  [43, 'Oddish', ['Grass', 'Poison'], 131, 112, 128, 'common', 43, [{ speciesId: 44, candyCost: 25 }], 'plant', '#3b82f6', '#22c55e', '#ef4444', 0.5, 5.4, 'During the day, it keeps its face buried in the ground. At night, it wanders around sowing its seeds.'],
  [44, 'Gloom', ['Grass', 'Poison'], 153, 136, 155, 'uncommon', 43, [{ speciesId: 45, candyCost: 100 }, { speciesId: 182, candyCost: 100 }], 'plant', '#2563eb', '#b91c1c', '#fb923c', 0.8, 8.6, 'The fluid that oozes from its mouth is not drool. It is a nectar that is used to attract prey.'],
  [45, 'Vileplume', ['Grass', 'Poison'], 202, 167, 181, 'rare', 43, null, 'plant', '#1d4ed8', '#dc2626', '#fef08a', 1.2, 18.6, 'The larger its petals, the more toxic pollen it contains. Its big head is heavy and hard to hold up.'],
  [46, 'Paras', ['Bug', 'Grass'], 121, 99, 111, 'common', 46, [{ speciesId: 47, candyCost: 50 }], 'insect', '#f97316', '#ef4444', '#fde047', 0.3, 5.4, 'Burrows to suck tree roots. The mushrooms on its back grow by drawing nutrients from the bug host.'],
  [47, 'Parasect', ['Bug', 'Grass'], 165, 146, 155, 'uncommon', 46, null, 'insect', '#ea580c', '#dc2626', '#fef08a', 1.0, 29.5, 'A host-parasite pair in which the parasite mushroom has taken over the host bug.'],
  [48, 'Venonat', ['Bug', 'Poison'], 100, 100, 155, 'common', 48, [{ speciesId: 49, candyCost: 50 }], 'sphere', '#7c3aed', '#4c1d95', '#ef4444', 1.0, 30.0, 'Lives in the shadows of tall trees where it eats insects. It is attracted by light at night.'],
  [49, 'Venomoth', ['Bug', 'Poison'], 179, 143, 172, 'uncommon', 48, null, 'avian', '#a78bfa', '#ddd6fe', '#38bdf8', 1.5, 12.5, 'The dust-like scales covering its wings are color coded to indicate the kinds of poison it has.'],
  [50, 'Diglett', ['Ground'], 109, 78, 67, 'common', 50, [{ speciesId: 51, candyCost: 50 }], 'rock', '#92400e', '#78350f', '#fb7185', 0.2, 0.8, 'Lives about one yard underground where it feeds on plant roots. It sometimes appears above ground.'],
  [51, 'Dugtrio', ['Ground'], 167, 134, 111, 'uncommon', 50, null, 'rock', '#92400e', '#78350f', '#fb7185', 0.7, 33.3, 'A team of Diglett triplets. It triggers huge earthquakes by burrowing 60 miles underground.'],
  [52, 'Meowth', ['Normal'], 92, 78, 120, 'common', 52, [{ speciesId: 53, candyCost: 50 }], 'quadruped', '#fef3c7', '#92400e', '#facc15', 0.4, 4.2, 'Adores circular objects. Wanders the streets on a nightly basis to look for dropped loose change.'],
  [53, 'Persian', ['Normal'], 150, 136, 163, 'uncommon', 52, null, 'quadruped', '#fef3c7', '#d97706', '#ef4444', 1.0, 32.0, 'Although its fur has many admirers, it is tough to raise as a pet because of its fickle meanness.'],
  [54, 'Psyduck', ['Water'], 122, 95, 137, 'common', 54, [{ speciesId: 55, candyCost: 50 }], 'biped', '#facc15', '#fef3c7', '#1e293b', 0.8, 19.6, 'While lulling its enemies with its vacant look, this wily Pokémon will use psychokinetic powers.'],
  [55, 'Golduck', ['Water'], 191, 162, 190, 'uncommon', 54, null, 'biped', '#2563eb', '#93c5fd', '#ef4444', 1.7, 76.6, 'Often seen swimming elegantly by lake shores. It is often mistaken for the Japanese monster, Kappa.'],
  [56, 'Mankey', ['Fighting'], 148, 82, 120, 'common', 56, [{ speciesId: 57, candyCost: 50 }], 'biped', '#fef3c7', '#92400e', '#fb7185', 0.5, 28.0, 'Extremely quick to anger. It could be docile one moment then thrashing away the next instant.'],
  [57, 'Primeape', ['Fighting'], 207, 138, 163, 'uncommon', 56, null, 'biped', '#fef3c7', '#78350f', '#ef4444', 1.0, 32.0, 'Always furious and tenacious to boot. It will not abandon chasing its quarry until it is caught.'],
  [58, 'Growlithe', ['Fire'], 136, 93, 146, 'uncommon', 58, [{ speciesId: 59, candyCost: 50 }], 'quadruped', '#f97316', '#fef3c7', '#1e293b', 0.7, 19.0, 'Very protective of its territory. It will bark and bite to repel intruders from its space.'],
  [59, 'Arcanine', ['Fire'], 227, 166, 207, 'rare', 58, null, 'quadruped', '#ea580c', '#fef3c7', '#18181b', 1.9, 155.0, 'A Pokémon that has been admired since the past for its beauty. It runs agilely as if on wings.'],
  [60, 'Poliwag', ['Water'], 101, 82, 120, 'common', 60, [{ speciesId: 61, candyCost: 25 }], 'sphere', '#3b82f6', '#f8fafc', '#1e293b', 0.6, 12.4, 'Its newly grown legs prevent it from running. It appears to prefer swimming than trying to stand.'],
  [61, 'Poliwhirl', ['Water'], 130, 123, 163, 'uncommon', 60, [{ speciesId: 62, candyCost: 100 }, { speciesId: 186, candyCost: 100 }], 'biped', '#2563eb', '#f8fafc', '#1e293b', 1.0, 20.0, 'Capable of living in or out of water. When out of water, it sweats to keep its body slimy.'],
  [62, 'Poliwrath', ['Water', 'Fighting'], 182, 184, 207, 'rare', 60, null, 'biped', '#1d4ed8', '#f8fafc', '#1e293b', 1.3, 54.0, 'An adept swimmer at both the front crawl and breast stroke. Easily overtakes the best human swimmers.'],
  [63, 'Abra', ['Psychic'], 195, 82, 93, 'uncommon', 63, [{ speciesId: 64, candyCost: 25 }], 'psychic', '#facc15', '#78350f', '#fde047', 0.9, 19.5, 'Using its ability to read minds, it will identify impending danger and teleport to safety.'],
  [64, 'Kadabra', ['Psychic'], 232, 117, 120, 'rare', 63, [{ speciesId: 65, candyCost: 100 }], 'psychic', '#eab308', '#78350f', '#ef4444', 1.3, 56.5, 'It emits special alpha waves from its body that induce headaches just by being close by.'],
  [65, 'Alakazam', ['Psychic'], 271, 167, 146, 'epic', 63, null, 'psychic', '#eab308', '#78350f', '#cbd5e1', 1.5, 48.0, 'Its brain can outperform a supercomputer. Its intelligence quotient is said to be 5,000.'],
  [66, 'Machop', ['Fighting'], 137, 82, 172, 'common', 66, [{ speciesId: 67, candyCost: 25 }], 'biped', '#94a3b8', '#cbd5e1', '#facc15', 0.8, 19.5, 'Loves to build its muscles. It trains in all styles of martial arts to become even stronger.'],
  [67, 'Machoke', ['Fighting'], 177, 125, 190, 'uncommon', 66, [{ speciesId: 68, candyCost: 100 }], 'biped', '#64748b', '#1e293b', '#facc15', 1.5, 70.5, 'Its muscular body is so powerful, it must wear a power save belt to be able to regulate its motions.'],
  [68, 'Machamp', ['Fighting'], 234, 159, 207, 'epic', 66, null, 'biped', '#64748b', '#1e293b', '#eab308', 1.6, 130.0, 'Using its heavy muscles, it throws powerful punches that can send the victim clear over the horizon.'],
  [69, 'Bellsprout', ['Grass', 'Poison'], 139, 61, 137, 'common', 69, [{ speciesId: 70, candyCost: 25 }], 'plant', '#facc15', '#22c55e', '#fb7185', 0.7, 4.0, 'A carnivorous Pokémon that traps and eats bugs. It uses its root feet to soak up needed moisture.'],
  [70, 'Weepinbell', ['Grass', 'Poison'], 172, 92, 163, 'uncommon', 69, [{ speciesId: 71, candyCost: 100 }], 'plant', '#eab308', '#22c55e', '#fb7185', 1.0, 6.4, 'It spits out PoisonPowder to immobilize the enemy and then finishes it with a spray of Acid.'],
  [71, 'Victreebel', ['Grass', 'Poison'], 207, 135, 190, 'rare', 69, null, 'plant', '#ca8a04', '#16a34a', '#ef4444', 1.7, 15.5, 'Said to live in huge colonies deep in jungles, although no one has ever returned from there.'],
  [72, 'Tentacool', ['Water', 'Poison'], 97, 149, 120, 'common', 72, [{ speciesId: 73, candyCost: 50 }], 'aquatic', '#38bdf8', '#93c5fd', '#ef4444', 0.9, 45.5, 'Drifts in shallow seas. Anglers who hook them by accident are often punished by its stinging acid.'],
  [73, 'Tentacruel', ['Water', 'Poison'], 166, 209, 190, 'uncommon', 72, null, 'aquatic', '#2563eb', '#60a5fa', '#dc2626', 1.6, 55.0, 'The tentacles are normally kept short. On hunts, they are extended to ensnare and immobilize prey.'],
  [74, 'Geodude', ['Rock', 'Ground'], 132, 132, 120, 'common', 74, [{ speciesId: 75, candyCost: 25 }], 'rock', '#a8a29e', '#78716c', '#57534e', 0.4, 20.0, 'Found in fields and mountains. Mistaking them for boulders, people often step or trip on them.'],
  [75, 'Graveler', ['Rock', 'Ground'], 164, 164, 146, 'uncommon', 74, [{ speciesId: 76, candyCost: 100 }], 'rock', '#78716c', '#57534e', '#44403c', 1.0, 105.0, 'Rolls down slopes to move. It rolls over any obstacle without slowing or changing its direction.'],
  [76, 'Golem', ['Rock', 'Ground'], 211, 198, 190, 'rare', 74, null, 'rock', '#57534e', '#a8a29e', '#ef4444', 1.4, 300.0, 'Its boulder-like body is extremely hard. It can easily withstand dynamite blasts without damage.'],
  [77, 'Ponyta', ['Fire'], 170, 127, 137, 'uncommon', 77, [{ speciesId: 78, candyCost: 50 }], 'quadruped', '#fef3c7', '#f97316', '#ef4444', 1.0, 30.0, 'Its hooves are 10 times harder than diamonds. It can trample anything completely flat in little time.'],
  [78, 'Rapidash', ['Fire'], 207, 162, 163, 'rare', 77, null, 'quadruped', '#fef3c7', '#ea580c', '#facc15', 1.7, 95.0, 'Very competitive, this Pokémon will chase anything that moves fast in the hopes of racing it.'],
  [79, 'Slowpoke', ['Water', 'Psychic'], 109, 98, 207, 'common', 79, [{ speciesId: 80, candyCost: 50 }, { speciesId: 199, candyCost: 50 }], 'quadruped', '#f472b6', '#fef3c7', '#fbcfe8', 1.2, 36.0, 'Incredibly slow and dopey. It takes 5 seconds for it to feel pain when under attack.'],
  [80, 'Slowbro', ['Water', 'Psychic'], 177, 180, 216, 'rare', 79, null, 'biped', '#f472b6', '#94a3b8', '#fef3c7', 1.6, 78.5, 'The Shellder that is latched onto Slowpoke tail is said to feed on the host left over scraps.'],
  [81, 'Magnemite', ['Electric', 'Steel'], 165, 121, 93, 'common', 81, [{ speciesId: 82, candyCost: 50 }], 'sphere', '#cbd5e1', '#ef4444', '#3b82f6', 0.3, 6.0, 'Uses anti-gravity to stay suspended. Appears without warning and uses Thunder Wave and similar moves.'],
  [82, 'Magneton', ['Electric', 'Steel'], 223, 169, 137, 'uncommon', 81, null, 'sphere', '#94a3b8', '#ef4444', '#3b82f6', 1.0, 60.0, 'Formed by several Magnemite linked together. They frequently appear when sunspots flare up.'],
  [83, "Farfetch'd", ['Normal', 'Flying'], 124, 115, 141, 'rare', 83, null, 'avian', '#a16207', '#fef3c7', '#22c55e', 0.8, 15.0, 'The sprig of green onions it holds is its weapon. It is used much like a metal sword.'],
  [84, 'Doduo', ['Normal', 'Flying'], 158, 96, 111, 'common', 84, [{ speciesId: 85, candyCost: 50 }], 'avian', '#b45309', '#78350f', '#fef3c7', 1.4, 39.2, 'A bird that makes up for its poor flying with its fast foot speed. Leaves giant footprints.'],
  [85, 'Dodrio', ['Normal', 'Flying'], 218, 140, 155, 'uncommon', 84, null, 'avian', '#92400e', '#1e293b', '#fef3c7', 1.8, 85.2, 'Uses its three brains to execute complex plans. While two heads sleep, one head stays awake.'],
  [86, 'Seel', ['Water'], 85, 121, 163, 'common', 86, [{ speciesId: 87, candyCost: 50 }], 'aquatic', '#f1f5f9', '#cbd5e1', '#fb7185', 1.1, 90.0, 'The protruding horn on its head is very hard. It is used for bashing through thick ice.'],
  [87, 'Dewgong', ['Water', 'Ice'], 139, 177, 207, 'uncommon', 86, null, 'aquatic', '#f8fafc', '#bae6fd', '#38bdf8', 1.7, 120.0, 'Stores thermal energy in its body. Swims at a steady 8 knots even in intensely cold waters.'],
  [88, 'Grimer', ['Poison'], 135, 90, 190, 'uncommon', 88, [{ speciesId: 89, candyCost: 50 }], 'ghost', '#9333ea', '#6b21a8', '#f8fafc', 0.9, 30.0, 'Appears in filthy areas. Thrives by sucking up polluted sludge that is pumped out of factories.'],
  [89, 'Muk', ['Poison'], 190, 172, 233, 'rare', 88, null, 'ghost', '#7e22ce', '#581c87', '#c084fc', 1.2, 30.0, 'Thickly covered with a filthy, vile sludge. It is so toxic, even its footprints contain poison.'],
  [90, 'Shellder', ['Water'], 116, 134, 102, 'common', 90, [{ speciesId: 91, candyCost: 50 }], 'aquatic', '#7e22ce', '#1e293b', '#fb7185', 0.3, 4.0, 'Its hard shell repels any kind of attack. It is vulnerable only when its shell is open.'],
  [91, 'Cloyster', ['Water', 'Ice'], 186, 256, 137, 'rare', 90, null, 'aquatic', '#6b21a8', '#cbd5e1', '#1e293b', 1.5, 132.5, 'When attacked, it launches its horns in quick volleys. Its innards have never been seen.'],
  [92, 'Gastly', ['Ghost', 'Poison'], 186, 67, 102, 'uncommon', 92, [{ speciesId: 93, candyCost: 25 }], 'ghost', '#1e1b4b', '#a855f7', '#f8fafc', 1.3, 0.1, 'Almost invisible, this gaseous Pokémon cloaks the target and puts it to sleep without notice.'],
  [93, 'Haunter', ['Ghost', 'Poison'], 223, 107, 128, 'rare', 92, [{ speciesId: 94, candyCost: 100 }], 'ghost', '#4c1d95', '#a855f7', '#f43f5e', 1.6, 0.1, 'Because of its ability to slip through block walls, it is said to be from another dimension.'],
  [94, 'Gengar', ['Ghost', 'Poison'], 261, 149, 155, 'epic', 92, null, 'ghost', '#581c87', '#3b0764', '#ef4444', 1.5, 40.5, 'Under a full moon, this Pokémon likes to mimic the shadows of people and laugh at their fright.'],
  [95, 'Onix', ['Rock', 'Ground'], 85, 232, 111, 'rare', 95, [{ speciesId: 208, candyCost: 50 }], 'serpent', '#78716c', '#a8a29e', '#44403c', 8.8, 210.0, 'As it grows, the stone portions of its body harden to become similar to a diamond, but colored black.'],
  [96, 'Drowzee', ['Psychic'], 89, 136, 155, 'common', 96, [{ speciesId: 97, candyCost: 50 }], 'biped', '#facc15', '#78350f', '#fde047', 1.0, 32.4, 'Puts enemies to sleep then eats their dreams. Occasionally gets sick from eating bad dreams.'],
  [97, 'Hypno', ['Psychic'], 144, 193, 198, 'uncommon', 96, null, 'psychic', '#eab308', '#f8fafc', '#cbd5e1', 1.6, 75.6, 'When it locks eyes with an enemy, it will use a mix of PSI moves such as Hypnosis and Confusion.'],
  [98, 'Krabby', ['Water'], 181, 124, 102, 'common', 98, [{ speciesId: 99, candyCost: 50 }], 'insect', '#ef4444', '#fef3c7', '#f97316', 0.4, 6.5, 'Its pincers are not only powerful weapons, they are used for balance when walking sideways.'],
  [99, 'Kingler', ['Water'], 240, 181, 146, 'uncommon', 98, null, 'insect', '#dc2626', '#fef3c7', '#fb923c', 1.3, 60.0, 'The large pincer has 10000 hp of crushing power. However, its huge size makes it unwieldy to use.'],
  [100, 'Voltorb', ['Electric'], 109, 111, 120, 'common', 100, [{ speciesId: 101, candyCost: 50 }], 'sphere', '#ef4444', '#f8fafc', '#1e293b', 0.5, 10.4, 'Usually found in power plants. Easily mistaken for a Poké Ball, they have zapped many people.'],
  [101, 'Electrode', ['Electric'], 173, 173, 155, 'uncommon', 100, null, 'sphere', '#f8fafc', '#ef4444', '#1e293b', 1.2, 66.6, 'It stores electric energy under very high pressure. It often explodes with little or no provocation.'],
  [102, 'Exeggcute', ['Grass', 'Psychic'], 107, 125, 155, 'common', 102, [{ speciesId: 103, candyCost: 50 }], 'sphere', '#fbcfe8', '#fef08a', '#f472b6', 0.4, 2.5, 'Often mistaken for eggs. When disturbed, they quickly gather and attack in swarms.'],
  [103, 'Exeggutor', ['Grass', 'Psychic'], 233, 149, 216, 'rare', 102, null, 'plant', '#ca8a04', '#22c55e', '#fef08a', 2.0, 120.0, 'Legend has it that on rare occasions, one of its heads will drop off and continue on as an Exeggcute.'],
  [104, 'Cubone', ['Ground'], 90, 144, 137, 'uncommon', 104, [{ speciesId: 105, candyCost: 50 }], 'biped', '#b45309', '#f8fafc', '#78350f', 0.4, 6.5, 'Because it never removes its skull helmet, no one has ever seen this Pokémon real face.'],
  [105, 'Marowak', ['Ground'], 144, 186, 155, 'rare', 104, null, 'biped', '#a16207', '#f8fafc', '#78350f', 1.0, 45.0, 'The bone it holds is its key weapon. It throws the bone skillfully like a boomerang to KO targets.'],
  [106, 'Hitmonlee', ['Fighting'], 224, 181, 137, 'rare', 106, null, 'biped', '#b45309', '#fef3c7', '#facc15', 1.5, 49.8, 'When in a hurry, its legs lengthen progressively. It runs smoothly with extra long, loping strides.'],
  [107, 'Hitmonchan', ['Fighting'], 193, 197, 137, 'rare', 107, null, 'biped', '#b45309', '#a78bfa', '#ef4444', 1.4, 50.2, 'While apparently doing nothing, it fires punches in lightning fast volleys that are impossible to see.'],
  [108, 'Lickitung', ['Normal'], 108, 137, 207, 'rare', 108, null, 'biped', '#f472b6', '#fef08a', '#fb7185', 1.2, 65.5, 'Its tongue can be extended like a chameleon. It leaves a tingling sensation when it licks enemies.'],
  [109, 'Koffing', ['Poison'], 119, 141, 120, 'common', 109, [{ speciesId: 110, candyCost: 50 }], 'sphere', '#9333ea', '#fde047', '#c084fc', 0.6, 1.0, 'Because it stores several kinds of toxic gases in its body, it is prone to exploding without warning.'],
  [110, 'Weezing', ['Poison'], 174, 197, 163, 'uncommon', 109, null, 'sphere', '#7e22ce', '#fde047', '#c084fc', 1.2, 9.5, 'Where two kinds of poison gases meet, two Koffing can fuse into a Weezing over many years.'],
  [111, 'Rhyhorn', ['Ground', 'Rock'], 140, 127, 190, 'uncommon', 111, [{ speciesId: 112, candyCost: 50 }], 'rock', '#94a3b8', '#64748b', '#cbd5e1', 1.0, 115.0, 'Its massive bones are 1000 times harder than human bones. It can easily knock a trailer flying.'],
  [112, 'Rhydon', ['Ground', 'Rock'], 222, 171, 233, 'rare', 111, null, 'rock', '#94a3b8', '#fef3c7', '#475569', 1.9, 120.0, 'Protected by an armor-like hide, it is capable of living in molten lava of 3,600 degrees.'],
  [113, 'Chansey', ['Normal'], 60, 128, 487, 'rare', 113, [{ speciesId: 242, candyCost: 50 }], 'sphere', '#f9a8d4', '#f8fafc', '#f472b6', 1.1, 34.6, 'A rare and elusive Pokémon that is said to bring happiness to those who manage to get it.'],
  [114, 'Tangela', ['Grass'], 183, 169, 163, 'uncommon', 114, null, 'plant', '#2563eb', '#1e3a8a', '#ef4444', 1.0, 35.0, 'The whole body is swathed with wide vines that are similar to seaweed. Its vines shake as it walks.'],
  [115, 'Kangaskhan', ['Normal'], 181, 165, 233, 'rare', 115, null, 'biped', '#a16207', '#fef3c7', '#78350f', 2.2, 80.0, 'The infant rarely ventures out of its mother protective pouch until it is 3 years old.'],
  [116, 'Horsea', ['Water'], 129, 103, 102, 'common', 116, [{ speciesId: 117, candyCost: 50 }], 'aquatic', '#38bdf8', '#fef3c7', '#0284c7', 0.4, 8.0, 'Known to shoot down flying bugs with precision blasts of ink from the surface of the water.'],
  [117, 'Seadra', ['Water'], 187, 156, 146, 'uncommon', 116, [{ speciesId: 230, candyCost: 100 }], 'aquatic', '#0284c7', '#fef3c7', '#38bdf8', 1.2, 25.0, 'Capable of swimming backwards by rapidly flapping its wing-like pectoral fins and stout tail.'],
  [118, 'Goldeen', ['Water'], 123, 110, 128, 'common', 118, [{ speciesId: 119, candyCost: 50 }], 'aquatic', '#f8fafc', '#f97316', '#ef4444', 0.6, 15.0, 'Its tail fin billows like an elegant ballroom dress, giving it the nickname of the Water Queen.'],
  [119, 'Seaking', ['Water'], 175, 147, 190, 'uncommon', 118, null, 'aquatic', '#ea580c', '#f8fafc', '#1e293b', 1.3, 39.0, 'In the autumn spawning season, they can be seen swimming powerfully up rivers and creeks.'],
  [120, 'Staryu', ['Water'], 137, 112, 102, 'common', 120, [{ speciesId: 121, candyCost: 50 }], 'aquatic', '#b45309', '#facc15', '#ef4444', 0.8, 34.5, 'An enigmatic Pokémon that can effortlessly regenerate any appendage it loses in battle.'],
  [121, 'Starmie', ['Water', 'Psychic'], 210, 184, 155, 'rare', 120, null, 'psychic', '#7c3aed', '#facc15', '#ef4444', 1.1, 80.0, 'Its central core glows with the seven colors of the rainbow. Some people value the core as a gem.'],
  [122, 'Mr. Mime', ['Psychic', 'Fairy'], 192, 205, 120, 'rare', 122, null, 'psychic', '#f472b6', '#f8fafc', '#3b82f6', 1.3, 54.5, 'If interrupted while it is miming, it will slap around the offender with its broad hands.'],
  [123, 'Scyther', ['Bug', 'Flying'], 218, 170, 172, 'rare', 123, [{ speciesId: 212, candyCost: 50 }], 'insect', '#22c55e', '#fef3c7', '#f8fafc', 1.5, 56.0, 'With ninja-like agility and speed, it can create the illusion that there is more than one.'],
  [124, 'Jynx', ['Ice', 'Psychic'], 223, 151, 163, 'rare', 124, null, 'psychic', '#dc2626', '#facc15', '#7c3aed', 1.4, 40.6, 'It seductively wiggles its hips as it walks. It can cause people to dance in unison with it.'],
  [125, 'Electabuzz', ['Electric'], 198, 158, 163, 'rare', 125, null, 'biped', '#facc15', '#18181b', '#fef08a', 1.1, 30.0, 'Normally found near power plants, they can wander away and cause major blackouts in cities.'],
  [126, 'Magmar', ['Fire'], 206, 154, 163, 'rare', 126, null, 'biped', '#ef4444', '#facc15', '#f97316', 1.3, 44.5, 'Its body always burns with an orange glow that enables it to hide perfectly among flames.'],
  [127, 'Pinsir', ['Bug'], 238, 182, 163, 'rare', 127, null, 'insect', '#a16207', '#f8fafc', '#78350f', 1.5, 55.0, 'If it fails to crush the victim in its pincers, it will swing it around and toss it hard.'],
  [128, 'Tauros', ['Normal'], 198, 183, 181, 'rare', 128, null, 'quadruped', '#b45309', '#78350f', '#cbd5e1', 1.4, 88.4, 'When it targets an enemy, it charges furiously while whipping its body with its long tails.'],
  [129, 'Magikarp', ['Water'], 29, 85, 85, 'common', 129, [{ speciesId: 130, candyCost: 400 }], 'aquatic', '#ef4444', '#facc15', '#f8fafc', 0.9, 10.0, 'In the distant past, it was somewhat stronger than the horribly weak descendants that exist today.'],
  [130, 'Gyarados', ['Water', 'Flying'], 237, 186, 216, 'epic', 129, null, 'serpent', '#2563eb', '#fef3c7', '#ef4444', 6.5, 235.0, 'Rarely seen in the wild. Huge and vicious, it is capable of destroying entire cities in a rage.'],
  [131, 'Lapras', ['Water', 'Ice'], 165, 174, 277, 'epic', 131, null, 'aquatic', '#38bdf8', '#94a3b8', '#fef3c7', 2.5, 220.0, 'A Pokémon that has been overhunted almost to extinction. It can ferry people across the water.'],
  [132, 'Ditto', ['Normal'], 91, 91, 134, 'rare', 132, null, 'ghost', '#c084fc', '#a855f7', '#1e293b', 0.3, 4.0, 'Capable of copying an enemy genetic code to instantly transform itself into a duplicate of the enemy.'],
  [133, 'Eevee', ['Normal'], 104, 114, 146, 'starter', 133, [{ speciesId: 134, candyCost: 25 }, { speciesId: 135, candyCost: 25 }, { speciesId: 136, candyCost: 25 }, { speciesId: 196, candyCost: 25 }, { speciesId: 197, candyCost: 25 }], 'quadruped', '#b45309', '#fef3c7', '#78350f', 0.3, 6.5, 'Its genetic code is irregular. It may mutate if it is exposed to radiation from element stones.'],
  [134, 'Vaporeon', ['Water'], 205, 161, 277, 'epic', 133, null, 'quadruped', '#38bdf8', '#fef3c7', '#0284c7', 1.0, 29.0, 'Lives close to water. Its long tail is ridged with a fin which is often mistaken for a mermaid.'],
  [135, 'Jolteon', ['Electric'], 232, 182, 163, 'epic', 133, null, 'quadruped', '#facc15', '#f8fafc', '#ca8a04', 0.8, 24.5, 'It accumulates negative ions in the atmosphere to blast out 10000-volt lightning bolts.'],
  [136, 'Flareon', ['Fire'], 246, 179, 163, 'epic', 133, null, 'quadruped', '#ea580c', '#fde68a', '#dc2626', 0.9, 25.0, 'When storing thermal energy in its body, its temperature could soar to over 1600 degrees.'],
  [137, 'Porygon', ['Normal'], 153, 136, 163, 'rare', 137, [{ speciesId: 233, candyCost: 50 }], 'psychic', '#fb7185', '#38bdf8', '#f8fafc', 0.8, 36.5, 'A Pokémon that consists entirely of programming code. Capable of moving freely in cyberspace.'],
  [138, 'Omanyte', ['Rock', 'Water'], 155, 153, 111, 'rare', 138, [{ speciesId: 139, candyCost: 50 }], 'aquatic', '#38bdf8', '#fef3c7', '#0284c7', 0.4, 7.5, 'Although long extinct, in rare cases, it can be genetically resurrected from fossils.'],
  [139, 'Omastar', ['Rock', 'Water'], 207, 201, 172, 'epic', 138, null, 'aquatic', '#0284c7', '#fef3c7', '#f8fafc', 1.0, 35.0, 'A prehistoric Pokémon that died out when its heavy shell made it impossible to catch prey.'],
  [140, 'Kabuto', ['Rock', 'Water'], 148, 140, 102, 'rare', 140, [{ speciesId: 141, candyCost: 50 }], 'rock', '#92400e', '#1e293b', '#ef4444', 0.5, 11.5, 'A Pokémon that was resurrected from a fossil found in what was once the ocean floor eons ago.'],
  [141, 'Kabutops', ['Rock', 'Water'], 220, 186, 155, 'epic', 140, null, 'biped', '#92400e', '#fef3c7', '#cbd5e1', 1.3, 40.5, 'Its sleek shape is perfect for swimming. It slashes prey with its claws and drains the body fluids.'],
  [142, 'Aerodactyl', ['Rock', 'Flying'], 221, 159, 190, 'epic', 142, null, 'dragon', '#94a3b8', '#7c3aed', '#f8fafc', 1.8, 59.0, 'A ferocious, prehistoric Pokémon that goes for the enemy throat with its serrated saw-like fangs.'],
  [143, 'Snorlax', ['Normal'], 190, 169, 330, 'epic', 143, null, 'biped', '#0f766e', '#fef3c7', '#134e4a', 2.1, 460.0, 'Very lazy. Just eats and sleeps. As its rotund bulk builds, it becomes steadily more slothful.'],
  [144, 'Articuno', ['Ice', 'Flying'], 192, 236, 207, 'legendary', 144, null, 'avian', '#38bdf8', '#e0f2fe', '#0284c7', 1.7, 55.4, 'A legendary bird Pokémon that is said to appear to doomed people who are lost in icy mountains.'],
  [145, 'Zapdos', ['Electric', 'Flying'], 253, 185, 207, 'legendary', 145, null, 'avian', '#facc15', '#18181b', '#f59e0b', 1.6, 52.6, 'A legendary bird Pokémon that is said to appear from clouds while dropping enormous lightning bolts.'],
  [146, 'Moltres', ['Fire', 'Flying'], 251, 181, 207, 'legendary', 146, null, 'avian', '#f97316', '#facc15', '#ef4444', 2.0, 60.0, 'Known as the legendary bird of fire. Every flap of its wings creates a dazzling flash of flames.'],
  [147, 'Dratini', ['Dragon'], 119, 91, 121, 'rare', 147, [{ speciesId: 148, candyCost: 25 }], 'serpent', '#60a5fa', '#f8fafc', '#3b82f6', 1.8, 3.3, 'Long considered a mythical Pokémon until recently when a small colony was found living underwater.'],
  [148, 'Dragonair', ['Dragon'], 163, 135, 156, 'epic', 147, [{ speciesId: 149, candyCost: 100 }], 'serpent', '#3b82f6', '#f8fafc', '#38bdf8', 4.0, 16.5, 'A mystical Pokémon that exudes a gentle aura. Has the ability to change climate conditions.'],
  [149, 'Dragonite', ['Dragon', 'Flying'], 263, 198, 209, 'epic', 147, null, 'dragon', '#f59e0b', '#fef3c7', '#0d9488', 2.2, 210.0, 'An extremely rarely seen marine Pokémon. Its intelligence is said to match that of humans.'],
  [150, 'Mewtwo', ['Psychic'], 300, 182, 214, 'legendary', 150, null, 'psychic', '#e2e8f0', '#9333ea', '#c084fc', 2.0, 122.0, 'It was created by a scientist after years of horrific gene splicing and DNA engineering experiments.'],
  [151, 'Mew', ['Psychic'], 210, 210, 225, 'mythical', 151, null, 'psychic', '#f9a8d4', '#fbcfe8', '#38bdf8', 0.4, 4.0, 'So rare that it is still said to be a mirage by many experts. Only a few people have seen it worldwide.'],
];

// Combined 737 Pokémon roster: Gen 1 Kanto (#001–#151) + Gen 2 Johto (#152–#251) + Gen 3 Hoenn (#252–#386) + Gen 4 Sinnoh (#387–#493) + Gen 5 Unova (#494–#649) + Gen 7 Alola (#722–#809)
const RAW_ALL: RawTuple[] = [...RAW_GEN1, ...RAW_GEN2, ...RAW_GEN3, ...RAW_GEN4, ...RAW_GEN5, ...RAW_GEN7];

export const POKEMON_737: PokemonSpecies[] = RAW_ALL.map((row) => {
  const [
    id,
    name,
    types,
    baseAtk,
    baseDef,
    baseSta,
    rarity,
    candyFamilyId,
    evolvesTo,
    archetype,
    primaryColor,
    secondaryColor,
    accentColor,
    heightM,
    weightKg,
    description,
  ] = row;
  const sig = SIGNATURE_MOVES[id];
  const fallback = DEFAULT_MOVES_BY_TYPE[types[0]];
  return {
    id,
    name,
    types,
    baseAtk,
    baseDef,
    baseSta,
    rarity,
    biomes: inferBiomes(types),
    candyFamilyId,
    evolvesTo: evolvesTo ?? undefined,
    fastMoveId: sig?.fast ?? fallback.fast,
    chargedMoveId: sig?.charged ?? fallback.charged,
    heightM,
    weightKg,
    catchRate: catchRateForRarity(rarity),
    fleeRate: rarity === 'legendary' || rarity === 'mythical' ? 0.04 : rarity === 'epic' ? 0.07 : 0.1,
    archetype,
    primaryColor,
    secondaryColor,
    accentColor,
    description,
  };
});

// Standalone Special Event species (outside standard regional Pokédex numbering)
export const SPECIAL_EVENT_SPECIES: PokemonSpecies[] = [
  {
    id: 1500,
    name: 'Armored Mewtwo',
    types: ['Psychic'],
    baseAtk: 182,
    baseDef: 278,
    baseSta: 214,
    rarity: 'legendary',
    biomes: ['night', 'urban'],
    candyFamilyId: 150,
    fastMoveId: 'confusion',
    chargedMoveId: 'psystrike',
    heightM: 2.0,
    weightKg: 122.0,
    catchRate: 0.06,
    fleeRate: 0.02,
    archetype: 'biped',
    primaryColor: '#cbd5e1',
    secondaryColor: '#7e22ce',
    accentColor: '#38bdf8',
    description:
      'Mewtwo clad in high-tech titanium restraint armor engineered to channel and contain its overwhelming psychic power. Famous from special Tier 5 Pokémon GO Raids with Psystrike.',
  },
];

// Backward-compatible exports containing all 737 Pokémon (Kanto + Johto + Hoenn + Sinnoh + Unova + Alola)
export const POKEMON_474: PokemonSpecies[] = POKEMON_737;
export const POKEMON_386: PokemonSpecies[] = POKEMON_737;
export const POKEMON_251: PokemonSpecies[] = POKEMON_737;
export const POKEMON_151: PokemonSpecies[] = POKEMON_737;

export const POKEMON_BY_ID: Record<number, PokemonSpecies> = Object.fromEntries(
  [...POKEMON_737, ...SPECIAL_EVENT_SPECIES].map((p) => [p.id, p]),
);

export function getSpecies(id: number): PokemonSpecies {
  return POKEMON_BY_ID[id] ?? POKEMON_737[0];
}

export function getGeneration(id: number): 1 | 2 | 3 | 4 | 5 | 7 {
  if (id <= 151) return 1;
  if (id <= 251) return 2;
  if (id <= 386) return 3;
  if (id <= 493) return 4;
  if (id <= 649) return 5;
  return 7;
}

export function getEvolutionChain(speciesId: number): PokemonSpecies[] {
  const target = getSpecies(speciesId);
  return [...POKEMON_737, ...SPECIAL_EVENT_SPECIES].filter((p) => p.candyFamilyId === target.candyFamilyId);
}

// Curated Raid Boss pools across Gen 1 (Kanto), Gen 2 (Johto), Gen 3 (Hoenn), Gen 4 (Sinnoh), Gen 5 (Unova), and Gen 7 (Alola)
export const RAID_BOSS_POOLS: Record<1 | 3 | 5 | 6, number[]> = {
  1: [1, 4, 7, 25, 133, 129, 147, 152, 155, 158, 175, 246, 252, 255, 258, 280, 349, 371, 374, 387, 390, 393, 403, 443, 447, 495, 498, 501, 532, 570, 607, 610, 633, 722, 725, 728, 744, 759, 782],
  3: [59, 65, 68, 94, 130, 131, 143, 149, 181, 208, 212, 248, 254, 257, 260, 282, 306, 330, 350, 359, 373, 376, 389, 392, 395, 405, 445, 448, 464, 473, 530, 534, 553, 571, 609, 612, 635, 637, 724, 727, 730, 745, 768, 778, 784],
  5: [144, 145, 146, 151, 243, 244, 245, 249, 250, 377, 378, 379, 380, 381, 382, 383, 384, 483, 484, 485, 487, 488, 491, 493, 638, 639, 640, 643, 644, 645, 646, 649, 785, 786, 787, 788, 791, 792, 800, 807],
  6: [150, 249, 250, 384, 483, 484, 487, 643, 644, 791, 792], // Apex & EX Legendaries
};
