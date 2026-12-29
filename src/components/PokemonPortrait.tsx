import React from 'react';
import { getSpecies } from '../data/pokemon151';
import { getSpeciesPalette } from '../data/shinyPalettes';
import { TYPE_COLORS } from '../data/typeChart';

interface PokemonPortraitProps {
  speciesId: number;
  size?: number;
  isShiny?: boolean;
  silhouette?: boolean;
  className?: string;
}

/**
 * Crisp, zero-latency custom SVG species portrait for Pokédex slots, map pins, and storage cards.
 * Styled distinctly from each Gen 1 Pokémon's authentic silhouette archetype and normal/shiny colors.
 */
export const PokemonPortrait: React.FC<PokemonPortraitProps> = ({
  speciesId,
  size = 56,
  isShiny = false,
  silhouette = false,
  className = '',
}) => {
  const sp = getSpecies(speciesId);
  const typeColor = TYPE_COLORS[sp.types[0]].hex;
  const palette = getSpeciesPalette(sp, isShiny);
  const p = silhouette ? '#1e293b' : palette.primary;
  const s = silhouette ? '#0f172a' : palette.secondary;
  const a = silhouette ? '#334155' : palette.accent;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="overflow-visible drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]"
        aria-label={isShiny ? `Shiny ${sp.name}` : sp.name}
      >
        {/* Subtle elemental / golden shiny halo */}
        {!silhouette && (
          <circle
            cx="50"
            cy="52"
            r="42"
            fill={isShiny ? '#facc15' : typeColor}
            fillOpacity={isShiny ? 0.24 : 0.16}
            stroke={isShiny ? '#fde047' : typeColor}
            strokeOpacity={isShiny ? 0.95 : 0.35}
            strokeWidth={isShiny ? 3 : 1.5}
          />
        )}

        {/* Archetype-specific silhouette */}
        {sp.id === 1500 ? (
          // Armored Mewtwo: sleek silver-titanium cyber helmet, swept armored horns, spiked shoulder pauldrons, glowing Psystrike reactor & armored tail rings
          <g>
            {/* Curving purple tail with silver inhibitor rings */}
            <path
              d="M66 76 Q88 76 86 52 Q85 38 76 42"
              fill="none"
              stroke={silhouette ? '#0f172a' : '#7e22ce'}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            {!silhouette && (
              <>
                <circle cx="83" cy="64" r="3.4" fill="none" stroke="#e2e8f0" strokeWidth="2.2" />
                <circle cx="85" cy="51" r="3.2" fill="none" stroke="#e2e8f0" strokeWidth="2.2" />
              </>
            )}
            {/* Spiked titanium shoulder pauldrons */}
            <path
              d="M15 56 L26 42 L40 50 L36 68 L18 66 Z"
              fill={silhouette ? '#0f172a' : '#cbd5e1'}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M85 56 L74 42 L60 50 L64 68 L82 66 Z"
              fill={silhouette ? '#0f172a' : '#cbd5e1'}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Armored torso breastplate */}
            <path
              d="M34 52 L66 52 L61 84 L39 84 Z"
              fill={silhouette ? '#0f172a' : '#94a3b8'}
              stroke="#0f172a"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            {/* Glowing cyan-violet Psystrike chest core */}
            {!silhouette && (
              <>
                <polygon points="50,57 59,66 50,75 41,66" fill="#1e1b4b" stroke="#e2e8f0" strokeWidth="1.6" />
                <circle cx="50" cy="66" r="4.2" fill="#38bdf8" />
                <circle cx="50" cy="66" r="2.2" fill="#f0abfc" />
              </>
            )}
            {/* Swept cyber-helmet horns */}
            <path
              d="M35 30 L21 10 L42 22 Z"
              fill={silhouette ? '#0f172a' : '#e2e8f0'}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M65 30 L79 10 L58 22 Z"
              fill={silhouette ? '#0f172a' : '#e2e8f0'}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Main silver-titanium helmet & crest */}
            <path
              d="M30 40 Q30 18 50 17 Q70 18 70 40 L64 53 L50 56 L36 53 Z"
              fill={silhouette ? '#0f172a' : '#e2e8f0'}
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Dark gunmetal forehead ridge & visor plate */}
            {!silhouette && (
              <>
                <path d="M47 17 L53 17 L51.5 34 L48.5 34 Z" fill="#475569" />
                <path
                  d="M33 36 L47 40 L53 40 L67 36 L64 46 L50 48 L36 46 Z"
                  fill="#1e293b"
                  stroke="#64748b"
                  strokeWidth="1.2"
                />
                {/* Fierce glowing psychic eyes */}
                <polygon points="36,39 46,41.5 44,44.5 37,43" fill="#c084fc" />
                <polygon points="64,39 54,41.5 56,44.5 63,43" fill="#c084fc" />
                <circle cx="42" cy="41.8" r="1.4" fill="#38bdf8" />
                <circle cx="58" cy="41.8" r="1.4" fill="#38bdf8" />
                {/* Cheek energy vents */}
                <line x1="33" y1="47" x2="39" y2="50" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
                <line x1="67" y1="47" x2="61" y2="50" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
              </>
            )}
          </g>
        ) : sp.id === 244 ? (
          // Entei (#244): billowing volcanic smoke cape, shaggy brown mane, crimson star cheek plates, white mustache & golden 3-pointed crest!
          <g>
            {/* Billowing volcanic smoke cloud behind shoulders */}
            <path
              d="M18 62 Q10 46 24 38 Q28 22 46 24 Q62 16 74 28 Q90 36 84 56 Q80 68 68 68 L30 68 Z"
              fill={silhouette ? '#0f172a' : s}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Shaggy dark-brown mane */}
            <path
              d="M24 54 L18 76 L34 72 L42 84 L50 76 L58 84 L66 72 L82 76 L76 54 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#451a03' : '#7c2d12'}
              stroke="#0f172a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Crimson/Cyan star cheek mask plates */}
            <path
              d="M34 44 L14 38 L24 52 L16 62 L36 58 Z"
              fill={silhouette ? '#0f172a' : a}
              stroke="#0f172a"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M66 44 L86 38 L76 52 L84 62 L64 58 Z"
              fill={silhouette ? '#0f172a' : a}
              stroke="#0f172a"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Leonine head */}
            <ellipse cx="50" cy="48" rx="19" ry="17" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            {/* Three-pronged golden forehead crown crest */}
            <path
              d="M39 36 L34 20 L45 31 L50 14 L55 31 L66 20 L61 36 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#38bdf8' : '#facc15'}
              stroke="#0f172a"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Iconic white mustache muzzle */}
            <path
              d="M31 55 Q42 49 50 53 Q58 49 69 55 Q64 65 50 63 Q36 65 31 55 Z"
              fill={silhouette ? '#1e293b' : '#f8fafc'}
              stroke="#0f172a"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {!silhouette && (
              <>
                {/* Fierce red eyes */}
                <polygon points="37,43 46,46 44,49 38,48" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
                <polygon points="63,43 54,46 56,49 62,48" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
                <circle cx="42" cy="46.2" r="1.4" fill="#ffffff" />
                <circle cx="58" cy="46.2" r="1.4" fill="#ffffff" />
                {/* Nose bridge */}
                <polygon points="48,51 52,51 50,55" fill="#1e293b" />
              </>
            )}
          </g>
        ) : sp.id === 115 ? (
          // Kangaskhan: dark slate skull cap, cream ears, fierce red eyes, notched shoulder epaulets & smiling lavender baby in pouch!
          <g>
            {/* Heavy jagged tail behind */}
            <path
              d="M28 74 Q10 72 8 54 L16 58 L19 52 L25 60 L34 64 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#b5a89e' : '#ba8766'}
              stroke="#0f172a"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            {/* Main muscular brown body & shoulders */}
            <ellipse
              cx="52"
              cy="64"
              rx="28"
              ry="24"
              fill={silhouette ? '#0f172a' : isShiny ? '#b5a89e' : '#ba8766'}
              stroke="#0f172a"
              strokeWidth="2.3"
            />
            {/* Notched shoulder epaulets */}
            <path
              d="M24 50 L36 44 L40 54 L34 56 L32 52 L27 56 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#9e9288' : '#a87658'}
              stroke="#0f172a"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M78 50 L66 44 L62 54 L68 56 L70 52 L75 56 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#9e9288' : '#a87658'}
              stroke="#0f172a"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Cream belly & front kangaroo pouch */}
            {!silhouette && (
              <>
                <ellipse cx="53" cy="65" rx="17" ry="19" fill={isShiny ? '#c5d1a5' : '#ece3a7'} stroke="#0f172a" strokeWidth="1.8" />
                {/* Cute lavender baby peeking out of pouch */}
                <circle cx="56" cy="59" r="7.5" fill={isShiny ? '#a7b6d4' : '#8d80b4'} stroke="#0f172a" strokeWidth="1.5" />
                <path d="M50 54 Q56 49 62 54" fill={isShiny ? '#6b6e58' : '#5e4936'} stroke="#0f172a" strokeWidth="1.2" />
                <polygon points="49,56 46,51 52,53" fill="#f4eed0" stroke="#0f172a" strokeWidth="1.1" />
                <circle cx="55.5" cy="58" r="2.2" fill="#09090b" />
                <circle cx="54.8" cy="57.2" r="0.8" fill="#ffffff" />
                <path d="M58 61 Q60 64 62 61" fill="#b94860" stroke="#0f172a" strokeWidth="0.9" />
                {/* Baby waving arm */}
                <path d="M62 62 L67 57" stroke={isShiny ? '#a7b6d4' : '#8d80b4'} strokeWidth="4" strokeLinecap="round" />
                {/* Front curved pouch pocket lip */}
                <path
                  d="M36 65 Q53 72 70 65 Q68 83 53 84 Q38 83 36 65 Z"
                  fill={isShiny ? '#b5c294' : '#e0d592'}
                  stroke="#0f172a"
                  strokeWidth="1.9"
                />
              </>
            )}
            {/* Cream pointed ears */}
            <path d="M35 28 L22 14 L42 20 Z" fill={silhouette ? '#0f172a' : isShiny ? '#c5d1a5' : '#ece3a7'} stroke="#0f172a" strokeWidth="2.1" strokeLinejoin="round" />
            <path d="M67 28 L78 16 L60 20 Z" fill={silhouette ? '#0f172a' : isShiny ? '#c5d1a5' : '#ece3a7'} stroke="#0f172a" strokeWidth="2.1" strokeLinejoin="round" />
            {/* Head + dark charcoal-slate armored skull helmet */}
            <ellipse
              cx="52"
              cy="32"
              rx="20"
              ry="16"
              fill={silhouette ? '#0f172a' : isShiny ? '#b5a89e' : '#ba8766'}
              stroke="#0f172a"
              strokeWidth="2.3"
            />
            <path
              d="M33 26 Q42 12 58 14 Q71 17 72 30 Q58 32 45 28 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#55635d' : '#4a504e'}
              stroke="#0f172a"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Fierce crimson eye & peeking white fang */}
            {!silhouette && (
              <>
                <polygon points="44,30 57,33 55,37 44,36" fill="#ffffff" stroke="#0f172a" strokeWidth="1.3" />
                <circle cx="51" cy="34" r="2.6" fill="#dc2626" />
                <circle cx="51.2" cy="34" r="1.2" fill="#09090b" />
                <polygon points="41,39 45,39 43,45" fill="#f2f0db" stroke="#0f172a" strokeWidth="1.1" />
              </>
            )}
          </g>
        ) : sp.id === 778 ? (
          // Mimikyu: crooked cloth Pikachu disguise, floppy black-tipped ears, crayon face & glowing torso eyes
          <g>
            {/* Wooden lightning stick tail */}
            <path
              d="M69 72 L82 60 L75 56 L89 40 L83 36 L67 52 L73 56 L63 68 Z"
              fill={silhouette ? '#0f172a' : '#8b5a2b'}
              stroke="#0f172a"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Shadow base & ragged cream cloth body */}
            <path
              d="M32 62 L27 84 L36 80 L43 87 L50 81 L57 87 L64 80 L73 84 L68 62 Z"
              fill={p}
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Peeking shadowy eyes in torso */}
            {!silhouette && (
              <>
                <ellipse cx="43" cy="70" rx="3.2" ry="4" fill="#18181b" />
                <ellipse cx="57" cy="70" rx="3.2" ry="4" fill="#18181b" />
                <circle cx="43" cy="69.5" r="1.2" fill="#fde047" />
                <circle cx="57" cy="69.5" r="1.2" fill="#fde047" />
              </>
            )}
            {/* Tilted cloth head & ears */}
            <g transform="rotate(-8 50 48)">
              {/* Left upright ear */}
              <path d="M35 34 L25 9 L45 27 Z" fill={p} stroke="#0f172a" strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M25 9 L30 21 L37 17 Z" fill={silhouette ? '#0f172a' : '#18181b'} />
              {/* Right floppy bent ear */}
              <path d="M62 29 L82 18 L70 39 Z" fill={p} stroke="#0f172a" strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M82 18 L70 23 L74 30 Z" fill={silhouette ? '#0f172a' : '#18181b'} />
              {/* Cloth head */}
              <ellipse cx="50" cy="45" rx="22" ry="19" fill={p} stroke="#0f172a" strokeWidth="2.4" />
              {!silhouette && (
                <>
                  {/* Crayon scribble eyes */}
                  <ellipse cx="41" cy="43" rx="3.5" ry="4.8" fill="none" stroke="#18181b" strokeWidth="2.6" />
                  <ellipse cx="59" cy="43" rx="3.5" ry="4.8" fill="none" stroke="#18181b" strokeWidth="2.6" />
                  {/* Crayon orange cheeks */}
                  <circle cx="34" cy="50" r="4.2" fill={a} opacity="0.88" />
                  <circle cx="66" cy="50" r="4.2" fill={a} opacity="0.88" />
                  {/* Zigzag crayon smile */}
                  <path
                    d="M41 53 L45 50 L50 54 L55 50 L59 53"
                    fill="none"
                    stroke="#18181b"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
            </g>
          </g>
        ) : sp.id === 25 || sp.id === 26 ? (
          // Pikachu / Raichu ears & lightning tail
          <g>
            <path d="M24 38 L14 8 L36 28 Z" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <path d="M14 8 L20 20 L27 16 Z" fill={silhouette ? '#0f172a' : '#18181b'} />
            <path d="M76 38 L86 8 L64 28 Z" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <path d="M86 8 L80 20 L73 16 Z" fill={silhouette ? '#0f172a' : '#18181b'} />
            <ellipse cx="50" cy="56" rx="28" ry="26" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {!silhouette && (
              <>
                <circle cx="32" cy="60" r="5.5" fill={a} />
                <circle cx="68" cy="60" r="5.5" fill={a} />
              </>
            )}
          </g>
        ) : sp.id === 1 || sp.id === 2 || sp.id === 3 ? (
          // Bulbasaur family with dorsal bulb
          <g>
            <path d="M30 42 Q50 8 70 42 Z" fill={s} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="60" rx="30" ry="22" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {sp.id >= 2 && !silhouette && <circle cx="50" cy="24" r="9" fill={a} />}
          </g>
        ) : sp.id === 4 || sp.id === 5 || sp.id === 6 ? (
          // Charmander family + Charizard wings & tail flame
          <g>
            {sp.id === 6 && (
              <>
                <path d="M34 48 L4 22 L14 60 Z" fill={s} stroke="#0f172a" strokeWidth="2" />
                <path d="M66 48 L96 22 L86 60 Z" fill={s} stroke="#0f172a" strokeWidth="2" />
              </>
            )}
            <path d="M74 68 Q90 60 86 38" fill="none" stroke={p} strokeWidth="7" strokeLinecap="round" />
            {!silhouette && <circle cx="86" cy="34" r="7" fill="#f97316" />}
            <ellipse cx="50" cy="56" rx="26" ry="28" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="64" rx="15" ry="16" fill={s} />
          </g>
        ) : sp.id === 7 || sp.id === 8 || sp.id === 9 ? (
          // Squirtle family with armored shell
          <g>
            <ellipse cx="50" cy="58" rx="30" ry="26" fill={s} stroke="#0f172a" strokeWidth="2.5" />
            <circle cx="50" cy="48" r="22" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {sp.id === 9 && (
              <>
                <rect x="20" y="20" width="10" height="22" rx="3" fill={a} stroke="#0f172a" strokeWidth="2" transform="rotate(-20 25 31)" />
                <rect x="70" y="20" width="10" height="22" rx="3" fill={a} stroke="#0f172a" strokeWidth="2" transform="rotate(20 75 31)" />
              </>
            )}
          </g>
        ) : sp.id === 150 || sp.id === 151 ? (
          // Mewtwo / Mew psychic silhouette
          <g>
            <circle cx="50" cy="54" r="34" fill="none" stroke={a} strokeWidth="2" strokeDasharray="5 4" opacity={silhouette ? 0.2 : 0.85} />
            <path d="M32 34 L26 14 L42 28 Z" fill={p} stroke="#0f172a" strokeWidth="2" />
            <path d="M68 34 L74 14 L58 28 Z" fill={p} stroke="#0f172a" strokeWidth="2" />
            <path d="M68 72 Q94 56 82 26" fill="none" stroke={s} strokeWidth="6" strokeLinecap="round" />
            <ellipse cx="50" cy="54" rx="22" ry="27" fill={p} stroke="#0f172a" strokeWidth="2.5" />
          </g>
        ) : sp.id === 251 ? (
          // #251 Celebi — iconic teardrop woodland-sprite head, curling blue-tipped antennae & fairy wings!
          <g>
            <circle cx="50" cy="52" r="35" fill="none" stroke={isShiny ? '#f472b6' : '#34d399'} strokeWidth="2.2" strokeDasharray="4 4" opacity={silhouette ? 0.2 : 0.9} />
            <ellipse cx="22" cy="58" rx="14" ry="8" fill={silhouette ? '#1e293b' : isShiny ? '#fce7f3' : '#cffafe'} stroke="#0f172a" strokeWidth="1.8" transform="rotate(-22 22 58)" />
            <ellipse cx="78" cy="58" rx="14" ry="8" fill={silhouette ? '#1e293b' : isShiny ? '#fce7f3' : '#cffafe'} stroke="#0f172a" strokeWidth="1.8" transform="rotate(22 78 58)" />
            <path d="M40 30 Q32 10 24 14" fill="none" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M60 30 Q68 10 76 14" fill="none" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
            {!silhouette && (
              <>
                <circle cx="24" cy="14" r="4" fill={a} />
                <circle cx="76" cy="14" r="4" fill={a} />
              </>
            )}
            <path d="M50 10 C68 24 76 42 74 58 C72 74 62 82 50 82 C38 82 28 74 26 58 C24 42 32 24 50 10 Z" fill={p} stroke="#0f172a" strokeWidth="2.5" />
          </g>
        ) : sp.id === 249 ? (
          // #249 Lugia — sweeping hand-wings & eye mask
          <g>
            <path d="M36 54 L6 20 L14 64 L32 62 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M64 54 L94 20 L86 64 L68 62 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="56" rx="22" ry="26" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="64" rx="14" ry="14" fill={a} />
            <path d="M30 44 L42 48 L32 54 Z" fill={s} />
            <path d="M70 44 L58 48 L68 54 Z" fill={s} />
          </g>
        ) : sp.id === 250 ? (
          // #250 Ho-Oh — golden phoenix crest & rainbow wings
          <g>
            <path d="M34 52 L4 24 L14 64 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M66 52 L96 24 L86 64 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M12 58 L26 62 L18 70 Z" fill={a} />
            <path d="M88 58 L74 62 L82 70 Z" fill={a} />
            <polygon points="50,12 42,32 58,32" fill={s} stroke="#0f172a" strokeWidth="2" />
            <ellipse cx="50" cy="56" rx="22" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
          </g>
        ) : sp.id === 152 || sp.id === 153 || sp.id === 154 ? (
          // Chikorita family — sweeping head leaf
          <g>
            <path d="M50 32 Q66 6 82 24 Q64 36 50 34 Z" fill={s} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="58" rx="26" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {sp.id === 154 && !silhouette && <ellipse cx="50" cy="70" rx="26" ry="9" fill={a} fillOpacity="0.85" />}
          </g>
        ) : sp.id === 155 || sp.id === 156 || sp.id === 157 ? (
          // Cyndaquil family — blazing flame ruff
          <g>
            {!silhouette && (
              <path d="M22 46 L16 20 L34 32 L50 12 L66 32 L84 20 L78 46 Z" fill={a} stroke="#b91c1c" strokeWidth="1.5" />
            )}
            <ellipse cx="50" cy="58" rx="26" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="66" rx="18" ry="14" fill={s} />
          </g>
        ) : sp.id === 158 || sp.id === 159 || sp.id === 160 ? (
          // Totodile family — croc snout & dorsal spikes
          <g>
            <polygon points="44,24 50,10 56,24" fill={a} stroke="#0f172a" strokeWidth="1.8" />
            <ellipse cx="50" cy="58" rx="28" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <path d="M36 62 L50 72 L64 62" fill="none" stroke={s} strokeWidth="6" strokeLinecap="round" />
          </g>
        ) : sp.id === 175 ? (
          // Togepi — spotted eggshell & crown
          <g>
            <polygon points="32,42 36,18 46,34 50,14 54,34 64,18 68,42" fill={s} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="64" rx="28" ry="22" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {!silhouette && (
              <>
                <polygon points="36,64 42,56 46,66" fill={isShiny ? '#3b82f6' : '#ef4444'} />
                <polygon points="62,62 68,54 70,66" fill={isShiny ? '#ef4444' : '#3b82f6'} />
              </>
            )}
          </g>
        ) : sp.id === 196 || sp.id === 197 ? (
          // Espeon & Umbreon — sleek ears & forehead gem / luminous ring
          <g>
            <path d="M30 40 L18 10 L44 30 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M70 40 L82 10 L56 30 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="56" rx="26" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {!silhouette &&
              (sp.id === 197 ? (
                <circle cx="50" cy="40" r="6" fill="none" stroke={s} strokeWidth="3.2" />
              ) : (
                <circle cx="50" cy="40" r="4.5" fill={a} />
              ))}
          </g>
        ) : sp.id === 248 ? (
          // Tyranitar — spiked kaiju & chest armor
          <g>
            <polygon points="36,28 50,10 64,28" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="56" rx="28" ry="28" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="66" rx="14" ry="12" fill={s} />
          </g>
        ) : sp.id === 384 ? (
          // #384 Rayquaza — coiled sky-serpent dragon with glowing gold rings, horns & crimson jaw trim!
          <g>
            <circle cx="50" cy="52" r="37" fill="none" stroke={isShiny ? '#facc15' : '#4ade80'} strokeWidth="2.2" strokeDasharray="5 4" opacity={silhouette ? 0.2 : 0.85} />
            <path d="M18 76 Q14 54 46 58 Q84 62 76 34 Q68 18 46 28" fill="none" stroke={p} strokeWidth="15" strokeLinecap="round" />
            <path d="M18 76 Q14 54 46 58 Q84 62 76 34 Q68 18 46 28" fill="none" stroke="#0f172a" strokeWidth="18" strokeLinecap="round" opacity="0.25" />
            {!silhouette && (
              <>
                <circle cx="24" cy="64" r="4.5" fill="none" stroke={s} strokeWidth="2.4" />
                <circle cx="56" cy="58" r="4.5" fill="none" stroke={s} strokeWidth="2.4" />
                <circle cx="74" cy="40" r="4.5" fill="none" stroke={s} strokeWidth="2.4" />
              </>
            )}
            {/* Swept Dragon Horns */}
            <polygon points="36,28 16,12 42,22" fill={p} stroke="#0f172a" strokeWidth="2" />
            <polygon points="62,28 84,12 56,22" fill={p} stroke="#0f172a" strokeWidth="2" />
            {/* Angular Dragon Head */}
            <path d="M32 24 L68 24 L72 44 L50 52 L28 44 Z" fill={p} stroke="#0f172a" strokeWidth="2.4" />
            {!silhouette && (
              <>
                <path d="M32 42 L50 48 L68 42" fill="none" stroke={a} strokeWidth="3.2" strokeLinecap="round" />
                <polygon points="37,32 45,35 39,38" fill={s} />
                <polygon points="63,32 55,35 61,38" fill={s} />
              </>
            )}
          </g>
        ) : sp.id === 382 ? (
          // #382 Kyogre — ocean leviathan with glowing crimson pectoral stripes
          <g>
            <path d="M28 54 L4 34 L12 68 L30 62 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M72 54 L96 34 L88 68 L70 62 Z" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="54" rx="28" ry="22" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="64" rx="20" ry="9" fill={a} />
            {!silhouette && (
              <>
                <path d="M12 48 L26 52 M88 48 L74 52" stroke={s} strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="38" cy="48" r="3.5" fill="#facc15" />
                <circle cx="62" cy="48" r="3.5" fill="#facc15" />
              </>
            )}
          </g>
        ) : sp.id === 383 ? (
          // #383 Groudon — armored kaiju with black tectonic seams
          <g>
            <polygon points="34,26 22,12 44,24" fill={p} stroke="#0f172a" strokeWidth="2" />
            <polygon points="66,26 78,12 56,24" fill={p} stroke="#0f172a" strokeWidth="2" />
            <rect x="24" y="26" width="52" height="52" rx="14" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {!silhouette && (
              <>
                <path d="M26 56 H74 M38 28 V56 M62 28 V56" stroke={s} strokeWidth="3" />
                <rect x="34" y="38" width="9" height="5" rx="1.5" fill={a} />
                <rect x="57" y="38" width="9" height="5" rx="1.5" fill={a} />
              </>
            )}
          </g>
        ) : sp.id === 385 ? (
          // #385 Jirachi — 3-pointed golden star crown with hanging wish tags
          <g>
            <polygon points="50,8 62,38 92,42 64,58 36,58 8,42 38,38" fill={s} stroke="#0f172a" strokeWidth="2.2" />
            <circle cx="50" cy="54" r="19" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            {!silhouette && (
              <>
                <rect x="46" y="4" width="8" height="12" rx="2" fill={a} />
                <rect x="6" y="44" width="7" height="13" rx="2" fill={a} />
                <rect x="87" y="44" width="7" height="13" rx="2" fill={a} />
              </>
            )}
          </g>
        ) : sp.id === 376 ? (
          // #376 Metagross — armored saucer & bold metallic X face
          <g>
            <ellipse cx="50" cy="54" rx="34" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.6" />
            {!silhouette && (
              <>
                <path d="M30 38 L70 70 M70 38 L30 70" stroke={s} strokeWidth="7.5" strokeLinecap="round" />
                <rect x="27" y="50" width="9" height="5" rx="1.5" fill={a} />
                <rect x="64" y="50" width="9" height="5" rx="1.5" fill={a} />
              </>
            )}
          </g>
        ) : sp.id === 252 || sp.id === 253 || sp.id === 254 ? (
          // Treecko family — sleek leaf-gecko crest & crimson belly
          <g>
            <polygon points="36,30 22,12 46,24" fill={p} stroke="#0f172a" strokeWidth="2" />
            <polygon points="64,30 78,12 54,24" fill={p} stroke="#0f172a" strokeWidth="2" />
            <ellipse cx="50" cy="56" rx="26" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="68" rx="16" ry="11" fill={s} />
          </g>
        ) : sp.id === 255 || sp.id === 256 || sp.id === 257 ? (
          // Torchic family — 3-feather flame crest
          <g>
            <polygon points="34,34 26,12 44,28 50,8 56,28 74,12 66,34" fill={s} stroke="#0f172a" strokeWidth="2" />
            <ellipse cx="50" cy="58" rx="26" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <polygon points="50,62 44,54 56,54" fill={s} />
          </g>
        ) : sp.id === 258 || sp.id === 259 || sp.id === 260 ? (
          // Mudkip family — vertical radar head fin & orange cheek gills
          <g>
            <polygon points="44,32 50,8 56,32" fill={p} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="58" rx="26" ry="23" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            {!silhouette && (
              <>
                <circle cx="23" cy="58" r="7" fill={s} stroke="#0f172a" strokeWidth="1.8" />
                <circle cx="77" cy="58" r="7" fill={s} stroke="#0f172a" strokeWidth="1.8" />
              </>
            )}
          </g>
        ) : sp.id === 643 ? (
          // #643 Reshiram — 1-to-1 official artwork silhouette: sweeping white clawed wing, flowing cloud mane, dual metallic neck/tail rings, hip feathers & turbine tail!
          <g>
            {/* Flowing wispy cloud-mane trailing behind head & neck */}
            <path
              d="M52 24 Q40 24 34 34 Q26 42 18 39 Q24 46 34 45 Q44 44 54 36 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fef3c7' : '#e2e9f6'}
              stroke="#0f172a"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Rising billowing flame-cloud tail plume + turbine barrel */}
            <path
              d="M28 72 Q12 68 14 55 Q17 48 15 41 Q21 48 22 57 Q26 62 36 66 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fffbeb' : '#f8fafc'}
              stroke="#0f172a"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <ellipse
              cx="31"
              cy="71"
              rx="13"
              ry="9"
              fill={silhouette ? '#0f172a' : isShiny ? '#fef3c7' : '#dbe4f5'}
              stroke="#0f172a"
              strokeWidth="1.9"
              transform="rotate(-12 31 71)"
            />
            {/* Twin metallic turbine tail rings (silver-lavender normal / gleaming gold shiny) */}
            {!silhouette && (
              <>
                <path d="M25 62 Q22 71 27 80" fill="none" stroke={isShiny ? '#f59e0b' : '#b8c4de'} strokeWidth="4.2" strokeLinecap="round" />
                <path d="M33 62 Q30 71 35 80" fill="none" stroke={isShiny ? '#fbbf24' : '#cfd7ea'} strokeWidth="4.2" strokeLinecap="round" />
                <path d="M25 62 Q22 71 27 80" fill="none" stroke="#0f172a" strokeWidth="0.9" />
                <path d="M33 62 Q30 71 35 80" fill="none" stroke="#0f172a" strokeWidth="0.9" />
              </>
            )}
            {/* Far outstretched clawed right wing */}
            <path
              d="M66 44 L86 32 L92 38 L72 52 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fef3c7' : '#dce4f5'}
              stroke="#0f172a"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Proud snowy chest, neck & powerful hind leg */}
            <path
              d="M44 74 Q42 54 56 44 L61 28 L68 29 L67 45 Q77 56 68 72 Q60 80 49 81 L46 88 L56 91 L41 91 L37 86 L43 79 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fffbeb' : '#f8fafc'}
              stroke="#0f172a"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Iconic hip wing-feather fan */}
            <path
              d="M46 66 L24 51 L41 61 L26 59 L42 66 L31 66 L47 71 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fffbeb' : '#f8fafc'}
              stroke="#0f172a"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Massive raised angelic wing-arm with fanned primary feathers & 4 wrist claws */}
            <path
              d="M57 46 L42 32 L14 25 L6 23 L26 30 L12 31 L30 35 L18 37 L44 39 L53 50 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fffbeb' : '#f8fafc'}
              stroke="#0f172a"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* 4 sharp silver wrist claws on upper wing crest */}
            {!silhouette && (
              <>
                <polygon points="44,17 55,16 46,20" fill="#b6c2da" stroke="#0f172a" strokeWidth="1" />
                <polygon points="46,20 57,21 47,24" fill="#b6c2da" stroke="#0f172a" strokeWidth="1" />
                <polygon points="47,24 55,26 46,27" fill="#b6c2da" stroke="#0f172a" strokeWidth="1" />
              </>
            )}
            {/* Twin metallic neck rings */}
            {!silhouette && (
              <>
                <line x1="59" y1="35" x2="68" y2="39" stroke={isShiny ? '#f59e0b' : '#b8c4de'} strokeWidth="3.2" strokeLinecap="round" />
                <line x1="58" y1="40" x2="67" y2="44" stroke={isShiny ? '#fbbf24' : '#cfd7ea'} strokeWidth="3.2" strokeLinecap="round" />
              </>
            )}
            {/* Noble dragon head, swept crown crest, cheek spikes & piercing blue/violet eye */}
            <path
              d="M52 24 Q58 14 70 16 L64 11 L74 17 L83 22 Q82 27 75 28 L71 31 L65 29 L61 32 L59 27 Z"
              fill={silhouette ? '#0f172a' : isShiny ? '#fffbeb' : '#f8fafc'}
              stroke="#0f172a"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {!silhouette && (
              <>
                {/* Piercing sky-blue eye (amethyst purple on Shiny!) */}
                <polygon points="69,19 76,20 74,23 68,21.5" fill={isShiny ? '#a855f7' : '#0ea5e9'} stroke="#0f172a" strokeWidth="1.1" />
                <circle cx="72.5" cy="20.8" r="0.9" fill="#ffffff" />
                {/* Sharp silver foot claws */}
                <polygon points="49,88 57,91 49,92" fill="#b6c2da" stroke="#0f172a" strokeWidth="0.9" />
              </>
            )}
          </g>
        ) : sp.archetype === 'avian' || sp.archetype === 'dragon' ? (
          <g>
            <path d="M36 52 L6 28 L18 64 Z" fill={s} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M64 52 L94 28 L82 64 Z" fill={s} stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="50" cy="54" rx="22" ry="24" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <polygon points="50,56 44,48 56,48" fill={a} />
          </g>
        ) : sp.archetype === 'ghost' ? (
          <g>
            <path d="M22 68 Q20 26 50 22 Q80 26 78 68 L68 78 L58 70 L50 80 L42 70 L32 78 Z" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <polygon points="28,32 22,12 40,26" fill={p} stroke="#0f172a" strokeWidth="2" />
            <polygon points="72,32 78,12 60,26" fill={p} stroke="#0f172a" strokeWidth="2" />
          </g>
        ) : sp.archetype === 'serpent' ? (
          <g>
            <path d="M24 78 Q18 52 50 56 Q82 60 72 34 Q64 20 46 28" fill="none" stroke={p} strokeWidth="16" strokeLinecap="round" />
            <circle cx="48" cy="34" r="16" fill={p} stroke="#0f172a" strokeWidth="2.5" />
          </g>
        ) : sp.archetype === 'rock' ? (
          <g>
            <polygon points="50,18 78,34 82,66 56,82 22,74 18,40" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <polygon points="50,18 78,34 50,48 18,40" fill={s} fillOpacity="0.45" />
          </g>
        ) : (
          // Standard quadruped / biped / aquatic / plant / sphere
          <g>
            <path d="M32 34 L22 14 L44 28 Z" fill={s} stroke="#0f172a" strokeWidth="2" />
            <path d="M68 34 L78 14 L56 28 Z" fill={s} stroke="#0f172a" strokeWidth="2" />
            <ellipse cx="50" cy="56" rx="28" ry="26" fill={p} stroke="#0f172a" strokeWidth="2.5" />
            <ellipse cx="50" cy="66" rx="16" ry="12" fill={s} fillOpacity="0.65" />
          </g>
        )}

        {/* Expressive eyes (hidden in silhouette mode and custom-visored species) */}
        {!silhouette && sp.id !== 1500 && sp.id !== 778 && sp.id !== 115 && sp.id !== 384 && sp.id !== 383 && sp.id !== 382 && sp.id !== 376 && sp.id !== 643 && (
          <g>
            <circle cx="40" cy="49" r="5" fill="#ffffff" />
            <circle cx="41" cy="49" r="2.8" fill="#0f172a" />
            <circle cx="60" cy="49" r="5" fill="#ffffff" />
            <circle cx="59" cy="49" r="2.8" fill="#0f172a" />
          </g>
        )}

        {/* Iconic 3-star Pokémon GO Shiny sparkle mark */}
        {isShiny && !silhouette && (
          <g>
            <path d="M84 10 L86.5 17.5 L94 20 L86.5 22.5 L84 30 L81.5 22.5 L74 20 L81.5 17.5 Z" fill="#fde047" stroke="#b45309" strokeWidth="1" />
            <path d="M71 7 L72.5 11.5 L77 13 L72.5 14.5 L71 19 L69.5 14.5 L65 13 L69.5 11.5 Z" fill="#fef9c3" />
            <path d="M90 30 L91.2 33.5 L94.8 34.7 L91.2 35.9 L90 39.4 L88.8 35.9 L85.2 34.7 L88.8 33.5 Z" fill="#facc15" />
          </g>
        )}
      </svg>
    </div>
  );
};
