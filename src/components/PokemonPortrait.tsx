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
        {!silhouette && sp.id !== 1500 && sp.id !== 778 && (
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
