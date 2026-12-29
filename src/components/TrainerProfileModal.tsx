import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Cloud,
  Copy,
  Gift,
  LogIn,
  LogOut,
  MapPin,
  Settings,
  Sparkles,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  HUNDO_MIMIKYU_FINALE_ID,
  HUNDO_MIMIKYU_TASK_IDS,
  SHINY_CELEBI_FINALE_ID,
  SHINY_CELEBI_TASK_IDS,
  SHINY_GIRATINA_FINALE_ID,
  SHINY_GIRATINA_TASK_IDS,
  SHINY_MEW_FINALE_ID,
  SHINY_MEW_TASK_IDS,
  SHINY_RAYQUAZA_FINALE_ID,
  SHINY_RAYQUAZA_TASK_IDS,
  SHINY_RESHIRAM_FINALE_ID,
  SHINY_RESHIRAM_TASK_IDS,
  getXpForNextLevel,
} from '../utils/gameMath';
import { PokemonPortrait } from './PokemonPortrait';
import { PWAInstallButton } from './PWAInstallButton';
import type { AppLanguage, FriendRecord, TeamId, TrainerProfile } from '../types/game';

interface TrainerProfileModalProps {
  profile: TrainerProfile;
  friends: FriendRecord[];
  isSignedIn: boolean;
  authLoading?: boolean;
  authError?: string | null;
  cloudSyncing: boolean;
  soundEnabled: boolean;
  explorerMode: boolean;
  initialTab?: 'profile' | 'quests' | 'friends' | 'settings';
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onUpdateProfileMeta: (name: string, team: TeamId) => void;
  onClaimQuest: (questId: string) => void;
  onStartShinyMewEncounter: () => void;
  onStartShinyCelebiEncounter: () => void;
  onStartHundoMimikyuEncounter: () => void;
  onStartShinyRayquazaEncounter: () => void;
  onStartShinyGiratinaEncounter: () => void;
  onStartShinyReshiramEncounter: () => void;
  onAddFriendByCode: (friendCode: string) => Promise<{ ok: boolean; message: string }>;
  onSendGift: (friendUid: string) => void;
  onOpenTrade: (friend?: FriendRecord) => void;
  onToggleSound: () => void;
  onToggleExplorer: () => void;
  onToggleLanguage: () => void;
  onClose: () => void;
  lang: AppLanguage;
}

const TEAMS: { id: TeamId; name: string; color: string; border: string }[] = [
  { id: 'valor', name: 'Team Valor', color: 'bg-red-500', border: 'border-red-400' },
  { id: 'mystic', name: 'Team Mystic', color: 'bg-blue-500', border: 'border-blue-400' },
  { id: 'instinct', name: 'Team Instinct', color: 'bg-amber-400', border: 'border-amber-300' },
];

