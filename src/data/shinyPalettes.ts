import type { PokemonSpecies } from '../types/game';

export interface ShinyPalette {
  primary: string;
  secondary: string;
  accent: string;
}

/**
 * Curated canonical Gen 1 (#001–#151) Shiny color palettes matching iconic anime/game shiny forms
 * (Black Charizard, Red Gyarados, Gold Magikarp, Blue Mew, Silver-Green Mewtwo, Purple Lapras, etc.).
 */
const ICONIC_GEN1_SHINY_PALETTES: Record<number, ShinyPalette> = {
  // Bulbasaur line: bright lime-green skin & golden bulb/flower
  1: { primary: '#84cc16', secondary: '#4d7c0f', accent: '#facc15' },
  2: { primary: '#84cc16', secondary: '#65a30d', accent: '#facc15' },
  3: { primary: '#84cc16', secondary: '#4d7c0f', accent: '#facc15' },

  // Charmander / Charmeleon: golden-amber; Charizard: ICONIC JET-BLACK WITH CRIMSON WINGS!
  4: { primary: '#facc15', secondary: '#fef08a', accent: '#fb923c' },
  5: { primary: '#eab308', secondary: '#fef08a', accent: '#f97316' },
  6: { primary: '#1e293b', secondary: '#dc2626', accent: '#f97316' },

  // Squirtle line: pale violet-blue skin & bright emerald-green shell
  7: { primary: '#7dd3fc', secondary: '#22c55e', accent: '#fef08a' },
  8: { primary: '#818cf8', secondary: '#16a34a', accent: '#f8fafc' },
  9: { primary: '#9333ea', secondary: '#16a34a', accent: '#cbd5e1' },

  // Caterpie / Butterfree / Weedle / Pidgey lines
  10: { primary: '#facc15', secondary: '#fde047', accent: '#f97316' },
  11: { primary: '#ea580c', secondary: '#fb923c', accent: '#fef08a' },
  12: { primary: '#e879f9', secondary: '#fbcfe8', accent: '#22c55e' },
  13: { primary: '#facc15', secondary: '#fef08a', accent: '#ec4899' },
  15: { primary: '#84cc16', secondary: '#1e293b', accent: '#38bdf8' },
  16: { primary: '#eab308', secondary: '#fef08a', accent: '#f59e0b' },
  17: { primary: '#eab308', secondary: '#fef08a', accent: '#fb923c' },
  18: { primary: '#facc15', secondary: '#fef08a', accent: '#f97316' },

  // Pikachu & Raichu: rich deep golden-amber
  25: { primary: '#f59e0b', secondary: '#b45309', accent: '#ef4444' },
  26: { primary: '#ea580c', secondary: '#fef08a', accent: '#facc15' },

  // Sandshrew / Sandslash / Nidoran lines
  27: { primary: '#84cc16', secondary: '#fef3c7', accent: '#4d7c0f' },
  28: { primary: '#e2c08d', secondary: '#dc2626', accent: '#991b1b' },
  29: { primary: '#e879f9', secondary: '#f0abfc', accent: '#a21caf' },
  31: { primary: '#4ade80', secondary: '#ec4899', accent: '#f472b6' },
  32: { primary: '#38bdf8', secondary: '#7dd3fc', accent: '#0284c7' },
  34: { primary: '#0ea5e9', secondary: '#bae6fd', accent: '#0369a1' },

  // Clefairy / Vulpix / Ninetales (silver-violet!)
  35: { primary: '#fbcfe8', secondary: '#4ade80', accent: '#22c55e' },
  36: { primary: '#fbcfe8', secondary: '#4ade80', accent: '#22c55e' },
  37: { primary: '#facc15', secondary: '#fde047', accent: '#f59e0b' },
  38: { primary: '#cbd5e1', secondary: '#e2e8f0', accent: '#6366f1' },

  // Jigglypuff & Wigglytuff: soft lilac-pink with bright emerald eyes
  39: { primary: '#f5d0fe', secondary: '#e879f9', accent: '#22c55e' },
  40: { primary: '#e879f9', secondary: '#fae8ff', accent: '#22c55e' },

  // Zubat / Golbat: neon green!
  41: { primary: '#4ade80', secondary: '#86efac', accent: '#16a34a' },
  42: { primary: '#4ade80', secondary: '#ec4899', accent: '#16a34a' },

  // Oddish / Vileplume / Diglett / Meowth / Psyduck (Blue!)
  43: { primary: '#4ade80', secondary: '#84cc16', accent: '#facc15' },
  50: { primary: '#b45309', secondary: '#d97706', accent: '#38bdf8' },
  52: { primary: '#fef9c3', secondary: '#f472b6', accent: '#facc15' },
  54: { primary: '#38bdf8', secondary: '#fef08a', accent: '#0284c7' },
  55: { primary: '#2563eb', secondary: '#f472b6', accent: '#ec4899' },

  // Growlithe & Arcanine: radiant gold!
  58: { primary: '#facc15', secondary: '#fef9c3', accent: '#1e293b' },
  59: { primary: '#facc15', secondary: '#fef9c3', accent: '#1e293b' },

  // Abra / Alakazam (magenta armor!)
  63: { primary: '#fef08a', secondary: '#d97706', accent: '#facc15' },
  65: { primary: '#fde047', secondary: '#ec4899', accent: '#c026d3' },

  // Machop / Machoke / Machamp (Hulk green!)
  66: { primary: '#84cc16', secondary: '#65a30d', accent: '#fef08a' },
  67: { primary: '#65a30d', secondary: '#1e293b', accent: '#facc15' },
  68: { primary: '#65a30d', secondary: '#1e293b', accent: '#facc15' },

  // Geodude / Golem (Golden rock!)
  74: { primary: '#eab308', secondary: '#ca8a04', accent: '#fef08a' },
  76: { primary: '#d97706', secondary: '#a16207', accent: '#facc15' },

  // Ponyta & Rapidash: ICONIC ELECTRIC BLUE & SILVER-PURPLE FLAMES!
  77: { primary: '#fef9c3', secondary: '#38bdf8', accent: '#0ea5e9' },
  78: { primary: '#f8fafc', secondary: '#a78bfa', accent: '#818cf8' },

  // Magnemite / Magneton (Gold & black!)
  81: { primary: '#facc15', secondary: '#1e293b', accent: '#eab308' },
  82: { primary: '#facc15', secondary: '#1e293b', accent: '#eab308' },

  // Gastly / Haunter / Gengar: bright blue gas / silver-white Gengar!
  92: { primary: '#1e3a8a', secondary: '#38bdf8', accent: '#e0f2fe' },
  93: { primary: '#4c1d95', secondary: '#38bdf8', accent: '#f43f5e' },
  94: { primary: '#94a3b8', secondary: '#64748b', accent: '#ef4444' },

  // Onix (olive-gold) / Voltorb (Blue!) / Electrode (Blue!)
  95: { primary: '#84cc16', secondary: '#65a30d', accent: '#fef08a' },
  100: { primary: '#2563eb', secondary: '#f8fafc', accent: '#60a5fa' },
  101: { primary: '#f8fafc', secondary: '#2563eb', accent: '#60a5fa' },

  // Cubone / Marowak (lime green!) / Hitmonlee / Hitmonchan
  104: { primary: '#65a30d', secondary: '#f8fafc', accent: '#4d7c0f' },
  105: { primary: '#65a30d', secondary: '#f8fafc', accent: '#4d7c0f' },
  106: { primary: '#84cc16', secondary: '#fef08a', accent: '#4d7c0f' },
  107: { primary: '#a16207', secondary: '#2563eb', accent: '#38bdf8' },

  // Koffing / Weezing (teal!) / Chansey (mint green!) / Scyther / Electabuzz / Magmar (pink!)
  109: { primary: '#14b8a6', secondary: '#a855f7', accent: '#c084fc' },
  110: { primary: '#14b8a6', secondary: '#a855f7', accent: '#c084fc' },
  113: { primary: '#86efac', secondary: '#4ade80', accent: '#fef9c3' },
  121: { primary: '#38bdf8', secondary: '#e2e8f0', accent: '#f43f5e' },
  123: { primary: '#65a30d', secondary: '#ef4444', accent: '#f8fafc' },
  125: { primary: '#f97316', secondary: '#1e293b', accent: '#fef08a' },
  126: { primary: '#ec4899', secondary: '#f472b6', accent: '#facc15' },
  127: { primary: '#7e22ce', secondary: '#c084fc', accent: '#f8fafc' },
  128: { primary: '#65a30d', secondary: '#4d7c0f', accent: '#fef08a' },

  // Magikarp (SOLID GOLD!) & Gyarados (CRIMSON RED!)
  129: { primary: '#facc15', secondary: '#fef08a', accent: '#f59e0b' },
  130: { primary: '#dc2626', secondary: '#facc15', accent: '#fef3c7' },

  // Lapras (ROYAL PURPLE!) & Ditto (SKY BLUE!)
  131: { primary: '#9333ea', secondary: '#c084fc', accent: '#fef3c7' },
  132: { primary: '#38bdf8', secondary: '#7dd3fc', accent: '#0284c7' },

  // Eevee (SILVER-WHITE!), Vaporeon (PURPLE-PINK!), Jolteon (NEON LIME!), Flareon (GOLD!)
  133: { primary: '#e2e8f0', secondary: '#f8fafc', accent: '#94a3b8' },
  134: { primary: '#c026d3', secondary: '#f0abfc', accent: '#f8fafc' },
  135: { primary: '#84cc16', secondary: '#f8fafc', accent: '#4d7c0f' },
  136: { primary: '#eab308', secondary: '#fef08a', accent: '#ca8a04' },

  // Porygon (Electric blue & violet!) / Fossils / Snorlax (Deep royal blue!)
  137: { primary: '#38bdf8', secondary: '#818cf8', accent: '#e0f2fe' },
  138: { primary: '#a855f7', secondary: '#fef3c7', accent: '#7e22ce' },
  140: { primary: '#84cc16', secondary: '#4d7c0f', accent: '#facc15' },
  141: { primary: '#65a30d', secondary: '#4d7c0f', accent: '#f8fafc' },
  142: { primary: '#c084fc', secondary: '#38bdf8', accent: '#a855f7' },
  143: { primary: '#1d4ed8', secondary: '#fef3c7', accent: '#1e3a8a' },

  // Legendary Birds: Articuno (icy diamond!), Zapdos (deep gold!), Moltres (vivid magenta!)
  144: { primary: '#bae6fd', secondary: '#e0f2fe', accent: '#38bdf8' },
  145: { primary: '#f59e0b', secondary: '#1e293b', accent: '#fb923c' },
  146: { primary: '#ec4899', secondary: '#f97316', accent: '#facc15' },

  // Dratini & Dragonair (PINK!) & Dragonite (EMERALD GREEN!)
  147: { primary: '#f472b6', secondary: '#fbcfe8', accent: '#f8fafc' },
  148: { primary: '#ec4899', secondary: '#fbcfe8', accent: '#facc15' },
  149: { primary: '#16a34a', secondary: '#9333ea', accent: '#fef08a' },

  // Mewtwo (SILVER-WHITE & NEON LIME TAIL!) & Mew (BRIGHT BABY BLUE!)
  150: { primary: '#f1f5f9', secondary: '#4ade80', accent: '#22c55e' },
  151: { primary: '#38bdf8', secondary: '#7dd3fc', accent: '#e0f2fe' },

  // --- GENERATION 2 (JOHTO #152–#251) CANONICAL SHINY PALETTES ---
  // Chikorita line (autumn golden-yellow leaves!)
  152: { primary: '#fde047', secondary: '#d97706', accent: '#ea580c' },
  153: { primary: '#facc15', secondary: '#ea580c', accent: '#dc2626' },
  154: { primary: '#eab308', secondary: '#fb923c', accent: '#f43f5e' },
  // Cyndaquil line (warm chestnut-crimson!)
  155: { primary: '#9a3412', secondary: '#fef3c7', accent: '#facc15' },
  156: { primary: '#b91c1c', secondary: '#fef3c7', accent: '#f97316' },
  157: { primary: '#991b1b', secondary: '#fef3c7', accent: '#facc15' },
  // Totodile line (mint-seafoam teal & electric blue crests!)
  158: { primary: '#2dd4bf', secondary: '#fef08a', accent: '#2563eb' },
  159: { primary: '#14b8a6', secondary: '#fef08a', accent: '#3b82f6' },
  160: { primary: '#0d9488', secondary: '#fef08a', accent: '#2563eb' },
  // Iconic Johto Classics
  164: { primary: '#facc15', secondary: '#fef3c7', accent: '#ea580c' }, // Golden Noctowl (Ash's Shiny!)
  169: { primary: '#f472b6', secondary: '#4ade80', accent: '#ec4899' }, // Hot-Pink Crobat
  172: { primary: '#f59e0b', secondary: '#18181b', accent: '#fb923c' }, // Deep Gold Pichu
  175: { primary: '#fef9c3', secondary: '#fffbeb', accent: '#38bdf8' }, // Inverted Togepi
  179: { primary: '#f472b6', secondary: '#3b82f6', accent: '#ec4899' }, // Cotton-Candy Pink Mareep
  180: { primary: '#fbcfe8', secondary: '#f8fafc', accent: '#22c55e' },
  181: { primary: '#c084fc', secondary: '#1e1b4b', accent: '#38bdf8' }, // Royal Purple Ampharos
  182: { primary: '#a855f7', secondary: '#facc15', accent: '#ec4899' }, // Violet Bellossom
  183: { primary: '#4ade80', secondary: '#f8fafc', accent: '#22c55e' }, // Bright Green Marill
  184: { primary: '#facc15', secondary: '#f8fafc', accent: '#f59e0b' }, // GOLDEN Azumarill!
  185: { primary: '#ca8a04', secondary: '#ef4444', accent: '#f97316' }, // Autumn Sudowoodo
  186: { primary: '#38bdf8', secondary: '#f472b6', accent: '#ec4899' }, // Cotton-Candy Blue Politoed
  194: { primary: '#f472b6', secondary: '#a855f7', accent: '#ec4899' }, // Pink Wooper
  195: { primary: '#c084fc', secondary: '#7e22ce', accent: '#ec4899' }, // Purple Quagsire
  // Espeon (NEON LIME!) & Umbreon (ELECTRIC BLUE RINGS!)
  196: { primary: '#4ade80', secondary: '#22c55e', accent: '#ef4444' },
  197: { primary: '#1e293b', secondary: '#38bdf8', accent: '#facc15' },
  198: { primary: '#a855f7', secondary: '#facc15', accent: '#ec4899' }, // Purple Murkrow
  200: { primary: '#a3e635', secondary: '#facc15', accent: '#f97316' }, // Chartreuse Misdreavus
  201: { primary: '#2563eb', secondary: '#f8fafc', accent: '#38bdf8' }, // Cobalt Blue Unown
  202: { primary: '#ec4899', secondary: '#18181b', accent: '#f8fafc' }, // Bright Pink Wobbuffet
  208: { primary: '#facc15', secondary: '#ca8a04', accent: '#fef08a' }, // SOLID GOLD STEELIX!
  212: { primary: '#84cc16', secondary: '#18181b', accent: '#facc15' }, // NEON LIME SCIZOR!
  213: { primary: '#2563eb', secondary: '#facc15', accent: '#f8fafc' }, // Blue-Shell Shuckle
  214: { primary: '#ec4899', secondary: '#be185d', accent: '#facc15' }, // VIVID PINK HERACROSS!
  215: { primary: '#f472b6', secondary: '#facc15', accent: '#ec4899' }, // Pink & Gold Sneasel
  216: { primary: '#4ade80', secondary: '#fef3c7', accent: '#22c55e' }, // Mint Green Teddiursa
  217: { primary: '#22c55e', secondary: '#fef08a', accent: '#15803d' }, // Emerald Ursaring
  222: { primary: '#38bdf8', secondary: '#f8fafc', accent: '#0284c7' }, // Sky-Blue Corsola
  227: { primary: '#d97706', secondary: '#22c55e', accent: '#facc15' }, // Bronze & Emerald Skarmory
  228: { primary: '#1d4ed8', secondary: '#f97316', accent: '#e2e8f0' }, // Deep Blue Houndour
  229: { primary: '#1d4ed8', secondary: '#ea580c', accent: '#cbd5e1' }, // Cobalt Blue Houndoom
  230: { primary: '#9333ea', secondary: '#fef08a', accent: '#c084fc' }, // Royal Purple Kingdra
  233: { primary: '#38bdf8', secondary: '#6366f1', accent: '#f8fafc' }, // Electric Cyan Porygon2
  241: { primary: '#38bdf8', secondary: '#18181b', accent: '#fef3c7' }, // Sky-Blue Miltank
  // Legendary Beasts: Raikou, Entei, Suicune
  243: { primary: '#f97316', secondary: '#f8fafc', accent: '#facc15' },
  244: { primary: '#78350f', secondary: '#64748b', accent: '#38bdf8' },
  245: { primary: '#2563eb', secondary: '#38bdf8', accent: '#e0f2fe' },
  // Larvitar -> Tyranitar
  246: { primary: '#84cc16', secondary: '#a855f7', accent: '#18181b' },
  247: { primary: '#7c3aed', secondary: '#4c1d95', accent: '#ef4444' },
  248: { primary: '#ca8a04', secondary: '#a855f7', accent: '#92400e' },
  // Lugia (RUBY RED!), Ho-Oh (PURE GOLD & SILVER!), Celebi (CHERRY-BLOSSOM PINK!!)
  249: { primary: '#f8fafc', secondary: '#e11d48', accent: '#fb7185' },
  250: { primary: '#facc15', secondary: '#f8fafc', accent: '#f59e0b' },
  251: { primary: '#f472b6', secondary: '#ec4899', accent: '#fbcfe8' },
};

