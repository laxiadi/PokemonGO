import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AppLanguage } from '../types/game';

export const PWAInstallButton: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4" />
        <span>{lang === 'he' ? 'התקן אפליקציה בטלפון (PWA)' : 'Install Mobile App (PWA)'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 font-semibold text-xs flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4 text-sky-400" />
        <span>
          {isIOS
            ? lang === 'he' ? 'התקן ב-iPhone / iPad (Safari)' : 'Install on iPhone / iPad'
            : lang === 'he' ? 'הוסף למסך הבית (Android / iOS)' : 'Add to Home Screen (Android / iOS)'}
        </span>
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-[60] bg-slate-950/85 flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-white/15 p-6 space-y-3">
            <h3 className="font-display text-lg font-bold text-white">
              {lang === 'he' ? 'התקנת Kanto GO בנייד' : 'Install Kanto GO on Mobile'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {lang === 'he'
                ? 'ב-iPhone/iPad (Safari): לחץ על כפתור השיתוף (Share) ולאחר מכן בחר "הוסף למסך הבית". באנדרואיד (Chrome): לחץ על תפריט הדפדפן ובחר "התקן אפליקציה".'
                : 'On iPhone/iPad (Safari): tap Share, then "Add to Home Screen". On Android (Chrome): tap the browser menu and choose "Install App".'}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-10 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm"
            >
              {lang === 'he' ? 'הבנתי' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
