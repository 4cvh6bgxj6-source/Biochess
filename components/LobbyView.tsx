'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  GraduationCap,
  Loader2,
  Search,
  Swords,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  BOT_DEFINITIONS,
  type BotId,
  type Challenge,
  type ColorPref,
  type PlayerSummary,
  type RecentMatchSummary,
  type TimeControlId,
} from '@/lib/types';
import { countryCodeToFlag } from '@/lib/world-languages';
import {
  getLocalizedBotInfo,
  getLocalizedTimeControl,
  translateEndReason,
  type UiDictionary,
} from '@/lib/i18n';
import { getOfflineUiCopy } from '@/lib/local-chess';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPiece';
import { ChessTitleBadge } from './ChessTitleBadge';
import { MoveQualityBadge } from './MoveQualityBadge';
import { PlayerAvatar } from './PlayerAvatar';

export type LobbyTab = 'challenge' | 'bots' | 'leaderboard';

interface LobbyViewProps {
  myProfile: PlayerSummary;
  dict: UiDictionary;
  lang?: string;
  isOfflineGuest?: boolean;
  onRequestGoogleLogin?: () => void;
  activeTab: LobbyTab;
  onTabChange: (tab: LobbyTab) => void;
  onlinePlayers: PlayerSummary[];
  leaderboard: PlayerSummary[];
  recentMatches: RecentMatchSummary[];
  incomingChallenges: Challenge[];
  outgoingChallenges: Challenge[];
  challengeError: string | null;
  onClearChallengeError?: () => void;
  onSendChallenge: (toUsername: string, timeControl: TimeControlId, colorPref: ColorPref) => void;
  onCancelChallenge: (challengeId: string) => void;
  onRespondChallenge: (challengeId: string, accept: boolean) => void;
  onStartBotGame: (botId: BotId, timeControl: TimeControlId, colorPref: ColorPref) => void;
  initialTargetUsername?: string;
  onOpenProfile?: (uid: string) => void;
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const TIME_OPTIONS: TimeControlId[] = ['bullet_1_0', 'blitz_3_2', 'blitz_5_0', 'rapid_10_0', 'unlimited'];
const CLASSIC_BOTS: BotId[] = ['knight', 'bishop', 'king', 'master'];
const TRAINING_BOTS: BotId[] = ['dummy', 'alien', 'gothamchess', 'mittens'];

export function LobbyView({
  myProfile,
  dict,
  lang,
  isOfflineGuest = false,
  onRequestGoogleLogin,
  activeTab,
  onTabChange,
  onlinePlayers,
  leaderboard,
  recentMatches,
  incomingChallenges,
  outgoingChallenges,
  challengeError,
  onClearChallengeError,
  onSendChallenge,
  onCancelChallenge,
  onRespondChallenge,
  onStartBotGame,
  initialTargetUsername = '',
  onOpenProfile,
}: LobbyViewProps) {
  const [timeControl, setTimeControl] = useState<TimeControlId>('blitz_5_0');
  const [colorPref, setColorPref] = useState<ColorPref>('random');
  const [selectedBot, setSelectedBot] = useState<BotId>('knight');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSearchingPlayers, setIsSearchingPlayers] = useState(false);
  const [noActivePlayersNotice, setNoActivePlayersNotice] = useState(false);
  const [dismissedInvite, setDismissedInvite] = useState(false);

  const searchTimerRef = useRef<number | null>(null);
  const latestOnlinePlayersRef = useRef(onlinePlayers);
  const latestOutgoingRef = useRef(outgoingChallenges);

  useEffect(() => {
    latestOnlinePlayersRef.current = onlinePlayers;
  }, [onlinePlayers]);