function hexToHsl(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r: number;
  let g: number;
  let b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x: number) =>
    Math.round(Math.max(0, Math.min(255, x * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function shiftColorForShiny(hex: string, speciesId: number, shiftOffset = 0): string {
  const [h, s, l] = hexToHsl(hex);
  const hueDelta = 0.22 + ((speciesId * 17) % 100) / 260 + shiftOffset;
  return hslToHex((h + hueDelta) % 1, Math.min(0.95, Math.max(0.45, s * 1.15)), Math.min(0.76, Math.max(0.32, l * 1.05)));
}

/**
 * Returns either the species' normal colors or its canonical/vibrant Gen 1 Shiny palette.
 */
export function getSpeciesPalette(species: PokemonSpecies, isShiny: boolean): ShinyPalette {
  if (!isShiny) {
    return {
      primary: species.primaryColor,
      secondary: species.secondaryColor,
      accent: species.accentColor,
    };
  }
  const iconic = ICONIC_GEN1_SHINY_PALETTES[species.id];
  if (iconic) return iconic;

  return {
    primary: shiftColorForShiny(species.primaryColor, species.id, 0),
    secondary: shiftColorForShiny(species.secondaryColor, species.id, 0.08),
    accent: shiftColorForShiny(species.accentColor, species.id, 0.16),
  };
}