export const TrainerProfileModal: React.FC<TrainerProfileModalProps> = ({
  profile,
  friends,
  isSignedIn,
  authLoading = false,
  authError = null,
  cloudSyncing,
  soundEnabled,
  explorerMode,
  initialTab = 'profile',
  onSignInGoogle,
  onSignOut,
  onUpdateProfileMeta,
  onClaimQuest,
  onStartShinyMewEncounter,
  onStartShinyCelebiEncounter,
  onStartHundoMimikyuEncounter,
  onStartShinyRayquazaEncounter,
  onStartShinyGiratinaEncounter,
  onStartShinyReshiramEncounter,
  onAddFriendByCode,
  onSendGift,
  onOpenTrade,
  onToggleSound,
  onToggleExplorer,
  onToggleLanguage,
  onClose,
  lang,
}) => {
  const [tab, setTab] = useState<'profile' | 'quests' | 'friends' | 'settings'>(initialTab);
  const [nameInput, setNameInput] = useState(profile.trainerName);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendFeedback, setFriendFeedback] = useState('');
  const [copied, setCopied] = useState(false);

  const nextXp = getXpForNextLevel(profile.level);
  const xpPct = Math.min(100, (profile.xp / Math.max(1, nextXp)) * 100);

  const metricVal = (m: string) => {
    switch (m) {
      case 'caught': return profile.totalCaught;
      case 'unique': return profile.caughtSpeciesIds.length;
      case 'battles': return profile.totalBattlesWon;
      case 'raids': return profile.totalRaidsWon;
      case 'distance': return Number(profile.distanceWalkedKm.toFixed(1));
      case 'stops': return profile.totalStopsSpun;
      default: return 0;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-white">{profile.trainerName}</h2>
          <div className="text-xs font-mono-num text-emerald-300">
            LVL {profile.level} · {profile.xp.toLocaleString()} / {nextXp.toLocaleString()} XP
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

      {/* Navigation Tabs */}
      <div className="px-3 py-2 bg-slate-900/70 border-b border-white/10 grid grid-cols-4 gap-1.5">
        {(
          [
            { id: 'profile', labelHe: 'מאמן', labelEn: 'Profile' },
            { id: 'quests', labelHe: 'משימות', labelEn: 'Quests' },
            { id: 'friends', labelHe: 'חברים', labelEn: 'Friends' },
            { id: 'settings', labelHe: 'הגדרות', labelEn: 'Settings' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 rounded-xl text-xs font-bold ${
              tab === t.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {lang === 'he' ? t.labelHe : t.labelEn}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-safe max-w-2xl mx-auto w-full space-y-4">
        {tab === 'profile' && (
          <>
            {/* Cloud Account Card */}
            <div className="p-4 rounded-3xl bg-slate-900 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Cloud className={`w-5 h-5 ${isSignedIn ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>
                    {isSignedIn
                      ? lang === 'he'
                        ? cloudSyncing ? 'שומר בענן...' : 'מסונכרן לענן (Firebase)'
                        : cloudSyncing ? 'Syncing to Cloud...' : 'Cloud Save Active'
                      : lang === 'he' ? 'מצב אורח מקומי' : 'Local Guest Mode'}
                  </span>
                </div>
                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="h-9 px-3 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{lang === 'he' ? 'התנתק' : 'Sign Out'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onSignInGoogle}
                    className="h-9 px-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>
                      {authLoading
                        ? lang === 'he' ? 'מתחבר...' : 'Signing in...'
                        : lang === 'he' ? 'התחבר עם Google' : 'Sign In with Google'}
                    </span>
                  </button>
                )}
              </div>

              {!isSignedIn && authError && (
                <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/45 text-xs text-rose-100 leading-relaxed">
                  {authError}
                </div>
              )}

              {/* XP Progress */}
              <div className="space-y-1">
                <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${xpPct}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono-num">
                  <span>LVL {profile.level}</span>
                  <span>{Math.round(xpPct)}%</span>
                </div>
              </div>

              {/* Edit Trainer Name + Team */}
              <div className="pt-2 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-xl bg-slate-950 border border-white/10 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateProfileMeta(nameInput.trim() || profile.trainerName, profile.team)}
                    className="h-10 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                  >
                    {lang === 'he' ? 'שמור שם' : 'Save'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {TEAMS.map((tm) => (
                    <button
                      key={tm.id}
                      type="button"
                      onClick={() => onUpdateProfileMeta(nameInput.trim() || profile.trainerName, tm.id)}
                      className={`h-10 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                        profile.team === tm.id
                          ? `${tm.border} bg-slate-800 text-white`
                          : 'border-white/10 bg-slate-950 text-slate-400'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${tm.color}`} />
                      <span>{tm.name.replace('Team ', '')}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Key Stats Grid */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              {[
                { label: lang === 'he' ? 'פוקידע 737' : 'Pokédex', val: `${profile.caughtSpeciesIds.length}/737` },
                { label: lang === 'he' ? 'נתפסו' : 'Caught', val: profile.totalCaught },
                { label: lang === 'he' ? 'ק״מ הליכה' : 'Walked km', val: profile.distanceWalkedKm.toFixed(2) },
                { label: lang === 'he' ? 'ניצחונות קרב' : 'Battles', val: profile.totalBattlesWon },
                { label: lang === 'he' ? 'ניצחונות Raid' : 'Raids', val: profile.totalRaidsWon },
                { label: lang === 'he' ? 'PokéStops' : 'Stops', val: profile.totalStopsSpun },
              ].map((s) => (
                <div key={s.label} className="p-3 rounded-2xl bg-slate-900 border border-white/10">
                  <div className="font-mono-num text-lg font-bold text-white">{s.val}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Achievements / Medals */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Award className="w-4 h-4 text-amber-400" />
                <span>{lang === 'he' ? 'הישגים ומדליות' : 'Achievements & Medals'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ACHIEVEMENTS.map((ach) => {
                  const val = metricVal(ach.metric);
                  const tier =
                    val >= ach.gold ? 'Gold' : val >= ach.silver ? 'Silver' : val >= ach.bronze ? 'Bronze' : 'Locked';
                  const nextGoal = val < ach.bronze ? ach.bronze : val < ach.silver ? ach.silver : ach.gold;
                  return (
                    <div
                      key={ach.id}
                      className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-bold text-white">
                          {lang === 'he' ? ach.titleHe : ach.titleEn}
                        </div>
                        <div className="text-xs text-slate-400">
                          {lang === 'he' ? ach.descriptionHe : ach.descriptionEn}
                        </div>
                      </div>
                      <div className="text-right shrink-0" dir="ltr">
                        <div
                          className={`text-xs font-bold ${
                            tier === 'Gold'
                              ? 'text-amber-300'
                              : tier === 'Silver'
                                ? 'text-slate-200'
                                : tier === 'Bronze'
                                  ? 'text-orange-400'
                                  : 'text-slate-500'
                          }`}
                        >
                          {tier}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          {val}/{nextGoal}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === 'quests' && (() => {
          const shinyGiratinaTasks = profile.dailyQuests.filter((q) =>
            (SHINY_GIRATINA_TASK_IDS as readonly string[]).includes(q.id),
          );
          const shinyGiratinaFinale = profile.dailyQuests.find((q) => q.id === SHINY_GIRATINA_FINALE_ID);
          const completedGiratinaCount = shinyGiratinaTasks.filter((q) => q.progress >= q.target).length;
          const giratinaEncounterReady =
            completedGiratinaCount >= shinyGiratinaTasks.length && shinyGiratinaTasks.length > 0;

          const shinyReshiramTasks = profile.dailyQuests.filter((q) =>
            (SHINY_RESHIRAM_TASK_IDS as readonly string[]).includes(q.id),
          );
          const shinyReshiramFinale = profile.dailyQuests.find((q) => q.id === SHINY_RESHIRAM_FINALE_ID);
          const completedReshiramCount = shinyReshiramTasks.filter((q) => q.progress >= q.target).length;
          const reshiramEncounterReady =
            completedReshiramCount >= shinyReshiramTasks.length && shinyReshiramTasks.length > 0;

          const shinyRayquazaTasks = profile.dailyQuests.filter((q) =>
            (SHINY_RAYQUAZA_TASK_IDS as readonly string[]).includes(q.id),
          );
          const shinyRayquazaFinale = profile.dailyQuests.find((q) => q.id === SHINY_RAYQUAZA_FINALE_ID);
          const completedRayquazaCount = shinyRayquazaTasks.filter((q) => q.progress >= q.target).length;
          const rayquazaEncounterReady =
            completedRayquazaCount >= shinyRayquazaTasks.length && shinyRayquazaTasks.length > 0;

          const hundoMimikyuTasks = profile.dailyQuests.filter((q) =>
            (HUNDO_MIMIKYU_TASK_IDS as readonly string[]).includes(q.id),
          );
          const hundoMimikyuFinale = profile.dailyQuests.find((q) => q.id === HUNDO_MIMIKYU_FINALE_ID);
          const completedMimikyuCount = hundoMimikyuTasks.filter((q) => q.progress >= q.target).length;
          const mimikyuEncounterReady =
            completedMimikyuCount >= hundoMimikyuTasks.length && hundoMimikyuTasks.length > 0;

          const shinyCelebiTasks = profile.dailyQuests.filter((q) =>
            (SHINY_CELEBI_TASK_IDS as readonly string[]).includes(q.id),
          );
          const shinyCelebiFinale = profile.dailyQuests.find((q) => q.id === SHINY_CELEBI_FINALE_ID);
          const completedCelebiCount = shinyCelebiTasks.filter((q) => q.progress >= q.target).length;
          const celebiEncounterReady =
            completedCelebiCount >= shinyCelebiTasks.length && shinyCelebiTasks.length > 0;

          const shinyMewTasks = profile.dailyQuests.filter((q) =>
            (SHINY_MEW_TASK_IDS as readonly string[]).includes(q.id),
          );
          const shinyMewFinale = profile.dailyQuests.find((q) => q.id === SHINY_MEW_FINALE_ID);
          const dailyOnlyQuests = profile.dailyQuests.filter(
            (q) =>
              !(SHINY_GIRATINA_TASK_IDS as readonly string[]).includes(q.id) &&
              q.id !== SHINY_GIRATINA_FINALE_ID &&
              !(SHINY_RESHIRAM_TASK_IDS as readonly string[]).includes(q.id) &&
              q.id !== SHINY_RESHIRAM_FINALE_ID &&
              !(SHINY_RAYQUAZA_TASK_IDS as readonly string[]).includes(q.id) &&
              q.id !== SHINY_RAYQUAZA_FINALE_ID &&
              !(HUNDO_MIMIKYU_TASK_IDS as readonly string[]).includes(q.id) &&
              q.id !== HUNDO_MIMIKYU_FINALE_ID &&
              !(SHINY_MEW_TASK_IDS as readonly string[]).includes(q.id) &&
              q.id !== SHINY_MEW_FINALE_ID &&
              !(SHINY_CELEBI_TASK_IDS as readonly string[]).includes(q.id) &&
              q.id !== SHINY_CELEBI_FINALE_ID,
          );
          const completedMewCount = shinyMewTasks.filter((q) => q.progress >= q.target).length;
          const mewEncounterReady = completedMewCount >= shinyMewTasks.length && shinyMewTasks.length > 0;

          return (
            <div className="space-y-4">
              {/* Legendary Special Research Card #1: Shiny Giratina (#487 — Sinnoh Gen 4!) */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950/90 to-sky-950/60 border-2 border-indigo-400/75 shadow-[0_0_30px_rgba(99,102,241,0.3)] space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-18 h-18 rounded-2xl bg-gradient-to-br from-slate-200/20 via-blue-600/30 to-amber-400/25 border border-indigo-300/75 flex items-center justify-center shrink-0 shadow-lg">
                    <PokemonPortrait speciesId={487} size={62} isShiny={true} />
                    <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-400/20 border border-indigo-300/50 text-[10px] font-extrabold text-indigo-200 uppercase">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{lang === 'he' ? 'משימה אגדית · סינו (דור 4)' : 'Sinnoh Legendary Quest (Gen 4)'}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white mt-1">
                      {lang === 'he' ? 'שליט עולם העיוותים: Giratina שייני ✨ (#487)' : 'Distortion World: Shiny Giratina ✨ (#487)'}
                    </h3>
                    <p className="text-[11px] text-indigo-100/85 leading-snug mt-0.5">
                      {lang === 'he'
                        ? 'השלם את 3 משימות דור 4 (סינו) כדי לפתוח מפגש תלת-ממדי מובטח עם Giratina שייני פלטינה-כחול-זהב עם Shadow Force!'
                        : 'Complete all 3 Gen 4 Sinnoh tasks to unlock a guaranteed 3D encounter with platinum-cobalt Shiny Giratina knowing Shadow Force!'}
                    </p>
                  </div>
                </div>

                {/* Overall Giratina Research Progress */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-indigo-200">
                      {lang === 'he' ? 'התקדמות משימת Giratina שייני' : 'Shiny Giratina Quest Progress'}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      {completedGiratinaCount} / {shinyGiratinaTasks.length || 3}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900/90 border border-indigo-400/40 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-400 via-sky-300 to-amber-300 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (completedGiratinaCount / Math.max(1, shinyGiratinaTasks.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Individual Shiny Giratina Research Tasks */}
                <div className="space-y-2">
                  {shinyGiratinaTasks.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          done
                            ? 'bg-indigo-950/70 border-sky-400/55'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">
                            {lang === 'he' ? q.titleHe : q.titleEn}
                          </div>
                          <div className="text-xs font-mono-num text-sky-300 font-bold shrink-0">
                            {Math.min(q.progress, q.target)} / {q.target}
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-400 to-amber-300"
                            style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-num text-slate-300" dir="ltr">
                            +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                          </span>
                          {q.claimed ? (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'he' ? 'הושלם' : 'Claimed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!done}
                              onClick={() => onClaimQuest(q.id)}
                              className="h-7 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-[11px]"
                            >
                              {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grand Finale Encounter CTA: Shiny Giratina (#487) */}
                <div className="pt-1">
                  {shinyGiratinaFinale?.claimed ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {lang === 'he'
                          ? '✨ Giratina שייני (#487) נתפס ונוסף לאוסף שלך!'
                          : '✨ Shiny Giratina (#487) Caught & Added to Your Collection!'}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!giratinaEncounterReady}
                      onClick={onStartShinyGiratinaEncounter}
                      className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                        giratinaEncounterReady
                          ? 'bg-gradient-to-r from-indigo-300 via-sky-300 to-amber-300 text-slate-950 shadow-[0_0_24px_rgba(99,102,241,0.75)]'
                          : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {giratinaEncounterReady
                          ? lang === 'he'
                            ? 'פגוש ותפוס את Giratina שייני (#487)!'
                            : 'Encounter Shiny Giratina (#487)!'
                          : lang === 'he'
                            ? `השלם את כל 3 המשימות לפתיחת Giratina שייני (${completedGiratinaCount}/3)`
                            : `Complete All 3 Tasks to Unlock Shiny Giratina (${completedGiratinaCount}/3)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Legendary Special Research Card #2: Shiny Reshiram (#643 — Unova Gen 5!) */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-950/90 via-rose-950/85 to-slate-950 border-2 border-amber-300/75 shadow-[0_0_30px_rgba(245,158,11,0.3)] space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-18 h-18 rounded-2xl bg-gradient-to-br from-amber-200/25 via-orange-500/25 to-rose-500/25 border border-amber-300/75 flex items-center justify-center shrink-0 shadow-lg">
                    <PokemonPortrait speciesId={643} size={62} isShiny={true} />
                    <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-400/20 border border-amber-300/50 text-[10px] font-extrabold text-amber-200 uppercase">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{lang === 'he' ? 'משימה אגדית · יונובה (דור 5)' : 'Unova Legendary Quest (Gen 5)'}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white mt-1">
                      {lang === 'he' ? 'להבת האמת: Reshiram שייני ✨ (#643)' : 'Blaze of Truth: Shiny Reshiram ✨ (#643)'}
                    </h3>
                    <p className="text-[11px] text-amber-100/85 leading-snug mt-0.5">
                      {lang === 'he'
                        ? 'השלם את 3 משימות דור 5 (יונובה) כדי לפתוח מפגש תלת-ממדי מובטח עם Reshiram שייני עם טבעות זהב ולהבת ארגמן!'
                        : 'Complete all 3 Gen 5 Unova tasks to unlock a guaranteed 3D encounter with gold-ringed Shiny Reshiram knowing Fusion Flare!'}
                    </p>
                  </div>
                </div>

                {/* Overall Reshiram Research Progress */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-amber-200">
                      {lang === 'he' ? 'התקדמות משימת Reshiram שייני' : 'Shiny Reshiram Quest Progress'}
                    </span>
                    <span className="font-mono-num text-rose-300">
                      {completedReshiramCount} / {shinyReshiramTasks.length || 3}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900/90 border border-amber-300/40 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (completedReshiramCount / Math.max(1, shinyReshiramTasks.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Individual Shiny Reshiram Research Tasks */}
                <div className="space-y-2">
                  {shinyReshiramTasks.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          done
                            ? 'bg-amber-950/65 border-amber-300/55'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">
                            {lang === 'he' ? q.titleHe : q.titleEn}
                          </div>
                          <div className="text-xs font-mono-num text-amber-300 font-bold shrink-0">
                            {Math.min(q.progress, q.target)} / {q.target}
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-300 to-rose-400"
                            style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-num text-slate-300" dir="ltr">
                            +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                          </span>
                          {q.claimed ? (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'he' ? 'הושלם' : 'Claimed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!done}
                              onClick={() => onClaimQuest(q.id)}
                              className="h-7 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-[11px]"
                            >
                              {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grand Finale Encounter CTA: Shiny Reshiram (#643) */}
                <div className="pt-1">
                  {shinyReshiramFinale?.claimed ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {lang === 'he'
                          ? '✨ Reshiram שייני (#643) נתפס ונוסף לאוסף שלך!'
                          : '✨ Shiny Reshiram (#643) Caught & Added to Your Collection!'}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!reshiramEncounterReady}
                      onClick={onStartShinyReshiramEncounter}
                      className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                        reshiramEncounterReady
                          ? 'bg-gradient-to-r from-amber-200 via-orange-400 to-rose-400 text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.75)]'
                          : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {reshiramEncounterReady
                          ? lang === 'he'
                            ? 'פגוש ותפוס את Reshiram שייני (#643)!'
                            : 'Encounter Shiny Reshiram (#643)!'
                          : lang === 'he'
                            ? `השלם את כל 3 המשימות לפתיחת Reshiram שייני (${completedReshiramCount}/3)`
                            : `Complete All 3 Tasks to Unlock Shiny Reshiram (${completedReshiramCount}/3)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Legendary Special Research Card: Shiny Rayquaza (#384 — Hoenn Gen 3!) */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-slate-950 via-emerald-950/90 to-amber-950/55 border-2 border-amber-400/75 shadow-[0_0_30px_rgba(250,204,21,0.28)] space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-18 h-18 rounded-2xl bg-gradient-to-br from-zinc-900 via-emerald-900/50 to-amber-500/25 border border-amber-400/75 flex items-center justify-center shrink-0 shadow-lg">
                    <PokemonPortrait speciesId={384} size={62} isShiny={true} />
                    <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/50 text-[10px] font-extrabold text-amber-200 uppercase">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{lang === 'he' ? 'מחקר אגדי · הואן (דור 3)' : 'Hoenn Legendary Research (Gen 3)'}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white mt-1">
                      {lang === 'he' ? 'שומר עמוד השמיים: Rayquaza שייני ✨ (#384)' : 'Sky Pillar Legend: Shiny Rayquaza ✨ (#384)'}
                    </h3>
                    <p className="text-[11px] text-emerald-100/85 leading-snug mt-0.5">
                      {lang === 'he'
                        ? 'השלם את 3 משימות הואן של פרופסור בירץ׳ כדי לפתוח מפגש תלת-ממדי מובטח עם Rayquaza שייני שחור-זהב נדיר עם Dragon Ascent!'
                        : 'Complete all 3 Hoenn tasks for Prof. Birch to unlock a guaranteed 3D encounter with obsidian-black & gold Shiny Rayquaza knowing Dragon Ascent!'}
                    </p>
                  </div>
                </div>

                {/* Overall Rayquaza Research Progress */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-emerald-200">
                      {lang === 'he' ? 'התקדמות משימת Rayquaza שייני' : 'Shiny Rayquaza Quest Progress'}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      {completedRayquazaCount} / {shinyRayquazaTasks.length || 3}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900/90 border border-amber-400/40 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-400 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (completedRayquazaCount / Math.max(1, shinyRayquazaTasks.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Individual Shiny Rayquaza Research Tasks */}
                <div className="space-y-2">
                  {shinyRayquazaTasks.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          done
                            ? 'bg-emerald-950/65 border-amber-400/55'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">
                            {lang === 'he' ? q.titleHe : q.titleEn}
                          </div>
                          <div className="text-xs font-mono-num text-amber-300 font-bold shrink-0">
                            {Math.min(q.progress, q.target)} / {q.target}
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-400 to-amber-300"
                            style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-num text-slate-300" dir="ltr">
                            +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                          </span>
                          {q.claimed ? (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'he' ? 'הושלם' : 'Claimed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!done}
                              onClick={() => onClaimQuest(q.id)}
                              className="h-7 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-[11px]"
                            >
                              {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grand Finale Encounter CTA: Shiny Rayquaza (#384) */}
                <div className="pt-1">
                  {shinyRayquazaFinale?.claimed ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {lang === 'he'
                          ? '✨ Rayquaza שייני (#384) נתפס ונוסף לאוסף שלך!'
                          : '✨ Shiny Rayquaza (#384) Caught & Added to Your Collection!'}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!rayquazaEncounterReady}
                      onClick={onStartShinyRayquazaEncounter}
                      className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                        rayquazaEncounterReady
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(250,204,21,0.75)]'
                          : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {rayquazaEncounterReady
                          ? lang === 'he'
                            ? 'פגוש ותפוס את Rayquaza שייני (#384)!'
                            : 'Encounter Shiny Rayquaza (#384)!'
                          : lang === 'he'
                            ? `השלם את כל 3 המשימות לפתיחת Rayquaza שייני (${completedRayquazaCount}/3)`
                            : `Complete All 3 Tasks to Unlock Shiny Rayquaza (${completedRayquazaCount}/3)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Special Research Card: Guaranteed 100% IV Mimikyu (#778 — Standalone Event, No Alola Gen) */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-purple-950 via-amber-950/75 to-slate-900 border-2 border-amber-300/70 shadow-[0_0_28px_rgba(168,85,247,0.34)] space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-18 h-18 rounded-2xl bg-gradient-to-br from-purple-500/30 via-amber-400/20 to-rose-500/25 border border-amber-300/65 flex items-center justify-center shrink-0 shadow-lg">
                    <PokemonPortrait speciesId={778} size={62} isShiny={false} />
                    <span className="absolute -bottom-1.5 px-1.5 py-0.5 rounded-md bg-rose-500 text-white text-[9px] font-black shadow">
                      100% IV
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/25 border border-rose-300/50 text-[10px] font-extrabold text-rose-200 uppercase">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{lang === 'he' ? 'מחקר מיוחד · 100% מושלם (4★)' : 'Special Research · 100% Hundo (4★)'}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white mt-1">
                      {lang === 'he' ? 'תעלומת התחפושת: Mimikyu 100% (#778)' : 'Mystery Disguise: 100% IV Mimikyu (#778)'}
                    </h3>
                    <p className="text-[11px] text-amber-100/85 leading-snug mt-0.5">
                      {lang === 'he'
                        ? 'השלם את 3 המשימות כדי לפתוח מפגש מיוחד ומובטח עם Mimikyu ב-100% IV מושלם (15/15/15 — 4 כוכבים)!'
                        : 'Complete all 3 tasks to unlock a guaranteed 3D encounter with a perfect 100% IV (15/15/15 · 4★) Mimikyu!'}
                    </p>
                  </div>
                </div>

                {/* Overall Mimikyu Research Progress */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-amber-200">
                      {lang === 'he' ? 'התקדמות משימת Mimikyu 100%' : '100% Mimikyu Quest Progress'}
                    </span>
                    <span className="font-mono-num text-rose-300">
                      {completedMimikyuCount} / {hundoMimikyuTasks.length || 3}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900/90 border border-purple-400/40 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-400 via-amber-300 to-rose-400 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (completedMimikyuCount / Math.max(1, hundoMimikyuTasks.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Individual 100% Mimikyu Tasks */}
                <div className="space-y-2">
                  {hundoMimikyuTasks.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          done
                            ? 'bg-purple-900/45 border-amber-300/55'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">
                            {lang === 'he' ? q.titleHe : q.titleEn}
                          </div>
                          <div className="text-xs font-mono-num text-amber-300 font-bold shrink-0">
                            {Math.min(q.progress, q.target)} / {q.target}
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-400 to-amber-300"
                            style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-num text-slate-300" dir="ltr">
                            +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                          </span>
                          {q.claimed ? (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'he' ? 'הושלם' : 'Claimed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!done}
                              onClick={() => onClaimQuest(q.id)}
                              className="h-7 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-[11px]"
                            >
                              {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grand Finale Encounter CTA: Guaranteed 100% IV Mimikyu (#778) */}
                <div className="pt-1">
                  {hundoMimikyuFinale?.claimed ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {lang === 'he'
                          ? '💯 Mimikyu 100% IV (4★ · #778) נתפס ונוסף לאוסף שלך!'
                          : '💯 100% IV Mimikyu (4★ · #778) Caught & Added to Your Collection!'}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!mimikyuEncounterReady}
                      onClick={onStartHundoMimikyuEncounter}
                      className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                        mimikyuEncounterReady
                          ? 'bg-gradient-to-r from-purple-400 via-amber-300 to-rose-400 text-slate-950 shadow-[0_0_24px_rgba(244,63,94,0.65)] animate-pulse'
                          : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {mimikyuEncounterReady
                          ? lang === 'he'
                            ? 'פגוש ותפוס את Mimikyu 100% IV (#778)!'
                            : 'Encounter 100% IV Mimikyu (#778)!'
                          : lang === 'he'
                            ? `השלם את כל 3 המשימות לפתיחת Mimikyu 100% (${completedMimikyuCount}/3)`
                            : `Complete All 3 Tasks to Unlock 100% Mimikyu (${completedMimikyuCount}/3)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Mythical Special Research Card: Shiny Celebi (#251 — Johto Gen 2!) */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-pink-950 via-emerald-950 to-slate-900 border-2 border-pink-400/65 shadow-[0_0_28px_rgba(244,114,182,0.28)] space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-18 h-18 rounded-2xl bg-gradient-to-br from-pink-400/25 via-rose-300/20 to-emerald-300/20 border border-pink-300/65 flex items-center justify-center shrink-0 shadow-lg">
                    <PokemonPortrait speciesId={251} size={62} isShiny={true} />
                    <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-pink-400/20 border border-pink-300/45 text-[10px] font-extrabold text-pink-200 uppercase">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{lang === 'he' ? 'מחקר מיוחד · ג׳וטו (דור 2)' : 'Johto Mythical Research (Gen 2)'}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white mt-1">
                      {lang === 'he' ? 'בעקבות Celebi שייני ✨ (#251)' : 'Distracted by Something Shiny: Celebi ✨'}
                    </h3>
                    <p className="text-[11px] text-pink-100/85 leading-snug mt-0.5">
                      {lang === 'he'
                        ? 'השלם את 3 משימות יער איליקס של פרופסור אלם כדי לפתוח מפגש תלת-ממדי מובטח עם Celebi שייני ורוד נדיר!'
                        : 'Complete all 3 Ilex Forest tasks for Prof. Elm to unlock a guaranteed 3D encounter with cherry-blossom pink Shiny Celebi!'}
                    </p>
                  </div>
                </div>

                {/* Overall Celebi Research Progress */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-pink-200">
                      {lang === 'he' ? 'התקדמות מחקר Celebi' : 'Celebi Research Progress'}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      {completedCelebiCount} / {shinyCelebiTasks.length || 3}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900/90 border border-pink-400/35 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-pink-400 via-rose-300 to-emerald-300 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (completedCelebiCount / Math.max(1, shinyCelebiTasks.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Individual Shiny Celebi Research Tasks */}
                <div className="space-y-2">
                  {shinyCelebiTasks.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          done
                            ? 'bg-pink-900/40 border-pink-300/55'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">
                            {lang === 'he' ? q.titleHe : q.titleEn}
                          </div>
                          <div className="text-xs font-mono-num text-pink-300 font-bold shrink-0">
                            {Math.min(q.progress, q.target)} / {q.target}
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-pink-400 to-emerald-300"
                            style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-num text-slate-300" dir="ltr">
                            +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                          </span>
                          {q.claimed ? (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'he' ? 'הושלם' : 'Claimed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!done}
                              onClick={() => onClaimQuest(q.id)}
                              className="h-7 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-[11px]"
                            >
                              {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grand Finale Encounter CTA: Shiny Celebi (#251) */}
                <div className="pt-1">
                  {shinyCelebiFinale?.claimed ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {lang === 'he'
                          ? '✨ Celebi שייני (#251) נתפס ונוסף לאוסף שלך!'
                          : '✨ Shiny Celebi (#251) Caught & Added to Your Collection!'}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!celebiEncounterReady}
                      onClick={onStartShinyCelebiEncounter}
                      className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                        celebiEncounterReady
                          ? 'bg-gradient-to-r from-pink-400 via-rose-300 to-emerald-300 text-slate-950 shadow-[0_0_24px_rgba(244,114,182,0.7)] animate-pulse'
                          : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {celebiEncounterReady
                          ? lang === 'he'
                            ? 'פגוש ותפוס את Celebi שייני (#251)!'
                            : 'Encounter Shiny Celebi (#251)!'
                          : lang === 'he'
                            ? `השלם את כל 3 המשימות לפתיחת Celebi שייני (${completedCelebiCount}/3)`
                            : `Complete All 3 Tasks to Unlock Shiny Celebi (${completedCelebiCount}/3)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Mythical Special Research Card: Shiny Mew (#151) */}
              <div className="p-4 rounded-3xl bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-900 border-2 border-sky-400/60 shadow-[0_0_28px_rgba(56,189,248,0.22)] space-y-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-18 h-18 rounded-2xl bg-gradient-to-br from-sky-400/25 via-cyan-300/20 to-amber-300/20 border border-sky-300/60 flex items-center justify-center shrink-0 shadow-lg">
                    <PokemonPortrait speciesId={151} size={62} isShiny={true} />
                    <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-400/20 border border-sky-300/40 text-[10px] font-extrabold text-sky-200 uppercase">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{lang === 'he' ? 'מחקר מיוחד · אגדי' : 'Mythical Special Research'}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white mt-1">
                      {lang === 'he' ? 'בעקבות Mew שייני ✨ (#151)' : 'All-in-One #151: Shiny Mew ✨'}
                    </h3>
                    <p className="text-[11px] text-sky-200/85 leading-snug mt-0.5">
                      {lang === 'he'
                        ? 'השלם את 3 משימות המחקר של פרופסור אוק כדי לפתוח מפגש תלת-ממדי מובטח עם Mew שייני כחול נדיר!'
                        : 'Complete all 3 research tasks for Prof. Oak to unlock a guaranteed 3D encounter with rare sky-blue Shiny Mew!'}
                    </p>
                  </div>
                </div>

                {/* Overall Special Research Progress */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-sky-200">
                      {lang === 'he' ? 'התקדמות המחקר' : 'Research Progress'}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      {completedMewCount} / {shinyMewTasks.length || 3}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-900/90 border border-sky-400/30 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (completedMewCount / Math.max(1, shinyMewTasks.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Individual Shiny Mew Research Tasks */}
                <div className="space-y-2">
                  {shinyMewTasks.map((q) => {
                    const done = q.progress >= q.target;
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-2xl border space-y-2 ${
                          done
                            ? 'bg-sky-900/40 border-sky-300/50'
                            : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-white">
                            {lang === 'he' ? q.titleHe : q.titleEn}
                          </div>
                          <div className="text-xs font-mono-num text-sky-300 font-bold shrink-0">
                            {Math.min(q.progress, q.target)} / {q.target}
                          </div>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-sky-400 to-cyan-300"
                            style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono-num text-slate-300" dir="ltr">
                            +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                          </span>
                          {q.claimed ? (
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {lang === 'he' ? 'הושלם' : 'Claimed'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!done}
                              onClick={() => onClaimQuest(q.id)}
                              className="h-7 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-[11px]"
                            >
                              {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grand Finale Encounter CTA: Shiny Mew (#151) */}
                <div className="pt-1">
                  {shinyMewFinale?.claimed ? (
                    <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>
                        {lang === 'he'
                          ? '✨ Mew שייני (#151) נתפס ונוסף לאוסף שלך!'
                          : '✨ Shiny Mew (#151) Caught & Added to Your Collection!'}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!mewEncounterReady}
                      onClick={onStartShinyMewEncounter}
                      className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                        mewEncounterReady
                          ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 text-slate-950 shadow-[0_0_24px_rgba(56,189,248,0.65)] animate-pulse'
                          : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {mewEncounterReady
                          ? lang === 'he'
                            ? 'פגוש ותפוס את Mew שייני (#151)!'
                            : 'Encounter Shiny Mew (#151)!'
                          : lang === 'he'
                            ? `השלם את כל 3 המשימות לפתיחת Mew שייני (${completedMewCount}/3)`
                            : `Complete All 3 Tasks to Unlock Shiny Mew (${completedMewCount}/3)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Standard Daily Quests */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-400 uppercase px-1">
                  {lang === 'he' ? 'משימות יומיות' : 'Daily Field Research'}
                </div>
                {dailyOnlyQuests.map((q) => {
                  const done = q.progress >= q.target;
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-white">
                          {lang === 'he' ? q.titleHe : q.titleEn}
                        </div>
                        <div className="text-xs font-mono-num text-emerald-300 font-bold">
                          {Math.min(q.progress, q.target)} / {q.target}
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400"
                          style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono-num text-slate-400" dir="ltr">
                          +{q.rewardXp} XP · +{q.rewardStardust} Dust · +{q.rewardCoins} Coins
                        </span>
                        {q.claimed ? (
                          <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            {lang === 'he' ? 'נאסף' : 'Claimed'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!done}
                            onClick={() => onClaimQuest(q.id)}
                            className="h-9 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-slate-950 font-bold text-xs"
                          >
                            {lang === 'he' ? 'אסוף פרס' : 'Claim'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {tab === 'friends' && (
          <div className="space-y-4">
            {/* Live Friend Pokémon Trading Card */}
            <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-950/90 to-slate-900 border-2 border-emerald-400/55 shadow-[0_0_24px_rgba(52,211,153,0.18)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <ArrowLeftRight className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{lang === 'he' ? 'החלפת פוקימונים בזמן אמת' : 'Live Friend Pokémon Trading'}</span>
                </div>
                <p className="text-xs text-emerald-100/80 mt-0.5 leading-snug">
                  {lang === 'he'
                    ? 'פתח חדר החלפה עם קוד או הצטרף לחבר, זכה ב-+3 ממתקים וסיכוי לפוקימון Lucky ✨!'
                    : 'Open or join a live trade room by code, earn +3 Candy & roll for Lucky Pokémon ✨!'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenTrade()}
                className="h-10 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs shrink-0 flex items-center gap-1.5 active:scale-95"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{lang === 'he' ? 'טרייד' : 'Trade'}</span>
              </button>
            </div>

            {/* My Friend Code */}
            <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs text-slate-400">
                  {lang === 'he' ? 'קוד החבר שלך' : 'Your Trainer Friend Code'}
                </div>
                <div className="font-mono-num text-lg font-bold text-sky-300 mt-0.5" dir="ltr">
                  {profile.friendCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(profile.friendCode).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className="h-10 px-3 rounded-xl bg-slate-800 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Copy className="w-4 h-4" />
                <span>{copied ? (lang === 'he' ? 'הועתק!' : 'Copied!') : (lang === 'he' ? 'העתק' : 'Copy')}</span>
              </button>
            </div>

            {/* Add Friend */}
            <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-2.5">
              <div className="text-sm font-bold text-white flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>{lang === 'he' ? 'הוסף חבר לפי קוד מאמן' : 'Add Friend by Trainer Code'}</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={friendCodeInput}
                  onChange={(e) => setFriendCodeInput(e.target.value)}
                  placeholder="1234-5678-9012"
                  className="flex-1 h-10 px-3 rounded-xl bg-slate-950 border border-white/10 font-mono-num text-sm text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onAddFriendByCode(friendCodeInput.trim());
                    setFriendFeedback(res.message);
                    if (res.ok) setFriendCodeInput('');
                  }}
                  className="h-10 px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
                >
                  {lang === 'he' ? 'הוסף' : 'Add'}
                </button>
              </div>
              {friendFeedback && <div className="text-xs text-sky-300">{friendFeedback}</div>}
            </div>

            {/* Friends List */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                <span>
                  {lang === 'he' ? `רשימת חברים (${friends.length})` : `Friends (${friends.length})`}
                </span>
              </div>
              {friends.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-900/60 border border-white/10 text-center text-xs text-slate-400">
                  {lang === 'he'
                    ? 'עדיין אין חברים ברשימה. שתף את קוד המאמן שלך או הוסף חבר שהתחבר עם Google.'
                    : 'No friends yet. Share your Friend Code or add a trainer who signed in with Google.'}
                </div>
              ) : (
                friends.map((f) => (
                  <div
                    key={f.friendUid}
                    className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{f.trainerName}</div>
                      <div className="text-xs text-slate-400 font-mono-num" dir="ltr">
                        LVL {f.level} · ♥ {f.friendshipLevel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenTrade(f)}
                        className="h-9 px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-1.5 active:scale-95"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{lang === 'he' ? 'החלף' : 'Trade'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendGift(f.friendUid)}
                        className="h-9 px-3 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-xs font-bold flex items-center gap-1.5 active:scale-95"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>{lang === 'he' ? 'מתנה' : 'Gift'}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Settings className="w-4 h-4 text-sky-400" />
                <span>{lang === 'he' ? 'הגדרות משחק ומובייל' : 'Game & Mobile Settings'}</span>
              </div>

              <button
                type="button"
                onClick={onToggleLanguage}
                className="w-full h-11 px-4 rounded-xl bg-slate-800 text-sm font-semibold text-white flex items-center justify-between"
              >
                <span>{lang === 'he' ? 'שפת ממשק' : 'Interface Language'}</span>
                <span className="text-emerald-300">{lang === 'he' ? 'עברית' : 'English'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="w-full h-11 px-4 rounded-xl bg-slate-800 text-sm font-semibold text-white flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                  <span>{lang === 'he' ? 'אפקטים קוליים וקולות פוקימונים' : 'Sound FX & Cries'}</span>
                </span>
                <span className="text-sky-300">{soundEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleExplorer}
                className="w-full h-11 px-4 rounded-xl bg-slate-800 text-sm font-semibold text-white flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-amber-400" />
                  <span>{lang === 'he' ? 'בקר הליכה על המסך (לבית/מחשב)' : 'On-Screen Walk Pad (Indoor/Desktop)'}</span>
                </span>
                <span className="text-amber-300">{explorerMode ? 'ON' : 'GPS'}</span>
              </button>

              <PWAInstallButton lang={lang} />
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/70 border border-white/10 text-xs text-slate-400 leading-relaxed space-y-2">
              <p>
                {lang === 'he'
                  ? 'פרטיות מיקום (GPS): מיקום ה-GPS שלך משמש אך ורק להצגת דמות השחקן והפוקימונים בסביבתך על המפה ואינו נחשף למשתמשים אחרים.'
                  : 'GPS Location Privacy: Your live GPS coordinates are used strictly to position your trainer and local map spawns and are never shared with other users.'}
              </p>
              <p>
                {lang === 'he'
                  ? 'הערת זכויות יוצרים: כל 251 שמות הפוקימונים מדור 1 ודור 2 (קאנטו וג׳וטו), המתקפות וההתפתחויות מוצגים באמצעות מודלים תלת-ממדיים פרוצדורליים מקוריים (Three.js) שנוצרו בקוד; נכסים רשמיים בעלי רישיון של Nintendo / The Pokémon Company אינם מוטמעים.'
                  : 'Asset Notice: All 251 Gen 1 & Gen 2 Pokémon (Kanto & Johto) are rendered via original procedural Three.js 3D models & SVG portraits; official copyrighted Nintendo / The Pokémon Company media assets are not bundled.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
