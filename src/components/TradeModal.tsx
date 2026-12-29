import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Heart,
  Lock,
  Search,
  Sparkles,
  Star,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { getSpecies } from '../data/pokemon151';
import { calculateCp } from '../utils/gameMath';
import { haptics } from '../utils/haptics';
import { soundFx } from '../utils/soundFx';
import { PokemonPortrait } from './PokemonPortrait';
import type { TradeJoinPayload } from '../hooks/useMultiplayer';
import type {
  AppLanguage,
  FriendRecord,
  LiveTradeRoomState,
  OwnedPokemon,
  TeamId,
  TradeOfferPokemon,
  TrainerProfile,
} from '../types/game';

interface TradeModalProps {
  profile: TrainerProfile;
  pokemonList: OwnedPokemon[];
  friends: FriendRecord[];
  tradeRoom: LiveTradeRoomState | null;
  tradeError: string | null;
  wsConnected: boolean;
  initialFriend?: FriendRecord | null;
  onCreateRoom: (participant: TradeJoinPayload, roomCode?: string) => void;
  onJoinRoom: (participant: TradeJoinPayload, roomCode: string) => void;
  onSetOffer: (roomCode: string, uid: string, offer: TradeOfferPokemon | null, stardust: number) => void;
  onToggleConfirm: (roomCode: string, uid: string, confirmed: boolean) => void;
  onResetRoom: (roomCode: string, uid: string, stardust: number) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
  lang: AppLanguage;
}

const TEAM_DOT: Record<TeamId, string> = {
  valor: 'bg-red-500',
  mystic: 'bg-blue-500',
  instinct: 'bg-amber-400',
  neutral: 'bg-slate-400',
};

const FRIENDSHIP_TIER_LABELS: Record<number, { he: string; en: string; luckyPct: number; ivFloor: number }> = {
  1: { he: 'חבר טוב', en: 'Good Friend', luckyPct: 5, ivFloor: 1 },
  2: { he: 'חבר נהדר', en: 'Great Friend', luckyPct: 10, ivFloor: 2 },
  3: { he: 'חבר אולטרה', en: 'Ultra Friend', luckyPct: 15, ivFloor: 3 },
  4: { he: 'חבר הכי טוב', en: 'Best Friend', luckyPct: 20, ivFloor: 5 },
};

function toTradeOffer(p: OwnedPokemon): TradeOfferPokemon {
  return {
    id: p.id,
    speciesId: p.speciesId,
    nickname: p.nickname,
    cp: p.cp,
    hp: p.hp,
    maxHp: p.maxHp,
    level: p.level,
    ivAtk: p.ivAtk,
    ivDef: p.ivDef,
    ivSta: p.ivSta,
    fastMoveId: p.fastMoveId,
    chargedMoveId: p.chargedMoveId,
    isShiny: p.isShiny,
    caughtBiome: p.caughtBiome,
    caughtAt: p.caughtAt,
  };
}

function getIvPercent(atk: number, def: number, sta: number): number {
  return Math.round(((atk + def + sta) / 45) * 100);
}

