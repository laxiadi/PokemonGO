import React, { useRef, useState } from 'react';
import { Gift, RotateCw, X } from 'lucide-react';
import { BIOME_LABELS } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import type { AppLanguage, BagItems, PokeStopData } from '../types/game';

interface PokeStopModalProps {
  stop: PokeStopData;
  distanceMeters: number;
  lastSpunAt?: number;
  onSpinSuccess: (stopId: string, rewards: Partial<BagItems>, xp: number) => void;
  onClose: () => void;
  lang: AppLanguage;
}

export const PokeStopModal: React.FC<PokeStopModalProps> = ({
  stop,
  distanceMeters,
  lastSpunAt = 0,
  onSpinSuccess,
  onClose,
  lang,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [spinDir, setSpinDir] = useState<1 | -1>(1);
  const [rewards, setRewards] = useState<{ label: string; qty: number }[] | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const onCooldown = Date.now() - lastSpunAt < 5 * 60_000;
  const inRange = distanceMeters <= 220;

  const triggerSpin = (dir: 1 | -1 = 1) => {
    if (spinning || onCooldown || rewards) return;
    setSpinDir(dir);
    setSpinning(true);
    haptics.spin();
    soundFx.playSpinStop();

    window.setTimeout(() => {
      const drop: Partial<BagItems> = {
        pokeball: 3 + Math.floor(Math.random() * 3),
        greatball: Math.random() < 0.65 ? 2 : 1,
        ultraball: Math.random() < 0.35 ? 1 : 0,
        razzBerry: 1 + Math.floor(Math.random() * 2),
        potion: Math.random() < 0.7 ? 2 : 1,
        revive: Math.random() < 0.45 ? 1 : 0,
      };
      const list: { label: string; qty: number }[] = [];
      if (drop.pokeball) list.push({ label: 'Poké Ball', qty: drop.pokeball });
      if (drop.greatball) list.push({ label: 'Great Ball', qty: drop.greatball });
      if (drop.ultraball) list.push({ label: 'Ultra Ball', qty: drop.ultraball });
      if (drop.razzBerry) list.push({ label: 'Razz Berry', qty: drop.razzBerry });
      if (drop.potion) list.push({ label: 'Potion', qty: drop.potion });
      if (drop.revive) list.push({ label: 'Revive', qty: drop.revive });

      setRewards(list);
      setSpinning(false);
      haptics.success();
      onSpinSuccess(stop.id, drop, 150);
    }, 650);
  };

  const handleDiscPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    swipeStartXRef.current = e.clientX;
  };

  const handleDiscPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (swipeStartXRef.current === null || spinning || onCooldown || rewards) return;
    const dx = e.clientX - swipeStartXRef.current;
    if (Math.abs(dx) >= 34) {
      swipeStartXRef.current = null;
      triggerSpin(dx >= 0 ? 1 : -1);
    }
  };

  const handleDiscPointerUp = () => {
    swipeStartXRef.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-end sm:items-center justify-center p-4 pb-safe"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-slate-900 border border-sky-400/35 p-6 text-center shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'he' ? 'סגור' : 'Close'}
          className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-slate-800 text-slate-200 flex items-center justify-center active:scale-90"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-xs font-semibold text-sky-300">
          PokéStop · {BIOME_LABELS[stop.biome][lang]}
        </div>
        <h2 className="font-display text-xl font-bold text-white mt-1 px-8 truncate">{stop.name}</h2>
        <div className="text-xs font-mono-num text-slate-400 mt-0.5">
          {Math.round(distanceMeters)}m {inRange ? '' : lang === 'he' ? '· גישה מרחוק זמינה' : '· Remote Spin Available'}
        </div>

        {/* Authentic Mobile Swipe-or-Tap Spinning Photo Disc */}
        <button
          type="button"
          disabled={onCooldown || Boolean(rewards)}
          onClick={() => triggerSpin(1)}
          onPointerDown={handleDiscPointerDown}
          onPointerMove={handleDiscPointerMove}
          onPointerUp={handleDiscPointerUp}
          onPointerCancel={handleDiscPointerUp}
          className={`mt-6 w-44 h-44 mx-auto rounded-full border-4 touch-none flex flex-col items-center justify-center transition-all duration-700 shadow-2xl ${
            onCooldown || rewards
              ? 'bg-purple-900/60 border-purple-400'
              : 'bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-700 border-white active:scale-95'
          }`}
          style={{
            transform: spinning ? `rotate(${spinDir * 360}deg) scale(0.95)` : undefined,
          }}
        >
          <RotateCw className={`w-11 h-11 text-white ${spinning ? 'animate-spin' : ''}`} />
          <span className="mt-2 text-xs font-extrabold text-white px-4">
            {onCooldown || rewards
              ? lang === 'he' ? 'נטען מחדש (5 דק׳)' : 'Cooldown (5m)'
              : lang === 'he' ? 'החלק או הקש לסיבוב!' : 'Swipe or Tap to Spin!'}
          </span>
        </button>

        {rewards && (
          <div className="mt-5 p-3.5 rounded-2xl bg-slate-950/90 border border-emerald-400/30 space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-300">
              <Gift className="w-4 h-4" />
              <span>{lang === 'he' ? 'נאספו פריטים! (+150 XP)' : 'Items Collected! (+150 XP)'}</span>
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-xs text-slate-200 font-mono-num">
              {rewards.map((r) => (
                <span key={r.label} className="px-2.5 py-1 rounded-lg bg-slate-800">
                  +{r.qty} {r.label}
                </span>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm active:scale-[0.98]"
        >
          {lang === 'he' ? 'סגור' : 'Close'}
        </button>
      </div>
    </div>
  );
};
