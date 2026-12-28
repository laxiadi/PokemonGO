import React, { useState } from 'react';
import { Coins, ShoppingBag, Sparkles, X } from 'lucide-react';
import { soundFx } from '../utils/soundFx';
import type { AppLanguage, BagItems } from '../types/game';

interface BagModalProps {
  bag: BagItems;
  pokeCoins: number;
  onActivateLure: () => void;
  onBuyItem: (itemKey: keyof BagItems, qty: number, costCoins: number) => void;
  onClose: () => void;
  lang: AppLanguage;
}

const SHOP_ITEMS: { key: keyof BagItems; labelEn: string; labelHe: string; qty: number; cost: number }[] = [
  { key: 'pokeball', labelEn: '20× Poké Balls', labelHe: '20× פוקדורים', qty: 20, cost: 40 },
  { key: 'ultraball', labelEn: '10× Ultra Balls', labelHe: '10× אולטרה בול', qty: 10, cost: 80 },
  { key: 'raidPass', labelEn: '1× Premium Raid Pass', labelHe: '1× כרטיס Raid פרימיום', qty: 1, cost: 60 },
  { key: 'lureModule', labelEn: '1× Lure Module (Rare Spawns)', labelHe: '1× Lure Module (זימון פוקימונים)', qty: 1, cost: 50 },
  { key: 'hyperPotion', labelEn: '5× Hyper Potions', labelHe: '5× שיקויי על', qty: 5, cost: 45 },
];

export const BagModal: React.FC<BagModalProps> = ({
  bag,
  pokeCoins,
  onActivateLure,
  onBuyItem,
  onClose,
  lang,
}) => {
  const [tab, setTab] = useState<'bag' | 'shop'>('bag');
  const [toast, setToast] = useState('');

  const rows: { key: keyof BagItems; en: string; he: string; descEn: string; descHe: string }[] = [
    { key: 'pokeball', en: 'Poké Ball', he: 'פוקדור', descEn: 'Standard capture ball', descHe: 'כדור תפיסה רגיל' },
    { key: 'greatball', en: 'Great Ball', he: 'גרייט בול', descEn: '1.5× catch rate bonus', descHe: 'בונוס תפיסה 1.5×' },
    { key: 'ultraball', en: 'Ultra Ball', he: 'אולטרה בול', descEn: '2.0× catch rate bonus', descHe: 'בונוס תפיסה 2.0×' },
    { key: 'masterball', en: 'Master Ball', he: 'מאסטר בול', descEn: '100% guaranteed capture', descHe: 'תפיסה מובטחת 100%' },
    { key: 'razzBerry', en: 'Razz Berry', he: 'פרי Razz', descEn: 'Makes wild Pokémon easier to catch', descHe: 'מגדיל סיכוי תפיסה ב-50%' },
    { key: 'nanabBerry', en: 'Nanab Berry', he: 'פרי Nanab', descEn: 'Slows catch ring speed', descHe: 'מאט את טבעת התפיסה' },
    { key: 'pinapBerry', en: 'Pinap Berry', he: 'פרי Pinap', descEn: 'Doubles Candy earned on catch', descHe: 'מכפיל ממתקים בתפיסה' },
    { key: 'potion', en: 'Potion', he: 'שיקוי ריפוי', descEn: 'Restores 40 HP', descHe: 'משחזר 40 HP' },
    { key: 'superPotion', en: 'Super Potion', he: 'סופר שיקוי', descEn: 'Restores 90 HP', descHe: 'משחזר 90 HP' },
    { key: 'hyperPotion', en: 'Hyper Potion', he: 'הייפר שיקוי', descEn: 'Fully restores HP', descHe: 'משחזר HP מלא' },
    { key: 'revive', en: 'Revive', he: 'תחייה (Revive)', descEn: 'Revives fainted Pokémon', descHe: 'מחייה פוקימון מעולף' },
    { key: 'raidPass', en: 'Raid Pass', he: 'כרטיס Raid', descEn: 'Enter any Gym or Mewtwo EX Raid', descHe: 'כניסה לכל קרב Raid ו-Mewtwo' },
    { key: 'lureModule', en: 'Lure Module', he: 'מודול זימון (Lure)', descEn: 'Spawns 5 rare Pokémon at your GPS', descHe: 'מזמן 5 פוקימונים נדירים למיקומך' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            {lang === 'he' ? 'תיק פריטים וחנות' : 'Item Bag & Shop'}
          </h2>
          <div className="flex items-center gap-1 text-xs font-mono-num text-amber-300 font-semibold">
            <Coins className="w-3.5 h-3.5" />
            <span>{pokeCoins} PokéCoins</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-4 py-2.5 bg-slate-900/70 border-b border-white/10 flex gap-2">
        <button
          type="button"
          onClick={() => setTab('bag')}
          className={`flex-1 h-10 rounded-xl text-sm font-bold ${
            tab === 'bag' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {lang === 'he' ? 'התיק שלי' : 'My Bag'}
        </button>
        <button
          type="button"
          onClick={() => setTab('shop')}
          className={`flex-1 h-10 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 ${
            tab === 'shop' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>{lang === 'he' ? 'חנות PokéMart' : 'PokéMart'}</span>
        </button>
      </div>

      {toast && (
        <div className="mx-4 mt-3 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-200 text-center">
          {toast}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 pb-safe max-w-2xl mx-auto w-full space-y-2.5">
        {tab === 'bag'
          ? rows.map((r) => (
              <div
                key={r.key}
                className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-white">
                    {lang === 'he' ? r.he : r.en}
                  </div>
                  <div className="text-xs text-slate-400">{lang === 'he' ? r.descHe : r.descEn}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {r.key === 'lureModule' && bag.lureModule > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSpinStop();
                        onActivateLure();
                        onClose();
                      }}
                      className="h-9 px-3 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{lang === 'he' ? 'הפעל' : 'Use'}</span>
                    </button>
                  )}
                  <span className="font-mono-num text-base font-bold text-sky-300 min-w-[36px] text-right">
                    ×{bag[r.key]}
                  </span>
                </div>
              </div>
            ))
          : SHOP_ITEMS.map((item) => (
              <div
                key={item.key}
                className="p-4 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="text-sm font-bold text-white">
                  {lang === 'he' ? item.labelHe : item.labelEn}
                </div>
                <button
                  type="button"
                  disabled={pokeCoins < item.cost}
                  onClick={() => {
                    soundFx.playSpinStop();
                    onBuyItem(item.key, item.qty, item.cost);
                    setToast(
                      lang === 'he' ? `נרכש בהצלחה: ${item.labelHe}` : `Purchased ${item.labelEn}!`,
                    );
                  }}
                  className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-mono-num font-bold text-xs flex items-center gap-1 shrink-0"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>{item.cost}</span>
                </button>
              </div>
            ))}
      </div>
    </div>
  );
};