  useEffect(() => {
    latestOutgoingRef.current = outgoingChallenges;
  }, [outgoingChallenges]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  const colorOptions: Array<{ id: ColorPref; label: string }> = [
    { id: 'w', label: dict.colorWhite },
    { id: 'random', label: dict.colorRandom },
    { id: 'b', label: dict.colorBlack },
  ];

  const myFlag = countryCodeToFlag(myProfile.country);

  const availableOnlinePlayers = useMemo(
    () => onlinePlayers.filter((p) => p.status === 'online'),
    [onlinePlayers]
  );

  const activeInviteUsername = useMemo(() => {
    if (dismissedInvite) return '';
    const clean = initialTargetUsername.trim();
    if (!clean) return '';
    if (clean.toLowerCase() === myProfile.username.trim().toLowerCase()) return '';
    return clean;
  }, [dismissedInvite, initialTargetUsername, myProfile.username]);

  const matchedInviteProfile = useMemo(() => {
    const clean = activeInviteUsername.toLowerCase();
    if (!clean) return null;
    return (
      onlinePlayers.find((p) => p.username.toLowerCase() === clean) ||
      leaderboard.find((p) => p.username.toLowerCase() === clean) ||
      null
    );
  }, [activeInviteUsername, onlinePlayers, leaderboard]);

  function handleSearchPlayers() {
    if (isSearchingPlayers) return;
    if (isOfflineGuest) {
      onRequestGoogleLogin?.();
      return;
    }
    onClearChallengeError?.();
    setNoActivePlayersNotice(false);
    setIsSearchingPlayers(true);

    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
    }

    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null;
      setIsSearchingPlayers(false);

      const available = latestOnlinePlayersRef.current.filter((p) => p.status === 'online');
      if (available.length === 0) {
        setNoActivePlayersNotice(true);
        return;
      }

      const pendingTargets = new Set(
        latestOutgoingRef.current.map((c) => c.to.trim().toLowerCase())
      );
      const candidates = available.filter(
        (p) => !pendingTargets.has(p.username.trim().toLowerCase())
      );

      if (candidates.length === 0) {
        return;
      }

      const sorted = [...candidates].sort(
        (a, b) => Math.abs(a.elo - myProfile.elo) - Math.abs(b.elo - myProfile.elo)
      );
      onSendChallenge(sorted[0].username, timeControl, colorPref);
    }, 350);
  }

  function handleCopyInviteLink() {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('sfida', myProfile.username);
    navigator.clipboard.writeText(url.toString()).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  }

  const selectedBotDef = BOT_DEFINITIONS[selectedBot];
  const pendingOutgoing = outgoingChallenges[0];
  const previewOpponentLabel =
    activeTab === 'bots'
      ? `${selectedBotDef.name} (${selectedBotDef.id === 'dummy' ? '?' : selectedBotDef.elo})`
      : pendingOutgoing
        ? pendingOutgoing.to
        : activeInviteUsername
          ? activeInviteUsername
          : dict.opponentOnlineLabel;

  const previewOpponentFlag =
    activeTab === 'bots'
      ? selectedBotDef.badgeEmoji
      : pendingOutgoing?.toCountry
        ? countryCodeToFlag(pendingOutgoing.toCountry)
        : matchedInviteProfile?.country
          ? countryCodeToFlag(matchedInviteProfile.country)
          : '';

  const boardOrientation = colorPref === 'b' ? 'b' : 'w';
  const showNoActivePlayersPrompt =
    noActivePlayersNotice && !isSearchingPlayers && availableOnlinePlayers.length === 0;

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-4 sm:py-6">
      {/* Incoming challenges banner */}
      {incomingChallenges.length > 0 && (
        <div className="mb-4 space-y-2">
          {incomingChallenges.map((ch) => {
            const flag = countryCodeToFlag(ch.fromCountry);
            return (
              <div
                key={ch.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-[#262421] border border-[#81B64C] rounded px-4 py-3"
              >
                <div className="text-sm flex items-center gap-1.5 flex-wrap">
                  {flag && (
                    <span className="text-base leading-none" aria-hidden="true">
                      {flag}
                    </span>
                  )}
                  <ChessTitleBadge elo={ch.fromElo} size="xs" />
                  <span className="font-bold text-white">{ch.from}</span>
                  <span className="text-[#BABABA]">
                    ({ch.fromElo}) · {getLocalizedTimeControl(ch.timeControl, lang).label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRespondChallenge(ch.id, true)}
                    className="px-4 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-bold border-b-2 border-[#5D8A32] inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{dict.accept}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondChallenge(ch.id, false)}
                    className="px-3 py-1.5 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[#E5E4E2] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{dict.decline}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Chess.com 2-Column Play Arena: Left = Board, Right = Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Chessboard Preview */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[600px]">
            {/* Top Opponent Preview Bar */}
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded bg-[#262421] border border-[#3C3A36] flex items-center justify-center p-1.5 shrink-0">
                  {activeTab === 'bots' ? (
                    <ChessPiece
                      type={selectedBotDef.pieceType}
                      color={boardOrientation === 'w' ? 'b' : 'w'}
                    />
                  ) : (
                    <User className="w-4 h-4 text-[#9E9D9A]" />
                  )}
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  {previewOpponentFlag && (
                    <span className="text-base leading-none shrink-0" aria-hidden="true">
                      {previewOpponentFlag}
                    </span>
                  )}
                  <ChessTitleBadge
                    elo={
                      activeTab === 'bots'
                        ? selectedBotDef.id === 'dummy'
                          ? null
                          : selectedBotDef.elo
                        : matchedInviteProfile?.elo
                    }
                    size="xs"
                  />
                  <span className="text-sm font-bold text-[#E5E4E2] truncate">
                    {previewOpponentLabel}
                  </span>
                </div>
              </div>
              <div className="px-3 py-1 rounded bg-[#262421] font-mono-tabular text-sm font-bold text-[#9E9D9A] shrink-0">
                {getLocalizedTimeControl(timeControl, lang).shortLabel}
              </div>
            </div>

            <ChessBoard
              fen={START_FEN}
              orientation={boardOrientation}
              canInteract={false}
              playerColor={null}
              onMove={() => {}}
            />

            {/* Bottom Self Player Bar */}
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded bg-[#262421] border border-[#3C3A36] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-[#81B64C]" />
                </div>
                <div className="flex items-center gap-1.5 min-w-0 text-sm font-bold text-white">
                  {myFlag && (
                    <span className="text-base leading-none shrink-0" aria-hidden="true">
                      {myFlag}
                    </span>
                  )}
                  <ChessTitleBadge elo={myProfile.elo} size="xs" />
                  <span className="truncate">{myProfile.username}</span>
                  <span className="text-[#9E9D9A] font-mono-tabular font-normal shrink-0">
                    ({myProfile.elo})
                  </span>
                </div>
              </div>
              <div className="px-3 py-1 rounded bg-[#262421] font-mono-tabular text-sm font-bold text-[#9E9D9A] shrink-0">
                {myProfile.wins}{dict.winShort} · {myProfile.draws}{dict.drawShort} · {myProfile.losses}{dict.lossShort}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Chess.com Unified Side Panel */}
        <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md overflow-hidden flex flex-col">
          {/* Panel Tabs */}
          <div className="grid grid-cols-3 bg-[#21201D] border-b border-[#3C3A36]">
            <button
              type="button"
              onClick={() => onTabChange('challenge')}
              className={`py-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'challenge'
                  ? 'border-[#81B64C] text-white bg-[#262421]'
                  : 'border-transparent text-[#9E9D9A] hover:text-white'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>{dict.tabChallenge}</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('bots')}
              className={`py-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'bots'
                  ? 'border-[#81B64C] text-white bg-[#262421]'
                  : 'border-transparent text-[#9E9D9A] hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{dict.tabBotsCoach}</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('leaderboard')}
              className={`py-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'leaderboard'
                  ? 'border-[#81B64C] text-white bg-[#262421]'
                  : 'border-transparent text-[#9E9D9A] hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{dict.tabLeaderboard}</span>
            </button>
          </div>

          <div className="p-5 space-y-5">
            {activeTab === 'challenge' && (
              <>
                <div className="space-y-4">
                  {activeInviteUsername && (
                    <div className="flex items-center justify-between gap-2 bg-[#21201D] border border-[#81B64C]/60 rounded px-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <span className="text-[#9E9D9A] block text-[11px]">
                          {dict.inviteChallengeTitle}
                        </span>
                        <span className="font-bold text-white truncate block">
                          {activeInviteUsername}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSendChallenge(activeInviteUsername, timeControl, colorPref)}
                          className="px-3 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white font-bold transition-colors whitespace-nowrap shrink-0"
                        >
                          {dict.challengeBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDismissedInvite(true)}
                          aria-label={dict.cancel}
                          className="p-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[#9E9D9A] hover:text-white transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Time control selector */}
                  <div>
                    <span className="block text-xs font-bold text-[#C3C2C0] mb-1.5">
                      {dict.timeControl}
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {TIME_OPTIONS.map((tcId) => (
                        <button
                          key={tcId}
                          type="button"
                          onClick={() => setTimeControl(tcId)}
                          className={`py-2 px-1 text-xs font-bold rounded border transition-colors whitespace-nowrap ${
                            timeControl === tcId
                              ? 'bg-[#3C3A36] border-[#81B64C] text-white'
                              : 'bg-[#302E2B] border-[#3C3A36] text-[#BABABA] hover:text-white'
                          }`}
                        >
                          {getLocalizedTimeControl(tcId, lang).shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color selector */}
                  <div>
                    <span className="block text-xs font-bold text-[#C3C2C0] mb-1.5">
                      {dict.playAs}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {colorOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setColorPref(opt.id)}
                          className={`py-2 text-xs font-bold rounded border transition-colors whitespace-nowrap ${
                            colorPref === opt.id
                              ? 'bg-[#3C3A36] border-[#81B64C] text-white'
                              : 'bg-[#302E2B] border-[#3C3A36] text-[#BABABA] hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isOfflineGuest && (
                    <div className="text-xs text-[#DAD9D7] bg-[#21201D] border border-[#3C3A36] rounded px-3 py-2.5 flex items-center justify-between gap-2">
                      <span>{getOfflineUiCopy(lang).onlinePvpRequiresLogin}</span>
                      {onRequestGoogleLogin && (
                        <button
                          type="button"
                          onClick={onRequestGoogleLogin}
                          className="px-2.5 py-1 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-bold shrink-0 whitespace-nowrap"
                        >
                          {dict.signInWithGoogle}
                        </button>
                      )}
                    </div>
                  )}

                  {challengeError && (
                    <p className="text-xs text-red-200 bg-red-950/60 border border-red-500/40 rounded px-3 py-2">
                      {challengeError}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={isSearchingPlayers}
                    onClick={handleSearchPlayers}
                    className="w-full py-3 px-4 rounded bg-[#81B64C] hover:bg-[#95C85E] disabled:opacity-70 text-white text-base font-extrabold border-b-4 border-[#5D8A32] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    {isSearchingPlayers ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Search className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isSearchingPlayers ? dict.searchingPlayers : dict.searchPlayersBtn}
                    </span>
                  </button>

                  {showNoActivePlayersPrompt && (
                    <div className="bg-[#21201D] border border-[#45433E] rounded-md p-4 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <Bot className="w-5 h-5 text-[#81B64C] shrink-0 mt-0.5" />
                        <p className="text-xs sm:text-sm text-[#E5E4E2] leading-snug">
                          {dict.noActivePlayersBotPrompt}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNoActivePlayersNotice(false);
                          onTabChange('bots');
                        }}
                        className="w-full py-2.5 px-4 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-sm font-bold border-b-2 border-[#5D8A32] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        <Bot className="w-4 h-4 shrink-0" />
                        <span>{dict.playWithBotsBtn}</span>
                      </button>
                    </div>
                  )}
                </div>

                {outgoingChallenges.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#3C3A36]">
                    {outgoingChallenges.map((ch) => {
                      const flag = countryCodeToFlag(ch.toCountry);
                      return (
                        <div
                          key={ch.id}
                          className="flex items-center justify-between gap-2 bg-[#21201D] rounded px-3 py-2 text-xs"
                        >
                          <span className="text-[#DAD9D7] truncate flex items-center gap-1.5">
                            {flag && (
                              <span className="text-sm leading-none shrink-0" aria-hidden="true">
                                {flag}
                              </span>
                            )}
                            <strong className="text-white">{ch.to}</strong>
                            <span>· {ch.targetOnline ? '...' : dict.queueStatus}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onCancelChallenge(ch.id)}
                            className="text-[#9E9D9A] hover:text-red-300 font-semibold shrink-0 whitespace-nowrap"
                          >
                            {dict.cancel}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[#3C3A36] text-xs">
                  <span className="text-[#9E9D9A] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">
                      {dict.onlinePlayers} ({onlinePlayers.length})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="text-[#81B64C] hover:underline font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? dict.copiedLink : dict.inviteLink}</span>
                  </button>
                </div>

                <div className="max-h-[180px] overflow-y-auto divide-y divide-[#32302C] bg-[#21201D] rounded border border-[#3C3A36]">
                  {onlinePlayers.length === 0 ? (
                    <p className="text-xs text-[#8B8987] text-center py-5 px-3">
                      {dict.noOnlinePlayers}
                    </p>
                  ) : (
                    onlinePlayers.map((p) => {
                      const flag = countryCodeToFlag(p.country);
                      const canOpen = Boolean(p.uid && onOpenProfile);
                      return (
                        <div
                          key={p.username}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[#2A2825] transition-colors"
                        >
                          {canOpen ? (
                            <button
                              type="button"
                              onClick={() => onOpenProfile?.(p.uid!)}
                              className="min-w-0 flex items-center gap-2 text-left hover:text-[#81B64C] transition-colors cursor-pointer"
                            >
                              <PlayerAvatar
                                uid={p.uid}
                                username={p.username}
                                photoUrl={p.photoUrl}
                                avatarVersion={p.avatarVersion}
                                size="xs"
                              />
                              {flag && (
                                <span className="text-sm leading-none shrink-0" aria-hidden="true">
                                  {flag}
                                </span>
                              )}
                              <ChessTitleBadge elo={p.elo} size="xs" />
                              <span className="font-bold text-white hover:text-[#81B64C] truncate">
                                {p.username}
                              </span>
                            </button>
                          ) : (
                            <div className="min-w-0 flex items-center gap-2">
                              <PlayerAvatar
                                uid={p.uid}
                                username={p.username}
                                photoUrl={p.photoUrl}
                                avatarVersion={p.avatarVersion}
                                size="xs"
                              />
                              {flag && (
                                <span className="text-sm leading-none shrink-0" aria-hidden="true">
                                  {flag}
                                </span>
                              )}
                              <ChessTitleBadge elo={p.elo} size="xs" />
                              <span className="font-bold text-white truncate">{p.username}</span>
                            </div>
                          )}
                          <span className="text-[#9E9D9A] font-mono-tabular shrink-0">
                            {p.elo} ELO ·{' '}
                            {p.status === 'online' ? dict.available : dict.inGame}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}

            {activeTab === 'bots' && (
              <div className="space-y-4">
                {/* Coaches & Dummy (Training + Post-Game Review) */}
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <GraduationCap className="w-3.5 h-3.5 text-[#81B64C]" />
                    <span className="text-xs font-bold text-[#C3C2C0]">
                      {dict.coachesTrainingTitle}
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                    {TRAINING_BOTS.map((botId) => {
                      const bot = BOT_DEFINITIONS[botId];
                      const active = selectedBot === bot.id;
                      return (
                        <button
                          key={bot.id}
                          type="button"
                          onClick={() => setSelectedBot(bot.id)}
                          className={`w-full text-left p-2.5 rounded border flex items-center gap-3 transition-colors ${
                            active
                              ? 'bg-[#302E2B] border-[#81B64C]'
                              : 'bg-[#21201D] border-[#3C3A36] hover:border-[#57544E]'
                          }`}
                        >
                          <div className="w-10 h-10 rounded bg-[#262421] border border-[#3C3A36] p-1.5 shrink-0">
                            <ChessPiece type={bot.pieceType} color="w" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-white inline-flex items-center gap-1.5 truncate">
                                <span aria-hidden="true">{bot.badgeEmoji}</span>
                                <ChessTitleBadge elo={bot.elo} size="xs" />
                                <span className="truncate">{bot.name}</span>
                              </span>
                              <span className="text-xs font-mono-tabular font-bold text-[#81B64C] shrink-0">
                                {bot.id === 'dummy' ? '?' : bot.elo}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#9E9D9A] mt-0.5 line-clamp-1">
                              {(() => {
                                const info = getLocalizedBotInfo(bot.id, lang);
                                return `${info.tierLabel} · ${info.styleDescription}`;
                              })()}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Classic Bots */}
                <div>
                  <span className="block text-xs font-bold text-[#C3C2C0] mb-2">
                    {dict.classicBotsTitle}
                  </span>
                  <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                    {CLASSIC_BOTS.map((botId) => {
                      const bot = BOT_DEFINITIONS[botId];
                      const active = selectedBot === bot.id;
                      return (
                        <button
                          key={bot.id}
                          type="button"
                          onClick={() => setSelectedBot(bot.id)}
                          className={`w-full text-left p-2.5 rounded border flex items-center gap-3 transition-colors ${
                            active
                              ? 'bg-[#302E2B] border-[#81B64C]'
                              : 'bg-[#21201D] border-[#3C3A36] hover:border-[#57544E]'
                          }`}
                        >
                          <div className="w-10 h-10 rounded bg-[#262421] border border-[#3C3A36] p-1.5 shrink-0">
                            <ChessPiece type={bot.pieceType} color="w" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-white inline-flex items-center gap-1.5 truncate">
                                <span aria-hidden="true">{bot.badgeEmoji}</span>
                                <ChessTitleBadge elo={bot.elo} size="xs" />
                                <span className="truncate">{bot.name}</span>
                              </span>
                              <span className="text-xs font-mono-tabular font-bold text-[#81B64C] shrink-0">
                                {bot.id === 'dummy' ? '?' : bot.elo}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#9E9D9A] mt-0.5 line-clamp-1">
                              {(() => {
                                const info = getLocalizedBotInfo(bot.id, lang);
                                return `${info.tierLabel} · ${info.styleDescription}`;
                              })()}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-[#C3C2C0] mb-1.5">
                    {dict.timeControl}
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {TIME_OPTIONS.map((tcId) => (
                      <button
                        key={tcId}
                        type="button"
                        onClick={() => setTimeControl(tcId)}
                        className={`py-2 px-1 text-xs font-bold rounded border transition-colors whitespace-nowrap ${
                          timeControl === tcId
                            ? 'bg-[#3C3A36] border-[#81B64C] text-white'
                            : 'bg-[#302E2B] border-[#3C3A36] text-[#BABABA] hover:text-white'
                        }`}
                      >
                        {getLocalizedTimeControl(tcId, lang).shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-[#C3C2C0] mb-1.5">
                    {dict.playAs}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {colorOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setColorPref(opt.id)}
                        className={`py-2 text-xs font-bold rounded border transition-colors whitespace-nowrap ${
                          colorPref === opt.id
                            ? 'bg-[#3C3A36] border-[#81B64C] text-white'
                            : 'bg-[#302E2B] border-[#3C3A36] text-[#BABABA] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartBotGame(selectedBot, timeControl, colorPref)}
                  className="w-full py-3 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-base font-extrabold border-b-4 border-[#5D8A32] transition-colors"
                >
                  {dict.playAgainst} {selectedBotDef.name}
                </button>
              </div>
            )}

            {activeTab === 'leaderboard' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xs font-bold text-[#C3C2C0] mb-2">
                    {dict.leaderboardTitle}
                  </h3>
                  <div className="max-h-[200px] overflow-y-auto bg-[#21201D] rounded border border-[#3C3A36] divide-y divide-[#32302C]">
                    {leaderboard.length === 0 ? (
                      <p className="text-xs text-[#8B8987] text-center py-6">—</p>
                    ) : (
                      leaderboard.map((p, idx) => {
                        const flag = countryCodeToFlag(p.country);
                        const canOpen = Boolean(p.uid && onOpenProfile);
                        if (canOpen) {
                          return (
                            <button
                              key={p.uid || p.username}
                              type="button"
                              onClick={() => onOpenProfile?.(p.uid!)}
                              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs text-left hover:bg-[#2B2926] transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono-tabular text-[#8B8987] w-4 shrink-0">
                                  {idx + 1}.
                                </span>
                                <PlayerAvatar
                                  uid={p.uid}
                                  username={p.username}
                                  photoUrl={p.photoUrl}
                                  avatarVersion={p.avatarVersion}
                                  size="xs"
                                />
                                {flag && (
                                  <span className="text-sm leading-none shrink-0" aria-hidden="true">
                                    {flag}
                                  </span>
                                )}
                                <ChessTitleBadge elo={p.elo} size="xs" />
                                <span className="font-bold text-white truncate">{p.username}</span>
                              </div>
                              <span className="font-mono-tabular text-[#81B64C] font-bold shrink-0">
                                {p.elo}
                              </span>
                            </button>
                          );
                        }
                        return (
                          <div
                            key={p.username}
                            className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono-tabular text-[#8B8987] w-4 shrink-0">
                                {idx + 1}.
                              </span>
                              <PlayerAvatar
                                uid={p.uid}
                                username={p.username}
                                photoUrl={p.photoUrl}
                                avatarVersion={p.avatarVersion}
                                size="xs"
                              />
                              {flag && (
                                <span className="text-sm leading-none shrink-0" aria-hidden="true">
                                  {flag}
                                </span>
                              )}
                              <ChessTitleBadge elo={p.elo} size="xs" />
                              <span className="font-bold text-white truncate">{p.username}</span>
                            </div>
                            <span className="font-mono-tabular text-[#81B64C] font-bold shrink-0">
                              {p.elo}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-[#C3C2C0] mb-2">
                    {dict.recentMatchesTitle}
                  </h3>
                  <div className="max-h-[190px] overflow-y-auto bg-[#21201D] rounded border border-[#3C3A36] divide-y divide-[#32302C]">
                    {recentMatches.length === 0 ? (
                      <p className="text-xs text-[#8B8987] text-center py-6">—</p>
                    ) : (
                      recentMatches.map((m) => (
                        <div
                          key={m.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="text-white truncate">
                              {m.white} <span className="text-[#8B8987]">vs</span> {m.black}
                            </p>
                            <p className="text-[11px] text-[#9E9D9A] truncate">
                              {translateEndReason(m.endReason, lang)}
                            </p>
                          </div>
                          <span className="font-mono-tabular font-bold text-[#DAD9D7] shrink-0">
                            {m.winner === 'w' ? '1-0' : m.winner === 'b' ? '0-1' : '½-½'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Review badge legend shown specifically on Bot & Coach training tab */}
            {activeTab === 'bots' && (
              <div className="pt-3 border-t border-[#3C3A36] space-y-2">
                <p className="text-[11px] text-[#9E9D9A]">{dict.reviewOnlyCoachDesc}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-[#9E9D9A]">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="brilliant" size="sm" lang={lang} />
                    <span>{dict.mqBrilliant}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="great" size="sm" lang={lang} />
                    <span>{dict.mqGreat}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="best" size="sm" lang={lang} />
                    <span>{dict.mqBest}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="excellent" size="sm" lang={lang} />
                    <span>{dict.mqExcellent}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="good" size="sm" lang={lang} />
                    <span>{dict.mqGood}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="tricky" size="sm" lang={lang} />
                    <span>{dict.mqTricky}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="neutral" size="sm" lang={lang} />
                    <span>{dict.mqInaccuracy}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="mistake" size="sm" lang={lang} />
                    <span>{dict.mqMistake}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <MoveQualityBadge quality="blunder" size="sm" lang={lang} />
                    <span>{dict.mqBlunder}</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