function getIvStars(atk: number, def: number, sta: number): number {
  const total = atk + def + sta;
  if (total === 45) return 4;
  if (total >= 37) return 3;
  if (total >= 30) return 2;
  if (total >= 23) return 1;
  return 0;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  profile,
  pokemonList,
  friends,
  tradeRoom,
  tradeError,
  wsConnected,
  initialFriend = null,
  onCreateRoom,
  onJoinRoom,
  onSetOffer,
  onToggleConfirm,
  onResetRoom,
  onLeaveRoom,
  onClose,
  lang,
}) => {
  const [selectedFriend, setSelectedFriend] = useState<FriendRecord | null>(initialFriend);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'cp' | 'recent' | 'shiny'>('cp');
  const [copiedCode, setCopiedCode] = useState(false);

  const activeFriendship = Math.max(1, Math.min(4, selectedFriend?.friendshipLevel ?? 1));
  const friendshipMeta = FRIENDSHIP_TIER_LABELS[activeFriendship] ?? FRIENDSHIP_TIER_LABELS[1];

  const buildJoinPayload = (friendshipOverride?: number): TradeJoinPayload => ({
    uid: profile.uid,
    trainerName: profile.trainerName,
    team: profile.team,
    stardust: profile.stardust,
    friendshipLevel: Math.max(1, Math.min(4, friendshipOverride ?? activeFriendship)),
  });

  const me = useMemo(
    () => tradeRoom?.participants.find((p) => p.uid === profile.uid) ?? null,
    [tradeRoom, profile.uid],
  );
  const partner = useMemo(
    () => tradeRoom?.participants.find((p) => p.uid !== profile.uid) ?? null,
    [tradeRoom, profile.uid],
  );

  const filteredPokemon = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = pokemonList.filter((p) => {
      if (!q) return true;
      const sp = getSpecies(p.speciesId);
      return (
        sp.name.toLowerCase().includes(q) ||
        (p.nickname ?? '').toLowerCase().includes(q) ||
        String(p.speciesId) === q
      );
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'shiny') {
        if (a.isShiny !== b.isShiny) return a.isShiny ? -1 : 1;
        return b.cp - a.cp;
      }
      if (sortMode === 'recent') return b.caughtAt - a.caughtAt;
      return b.cp - a.cp;
    });
  }, [pokemonList, searchQuery, sortMode]);

  const handleCloseAll = () => {
    if (tradeRoom) {
      onLeaveRoom();
    }
    onClose();
  };

  const handleCopyRoomCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    haptics.tap();
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const canAfford = tradeRoom ? profile.stardust >= tradeRoom.stardustCost : true;
  const bothOffered = Boolean(me?.offer && partner?.offer);
  const canConfirm = Boolean(
    tradeRoom &&
      tradeRoom.status === 'negotiating' &&
      bothOffered &&
      canAfford &&
      pokemonList.length > 1,
  );

  const receivedRaw = tradeRoom?.result?.receivedByUid[profile.uid] ?? null;
  const receivedSpecies = receivedRaw ? getSpecies(receivedRaw.speciesId) : null;
  const receivedCp =
    receivedRaw && receivedSpecies
      ? calculateCp(
          receivedSpecies,
          receivedRaw.level,
          receivedRaw.ivAtk,
          receivedRaw.ivDef,
          receivedRaw.ivSta,
        )
      : receivedRaw?.cp ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Header */}
      <div className="pt-safe px-4 py-3 bg-slate-900 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {lang === 'he' ? 'החלפת פוקימונים עם חברים' : 'Live Friend Pokémon Trade'}
            </h2>
            <div className="flex items-center gap-2 text-[11px] font-mono-num">
              <span className="text-amber-300 font-bold">
                ✦ {profile.stardust.toLocaleString()} {lang === 'he' ? 'אבק כוכבים' : 'Stardust'}
              </span>
              <span className="text-slate-500">·</span>
              <span className={`flex items-center gap-1 ${wsConnected ? 'text-emerald-400' : 'text-rose-400'}`}>
                {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {wsConnected
                  ? lang === 'he'
                    ? 'מחובר בזמן אמת'
                    : 'Live Online'
                  : lang === 'he'
                    ? 'מתחבר...'
                    : 'Reconnecting...'}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCloseAll}
          className="w-10 h-10 rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center shrink-0 active:scale-95"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 pb-safe max-w-2xl mx-auto w-full space-y-4">
        {tradeError && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-xs font-bold text-center">
            {tradeError}
          </div>
        )}

        {/* STAGE 1: NO ACTIVE TRADE ROOM (Create or Join) */}
        {!tradeRoom && (
          <>
            {/* Selected Friend Bonus Banner */}
            {selectedFriend && (
              <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950/90 via-teal-950/80 to-slate-900 border border-emerald-400/45 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 fill-emerald-400 text-emerald-400" />
                    <span>
                      {lang === 'he'
                        ? `החלפה עם ${selectedFriend.trainerName}`
                        : `Trading with ${selectedFriend.trainerName}`}
                    </span>
                  </div>
                  <div className="text-xs text-slate-200 mt-1">
                    {lang === 'he'
                      ? `רמת חברות ♥${activeFriendship} (${friendshipMeta.he}) · סיכוי Lucky ${friendshipMeta.luckyPct}% · רצפת IV ${friendshipMeta.ivFloor}`
                      : `Friendship ♥${activeFriendship} (${friendshipMeta.en}) · ${friendshipMeta.luckyPct}% Lucky · IV Floor ${friendshipMeta.ivFloor}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFriend(null)}
                  className="text-xs text-slate-400 hover:text-white px-2 py-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Create Live Trade Room */}
            <div className="p-4 rounded-3xl bg-slate-900 border border-emerald-400/30 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    {lang === 'he' ? 'פתח חדר החלפה חדש' : 'Open a New Trade Room'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    {lang === 'he'
                      ? 'קבל קוד חדר בן 6 תווים ושלח אותו לחבר שלך כדי להחליף פוקימונים בזמן אמת.'
                      : 'Generate a 6-character live room code and share it with a friend to swap Pokémon in real time.'}
                  </p>
                </div>
                <Sparkles className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950 border border-white/10">
                  <div className="font-mono-num font-bold text-amber-300">✦ 100+</div>
                  <div className="text-slate-400">{lang === 'he' ? 'אבק כוכבים' : 'Stardust'}</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-950 border border-white/10">
                  <div className="font-mono-num font-bold text-emerald-300">+3</div>
                  <div className="text-slate-400">{lang === 'he' ? 'ממתקי בונוס' : 'Bonus Candy'}</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-950 border border-white/10">
                  <div className="font-mono-num font-bold text-yellow-300">{friendshipMeta.luckyPct}%</div>
                  <div className="text-slate-400">{lang === 'he' ? 'סיכוי Lucky' : 'Lucky Odds'}</div>
                </div>
              </div>

              <button
                type="button"
                disabled={!wsConnected}
                onClick={() => {
                  haptics.tap();
                  onCreateRoom(buildJoinPayload());
                }}
                className="w-full h-12 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 disabled:opacity-40 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform shadow-lg"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>{lang === 'he' ? 'צור חדר החלפה וקבל קוד' : 'Create Trade Room & Get Code'}</span>
              </button>
            </div>

            {/* Join Friend's Trade Room */}
            <div className="p-4 rounded-3xl bg-slate-900 border border-white/10 space-y-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {lang === 'he' ? 'הצטרף לחדר של חבר' : "Join a Friend's Trade Room"}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {lang === 'he'
                    ? 'הזן את הקוד בן 6 התווים שהחבר שלך פתח.'
                    : 'Enter the 6-character code your friend created.'}
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  maxLength={8}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="A7K9P2"
                  className="flex-1 h-12 px-4 rounded-2xl bg-slate-950 border border-white/15 font-mono-num text-base font-bold tracking-widest text-white uppercase placeholder:text-slate-600"
                />
                <button
                  type="button"
                  disabled={!wsConnected || joinCodeInput.trim().length < 4}
                  onClick={() => {
                    haptics.tap();
                    onJoinRoom(buildJoinPayload(), joinCodeInput.trim());
                  }}
                  className="h-12 px-5 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-35 text-slate-950 font-extrabold text-sm active:scale-95"
                >
                  {lang === 'he' ? 'הצטרף' : 'Join'}
                </button>
              </div>
            </div>

            {/* Quick-Pick from Friends List */}
            {friends.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5 px-1">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>
                    {lang === 'he'
                      ? 'החלף עם חבר מהרשימה (בונוס חברות!)'
                      : 'Trade with a Friend (Friendship Bonus!)'}
                  </span>
                </div>
                <div className="space-y-2">
                  {friends.map((f) => {
                    const tier = FRIENDSHIP_TIER_LABELS[Math.max(1, Math.min(4, f.friendshipLevel))] ?? FRIENDSHIP_TIER_LABELS[1];
                    return (
                      <div
                        key={f.friendUid}
                        className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${TEAM_DOT[f.team]}`} />
                            <span className="truncate">{f.trainerName}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num mt-0.5" dir="ltr">
                            LVL {f.level} · ♥{f.friendshipLevel} · Lucky {tier.luckyPct}% · IV {tier.ivFloor}+
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!wsConnected}
                          onClick={() => {
                            haptics.tap();
                            setSelectedFriend(f);
                            onCreateRoom(buildJoinPayload(f.friendshipLevel));
                          }}
                          className="h-9 px-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 text-xs font-bold flex items-center gap-1.5 shrink-0 active:scale-95"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span>{lang === 'he' ? 'פתח החלפה' : 'Start Trade'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Authentic Trade Rules Info */}
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-white/10 text-[11px] text-slate-400 space-y-1 leading-relaxed">
              <div className="font-bold text-slate-200">
                {lang === 'he' ? 'איך עובדות החלפות (כמו בפוקימון GO):' : 'Pokémon GO Trade Rules:'}
              </div>
              <p>
                {lang === 'he'
                  ? '• ערכי ה-IV וה-CP מוגרלים מחדש בעת ההחלפה לפי רמת החברות. יש סיכוי להחלפת Lucky ✨ (IV מובטח 12–15!).'
                  : '• IVs and CP reroll upon trading with a floor based on Friendship Level, with a chance to trigger a Lucky Trade ✨ (guaranteed 12–15 IVs!).'}
              </p>
              <p>
                {lang === 'he'
                  ? '• פוקימונים אגדיים ושייני נחשבים Special Trade ועולים יותר אבק כוכבים (עם הנחה לפי רמת חברות).'
                  : '• Shiny, Legendary & Mythical Pokémon count as a Special Trade with a higher Stardust cost (discounted by Friendship Level).'}
              </p>
              <p>
                {lang === 'he'
                  ? '• פוקימונים מועדפים (★) והחבר ההולך (Buddy) נעולים להגנה ולא ניתן להחליף אותם.'
                  : '• Favorited (★) and Buddy Pokémon are protected from trading.'}
              </p>
            </div>
          </>
        )}

        {/* STAGE 2: ACTIVE LIVE ROOM (Waiting or Negotiating) */}
        {tradeRoom && tradeRoom.status !== 'completed' && (
          <>
            {/* Room Code & Copy Bar */}
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-emerald-400/35 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase text-emerald-300">
                  {lang === 'he' ? 'קוד חדר החלפה — שתף עם חבר' : 'Live Trade Room Code — Share with Friend'}
                </div>
                <div className="font-mono-num text-2xl font-black tracking-widest text-white mt-0.5" dir="ltr">
                  {tradeRoom.roomCode}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyRoomCode(tradeRoom.roomCode)}
                  className="h-10 px-3.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 active:scale-95"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>
                    {copiedCode
                      ? lang === 'he'
                        ? 'הועתק!'
                        : 'Copied!'
                      : lang === 'he'
                        ? 'העתק קוד'
                        : 'Copy'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onLeaveRoom();
                  }}
                  className="h-10 px-3 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold active:scale-95"
                >
                  {lang === 'he' ? 'צא' : 'Leave'}
                </button>
              </div>
            </div>

            {/* Split Dual Offer Comparison Card */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
              {/* MY OFFER */}
              <div
                className={`p-3 rounded-2xl border flex flex-col items-center justify-between text-center min-h-[178px] ${
                  me?.confirmed
                    ? 'bg-emerald-950/50 border-emerald-400/70'
                    : 'bg-slate-900 border-white/10'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-bold text-white truncate flex items-center gap-1">
                    <span className={`w-2 h-2 rounded-full ${TEAM_DOT[profile.team]}`} />
                    {lang === 'he' ? 'אתה' : 'You'}
                  </span>
                  {me?.confirmed && (
                    <span className="text-[10px] font-extrabold text-emerald-300 flex items-center gap-0.5 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      {lang === 'he' ? 'מוכן' : 'Ready'}
                    </span>
                  )}
                </div>

                {me?.offer ? (() => {
                  const sp = getSpecies(me.offer.speciesId);
                  return (
                    <div className="flex flex-col items-center my-1">
                      <div className="relative">
                        <PokemonPortrait speciesId={me.offer.speciesId} size={74} isShiny={me.offer.isShiny} />
                        {me.offer.isShiny && (
                          <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1 -right-1" />
                        )}
                      </div>
                      <div className="text-xs font-bold text-white truncate max-w-[120px]">
                        {me.offer.nickname || sp.name}
                      </div>
                      <div className="text-[11px] font-mono-num text-emerald-300 font-bold">
                        CP {me.offer.cp} · LV {me.offer.level}
                      </div>
                    </div>
                  );
                })() : (
                  <div className="flex flex-col items-center justify-center my-3 text-slate-500">
                    <div className="w-14 h-14 rounded-full border-2 border-dashed border-slate-700 flex items-center justify-center mb-1.5">
                      <ArrowLeftRight className="w-5 h-5 opacity-50" />
                    </div>
                    <span className="text-[11px] font-semibold">
                      {lang === 'he' ? 'בחר פוקימון למטה' : 'Pick below'}
                    </span>
                  </div>
                )}

                {me?.offer && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onSetOffer(tradeRoom.roomCode, profile.uid, null, profile.stardust);
                    }}
                    className="text-[10px] font-bold text-slate-400 hover:text-rose-300 underline"
                  >
                    {lang === 'he' ? 'החלף בחירה' : 'Clear offer'}
                  </button>
                )}
              </div>

              {/* CENTER SWAP ICON */}
              <div className="flex flex-col items-center justify-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                    bothOffered
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.55)]'
                      : 'bg-slate-900 text-slate-400 border-white/10'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
              </div>

              {/* PARTNER OFFER */}
              <div
                className={`p-3 rounded-2xl border flex flex-col items-center justify-between text-center min-h-[178px] ${
                  partner?.confirmed
                    ? 'bg-emerald-950/50 border-emerald-400/70'
                    : 'bg-slate-900 border-white/10'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-bold text-white truncate flex items-center gap-1">
                    {partner ? (
                      <>
                        <span className={`w-2 h-2 rounded-full ${TEAM_DOT[partner.team]}`} />
                        <span className="truncate">{partner.trainerName}</span>
                      </>
                    ) : (
                      <span className="text-slate-400">{lang === 'he' ? 'ממתין לחבר...' : 'Waiting...'}</span>
                    )}
                  </span>
                  {partner?.confirmed && (
                    <span className="text-[10px] font-extrabold text-emerald-300 flex items-center gap-0.5 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      {lang === 'he' ? 'מוכן' : 'Ready'}
                    </span>
                  )}
                </div>

                {!partner ? (
                  <div className="flex flex-col items-center justify-center my-3 text-slate-400 gap-2">
                    <div className="w-12 h-12 rounded-full border-2 border-emerald-400/40 border-t-emerald-400 animate-spin" />
                    <span className="text-[10px] leading-snug">
                      {lang === 'he'
                        ? `שלח לחבר את הקוד ${tradeRoom.roomCode}`
                        : `Share code ${tradeRoom.roomCode}`}
                    </span>
                  </div>
                ) : partner.offer ? (() => {
                  const sp = getSpecies(partner.offer.speciesId);
                  return (
                    <div className="flex flex-col items-center my-1">
                      <div className="relative">
                        <PokemonPortrait
                          speciesId={partner.offer.speciesId}
                          size={74}
                          isShiny={partner.offer.isShiny}
                        />
                        {partner.offer.isShiny && (
                          <Sparkles className="w-4 h-4 text-amber-300 absolute -top-1 -right-1" />
                        )}
                      </div>
                      <div className="text-xs font-bold text-white truncate max-w-[120px]">
                        {partner.offer.nickname || sp.name}
                      </div>
                      <div className="text-[11px] font-mono-num text-sky-300 font-bold">
                        CP {partner.offer.cp} · LV {partner.offer.level}
                      </div>
                    </div>
                  );
                })() : (
                  <div className="flex flex-col items-center justify-center my-3 text-slate-400">
                    <div className="w-14 h-14 rounded-full border-2 border-dashed border-slate-700 flex items-center justify-center mb-1.5">
                      <Users className="w-5 h-5 opacity-60" />
                    </div>
                    <span className="text-[11px]">
                      {lang === 'he' ? 'החבר בוחר פוקימון...' : 'Picking Pokémon...'}
                    </span>
                  </div>
                )}

                <div className="text-[10px] text-slate-500 h-4">
                  {partner?.offer
                    ? lang === 'he'
                      ? 'הערכים יוגרלו מחדש'
                      : 'IVs & CP will reroll'
                    : ''}
                </div>
              </div>
            </div>

            {/* Trade Cost & Lucky Odds Strip */}
            <div className="p-3 rounded-2xl bg-slate-900 border border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-lg font-mono-num font-extrabold ${
                      canAfford
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                        : 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                    }`}
                  >
                    ✦ {tradeRoom.stardustCost.toLocaleString()} {lang === 'he' ? 'אבק כוכבים' : 'Stardust'}
                  </span>
                  {tradeRoom.isSpecialTrade && (
                    <span className="px-2 py-0.5 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200 text-[10px] font-extrabold">
                      ✨ {lang === 'he' ? 'החלפה מיוחדת' : 'Special Trade'}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono-num text-emerald-300 font-bold" dir="ltr">
                  Lucky {tradeRoom.luckyChancePct}% · IV {tradeRoom.ivFloor}–15 · +3 Candy
                </div>
              </div>
              <div className="text-[11px] text-slate-400 truncate">{tradeRoom.lastEvent}</div>
            </div>

            {/* Confirm / Waiting CTA */}
            <div className="space-y-1.5">
              {pokemonList.length <= 1 && (
                <div className="text-center text-xs font-bold text-amber-300">
                  {lang === 'he'
                    ? 'חייב להישאר לפחות 2 פוקימונים באוסף כדי לבצע החלפה.'
                    : 'You need at least 2 Pokémon in storage to trade.'}
                </div>
              )}
              {!canAfford && (
                <div className="text-center text-xs font-bold text-rose-300">
                  {lang === 'he'
                    ? `אין מספיק אבק כוכבים (נדרש ${tradeRoom.stardustCost.toLocaleString()}).`
                    : `Not enough Stardust (${tradeRoom.stardustCost.toLocaleString()} required).`}
                </div>
              )}
              <button
                type="button"
                disabled={!canConfirm && !me?.confirmed}
                onClick={() => {
                  haptics.tap();
                  onToggleConfirm(tradeRoom.roomCode, profile.uid, !me?.confirmed);
                }}
                className={`w-full h-12 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${
                  me?.confirmed
                    ? 'bg-amber-400/20 border-2 border-amber-400 text-amber-200'
                    : canConfirm
                      ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.45)]'
                      : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {me?.confirmed
                    ? lang === 'he'
                      ? 'ממתין לאישור החבר... (לחץ לביטול)'
                      : 'Waiting for friend to confirm... (Tap to cancel)'
                    : tradeRoom.status === 'waiting'
                      ? lang === 'he'
                        ? 'ממתין לחבר שיצטרף לחדר...'
                        : 'Waiting for friend to join...'
                      : !bothOffered
                        ? lang === 'he'
                          ? 'שני המאמנים צריכים לבחור פוקימון'
                          : 'Both trainers must pick a Pokémon'
                        : lang === 'he'
                          ? `אשר החלפה (✦ ${tradeRoom.stardustCost.toLocaleString()})`
                          : `Confirm Trade (✦ ${tradeRoom.stardustCost.toLocaleString()})`}
                </span>
              </button>
            </div>

            {/* Pokémon Storage Picker */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-300">
                  {lang === 'he'
                    ? `בחר פוקימון מהאוסף שלך (${pokemonList.length})`
                    : `Select Pokémon to Offer (${pokemonList.length})`}
                </div>
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'cp', label: 'CP' },
                      { id: 'recent', label: lang === 'he' ? 'חדש' : 'New' },
                      { id: 'shiny', label: '✨' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSortMode(s.id)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-bold ${
                        sortMode === s.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'he' ? 'חפש לפי שם או מספר...' : 'Search by name or #...'}
                  className="w-full h-10 ps-9 pe-3 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder:text-slate-500"
                />
              </div>

              {/* Pokémon Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {filteredPokemon.map((p) => {
                  const sp = getSpecies(p.speciesId);
                  const isBuddy = profile.buddyPokemonId === p.id;
                  const isLocked = p.isFavorite || isBuddy || pokemonList.length <= 1;
                  const isSelected = me?.offer?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        haptics.tap();
                        soundFx.playPokemonCry(p.speciesId);
                        onSetOffer(
                          tradeRoom.roomCode,
                          profile.uid,
                          isSelected ? null : toTradeOffer(p),
                          profile.stardust,
                        );
                      }}
                      className={`relative p-2 rounded-2xl border flex flex-col items-center text-center transition-transform active:scale-95 ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/50'
                          : isLocked
                            ? 'bg-slate-900/40 border-white/5 opacity-45 cursor-not-allowed'
                            : p.isShiny
                              ? 'bg-gradient-to-b from-amber-500/15 to-slate-900 border-amber-400/50'
                              : 'bg-slate-900 border-white/10 hover:border-emerald-400/40'
                      }`}
                    >
                      {p.isShiny && (
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 absolute top-1.5 end-1.5" />
                      )}
                      {isLocked && (
                        <span
                          className="absolute top-1.5 start-1.5 text-amber-300 flex items-center"
                          title={
                            p.isFavorite
                              ? lang === 'he'
                                ? 'מועדף — נעול'
                                : 'Favorite — locked'
                              : lang === 'he'
                                ? 'Buddy — נעול'
                                : 'Buddy — locked'
                          }
                        >
                          {p.isFavorite ? (
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          ) : (
                            <Lock className="w-3 h-3 text-slate-300" />
                          )}
                        </span>
                      )}
                      <PokemonPortrait speciesId={p.speciesId} size={52} isShiny={p.isShiny} />
                      <div className="text-[11px] font-bold text-white truncate w-full mt-1">
                        {p.nickname || sp.name}
                      </div>
                      <div className="text-[10px] font-mono-num text-emerald-300 font-bold">
                        CP {p.cp}
                      </div>
                      <div className="text-[9px] font-mono-num text-slate-400">
                        IV {getIvPercent(p.ivAtk, p.ivDef, p.ivSta)}%
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* STAGE 3: COMPLETED TRADE CELEBRATION */}
        {tradeRoom && tradeRoom.status === 'completed' && tradeRoom.result && receivedRaw && receivedSpecies && (() => {
          const res = tradeRoom.result;
          const ivPct = getIvPercent(receivedRaw.ivAtk, receivedRaw.ivDef, receivedRaw.ivSta);
          const stars = getIvStars(receivedRaw.ivAtk, receivedRaw.ivDef, receivedRaw.ivSta);
          return (
            <div
              className={`p-5 rounded-3xl border-2 text-center space-y-4 ${
                res.isLucky
                  ? 'bg-gradient-to-b from-amber-950/90 via-yellow-950/60 to-slate-900 border-amber-400 shadow-[0_0_36px_rgba(250,204,21,0.45)]'
                  : 'bg-gradient-to-b from-emerald-950/80 via-slate-900 to-slate-950 border-emerald-400/70 shadow-[0_0_30px_rgba(52,211,153,0.3)]'
              }`}
            >
              {res.isLucky ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black uppercase shadow">
                  <Sparkles className="w-4 h-4" />
                  <span>{lang === 'he' ? '✨ החלפת LUCKY נדירה! ✨' : '✨ LUCKY POKÉMON TRADE! ✨'}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'he' ? 'ההחלפה הושלמה בהצלחה!' : 'Trade Completed!'}</span>
                </div>
              )}

              <div className="flex flex-col items-center">
                <div className="relative p-3 rounded-full bg-white/5 border border-white/15">
                  <PokemonPortrait
                    speciesId={receivedRaw.speciesId}
                    size={112}
                    isShiny={receivedRaw.isShiny}
                  />
                  {receivedRaw.isShiny && (
                    <Sparkles className="w-6 h-6 text-amber-300 absolute top-1 right-1" />
                  )}
                </div>
                <h3 className="font-display text-2xl font-black text-white mt-2">
                  {receivedRaw.isShiny ? `✨ ${receivedSpecies.name}` : receivedSpecies.name}
                </h3>
                <div className="font-mono-num text-sm font-bold text-emerald-300 mt-0.5">
                  CP {receivedCp} · LVL {receivedRaw.level}
                </div>
              </div>

              {/* Newly Rolled IV Appraisal */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-white/10 space-y-2 text-start">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">
                    {lang === 'he' ? 'הערכת IV חדשה לאחר ההחלפה' : 'New Post-Trade IV Appraisal'}
                  </span>
                  <span className="font-mono-num text-amber-300">
                    {ivPct}% · {'★'.repeat(stars)}
                    {stars === 4 ? ' (100%!)' : ''}
                  </span>
                </div>
                {(
                  [
                    { label: 'ATK', val: receivedRaw.ivAtk, color: 'bg-rose-400' },
                    { label: 'DEF', val: receivedRaw.ivDef, color: 'bg-sky-400' },
                    { label: 'STA', val: receivedRaw.ivSta, color: 'bg-emerald-400' },
                  ] as const
                ).map((stat) => (
                  <div key={stat.label} className="flex items-center gap-2 text-[11px] font-mono-num">
                    <span className="w-8 font-bold text-slate-400">{stat.label}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${res.isLucky ? 'bg-amber-400' : stat.color}`}
                        style={{ width: `${(stat.val / 15) * 100}%` }}
                      />
                    </div>
                    <span className="w-8 text-end font-bold text-white">{stat.val}/15</span>
                  </div>
                ))}
              </div>

              {/* Trade Rewards */}
              <div className="grid grid-cols-3 gap-2 text-xs font-mono-num">
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10">
                  <div className="font-extrabold text-emerald-300">+{res.bonusCandy}</div>
                  <div className="text-[10px] text-slate-400">{lang === 'he' ? 'ממתקים' : 'Candy'}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10">
                  <div className="font-extrabold text-sky-300">+250 XP</div>
                  <div className="text-[10px] text-slate-400">{lang === 'he' ? 'ניסיון' : 'Trainer XP'}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/80 border border-white/10">
                  <div className="font-extrabold text-pink-300">♥ +1</div>
                  <div className="text-[10px] text-slate-400">{lang === 'he' ? 'חברות' : 'Friendship'}</div>
                </div>
              </div>

              {/* Next Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onResetRoom(tradeRoom.roomCode, profile.uid, profile.stardust);
                  }}
                  className="h-12 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>{lang === 'he' ? 'החלפה נוספת' : 'Trade Again'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseAll}
                  className="h-12 rounded-2xl bg-slate-800 text-white font-bold text-sm active:scale-95"
                >
                  {lang === 'he' ? 'סיום' : 'Done'}
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
