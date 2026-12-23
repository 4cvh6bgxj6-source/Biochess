'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Chess, type Square } from 'chess.js';
import { motion } from 'motion/react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  Bot,
  GraduationCap,
  Loader2,
  LogIn,
  LogOut,
  Puzzle,
  Swords,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type {
  BotId,
  Challenge,
  ChatMessage,
  ColorPref,
  GameMove,
  GameState,
  PieceColor,
  PlayerSummary,
  PublicProfileStats,
  RecentMatchSummary,
  SavedGameReview,
  SolvedPuzzleRecord,
  TimeControlId,
} from '@/lib/types';
import { BOT_DEFINITIONS, TIME_CONTROLS } from '@/lib/types';
import { BIOCHESS_HEADER_LOGO } from '@/lib/brand';
import { PWAInstallButton } from './PWAInstallButton';
import { getUiDict } from '@/lib/i18n';
import { countryCodeToFlag, type WorldLocaleOption } from '@/lib/world-languages';
import { soundFX } from '@/lib/sound';
import { auth, googleProvider } from '@/lib/firebase';
import type { BoardThemeId, PieceSetId } from '@/lib/board-themes';
import { evaluatePlayedMoveWithStockfish, getBotChatReply } from '@/lib/chess-bot';
import {
  appendLocalChatMessage,
  applyLocalBotMove,
  applyLocalDrawOffer,
  applyLocalDrawResponse,
  applyLocalPlayerMove,
  applyLocalResign,
  applyLocalTimeout,
  createLocalBotGame,
  getOfflineUiCopy,
  isLocalGameId,
  loadLocalGuestSolvedPuzzles,
  loadLocalOfflineReviews,
  patchLocalMoveEvaluation,
  saveLocalGuestSolvedPuzzle,
  saveLocalOfflineReview,
  type LocalMoveEvalContext,
} from '@/lib/local-chess';
import {
  assembleGameState,
  buildChessWithHistory,
  buildResignedEndReason,
  cancelPendingChallenge,
  claimTimeoutInFirestore,
  classifyMoveFirestoreError,
  fetchPublicProfileStats,
  fetchUserProfile,
  offerDrawInFirestore,
  registerBioChessUsername,
  requestOrAcceptRematchInFirestore,
  resignGameInFirestore,
  respondDrawInFirestore,
  respondToChallenge,
  runBotTurnInFirestore,
  saveGameReviewToFirestore,
  saveSolvedPuzzleToFirestore,
  sendChallengeToUser,
  sendPlayerChatAndMaybeBotReply,
  setPresence,
  settleMyEloForGame,
  subscribeChallenges,
  subscribeGameRoom,
  subscribeLeaderboard,
  subscribeMyGameReviews,
  subscribeMyGames,
  subscribeMyProfile,
  subscribeMySolvedPuzzles,
  subscribeOnlinePlayers,
  subscribeRecentMatches,
  submitMoveToFirestore,
  syncMyPublicProfileStats,
  updateUserBoardPreferences,
  updateUserLocale,
  type GameDocSnapshot,
} from '@/lib/firestore-chess';
import { buildSafePgnFromMoves } from '@/lib/game-analyzer';
import { loadAcademyProgress } from '@/lib/academy-types';
import { computePublicProfileStats } from '@/lib/profile-stats';
import { DAILY_PUZZLES, getPuzzleById } from '@/lib/puzzles';
import { UsernameGateModal } from './UsernameGateModal';
import { LobbyView, type LobbyTab } from './LobbyView';
import { PuzzleLobby } from './PuzzleLobby';
import { GameWorkspace } from './GameWorkspace';
import { CoachReviewStudio } from './CoachReviewStudio';
import { StatsDashboard } from './StatsDashboard';
import { IncomingChallengeToast } from './IncomingChallengeToast';
import { LanguagePicker } from './LanguagePicker';
import { BoardThemeProvider } from './BoardThemeContext';
import { BoardStylePicker } from './BoardStylePicker';
import { ChessTitleBadge } from './ChessTitleBadge';
import { AcademyView } from './AcademyView';
import { PlayerAvatar } from './PlayerAvatar';
import { PlayerProfileView } from './PlayerProfileView';

interface QueuedMoveEntry {
  id: string;
  gameId: string;
  ply: number;
  branchFromPly?: number;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  fen: string;
  pgn: string;
  turn: PieceColor;
  move: GameMove;
  isGameOver: boolean;
}

interface OptimisticResignEntry {
  gameId: string;
  winner: PieceColor;
  endReason: string;
}

export function ChessApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [loadedProfileUid, setLoadedProfileUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<PlayerSummary | null>(null);
  const [offlineGuestMode, setOfflineGuestMode] = useState(false);
  const [localGamesById, setLocalGamesById] = useState<Record<string, GameState>>({});
  const localGamesByIdRef = useRef<Record<string, GameState>>({});

  const [connecting, setConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [gameError, setGameError] = useState<string | null>(null);
  const [runtimeFatalError, setRuntimeFatalError] = useState<Error | null>(null);

  const [rawOnlinePlayers, setRawOnlinePlayers] = useState<PlayerSummary[]>([]);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const [leaderboard, setLeaderboard] = useState<PlayerSummary[]>([]);
  const [recentMatches, setRecentMatches] = useState<RecentMatchSummary[]>([]);
  const [incomingChallenges, setIncomingChallenges] = useState<Challenge[]>([]);
  const [outgoingChallenges, setOutgoingChallenges] = useState<Challenge[]>([]);

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [activeGameDoc, setActiveGameDoc] = useState<GameDocSnapshot | null>(null);
  const [activeMovesState, setActiveMovesState] = useState<{
    gameId: string;
    moves: GameMove[];
  }>({ gameId: '', moves: [] });
  const [activeMessagesState, setActiveMessagesState] = useState<{
    gameId: string;
    messages: ChatMessage[];
  }>({ gameId: '', messages: [] });

  const [viewMode, setViewMode] = useState<'lobby' | 'game' | 'coach' | 'stats' | 'puzzles' | 'academy' | 'profile'>('lobby');
  const [workspaceMode, setWorkspaceMode] = useState<'match' | 'puzzle'>('match');
  const [activePuzzleId, setActivePuzzleId] = useState<string | null>(null);
  const [localSolvedPuzzleIds, setLocalSolvedPuzzleIds] = useState<string[]>([]);
  const [firestoreSolvedPuzzleIds, setFirestoreSolvedPuzzleIds] = useState<string[]>([]);
  const [firestoreSolvedPuzzles, setFirestoreSolvedPuzzles] = useState<SolvedPuzzleRecord[]>([]);
  const [profileTargetUid, setProfileTargetUid] = useState<string | null>(null);
  const [profilePreviousView, setProfilePreviousView] = useState<'lobby' | 'game' | 'coach' | 'stats' | 'puzzles' | 'academy'>('lobby');
  const [viewedProfileState, setViewedProfileState] = useState<{
    uid: string;
    profile: PlayerSummary | null;
    stats: PublicProfileStats | null;
    loaded: boolean;
  } | null>(null);
  const [opponentAvatarMap, setOpponentAvatarMap] = useState<
    Record<string, { photoUrl?: string; avatarVersion?: number }>
  >({});
  const lastSyncedPublicStatsHashRef = useRef<string>('');
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('challenge');
  const [savedReviews, setSavedReviews] = useState<SavedGameReview[]>([]);
  const [offlineSavedReviews, setOfflineSavedReviews] = useState<SavedGameReview[]>([]);
  const [coachTargetGame, setCoachTargetGame] = useState<GameState | null>(null);
  const [coachTargetPgn, setCoachTargetPgn] = useState<{
    pgn: string;
    playerColor: PieceColor;
    id?: string;
  } | null>(null);
  const [coachSessionKey, setCoachSessionKey] = useState(0);
  const [liveClock, setLiveClock] = useState<{ gameId: string; w: number; b: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [inviteTarget, setInviteTarget] = useState('');
  const [selectedLocale, setSelectedLocale] = useState<{ lang: string; country: string }>({
    lang: 'it',
    country: 'IT',
  });

  const settlingGameIdsRef = useRef<Set<string>>(new Set());
  const settledGameIdsRef = useRef<Set<string>>(new Set());
  const eloRetryCountRef = useRef<Record<string, number>>({});
  const eloRetryTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const attemptSettleGameEloRef = useRef<((uid: string, gameDoc: GameDocSnapshot) => void) | null>(null);
  const botTurnKeyRef = useRef<string>('');
  const latestGameRef = useRef<GameState | null>(null);
  const liveTimesRef = useRef<{ w: number; b: number }>({ w: 0, b: 0 });
  const activeGameIdRef = useRef<string | null>(null);
  const viewModeRef = useRef<'lobby' | 'game' | 'coach' | 'stats' | 'puzzles' | 'academy' | 'profile'>('lobby');
  const workspaceModeRef = useRef<'match' | 'puzzle'>('match');
  const profileActiveGameIdRef = useRef<string>('');
  const hasRestoredInitialGameRef = useRef(false);
  const knownActivePvpIdsRef = useRef<Set<string>>(new Set());
  const humanMoveMetaRef = useRef<{
    gameId: string;
    ply: number;
    quality: GameMove['quality'];
    captured?: string;
    inCheck: boolean;
  } | null>(null);
  const pendingLocalHumanEvalRef = useRef<{
    gameId: string;
    ply: number;
    promise: Promise<void>;
  } | null>(null);
  const localEvalControllersRef = useRef<
    Map<string, { gameId: string; plyIndex: number; controller: AbortController }>
  >(new Map());
  const [botClassByMoveKey, setBotClassByMoveKey] = useState<
    Record<
      string,
      {
        classification: NonNullable<GameMove['classification']>;
        cpLoss: number;
        quality: NonNullable<GameMove['quality']>;
      }
    >
  >({});
  const timeoutClaimedIdRef = useRef<string | null>(null);
  const timeoutClaimedGameIdsRef = useRef<Set<string>>(new Set());
  const timeoutRetryAfterRef = useRef<Record<string, number>>({});
  const prevMovesCountRef = useRef<Record<string, number>>({});
  const prevGameStatusRef = useRef<Record<string, string>>({});
  const prevChatCountRef = useRef<Record<string, number>>({});
  const prevIncomingChallengeIdsRef = useRef<Set<string>>(new Set());
  const lastLocallyPlayedMoveRef = useRef<{ gameId: string; ply: number } | null>(null);
  const isFlushingQueueRef = useRef<boolean>(false);
  const flushPromiseRef = useRef<Promise<void> | null>(null);
  const resignInFlightGameIdRef = useRef<string | null>(null);
  const resignInFlightPromiseRef = useRef<{ gameId: string; promise: Promise<void> } | null>(null);
  const rematchInFlightGameIdRef = useRef<string | null>(null);
  const [isSubmittingMove, setIsSubmittingMove] = useState(false);
  const [isResignSubmitting, setIsResignSubmitting] = useState(false);
  const [isRematchSubmitting, setIsRematchSubmitting] = useState(false);
  const [optimisticResign, setOptimisticResign] = useState<OptimisticResignEntry | null>(null);
  const optimisticResignRef = useRef<OptimisticResignEntry | null>(null);
  const authUserRef = useRef<User | null>(null);
  const profileRef = useRef<PlayerSummary | null>(null);
  const activeGameRef = useRef<GameState | null>(null);
  const activeGameDocRef = useRef<GameDocSnapshot | null>(null);
  const activeMovesStateRef = useRef<{ gameId: string; moves: GameMove[] }>({
    gameId: '',
    moves: [],
  });
  const activeLangRef = useRef<string>('it');
  const clockOffsetMsRef = useRef<number>(0);
  const pendingPresenceSentAtRef = useRef<number>(0);
  const prevProfileSeenAtRef = useRef<number>(0);
  const [optimisticMoves, setOptimisticMoves] = useState<QueuedMoveEntry[]>([]);
  const optimisticMovesRef = useRef<QueuedMoveEntry[]>([]);
  const pendingCommitQueueRef = useRef<QueuedMoveEntry[]>([]);
  const lastCommittedInFlushRef = useRef<{
    gameId: string;
    movesCount: number;
    isFromBranch?: boolean;
    fen: string;
    pgn: string;
    turn: PieceColor;
    moves: GameMove[];
    status: GameState['status'];
    whiteTimeMs: number;
    blackTimeMs: number;
  } | null>(null);

  const clearOptimisticResign = useCallback((gameId?: string) => {
    if (!optimisticResignRef.current) return;
    if (gameId && optimisticResignRef.current.gameId !== gameId) return;
    optimisticResignRef.current = null;
    setOptimisticResign(null);
  }, []);

  if (runtimeFatalError) {
    throw runtimeFatalError;
  }

  const handleListenerError = useCallback((err: Error) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      console.warn('[BioChess][Offline] Firestore listener paused while offline:', err.message);
      return;
    }
    setRuntimeFatalError(err);
  }, []);

  const commitLocalGameState = useCallback((nextGame: GameState) => {
    localGamesByIdRef.current = {
      ...localGamesByIdRef.current,
      [nextGame.id]: nextGame,
    };
    setLocalGamesById(localGamesByIdRef.current);
  }, []);

  const recordBotMoveClassification = useCallback(
    (payload: {
      gameId: string;
      plyIndex: number;
      from: string;
      to: string;
      fenAfter: string;
      classification: NonNullable<GameMove['classification']>;
      cpLoss: number;
      quality: NonNullable<GameMove['quality']>;
    }) => {
      const key = `${payload.gameId}:${payload.plyIndex}:${payload.from}:${payload.to}:${payload.fenAfter}`;
      setBotClassByMoveKey((prev) => {
        const existing = prev[key];
        if (
          existing &&
          existing.classification === payload.classification &&
          existing.cpLoss === payload.cpLoss
        ) {
          return prev;
        }
        return {
          ...prev,
          [key]: {
            classification: payload.classification,
            cpLoss: payload.cpLoss,
            quality: payload.quality,
          },
        };
      });
    },
    []
  );

  const abortLocalEvaluations = useCallback((gameId?: string, fromPlyInclusive?: number) => {
    for (const [key, entry] of localEvalControllersRef.current.entries()) {
      const matchesGame = !gameId || entry.gameId === gameId;
      const matchesPly =
        fromPlyInclusive === undefined || entry.plyIndex >= fromPlyInclusive;
      if (matchesGame && matchesPly) {
        entry.controller.abort();
        localEvalControllersRef.current.delete(key);
      }
    }
  }, []);

  const scheduleLocalMoveEvaluation = useCallback(
    (
      gameId: string,
      evalContext: LocalMoveEvalContext,
      updateHumanMeta: boolean,
      retryCount = 0
    ): Promise<void> => {
      const evalKey = `${gameId}:${evalContext.plyIndex}:${evalContext.from}:${evalContext.to}:${evalContext.fenAfter}`;
      const existing = localEvalControllersRef.current.get(evalKey);
      if (existing) {
        existing.controller.abort();
      }
      const controller = new AbortController();
      localEvalControllersRef.current.set(evalKey, {
        gameId,
        plyIndex: evalContext.plyIndex,
        controller,
      });

      return evaluatePlayedMoveWithStockfish(
        evalContext.fenBefore,
        evalContext.from,
        evalContext.to,
        evalContext.promotion,
        evalContext.lastMove,
        evalContext.plyIndex,
        { depthPreset: 'balanced', signal: controller.signal }
      )
        .then((evalRes) => {
          const tracked = localEvalControllersRef.current.get(evalKey);
          if (tracked?.controller === controller) {
            localEvalControllersRef.current.delete(evalKey);
          }
          if (controller.signal.aborted || evalRes.aborted) {
            return;
          }
          // Never persist a transient shallow fallback as a definitive Stockfish 19 classification
          if (evalRes.isDefinitive === false) {
            if (retryCount < 1) {
              const cur = localGamesByIdRef.current[gameId];
              const stillMatches =
                cur?.moves[evalContext.plyIndex]?.fen === evalContext.fenAfter &&
                cur?.moves[evalContext.plyIndex]?.from === evalContext.from &&
                cur?.moves[evalContext.plyIndex]?.to === evalContext.to;
              if (stillMatches) {
                window.setTimeout(() => {
                  if (activeGameIdRef.current !== gameId) return;
                  const latest = localGamesByIdRef.current[gameId];
                  const mv = latest?.moves[evalContext.plyIndex];
                  if (
                    mv &&
                    !mv.classification &&
                    mv.fen === evalContext.fenAfter &&
                    mv.from === evalContext.from &&
                    mv.to === evalContext.to
                  ) {
                    void scheduleLocalMoveEvaluation(
                      gameId,
                      evalContext,
                      updateHumanMeta,
                      retryCount + 1
                    );
                  }
                }, 450);
              }
            }
            return;
          }
          const cur = localGamesByIdRef.current[gameId];
          if (cur) {
            const patched = patchLocalMoveEvaluation(cur, evalContext, evalRes);
            if (patched) {
              commitLocalGameState(patched);
            }
          }
          if (
            updateHumanMeta &&
            humanMoveMetaRef.current &&
            humanMoveMetaRef.current.gameId === gameId &&
            humanMoveMetaRef.current.ply === evalContext.plyIndex + 1
          ) {
            humanMoveMetaRef.current = {
              ...humanMoveMetaRef.current,
              quality: evalRes.quality,
            };
          }
        })
        .catch(() => {
          const tracked = localEvalControllersRef.current.get(evalKey);
          if (tracked?.controller === controller) {
            localEvalControllersRef.current.delete(evalKey);
          }
        });
    },
    [commitLocalGameState]
  );

  const openGameRoom = useCallback((gameId: string) => {
    if (!gameId) return;
    if (!isLocalGameId(gameId)) {
      knownActivePvpIdsRef.current.add(gameId);
    }
    workspaceModeRef.current = 'match';
    setWorkspaceMode('match');
    if (activeGameIdRef.current === gameId) {
      viewModeRef.current = 'game';
      setViewMode('game');
      return;
    }
    if (activeGameIdRef.current && activeGameIdRef.current !== gameId) {
      abortLocalEvaluations(activeGameIdRef.current);
    }
    activeGameIdRef.current = gameId;
    viewModeRef.current = 'game';
    activeGameDocRef.current = null;
    activeMovesStateRef.current = { gameId: '', moves: [] };
    botTurnKeyRef.current = '';
    pendingLocalHumanEvalRef.current = null;
    lastLocallyPlayedMoveRef.current = null;
    isFlushingQueueRef.current = false;
    flushPromiseRef.current = null;
    resignInFlightGameIdRef.current = null;
    resignInFlightPromiseRef.current = null;
    rematchInFlightGameIdRef.current = null;
    timeoutClaimedIdRef.current = null;
    pendingCommitQueueRef.current = [];
    optimisticMovesRef.current = [];
    lastCommittedInFlushRef.current = null;
    optimisticResignRef.current = null;
    setIsSubmittingMove(false);
    setIsResignSubmitting(false);
    setIsRematchSubmitting(false);
    setOptimisticMoves([]);
    setOptimisticResign(null);
    setLiveClock(null);
    setGameError(null);
    setActiveGameDoc(null);
    setActiveMovesState({ gameId: '', moves: [] });
    setActiveMessagesState({ gameId: '', messages: [] });
    setActiveGameId(gameId);
    setViewMode('game');
  }, [abortLocalEvaluations]);

  const attemptSettleGameElo = useCallback((uid: string, gameDoc: GameDocSnapshot) => {
    if (gameDoc.status === 'active') return;
    const isWhite = !gameDoc.whiteIsBot && gameDoc.whiteUid === uid;
    const isBlack = !gameDoc.blackIsBot && gameDoc.blackUid === uid;
    if (!isWhite && !isBlack) return;
    if ((isWhite && gameDoc.whiteEloApplied) || (isBlack && gameDoc.blackEloApplied)) {
      settledGameIdsRef.current.add(gameDoc.id);
      if (eloRetryTimersRef.current[gameDoc.id]) {
        clearTimeout(eloRetryTimersRef.current[gameDoc.id]);
        delete eloRetryTimersRef.current[gameDoc.id];
      }
      return;
    }
    if (settledGameIdsRef.current.has(gameDoc.id) || settlingGameIdsRef.current.has(gameDoc.id)) {
      return;
    }
    if (eloRetryTimersRef.current[gameDoc.id]) {
      clearTimeout(eloRetryTimersRef.current[gameDoc.id]);
      delete eloRetryTimersRef.current[gameDoc.id];
    }
    settlingGameIdsRef.current.add(gameDoc.id);

    const scheduleRetry = () => {
      const delays = [450, 1000, 2000, 3500, 6000];
      const attempt = eloRetryCountRef.current[gameDoc.id] ?? 0;
      if (attempt >= delays.length) return;
      eloRetryCountRef.current[gameDoc.id] = attempt + 1;
      const delayMs = delays[attempt];
      eloRetryTimersRef.current[gameDoc.id] = setTimeout(() => {
        delete eloRetryTimersRef.current[gameDoc.id];
        const latestAuth = authUserRef.current;
        if (!latestAuth || latestAuth.uid !== uid) return;
        attemptSettleGameEloRef.current?.(uid, gameDoc);
      }, delayMs);
    };

    void settleMyEloForGame(uid, gameDoc)
      .then((didSettle) => {
        if (didSettle) {
          settledGameIdsRef.current.add(gameDoc.id);
          delete eloRetryCountRef.current[gameDoc.id];
        } else {
          scheduleRetry();
        }
      })
      .catch((err: Error) => {
        console.error('ELO settlement warning:', err);
        if (err.message.toLowerCase().includes('permission')) {
          settledGameIdsRef.current.add(gameDoc.id);
          return;
        }
        scheduleRetry();
      })
      .finally(() => {
        settlingGameIdsRef.current.delete(gameDoc.id);
      });
  }, []);

  useEffect(() => {
    attemptSettleGameEloRef.current = attemptSettleGameElo;
  }, [attemptSettleGameElo]);

  useEffect(() => {
    const timersRef = eloRetryTimersRef.current;
    return () => {
      for (const timer of Object.values(timersRef)) {
        clearTimeout(timer);
      }
    };
  }, []);

  const profileLoaded = Boolean(authUser && loadedProfileUid === authUser.uid);
  const hasProfile = Boolean(profile);
  const activeLang = profile?.lang || selectedLocale.lang;
  const activeCountry = profile?.country || selectedLocale.country;
  const dict = useMemo(() => getUiDict(activeLang), [activeLang]);
  const offlineCopy = useMemo(() => getOfflineUiCopy(activeLang), [activeLang]);
  const guestProfile = useMemo<PlayerSummary | null>(() => {
    if (profile || !offlineGuestMode) return null;
    return {
      uid: 'local_guest',
      username: offlineCopy.offlineGuestUsername,
      elo: 300,
      wins: 0,
      losses: 0,
      draws: 0,
      status: 'online',
      activeGameId: null,
      lang: activeLang,
      country: activeCountry,
    };
  }, [profile, offlineGuestMode, offlineCopy.offlineGuestUsername, activeLang, activeCountry]);
  const effectiveProfile = profile || guestProfile;
  const isOfflineGuest = Boolean(!profile && guestProfile);
  const profileUsername = effectiveProfile?.username || '';

  useEffect(() => {
    activeLangRef.current = activeLang;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('biochess_lang', activeLang);
      } catch {
        // ignore storage restrictions
      }
      document.documentElement.lang = activeLang;
    }
  }, [activeLang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedLang = window.localStorage.getItem('biochess_lang');
      const savedCountry = window.localStorage.getItem('biochess_country');
      if (savedLang) {
        queueMicrotask(() => {
          setSelectedLocale((prev) => ({
            lang: savedLang,
            country: savedCountry || prev.country,
          }));
        });
      }
    } catch {
      // ignore storage restrictions
    }
  }, []);

  // Parse invite link ?sfida=username
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sfida = params.get('sfida');
    if (sfida) {
      queueMicrotask(() => setInviteTarget(sfida));
    }
  }, []);

  // Firebase Auth listener + handle redirect fallback result
  useEffect(() => {
    void getRedirectResult(auth).catch((err: unknown) => {
      const curDict = getUiDict(activeLangRef.current);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(curDict.errUnauthorizedDomain.replace('{host}', window.location.hostname));
      } else if (code && code !== 'auth/popup-closed-by-user') {
        setAuthError(curDict.errGoogleLoginFailed.replace('{code}', ` (${code})`));
      }
    });

    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        setOfflineGuestMode(false);
      } else {
        setProfile(null);
        setLoadedProfileUid(null);
        const keepLocalSession = isLocalGameId(activeGameIdRef.current);
        if (!keepLocalSession) {
          activeGameIdRef.current = null;
          setActiveGameId(null);
          setViewMode('lobby');
        }
        activeGameDocRef.current = null;
        activeMovesStateRef.current = { gameId: '', moves: [] };
        setActiveGameDoc(null);
        setActiveMovesState({ gameId: '', moves: [] });
        setActiveMessagesState({ gameId: '', messages: [] });
        setRawOnlinePlayers([]);
        setClockOffsetMs(0);
        setLeaderboard([]);
        setRecentMatches([]);
        setIncomingChallenges([]);
        setOutgoingChallenges([]);
        setSavedReviews([]);
        setCoachTargetGame(null);
        setCoachTargetPgn(null);
        workspaceModeRef.current = 'match';
        setWorkspaceMode('match');
        setActivePuzzleId(null);
        setLocalSolvedPuzzleIds([]);
        setFirestoreSolvedPuzzleIds([]);
        setFirestoreSolvedPuzzles([]);
        setProfileTargetUid(null);
        setViewedProfileState(null);
        hasRestoredInitialGameRef.current = false;
        knownActivePvpIdsRef.current = new Set();
        settlingGameIdsRef.current.clear();
        settledGameIdsRef.current.clear();
        for (const timer of Object.values(eloRetryTimersRef.current)) {
          clearTimeout(timer);
        }
        eloRetryTimersRef.current = {};
        eloRetryCountRef.current = {};
        isFlushingQueueRef.current = false;
        flushPromiseRef.current = null;
        resignInFlightGameIdRef.current = null;
        resignInFlightPromiseRef.current = null;
        rematchInFlightGameIdRef.current = null;
        pendingCommitQueueRef.current = [];
        optimisticMovesRef.current = [];
        lastCommittedInFlushRef.current = null;
        optimisticResignRef.current = null;
        setIsSubmittingMove(false);
        setIsResignSubmitting(false);
        setIsRematchSubmitting(false);
        setOptimisticMoves([]);
        setOptimisticResign(null);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to own profile once signed in
  useEffect(() => {
    if (!authReady || !authUser) return;
    const uid = authUser.uid;
    const unsub = subscribeMyProfile(
      uid,
      (prof) => {
        setProfile(prof);
        setLoadedProfileUid(uid);
        if (typeof prof?.lastSeenAtMs === 'number') {
          const seenAt = prof.lastSeenAtMs;
          const sentAt = pendingPresenceSentAtRef.current;
          const now = Date.now();
          if (seenAt !== prevProfileSeenAtRef.current && sentAt > 0 && now - sentAt < 5000) {
            prevProfileSeenAtRef.current = seenAt;
            pendingPresenceSentAtRef.current = 0;
            const midpoint = Math.round((sentAt + now) / 2);
            const rawOffset = seenAt - midpoint;
            const boundedOffset = Math.abs(rawOffset) > 250 && Math.abs(rawOffset) < 86400000 * 30 ? rawOffset : 0;
            clockOffsetMsRef.current = boundedOffset;
            setClockOffsetMs(boundedOffset);
          } else {
            prevProfileSeenAtRef.current = seenAt;
          }
        }
      },
      handleListenerError
    );
    return () => unsub();
  }, [authReady, authUser, handleListenerError]);

  useEffect(() => {
    activeGameIdRef.current = activeGameId;
  }, [activeGameId]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    workspaceModeRef.current = workspaceMode;
  }, [workspaceMode]);

  useEffect(() => {
    profileActiveGameIdRef.current = profile?.activeGameId || '';
  }, [profile?.activeGameId]);

  // Set online presence with heartbeat, network/visibility listeners, and unload cleanup
  useEffect(() => {
    if (!authUser || !hasProfile) return;
    const uid = authUser.uid;

    const markOnline = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      pendingPresenceSentAtRef.current = Date.now();
      void setPresence(uid, true).catch(() => {});
    };

    const markOffline = () => {
      void setPresence(uid, false).catch(() => {});
    };

    pendingPresenceSentAtRef.current = Date.now();
    void setPresence(uid, true).catch((err: Error) => {
      console.warn('[BioChess][Presence] Initial presence warning:', err);
    });

    const heartbeat = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      markOnline();
    }, 20_000);

    const presenceTick = setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 5_000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setPresenceNowMs(Date.now());
        markOnline();
      }
    };

    const handleOnline = () => {
      setPresenceNowMs(Date.now());
      markOnline();
    };

    window.addEventListener('pagehide', markOffline);
    window.addEventListener('beforeunload', markOffline);
    window.addEventListener('offline', markOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(heartbeat);
      clearInterval(presenceTick);
      window.removeEventListener('pagehide', markOffline);
      window.removeEventListener('beforeunload', markOffline);
      window.removeEventListener('offline', markOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authUser, hasProfile]);

  const onlinePlayers = useMemo(() => {
    const effectiveNow = presenceNowMs + clockOffsetMs;
    const staleThresholdMs = 55_000;
    return rawOnlinePlayers.filter(
      (p) =>
        p.status !== 'offline' &&
        typeof p.lastSeenAtMs === 'number' &&
        effectiveNow - p.lastSeenAtMs <= staleThresholdMs
    );
  }, [rawOnlinePlayers, presenceNowMs, clockOffsetMs]);

  // Subscribe to Lobby & My Games ONLY when profile exists
  useEffect(() => {
    if (!authReady || !authUser || !hasProfile) return;
    const uid = authUser.uid;

    const unsubOnline = subscribeOnlinePlayers(uid, setRawOnlinePlayers, handleListenerError);
    const unsubBoard = subscribeLeaderboard(setLeaderboard, handleListenerError);
    const unsubRecent = subscribeRecentMatches(setRecentMatches, handleListenerError);
    const unsubChallenges = subscribeChallenges(
      uid,
      (inc) => {
        for (const ch of inc) {
          if (!prevIncomingChallengeIdsRef.current.has(ch.id)) {
            soundFX.playChallenge();
          }
        }
        prevIncomingChallengeIdsRef.current = new Set(inc.map((c) => c.id));
        setIncomingChallenges(inc);
      },
      setOutgoingChallenges,
      handleListenerError
    );

    const unsubMyGames = subscribeMyGames(
      uid,
      (activeGames, unappliedFinished) => {
        const activePvpGames = activeGames.filter((g) => !g.isBotGame);

        if (!hasRestoredInitialGameRef.current) {
          hasRestoredInitialGameRef.current = true;
          for (const g of activePvpGames) {
            knownActivePvpIdsRef.current.add(g.id);
          }

          if (!activeGameIdRef.current) {
            const targetActiveId = profileActiveGameIdRef.current;
            const toRestore =
              activePvpGames[0] ||
              (targetActiveId ? activeGames.find((g) => g.id === targetActiveId) : undefined);

            if (toRestore) {
              openGameRoom(toRestore.id);
            }
          }
        } else {
          // Auto-open newly started PvP matches when user is in lobby or viewing an already finished game
          const brandNewPvp = activePvpGames.find((g) => !knownActivePvpIdsRef.current.has(g.id));
          for (const g of activePvpGames) {
            knownActivePvpIdsRef.current.add(g.id);
          }
          const isCurrentlyInActiveGame = Boolean(
            viewModeRef.current === 'game' &&
              workspaceModeRef.current === 'match' &&
              activeGameIdRef.current &&
              activeGameDocRef.current?.id === activeGameIdRef.current &&
              activeGameDocRef.current.status === 'active'
          );
          if (brandNewPvp && !isCurrentlyInActiveGame) {
            soundFX.playChallenge();
            openGameRoom(brandNewPvp.id);
          }
        }

        for (const finGame of unappliedFinished) {
          attemptSettleGameElo(uid, finGame);
        }
      },
      handleListenerError
    );

    const unsubMyReviews = subscribeMyGameReviews(uid, setSavedReviews, handleListenerError);
    const unsubMyPuzzles = subscribeMySolvedPuzzles(
      uid,
      (records) => {
        setFirestoreSolvedPuzzles(records);
        setFirestoreSolvedPuzzleIds(records.map((r) => r.puzzleId));
      },
      (err) => {
        console.warn('[BioChess][Puzzles] Solved puzzles listener warning:', err);
      }
    );

    return () => {
      unsubOnline();
      unsubBoard();
      unsubRecent();
      unsubChallenges();
      unsubMyGames();
      unsubMyReviews();
      unsubMyPuzzles();
    };
  }, [authReady, authUser, hasProfile, handleListenerError, attemptSettleGameElo, openGameRoom]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    queueMicrotask(() => {
      setOfflineSavedReviews(loadLocalOfflineReviews());
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (authUser && hasProfile) {
      try {
        const raw = window.localStorage.getItem(`biochess_solved_puzzles_${authUser.uid}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            queueMicrotask(() => {
              setLocalSolvedPuzzleIds(parsed.filter((v): v is string => typeof v === 'string'));
            });
          }
        }
      } catch {
        // ignore storage errors
      }
    } else if (offlineGuestMode) {
      queueMicrotask(() => {
        setLocalSolvedPuzzleIds(loadLocalGuestSolvedPuzzles());
      });
    }
  }, [authUser, hasProfile, offlineGuestMode]);

  const solvedPuzzleIds = useMemo(
    () => new Set<string>([...localSolvedPuzzleIds, ...firestoreSolvedPuzzleIds]),
    [localSolvedPuzzleIds, firestoreSolvedPuzzleIds]
  );

  const mergedSavedReviews = useMemo(() => {
    if (!authUser || !hasProfile) return offlineSavedReviews;
    if (offlineSavedReviews.length === 0) return savedReviews;
    const seen = new Set(savedReviews.map((r) => r.id));
    return [...savedReviews, ...offlineSavedReviews.filter((r) => !seen.has(r.id))];
  }, [authUser, hasProfile, savedReviews, offlineSavedReviews]);

  const ownProfileStats = useMemo<PublicProfileStats | null>(() => {
    if (!effectiveProfile) return null;
    const uid = authUser?.uid || effectiveProfile.uid || 'local_guest';
    const academyProgress =
      typeof window !== 'undefined'
        ? loadAcademyProgress(authUser?.uid)
        : {
            completedLessonIds: [],
            streakDays: 0,
            lastPracticeDate: null,
            lastLessonId: null,
            xp: 0,
          };
    const mergedPuzzles: SolvedPuzzleRecord[] =
      firestoreSolvedPuzzles.length > 0
        ? firestoreSolvedPuzzles
        : Array.from(solvedPuzzleIds).map((id) => ({
            puzzleId: id,
            attempts: 1,
            solvedAtMs: Date.now(),
          }));
    return computePublicProfileStats({
      uid,
      profile: effectiveProfile,
      reviews: mergedSavedReviews,
      solvedPuzzles: mergedPuzzles,
      academyProgress,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveProfile, authUser?.uid, mergedSavedReviews, firestoreSolvedPuzzles, solvedPuzzleIds, viewMode]);

  useEffect(() => {
    if (!authUser || !profile || !ownProfileStats) return;
    const hashObj = { ...ownProfileStats, updatedAtMs: 0 };
    const hash = JSON.stringify(hashObj);
    if (hash === lastSyncedPublicStatsHashRef.current) return;
    const timer = window.setTimeout(() => {
      lastSyncedPublicStatsHashRef.current = hash;
      void syncMyPublicProfileStats(authUser.uid, ownProfileStats);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [authUser, profile, ownProfileStats]);

  const openPlayerProfile = useCallback(
    (targetUid?: string) => {
      const resolvedUid = targetUid || authUser?.uid || effectiveProfile?.uid || 'local_guest';
      if (viewModeRef.current !== 'profile') {
        setProfilePreviousView(viewModeRef.current);
      }
      setProfileTargetUid(resolvedUid);
      setViewMode('profile');
    },
    [authUser?.uid, effectiveProfile?.uid]
  );

  useEffect(() => {
    if (viewMode !== 'profile' || !profileTargetUid) return;
    const isOwn = Boolean(
      (authUser?.uid && profileTargetUid === authUser.uid) ||
        profileTargetUid === effectiveProfile?.uid
    );
    if (isOwn) return;

    let cancelled = false;
    const targetUid = profileTargetUid;

    Promise.all([
      fetchUserProfile(targetUid),
      fetchPublicProfileStats(targetUid),
    ])
      .then(([prof, stats]) => {
        if (cancelled) return;
        setViewedProfileState({
          uid: targetUid,
          profile: prof,
          stats,
          loaded: true,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setViewedProfileState({
          uid: targetUid,
          profile: null,
          stats: null,
          loaded: true,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [viewMode, profileTargetUid, authUser?.uid, effectiveProfile?.uid]);

  const playerAvatarsByUid = useMemo(() => {
    const map: Record<string, { photoUrl?: string; avatarVersion?: number }> = {
      ...opponentAvatarMap,
    };
    for (const p of onlinePlayers) {
      if (p.uid && (p.photoUrl || typeof p.avatarVersion === 'number')) {
        map[p.uid] = { photoUrl: p.photoUrl, avatarVersion: p.avatarVersion };
      }
    }
    for (const p of leaderboard) {
      if (p.uid && (p.photoUrl || typeof p.avatarVersion === 'number')) {
        map[p.uid] = { photoUrl: p.photoUrl, avatarVersion: p.avatarVersion };
      }
    }
    if (effectiveProfile?.uid) {
      map[effectiveProfile.uid] = {
        photoUrl: effectiveProfile.photoUrl,
        avatarVersion: effectiveProfile.avatarVersion,
      };
    }
    return map;
  }, [opponentAvatarMap, onlinePlayers, leaderboard, effectiveProfile]);

  useEffect(() => {
    if (!activeGameDoc || activeGameDoc.isBotGame || !authUser) return;
    const candidateUids = [activeGameDoc.whiteUid, activeGameDoc.blackUid].filter(
      (u) => u && u !== authUser.uid && u !== 'bot'
    );
    for (const oppUid of candidateUids) {
      if (opponentAvatarMap[oppUid]) continue;
      if (
        onlinePlayers.some((p) => p.uid === oppUid && (p.photoUrl || typeof p.avatarVersion === 'number')) ||
        leaderboard.some((p) => p.uid === oppUid && (p.photoUrl || typeof p.avatarVersion === 'number'))
      ) {
        continue;
      }
      fetchUserProfile(oppUid).then((prof) => {
        if (!prof?.uid) return;
        setOpponentAvatarMap((prev) => ({
          ...prev,
          [prof.uid!]: { photoUrl: prof.photoUrl, avatarVersion: prof.avatarVersion },
        }));
      });
    }
  }, [activeGameDoc, authUser, onlinePlayers, leaderboard, opponentAvatarMap]);

  const activePuzzle = useMemo(() => getPuzzleById(activePuzzleId), [activePuzzleId]);

  const handlePuzzleSolved = useCallback(
    (puzzleId: string, attempts: number) => {
      if (authUser) {
        setLocalSolvedPuzzleIds((prev) => {
          if (prev.includes(puzzleId)) return prev;
          const next = [...prev, puzzleId];
          if (typeof window !== 'undefined') {
            try {
              window.localStorage.setItem(
                `biochess_solved_puzzles_${authUser.uid}`,
                JSON.stringify(next)
              );
            } catch {
              // ignore storage errors
            }
          }
          return next;
        });
        void saveSolvedPuzzleToFirestore(authUser.uid, puzzleId, attempts).catch((err: Error) => {
          console.warn('[BioChess][Puzzles] Save solved puzzle warning:', err);
        });
      } else {
        setLocalSolvedPuzzleIds(saveLocalGuestSolvedPuzzle(puzzleId));
      }
    },
    [authUser]
  );

  // Settle ELO immediately when activeGameDoc finishes (even if user has >500 historical games)
  useEffect(() => {
    if (!authReady || !authUser || !hasProfile || !activeGameDoc) return;
    if (activeGameDoc.status === 'active') return;
    attemptSettleGameElo(authUser.uid, activeGameDoc);
  }, [authReady, authUser, hasProfile, activeGameDoc, attemptSettleGameElo]);

  // Subscribe to active Firestore game room ONLY for online Firestore games
  useEffect(() => {
    if (!authReady || !authUser || !hasProfile || !activeGameId || isLocalGameId(activeGameId)) {
      return;
    }

    const roomGameId = activeGameId;
    botTurnKeyRef.current = '';

    const unsub = subscribeGameRoom(
      roomGameId,
      (docSnap) => {
        if (activeGameIdRef.current !== roomGameId) return;
        setActiveGameDoc(docSnap);
        if (docSnap?.rematchGameId && docSnap.rematchGameId !== roomGameId) {
          openGameRoom(docSnap.rematchGameId);
          soundFX.playChallenge();
        }
      },
      (moves) => {
        if (activeGameIdRef.current !== roomGameId) return;
        setActiveMovesState({ gameId: roomGameId, moves });
      },
      (messages) => {
        if (activeGameIdRef.current !== roomGameId) return;
        setActiveMessagesState({ gameId: roomGameId, messages });
      },
      handleListenerError
    );

    return () => unsub();
  }, [authReady, authUser, hasProfile, activeGameId, handleListenerError, openGameRoom]);

  const activeLocalGame: GameState | null = useMemo(() => {
    if (!activeGameId || !isLocalGameId(activeGameId)) return null;
    return localGamesById[activeGameId] || null;
  }, [activeGameId, localGamesById]);

  const activeGame: GameState | null = useMemo(() => {
    if (activeLocalGame) return activeLocalGame;
    if (!activeGameId || !activeGameDoc || activeGameDoc.id !== activeGameId) return null;
    const safeDocMovesCount =
      typeof activeGameDoc.movesCount === 'number' && Number.isFinite(activeGameDoc.movesCount)
        ? Math.max(0, Math.round(activeGameDoc.movesCount))
        : 0;
    const rawMoves =
      activeMovesState.gameId === activeGameId && Array.isArray(activeMovesState.moves)
        ? activeMovesState.moves
        : [];
    const baseMoves = rawMoves.slice(0, safeDocMovesCount);
    const messages =
      activeMessagesState.gameId === activeGameId && Array.isArray(activeMessagesState.messages)
        ? activeMessagesState.messages
        : [];
    const assembled = assembleGameState(activeGameDoc, baseMoves, messages);
    let resultState: GameState = assembled;

    const queuedForGame = optimisticMoves.filter((q) => q.gameId === activeGameId);
    if (queuedForGame.length > 0) {
      let lastBranchIdx = -1;
      for (let i = queuedForGame.length - 1; i >= 0; i--) {
        if (queuedForGame[i].branchFromPly !== undefined) {
          lastBranchIdx = i;
          break;
        }
      }
      if (lastBranchIdx >= 0) {
        const branchStart = Math.max(0, queuedForGame[lastBranchIdx].branchFromPly ?? 0);
        const branchTail = queuedForGame.slice(lastBranchIdx);
        const latestBranch = branchTail[branchTail.length - 1];
        const nextMoves = [...baseMoves.slice(0, branchStart), ...branchTail.map((q) => q.move)];
        resultState = {
          ...assembled,
          fen: latestBranch?.fen || assembled.fen,
          pgn:
            (typeof latestBranch?.pgn === 'string' && latestBranch.pgn) ||
            buildSafePgnFromMoves(nextMoves, assembled.pgn),
          turn: latestBranch?.turn || assembled.turn,
          status: 'active',
          moves: nextMoves,
        };
      } else if (assembled.status === 'active') {
        const unseenMoves = queuedForGame
          .filter((q) => q.ply > baseMoves.length)
          .map((q) => q.move);
        const uncommitted = queuedForGame.filter((q) => q.ply > safeDocMovesCount);
        const latestUncommitted =
          uncommitted.length > 0 ? uncommitted[uncommitted.length - 1] : null;
        const nextMoves = unseenMoves.length > 0 ? [...baseMoves, ...unseenMoves] : baseMoves;

        if (unseenMoves.length > 0 || latestUncommitted) {
          resultState = {
            ...assembled,
            fen: latestUncommitted?.fen || assembled.fen,
            pgn:
              (typeof latestUncommitted?.pgn === 'string' && latestUncommitted.pgn) ||
              buildSafePgnFromMoves(nextMoves, assembled.pgn),
            turn: latestUncommitted?.turn || assembled.turn,
            moves: nextMoves,
          };
        }
      }
    }

    if (resultState.moves.length > 0 && !resultState.pgn.trim()) {
      resultState = {
        ...resultState,
        pgn: buildSafePgnFromMoves(resultState.moves, resultState.pgn),
      };
    }

    if (
      optimisticResign &&
      optimisticResign.gameId === activeGameId &&
      resultState.status === 'active'
    ) {
      resultState = {
        ...resultState,
        status: 'resigned',
        winner: optimisticResign.winner,
        endReason: optimisticResign.endReason,
        drawOfferBy: null,
      };
    }

    if (resultState.isBotGame && resultState.moves.length > 0) {
      let changed = false;
      const enrichedMoves = resultState.moves.map((m, idx) => {
        if (m.classification) return m;
        const entry =
          botClassByMoveKey[`${resultState.id}:${idx}:${m.from}:${m.to}:${m.fen}`];
        if (!entry) return m;
        changed = true;
        return {
          ...m,
          quality: entry.quality,
          classification: entry.classification,
          cpLoss: entry.cpLoss,
        };
      });
      if (changed) {
        resultState = { ...resultState, moves: enrichedMoves };
      }
    }

    return resultState;
  }, [
    activeLocalGame,
    activeGameId,
    activeGameDoc,
    activeMovesState,
    activeMessagesState,
    optimisticMoves,
    optimisticResign,
    botClassByMoveKey,
  ]);

  // Prune optimistic moves once Firestore doc & moves subcollection snapshots have caught up
  useEffect(() => {
    const docId = activeGameDoc?.id || '';
    const docMoves = activeGameDoc?.movesCount ?? 0;
    const docStatus = activeGameDoc?.status || 'active';
    const docFen = activeGameDoc?.fen || '';
    const subMoves =
      activeMovesState.gameId === activeGameId ? activeMovesState.moves : [];
    const subMovesLen = subMoves.length;
    const isDummyDoc = Boolean(activeGameDoc?.isBotGame && activeGameDoc?.botId === 'dummy');

    if (
      lastCommittedInFlushRef.current &&
      (!activeGameId ||
        lastCommittedInFlushRef.current.gameId !== activeGameId ||
        (docId === activeGameId &&
          (lastCommittedInFlushRef.current.isFromBranch
            ? docMoves === lastCommittedInFlushRef.current.movesCount &&
              docFen === lastCommittedInFlushRef.current.fen
            : docMoves >= lastCommittedInFlushRef.current.movesCount)))
    ) {
      lastCommittedInFlushRef.current = null;
    }

    const filtered = optimisticMovesRef.current.filter((q) => {
      if (!activeGameId || q.gameId !== activeGameId) return false;
      if (docId === activeGameId) {
        if (q.branchFromPly !== undefined) {
          const committedBranchMatches =
            docMoves >= q.ply &&
            subMovesLen >= q.ply &&
            subMoves[q.ply - 1]?.fen === q.fen;
          if (committedBranchMatches) return false;
          return true;
        }
        const hasUncommittedBranchBefore = optimisticMovesRef.current.some(
          (b) =>
            b.gameId === q.gameId &&
            b.branchFromPly !== undefined &&
            b.ply <= q.ply &&
            !(
              docMoves >= b.ply &&
              subMovesLen >= b.ply &&
              subMoves[b.ply - 1]?.fen === b.fen
            )
        );
        if (hasUncommittedBranchBefore) return true;
        if (docStatus !== 'active' && !isDummyDoc && subMovesLen >= docMoves) return false;
        if (q.ply <= docMoves && q.ply <= subMovesLen) return false;
      }
      return true;
    });

    const shouldClearOptimisticResign = Boolean(
      optimisticResignRef.current &&
        (!activeGameId ||
          optimisticResignRef.current.gameId !== activeGameId ||
          (docId === activeGameId && docStatus !== 'active'))
    );
    const shouldPruneMoves = filtered.length !== optimisticMovesRef.current.length;

    if (shouldPruneMoves) {
      optimisticMovesRef.current = filtered;
    }
    if (shouldClearOptimisticResign) {
      optimisticResignRef.current = null;
    }

    if (shouldPruneMoves || shouldClearOptimisticResign) {
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        if (shouldPruneMoves) {
          setOptimisticMoves(filtered);
        }
        if (shouldClearOptimisticResign) {
          setOptimisticResign(null);
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [
    activeGameId,
    activeGameDoc?.id,
    activeGameDoc?.movesCount,
    activeGameDoc?.status,
    activeGameDoc?.fen,
    activeGameDoc?.isBotGame,
    activeGameDoc?.botId,
    activeMovesState.gameId,
    activeMovesState.moves,
  ]);

  // Audio FX for moves, game end, and opponent chat messages
  useEffect(() => {
    if (!activeGame) return;
    const gId = activeGame.id;
    const prevCount = prevMovesCountRef.current[gId] ?? activeGame.moves.length;
    const prevStatus = prevGameStatusRef.current[gId] ?? activeGame.status;
    const alreadyPlayedLocally =
      lastLocallyPlayedMoveRef.current?.gameId === gId &&
      lastLocallyPlayedMoveRef.current?.ply === activeGame.moves.length;

    if (activeGame.moves.length > prevCount) {
      const lastMove = activeGame.moves[activeGame.moves.length - 1];

      if (!alreadyPlayedLocally) {
        const isCapture = Boolean(lastMove?.captured);
        const isCheck = Boolean(lastMove?.san.includes('+') || lastMove?.san.includes('#'));
        const isCastle = lastMove?.san === 'O-O' || lastMove?.san === 'O-O-O';
        const isPromote = Boolean(lastMove?.promotion);

        if (activeGame.status !== 'active') {
          soundFX.playGameOver(true);
        } else if (isCheck) {
          soundFX.playCheck(isCapture);
        } else if (isCastle) {
          soundFX.playCastle();
        } else if (isPromote) {
          soundFX.playPromote();
        } else if (isCapture) {
          soundFX.playCapture();
        } else {
          soundFX.playOpponentMove();
        }
      }
    } else if (prevStatus === 'active' && activeGame.status !== 'active' && !alreadyPlayedLocally) {
      soundFX.playGameOver(false);
    }

    prevMovesCountRef.current[gId] = activeGame.moves.length;
    prevGameStatusRef.current[gId] = activeGame.status;

    const prevChat = prevChatCountRef.current[gId] ?? activeGame.chat.length;
    if (activeGame.chat.length > prevChat) {
      const newest = activeGame.chat[activeGame.chat.length - 1];
      if (
        newest &&
        newest.kind !== 'system' &&
        newest.sender.toLowerCase() !== profileUsername.toLowerCase()
      ) {
        soundFX.playChat();
      }
    }
    prevChatCountRef.current[gId] = activeGame.chat.length;
  }, [activeGame, profileUsername]);

  const isLocalActiveGame = Boolean(activeLocalGame && activeGame?.id === activeLocalGame.id);

  const hasPendingOptimisticForActive = Boolean(
    !isLocalActiveGame &&
      activeGameId &&
      activeGameDoc &&
      optimisticMoves.some(
        (q) =>
          q.gameId === activeGameId &&
          (q.ply > activeGameDoc.movesCount ||
            q.ply >
              (activeMovesState.gameId === activeGameId ? activeMovesState.moves.length : 0))
      )
  );

  const isBoardSynced = Boolean(
    activeGame &&
      (isLocalActiveGame ||
        (activeGameDoc &&
          activeGameDoc.id === activeGame.id &&
          activeMovesState.gameId === activeGame.id &&
          activeGame.moves.length === activeGameDoc.movesCount &&
          !isSubmittingMove &&
          !hasPendingOptimisticForActive))
  );

  const activeDocMovesSynced = Boolean(
    isBoardSynced &&
      (isLocalActiveGame
        ? (activeLocalGame?.moves.length ?? 0) >= 1
        : activeGameDoc && activeGameDoc.movesCount >= 1)
  );

  const isDummyActiveGame = Boolean(activeGame?.isBotGame && activeGame?.botId === 'dummy');

  const isClockRunning = Boolean(
    activeGame &&
      activeGame.status === 'active' &&
      !isDummyActiveGame &&
      activeGame.timeControl !== 'unlimited' &&
      activeDocMovesSynced &&
      activeGame.lastMoveAt > 0
  );

  const whiteTimeMs =
    isClockRunning && liveClock && activeGame && liveClock.gameId === activeGame.id
      ? liveClock.w
      : (activeGame?.whiteTimeMs ?? 0);

  const blackTimeMs =
    isClockRunning && liveClock && activeGame && liveClock.gameId === activeGame.id
      ? liveClock.b
      : (activeGame?.blackTimeMs ?? 0);

  const confirmedCheckmate = useMemo(() => {
    if (isLocalActiveGame && activeLocalGame) {
      if (activeLocalGame.status !== 'checkmate') return null;
      const loserColor: PieceColor | null =
        activeLocalGame.winner === 'w'
          ? 'b'
          : activeLocalGame.winner === 'b'
            ? 'w'
            : activeLocalGame.turn;
      return loserColor ? { gameId: activeLocalGame.id, loserColor } : null;
    }
    if (
      !activeGameDoc ||
      activeGameDoc.id !== activeGame?.id ||
      activeGameDoc.status !== 'checkmate' ||
      activeGameDoc.hasPendingWrites
    ) {
      return null;
    }
    const loserColor: PieceColor | null =
      activeGameDoc.winner === 'w'
        ? 'b'
        : activeGameDoc.winner === 'b'
          ? 'w'
          : activeGameDoc.turn;
    return loserColor ? { gameId: activeGameDoc.id, loserColor } : null;
  }, [isLocalActiveGame, activeLocalGame, activeGameDoc, activeGame?.id]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    profileRef.current = effectiveProfile;
  }, [effectiveProfile]);

  useEffect(() => {
    latestGameRef.current = activeGame;
    activeGameRef.current = activeGame;
  }, [activeGame]);

  useEffect(() => {
    activeGameDocRef.current = activeGameDoc;
  }, [activeGameDoc]);

  useEffect(() => {
    activeMovesStateRef.current = activeMovesState;
  }, [activeMovesState]);

  useEffect(() => {
    liveTimesRef.current = { w: whiteTimeMs, b: blackTimeMs };
  }, [whiteTimeMs, blackTimeMs]);

  const clockGameId = activeGame?.id || '';
  const clockLastMoveAt = activeGame?.lastMoveAt ?? 0;
  const clockTurn = activeGame?.turn ?? 'w';
  const clockMovesCount = isLocalActiveGame
    ? (activeLocalGame?.moves.length ?? 0)
    : (activeGameDoc?.movesCount ?? 0);
  const clockBaseWhiteMs = activeGame?.whiteTimeMs ?? 0;
  const clockBaseBlackMs = activeGame?.blackTimeMs ?? 0;
  const authUid = authUser?.uid || '';

  // Live clock synchronization (drift-free using lastMoveAt) + timeout detection
  useEffect(() => {
    if (!clockGameId || !isClockRunning || clockLastMoveAt <= 0) return;

    const isLocalClock = isLocalGameId(clockGameId);

    const tick = () => {
      const syncedNow = isLocalClock ? Date.now() : Date.now() + clockOffsetMsRef.current;
      const elapsed = Math.max(0, syncedNow - clockLastMoveAt);
      const nextW = clockTurn === 'w' ? Math.max(0, clockBaseWhiteMs - elapsed) : clockBaseWhiteMs;
      const nextB = clockTurn === 'b' ? Math.max(0, clockBaseBlackMs - elapsed) : clockBaseBlackMs;
      setLiveClock({ gameId: clockGameId, w: nextW, b: nextB });

      const activeRemainingMs = clockTurn === 'w' ? nextW : nextB;
      const claimKey = `${clockGameId}:${clockTurn}:${clockMovesCount}`;
      const currentGame = latestGameRef.current;

      if (activeRemainingMs <= 0) {
        const retryAt = timeoutRetryAfterRef.current[claimKey] ?? 0;
        const alreadyClaimedGame = timeoutClaimedGameIdsRef.current.has(clockGameId);
        const alreadyClaimingKey = timeoutClaimedIdRef.current === claimKey;

        if (alreadyClaimedGame || alreadyClaimingKey) {
          return;
        }
        if (Date.now() < retryAt) {
          return;
        }

        if (
          isLocalClock &&
          currentGame &&
          currentGame.id === clockGameId &&
          currentGame.status === 'active' &&
          currentGame.turn === clockTurn &&
          currentGame.moves.length >= 1
        ) {
          timeoutClaimedIdRef.current = claimKey;
          timeoutClaimedGameIdsRef.current.add(clockGameId);
          const timedOutGame = applyLocalTimeout({
            game: currentGame,
            timedOutColor: clockTurn,
            lang: activeLangRef.current,
          });
          commitLocalGameState(timedOutGame);
          const humanColor: PieceColor = !timedOutGame.white.isBot ? 'w' : 'b';
          soundFX.playGameOver(timedOutGame.winner === humanColor);
          return;
        }

        if (
          authUid &&
          currentGame &&
          currentGame.id === clockGameId &&
          currentGame.status === 'active' &&
          currentGame.turn === clockTurn &&
          currentGame.moves.length >= 1
        ) {
          timeoutClaimedIdRef.current = claimKey;
          const timedOut: PieceColor = clockTurn;
          void claimTimeoutInFirestore(currentGame, timedOut, authUid, activeLangRef.current)
            .then((outcome) => {
              if (outcome === 'claimed') {
                timeoutClaimedGameIdsRef.current.add(clockGameId);
              } else {
                timeoutRetryAfterRef.current[claimKey] = Date.now() + 2000;
                if (timeoutClaimedIdRef.current === claimKey) {
                  timeoutClaimedIdRef.current = null;
                }
              }
            })
            .catch((err: Error) => {
              console.error('[BioChess][Timer] Timeout claim error (cooldown 3s, no crash):', {
                claimKey,
                err,
              });
              timeoutRetryAfterRef.current[claimKey] = Date.now() + 3000;
              if (timeoutClaimedIdRef.current === claimKey) {
                timeoutClaimedIdRef.current = null;
              }
            });
        }
      }
    };

    const initTimer = setTimeout(tick, 0);
    const interval = setInterval(tick, 200);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [
    clockGameId,
    clockLastMoveAt,
    clockTurn,
    clockMovesCount,
    clockBaseWhiteMs,
    clockBaseBlackMs,
    isClockRunning,
    authUid,
    commitLocalGameState,
  ]);

  const botGameId = activeGame?.id || '';
  const botGameStatus = activeGame?.status || '';
  const botGameEnabled = Boolean(
    activeGame?.isBotGame && activeGame?.botId && activeGame.botId !== 'dummy'
  );
  const botTurnNow = Boolean(
    activeGame &&
      ((activeGame.white.isBot && activeGame.turn === 'w') ||
        (activeGame.black.isBot && activeGame.turn === 'b'))
  );
  const botMovesLen = activeGame?.moves.length ?? 0;
  const docMovesCount = activeGameDoc?.movesCount ?? -1;
  const botMovesSynced = Boolean(
    botGameId &&
      (isLocalGameId(botGameId) ||
        (activeGameDoc?.id === botGameId &&
          activeMovesState.gameId === botGameId &&
          botMovesLen === docMovesCount))
  );

  // Bot turn scheduler: supports 100% local offline execution for local bot games
  useEffect(() => {
    if (!botGameId || botGameStatus !== 'active' || !botGameEnabled) return;
    const isLocalBot = isLocalGameId(botGameId);
    if (!isLocalBot && !authUid) return;
    if (!botTurnNow || !botMovesSynced) return;

    const turnKey = `${botGameId}:${botMovesLen}`;
    if (botTurnKeyRef.current === turnKey) return;

    const timer = setTimeout(() => {
      const latestGame = isLocalBot
        ? localGamesByIdRef.current[botGameId] || latestGameRef.current
        : latestGameRef.current;
      if (
        !latestGame ||
        latestGame.id !== botGameId ||
        latestGame.status !== 'active' ||
        latestGame.moves.length !== botMovesLen
      ) {
        return;
      }
      const botColor: PieceColor = latestGame.white.isBot ? 'w' : 'b';
      const botRemainingMs = botColor === 'w' ? liveTimesRef.current.w : liveTimesRef.current.b;
      if (
        latestGame.timeControl !== 'unlimited' &&
        latestGame.moves.length >= 1 &&
        botRemainingMs <= 0
      ) {
        return;
      }

      if (botTurnKeyRef.current === turnKey) return;
      botTurnKeyRef.current = turnKey;

      const meta =
        humanMoveMetaRef.current &&
        humanMoveMetaRef.current.gameId === botGameId &&
        humanMoveMetaRef.current.ply === botMovesLen
          ? humanMoveMetaRef.current
          : undefined;

      if (isLocalBot) {
        void (async () => {
          const pendingEval = pendingLocalHumanEvalRef.current;
          if (pendingEval && pendingEval.gameId === botGameId && pendingEval.ply === botMovesLen) {
            await Promise.race([
              pendingEval.promise,
              new Promise<void>((resolve) => setTimeout(resolve, 2500)),
            ]);
          }

          const freshGame = localGamesByIdRef.current[botGameId] || latestGameRef.current;
          if (
            !freshGame ||
            freshGame.id !== botGameId ||
            freshGame.status !== 'active' ||
            freshGame.moves.length !== botMovesLen
          ) {
            if (botTurnKeyRef.current === turnKey) {
              botTurnKeyRef.current = '';
            }
            return;
          }

          const freshMeta =
            humanMoveMetaRef.current &&
            humanMoveMetaRef.current.gameId === botGameId &&
            humanMoveMetaRef.current.ply === botMovesLen
              ? humanMoveMetaRef.current
              : undefined;

          const res = applyLocalBotMove({
            game: freshGame,
            liveWhiteMs: liveTimesRef.current.w,
            liveBlackMs: liveTimesRef.current.b,
            humanLastMoveMeta: freshMeta,
            deferEvaluation: true,
            lang: activeLangRef.current,
          });
          if (!res.moved) {
            if (botTurnKeyRef.current === turnKey) {
              botTurnKeyRef.current = '';
            }
            return;
          }
          const nextMoves = res.nextGame.moves;
          const lastMove = nextMoves[nextMoves.length - 1];
          lastLocallyPlayedMoveRef.current = { gameId: botGameId, ply: nextMoves.length };
          if (res.nextGame.status !== 'active') {
            soundFX.playGameOver(res.nextGame.winner !== botColor);
          } else if (res.inCheck) {
            soundFX.playCheck(Boolean(res.captured));
          } else if (lastMove?.san === 'O-O' || lastMove?.san === 'O-O-O') {
            soundFX.playCastle();
          } else if (lastMove?.promotion) {
            soundFX.playPromote();
          } else if (res.captured) {
            soundFX.playCapture();
          } else {
            soundFX.playOpponentMove();
          }
          commitLocalGameState(res.nextGame);
          void scheduleLocalMoveEvaluation(botGameId, res.evalContext, false);
        })();
        return;
      }

      void runBotTurnInFirestore({
        game: latestGame,
        uid: authUid,
        liveWhiteMs: liveTimesRef.current.w,
        liveBlackMs: liveTimesRef.current.b,
        humanLastMoveMeta: meta,
        lang: activeLangRef.current,
        onMoveClassified: recordBotMoveClassification,
      })
        .then((submitted) => {
          if (!submitted && botTurnKeyRef.current === turnKey) {
            botTurnKeyRef.current = '';
          }
        })
        .catch((err: Error) => {
          if (botTurnKeyRef.current === turnKey) {
            botTurnKeyRef.current = '';
          }
          console.error('Bot move warning:', err);
        });
    }, 580);

    return () => clearTimeout(timer);
  }, [
    authUid,
    botGameId,
    botGameStatus,
    botGameEnabled,
    botTurnNow,
    botMovesLen,
    botMovesSynced,
    commitLocalGameState,
    recordBotMoveClassification,
    scheduleLocalMoveEvaluation,
  ]);

  async function handleGoogleSignIn() {
    setAuthError(null);
    setConnecting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setOfflineGuestMode(false);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      const curDict = getUiDict(activeLangRef.current);
      if (code === 'auth/popup-blocked') {
        if (typeof window !== 'undefined' && window.self === window.top) {
          try {
            await signInWithRedirect(auth, googleProvider);
            return;
          } catch {
            // fall through to clear message
          }
        }
        setAuthError(curDict.errPopupBlocked);
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(curDict.errUnauthorizedDomain.replace('{host}', host));
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setAuthError(curDict.errGoogleAuthDisabled);
        return;
      }
      console.error('Google Sign-In error:', code, err);
      setAuthError(
        curDict.errGoogleLoginFailed.replace('{code}', code ? ` (${code})` : '')
      );
    } finally {
      setConnecting(false);
    }
  }

  function handleEnterOfflineMode() {
    setAuthError(null);
    setChallengeError(null);
    setOfflineGuestMode(true);
    setLobbyTab('bots');
    viewModeRef.current = 'lobby';
    setViewMode('lobby');
  }

  function handleLocaleChange(opt: WorldLocaleOption) {
    setSelectedLocale({ lang: opt.lang, country: opt.country });
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('biochess_lang', opt.lang);
        window.localStorage.setItem('biochess_country', opt.country);
      } catch {
        // ignore storage restrictions
      }
    }
    if (authUser && profile) {
      setProfile((prev) => (prev ? { ...prev, lang: opt.lang, country: opt.country } : prev));
      void updateUserLocale(authUser.uid, opt.lang, opt.country).catch((err: Error) => {
        console.warn('[BioChess][Locale] Failed to sync locale preference:', err);
      });
    }
  }

  const handleBoardPreferencesSync = useCallback(
    (prefs: { boardTheme?: BoardThemeId; pieceSet?: PieceSetId }) => {
      const uid = authUserRef.current?.uid;
      if (!uid) return;
      setProfile((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ...(prefs.boardTheme ? { boardTheme: prefs.boardTheme } : {}),
          ...(prefs.pieceSet ? { pieceSet: prefs.pieceSet } : {}),
        };
      });
      void updateUserBoardPreferences(uid, prefs).catch((err: Error) => {
        console.warn('[BioChess][StyleSync] Failed to save board preferences:', err);
      });
    },
    []
  );

  async function handleCreateProfile(username: string) {
    if (!authUser) return;
    setAuthError(null);
    setConnecting(true);
    try {
      const res = await registerBioChessUsername(
        authUser.uid,
        username,
        selectedLocale.lang,
        selectedLocale.country
      );
      if (!res.ok) {
        setAuthError(res.error);
      } else {
        setProfile(res.profile);
      }
    } catch (err) {
      setRuntimeFatalError(err as Error);
    } finally {
      setConnecting(false);
    }
  }

  async function handleLogout() {
    if (authUser && profile) {
      try {
        await setPresence(authUser.uid, false);
      } catch {
        // ignore cleanup failure on logout
      }
    }
    await signOut(auth);
    setOfflineGuestMode(false);
    activeGameIdRef.current = null;
    activeGameDocRef.current = null;
    setProfile(null);
    setActiveGameId(null);
    setViewMode('lobby');
  }

  function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    soundFX.setMuted(next);
  }

  const flushMoveQueue = useCallback(() => {
    if (flushPromiseRef.current) return flushPromiseRef.current;
    if (isFlushingQueueRef.current) return Promise.resolve();

    isFlushingQueueRef.current = true;
    setIsSubmittingMove(true);

    const runFlush = (async () => {
      try {
        while (pendingCommitQueueRef.current.length > 0) {
          const item = pendingCommitQueueRef.current[0];
          const currentUser = authUserRef.current;
          const docSnap = activeGameDocRef.current;
          const movesSnap = activeMovesStateRef.current;

          if (!currentUser || !docSnap || docSnap.id !== item.gameId) {
            pendingCommitQueueRef.current = pendingCommitQueueRef.current.filter(
              (q) => q.gameId !== item.gameId
            );
            optimisticMovesRef.current = optimisticMovesRef.current.filter(
              (q) => q.gameId !== item.gameId
            );
            setOptimisticMoves([...optimisticMovesRef.current]);
            continue;
          }

          const safeDocMovesCount =
            typeof docSnap.movesCount === 'number' && Number.isFinite(docSnap.movesCount)
              ? Math.max(0, Math.round(docSnap.movesCount))
              : 0;
          const baseMoves =
            movesSnap.gameId === docSnap.id && Array.isArray(movesSnap.moves)
              ? movesSnap.moves.slice(0, safeDocMovesCount)
              : [];
          let commitGame = assembleGameState(docSnap, baseMoves, []);
          let expectedMovesCount = safeDocMovesCount;
          const isDummyMode = Boolean(commitGame.isBotGame && commitGame.botId === 'dummy');
          const isBranchItem = isDummyMode && item.branchFromPly !== undefined;

          if (isBranchItem) {
            lastCommittedInFlushRef.current = null;
          } else {
            const cachedFlush = lastCommittedInFlushRef.current;
            if (
              cachedFlush &&
              cachedFlush.gameId === item.gameId &&
              (cachedFlush.movesCount > expectedMovesCount ||
                (cachedFlush.isFromBranch &&
                  cachedFlush.movesCount < expectedMovesCount &&
                  cachedFlush.fen !== docSnap.fen))
            ) {
              commitGame = {
                ...commitGame,
                fen: cachedFlush.fen,
                pgn: cachedFlush.pgn,
                turn: cachedFlush.turn,
                moves: cachedFlush.moves,
                status: cachedFlush.status,
                whiteTimeMs: cachedFlush.whiteTimeMs,
                blackTimeMs: cachedFlush.blackTimeMs,
              };
              expectedMovesCount = cachedFlush.movesCount;
            }
          }

          const canCommitBranchEndedDummy =
            isBranchItem &&
            (commitGame.status === 'checkmate' ||
              commitGame.status === 'stalemate' ||
              commitGame.status === 'draw');

          if (commitGame.status !== 'active' && !canCommitBranchEndedDummy) {
            pendingCommitQueueRef.current = pendingCommitQueueRef.current.filter(
              (q) => q.gameId !== item.gameId
            );
            optimisticMovesRef.current = optimisticMovesRef.current.filter(
              (q) => q.gameId !== item.gameId
            );
            setOptimisticMoves([...optimisticMovesRef.current]);
            continue;
          }

          let liveWhiteMs = commitGame.whiteTimeMs;
          let liveBlackMs = commitGame.blackTimeMs;
          if (
            !isDummyMode &&
            commitGame.timeControl !== 'unlimited' &&
            expectedMovesCount >= 1 &&
            commitGame.lastMoveAt > 0
          ) {
            const moveInstantMs = item.move.timestamp > 0 ? item.move.timestamp : Date.now();
            const syncedNow = moveInstantMs + clockOffsetMsRef.current;
            const elapsed = Math.max(0, syncedNow - commitGame.lastMoveAt);
            if (commitGame.turn === 'w') {
              liveWhiteMs = Math.max(0, commitGame.whiteTimeMs - elapsed);
            } else {
              liveBlackMs = Math.max(0, commitGame.blackTimeMs - elapsed);
            }
          }

          try {
            const res = await submitMoveToFirestore({
              game: commitGame,
              uid: currentUser.uid,
              from: item.from,
              to: item.to,
              promotion: item.promotion,
              liveWhiteMs,
              liveBlackMs,
              expectedMovesCount,
              branchFromPly: isBranchItem ? item.branchFromPly : undefined,
              lang: activeLangRef.current,
            });

            pendingCommitQueueRef.current.shift();

            if (!res.ok) {
              lastLocallyPlayedMoveRef.current = null;
              if (lastCommittedInFlushRef.current?.gameId === item.gameId) {
                lastCommittedInFlushRef.current = null;
              }
              pendingCommitQueueRef.current = pendingCommitQueueRef.current.filter(
                (q) => q.gameId !== item.gameId
              );
              optimisticMovesRef.current = optimisticMovesRef.current.filter(
                (q) => q.gameId !== item.gameId || q.ply < item.ply
              );
              setOptimisticMoves([...optimisticMovesRef.current]);
              if (optimisticResignRef.current?.gameId !== item.gameId) {
                setGameError(res.error);
                setTimeout(() => setGameError(null), 3500);
              }
              break;
            }

            const enrichedMove: GameMove = {
              ...item.move,
              quality: res.quality,
              ...(res.classification && res.isDefinitive !== false
                ? {
                    classification: res.classification,
                    cpLoss:
                      typeof res.cpLoss === 'number'
                        ? Math.max(0, Math.round(res.cpLoss))
                        : 0,
                  }
                : {}),
            };
            const nextCachedMoves = isBranchItem
              ? [...commitGame.moves.slice(0, item.branchFromPly!), enrichedMove]
              : [...commitGame.moves, enrichedMove];

            lastCommittedInFlushRef.current = {
              gameId: item.gameId,
              movesCount: item.ply,
              isFromBranch: isBranchItem,
              fen: item.fen,
              pgn: item.pgn,
              turn: item.turn,
              moves: nextCachedMoves,
              status: res.nextStatus,
              whiteTimeMs: liveWhiteMs,
              blackTimeMs: liveBlackMs,
            };

            if (commitGame.isBotGame) {
              if (res.classification && res.isDefinitive !== false) {
                recordBotMoveClassification({
                  gameId: item.gameId,
                  plyIndex: item.ply - 1,
                  from: item.from,
                  to: item.to,
                  fenAfter: item.fen,
                  classification: res.classification,
                  cpLoss:
                    typeof res.cpLoss === 'number'
                      ? Math.max(0, Math.round(res.cpLoss))
                      : 0,
                  quality: res.quality || 'good',
                });
              }
              humanMoveMetaRef.current = {
                gameId: item.gameId,
                ply: item.ply,
                quality: res.quality,
                captured: res.captured,
                inCheck: res.inCheck,
              };
            }
          } catch (err) {
            pendingCommitQueueRef.current.shift();
            lastLocallyPlayedMoveRef.current = null;
            if (lastCommittedInFlushRef.current?.gameId === item.gameId) {
              lastCommittedInFlushRef.current = null;
            }
            pendingCommitQueueRef.current = pendingCommitQueueRef.current.filter(
              (q) => q.gameId !== item.gameId
            );
            optimisticMovesRef.current = optimisticMovesRef.current.filter(
              (q) => q.gameId !== item.gameId || q.ply < item.ply
            );
            setOptimisticMoves([...optimisticMovesRef.current]);
            console.error('Move submission warning:', err);
            if (optimisticResignRef.current?.gameId !== item.gameId) {
              const curDict = getUiDict(activeLangRef.current);
              const errCode = classifyMoveFirestoreError(err);
              setGameError(
                errCode === 'connection'
                  ? curDict.errMoveConnection
                  : errCode === 'sync_error'
                    ? curDict.errMoveSync
                    : curDict.errMoveServer
              );
              setTimeout(() => setGameError(null), 3500);
            }
            break;
          }
        }
      } finally {
        isFlushingQueueRef.current = false;
        flushPromiseRef.current = null;
        setIsSubmittingMove(pendingCommitQueueRef.current.length > 0);
      }
    })();

    flushPromiseRef.current = runFlush;
    return runFlush;
  }, []);

  const waitForActiveMoveQueueDrain = useCallback(
    async (targetGameId: string) => {
      if (!targetGameId) return;
      for (let pass = 0; pass < 16; pass++) {
        if (flushPromiseRef.current) {
          await flushPromiseRef.current;
        }
        const hasPending = pendingCommitQueueRef.current.some((q) => q.gameId === targetGameId);
        if (!hasPending) break;
        await flushMoveQueue();
      }
    },
    [flushMoveQueue]
  );

  const showTransientGameError = useCallback((message: string, durationMs = 4500) => {
    setGameError(message);
    setTimeout(() => {
      setGameError((prev) => (prev === message ? null : prev));
    }, durationMs);
  }, []);

  const handlePlayerMove = useCallback(
    (
      from: string,
      to: string,
      promotion?: 'q' | 'r' | 'b' | 'n',
      branchFromPly?: number
    ) => {
      const currentRoomId = activeGameIdRef.current;
      if (currentRoomId && isLocalGameId(currentRoomId)) {
        const localGame = localGamesByIdRef.current[currentRoomId];
        if (!localGame) return;
        const isDummy = Boolean(localGame.isBotGame && localGame.botId === 'dummy');
        if (!isDummy && localGame.status === 'active') {
          const myColor: PieceColor = !localGame.white.isBot ? 'w' : 'b';
          if (localGame.turn !== myColor) return;
        }
        soundFX.unlock();

        let liveWhiteMs = localGame.whiteTimeMs;
        let liveBlackMs = localGame.blackTimeMs;
        if (
          !isDummy &&
          localGame.timeControl !== 'unlimited' &&
          localGame.moves.length >= 1 &&
          localGame.lastMoveAt > 0
        ) {
          const elapsed = Math.max(0, Date.now() - localGame.lastMoveAt);
          if (localGame.turn === 'w') {
            liveWhiteMs = Math.max(0, localGame.whiteTimeMs - elapsed);
          } else {
            liveBlackMs = Math.max(0, localGame.blackTimeMs - elapsed);
          }
        }

        const res = applyLocalPlayerMove({
          game: localGame,
          from,
          to,
          promotion,
          branchFromPly,
          liveWhiteMs,
          liveBlackMs,
          deferEvaluation: true,
          lang: activeLangRef.current,
        });
        if (!res.ok) {
          showTransientGameError(res.error, 3500);
          return;
        }

        const nextMoves = res.nextGame.moves;
        const newestMove = nextMoves[nextMoves.length - 1];
        lastLocallyPlayedMoveRef.current = { gameId: localGame.id, ply: nextMoves.length };
        if (res.nextStatus !== 'active') {
          soundFX.playGameOver(res.nextGame.winner === res.movedColor);
        } else if (res.inCheck) {
          soundFX.playCheck(Boolean(res.captured));
        } else if (newestMove?.san === 'O-O' || newestMove?.san === 'O-O-O') {
          soundFX.playCastle();
        } else if (newestMove?.promotion) {
          soundFX.playPromote();
        } else if (res.captured) {
          soundFX.playCapture();
        } else {
          soundFX.playMove();
        }

        humanMoveMetaRef.current = {
          gameId: localGame.id,
          ply: nextMoves.length,
          quality: res.quality,
          captured: res.captured,
          inCheck: res.inCheck,
        };
        if (branchFromPly !== undefined) {
          // Cancel superseded evaluations from the rewound branch
          abortLocalEvaluations(localGame.id, branchFromPly);
        }
        commitLocalGameState(res.nextGame);
        pendingLocalHumanEvalRef.current = {
          gameId: localGame.id,
          ply: nextMoves.length,
          promise: scheduleLocalMoveEvaluation(localGame.id, res.evalContext, true),
        };
        return;
      }

      const currentUser = authUserRef.current;
      const docSnap = activeGameDocRef.current;
      const movesSnap = activeMovesStateRef.current;
      if (!currentUser || !docSnap) return;

      const gameId = docSnap.id;
      const isDummyGame = Boolean(docSnap.isBotGame && docSnap.botId === 'dummy');
      const committedMoves =
        movesSnap.gameId === gameId ? movesSnap.moves.slice(0, docSnap.movesCount) : [];
      const existingQueued = optimisticMovesRef.current.filter((q) => q.gameId === gameId);

      // Build current displayed move timeline to support Dummy rewind/edit
      let displayedBaseMoves: GameMove[] = committedMoves;
      let lastBranchIdx = -1;
      for (let i = existingQueued.length - 1; i >= 0; i--) {
        if (existingQueued[i].branchFromPly !== undefined) {
          lastBranchIdx = i;
          break;
        }
      }
      if (lastBranchIdx >= 0) {
        const bStart = existingQueued[lastBranchIdx].branchFromPly!;
        const bTail = existingQueued.slice(lastBranchIdx);
        displayedBaseMoves = [...committedMoves.slice(0, bStart), ...bTail.map((q) => q.move)];
      } else {
        const unseenQueued = existingQueued.filter((q) => q.ply > committedMoves.length);
        if (unseenQueued.length > 0) {
          displayedBaseMoves = [...committedMoves, ...unseenQueued.map((q) => q.move)];
        }
      }

      const effectivePlyBase = Math.max(docSnap.movesCount, displayedBaseMoves.length);
      const safeBranchTarget =
        isDummyGame &&
        typeof branchFromPly === 'number' &&
        Number.isFinite(branchFromPly) &&
        branchFromPly >= 0 &&
        branchFromPly < effectivePlyBase
          ? Math.round(branchFromPly)
          : undefined;
      const isActualBranch = safeBranchTarget !== undefined;

      const canEditEndedDummy =
        isActualBranch &&
        (docSnap.status === 'checkmate' ||
          docSnap.status === 'stalemate' ||
          docSnap.status === 'draw');

      if (optimisticResignRef.current?.gameId === gameId) return;
      if (docSnap.status !== 'active' && !canEditEndedDummy) return;
      if (!isActualBranch && existingQueued.some((q) => q.isGameOver)) {
        return;
      }

      soundFX.unlock();

      let previewChess: Chess;
      let movingColor: PieceColor;
      let previewRes: ReturnType<Chess['move']>;
      try {
        if (isActualBranch) {
          const sliceMoves = displayedBaseMoves.slice(0, safeBranchTarget);
          const sliceFen =
            safeBranchTarget === 0
              ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
              : sliceMoves[safeBranchTarget - 1]?.fen || docSnap.fen;
          previewChess = buildChessWithHistory({
            fen: sliceFen,
            pgn: '',
            moves: sliceMoves,
          });
        } else {
          const pendingAhead = existingQueued.filter((q) => q.ply > docSnap.movesCount);
          const latestAhead =
            pendingAhead.length > 0 ? pendingAhead[pendingAhead.length - 1] : null;
          const effectiveFen = latestAhead ? latestAhead.fen : docSnap.fen;
          const baseChess = buildChessWithHistory({
            fen: docSnap.fen,
            pgn: docSnap.pgn,
            moves: committedMoves,
          });
          for (const q of pendingAhead) {
            baseChess.move({
              from: q.from,
              to: q.to,
              ...(q.promotion ? { promotion: q.promotion } : {}),
            });
          }
          previewChess = baseChess.fen() === effectiveFen ? baseChess : new Chess(effectiveFen);
        }

        movingColor = previewChess.turn();
        const fromPiece = previewChess.get(from as Square);
        const isPawnPromotion =
          fromPiece?.type === 'p' &&
          ((fromPiece.color === 'w' && to[1] === '8') ||
            (fromPiece.color === 'b' && to[1] === '1'));
        previewRes = previewChess.move({
          from,
          to,
          ...(promotion ? { promotion } : isPawnPromotion ? { promotion: 'q' } : {}),
        });
      } catch {
        return;
      }
      if (!previewRes) return;

      const nextPly = (isActualBranch ? safeBranchTarget : effectivePlyBase) + 1;

      if (!docSnap.isBotGame) {
        const myColor: PieceColor | null =
          docSnap.whiteUid === currentUser.uid
            ? 'w'
            : docSnap.blackUid === currentUser.uid
              ? 'b'
              : null;
        if (!myColor || movingColor !== myColor) {
          return;
        }
      }

      if (
        !isActualBranch &&
        (optimisticMovesRef.current.some((q) => q.gameId === gameId && q.ply === nextPly) ||
          pendingCommitQueueRef.current.some((q) => q.gameId === gameId && q.ply === nextPly))
      ) {
        return;
      }

      lastLocallyPlayedMoveRef.current = { gameId, ply: nextPly };

      const isOver = previewChess.isGameOver();
      if (isOver) {
        soundFX.playGameOver(true);
      } else if (previewChess.inCheck()) {
        soundFX.playCheck(Boolean(previewRes.captured));
      } else if (previewRes.flags.includes('k') || previewRes.flags.includes('q')) {
        soundFX.playCastle();
      } else if (previewRes.promotion) {
        soundFX.playPromote();
      } else if (previewRes.captured) {
        soundFX.playCapture();
      } else {
        soundFX.playMove();
      }

      let safePgn = '';
      try {
        safePgn = previewChess.pgn();
      } catch {
        safePgn = '';
      }

      const movedPieceRecord: GameMove = {
        san: previewRes.san,
        from: previewRes.from,
        to: previewRes.to,
        fen: previewChess.fen(),
        color: movingColor,
        captured: previewRes.captured,
        promotion: previewRes.promotion,
        timestamp: Date.now(),
      };
      if (!safePgn) {
        safePgn = buildSafePgnFromMoves([...displayedBaseMoves.slice(0, nextPly - 1), movedPieceRecord]);
      }

      const entry: QueuedMoveEntry = {
        id: `${gameId}_${nextPly}_${Date.now()}`,
        gameId,
        ply: nextPly,
        ...(isActualBranch ? { branchFromPly: safeBranchTarget } : {}),
        from,
        to,
        promotion: (previewRes.promotion as 'q' | 'r' | 'b' | 'n' | undefined) || promotion,
        fen: previewChess.fen(),
        pgn: safePgn,
        turn: previewChess.turn(),
        move: movedPieceRecord,
        isGameOver: isOver,
      };

      if (isActualBranch) {
        // Keep only moves prior to safeBranchTarget (and any currently in-flight queue head)
        optimisticMovesRef.current = [
          ...optimisticMovesRef.current.filter(
            (q) => q.gameId !== gameId || q.ply <= safeBranchTarget
          ),
          entry,
        ];
        if (isFlushingQueueRef.current && pendingCommitQueueRef.current.length > 0) {
          pendingCommitQueueRef.current = [
            pendingCommitQueueRef.current[0],
            ...pendingCommitQueueRef.current
              .slice(1)
              .filter((q) => q.gameId !== gameId || q.ply <= safeBranchTarget),
            entry,
          ];
        } else {
          pendingCommitQueueRef.current = [
            ...pendingCommitQueueRef.current.filter(
              (q) => q.gameId !== gameId || q.ply <= safeBranchTarget
            ),
            entry,
          ];
        }
      } else {
        optimisticMovesRef.current = [...optimisticMovesRef.current, entry];
        pendingCommitQueueRef.current = [...pendingCommitQueueRef.current, entry];
      }
      setOptimisticMoves(optimisticMovesRef.current);
      setIsSubmittingMove(true);

      void flushMoveQueue();
    },
    [
      abortLocalEvaluations,
      commitLocalGameState,
      flushMoveQueue,
      scheduleLocalMoveEvaluation,
      showTransientGameError,
    ]
  );

  const buildSafeReviewGameSnapshot = useCallback(
    (sourceGame: GameState | null | undefined, fallbackUsername: string): GameState | null => {
      if (!sourceGame || !sourceGame.id) return null;
      const safeMoves = Array.isArray(sourceGame.moves)
        ? sourceGame.moves.filter(
            (m): m is GameMove => Boolean(m && typeof m.from === 'string' && typeof m.to === 'string')
          )
        : [];
      const safePgn = buildSafePgnFromMoves(safeMoves, sourceGame.pgn);
      const safeWhite = sourceGame.white ?? {
        uid: 'white',
        username: fallbackUsername || 'White',
        elo: 300,
        isBot: false,
      };
      const safeBlack = sourceGame.black ?? {
        uid: 'black',
        username: 'Black',
        elo: 300,
        isBot: sourceGame.isBotGame,
        botId: sourceGame.botId,
      };
      return {
        ...sourceGame,
        white: {
          ...safeWhite,
          username: (safeWhite.username || fallbackUsername || 'White').trim(),
        },
        black: {
          ...safeBlack,
          username: (safeBlack.username || 'Black').trim(),
        },
        fen:
          typeof sourceGame.fen === 'string' && sourceGame.fen.trim()
            ? sourceGame.fen
            : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        pgn: safePgn,
        moves: safeMoves,
        chat: Array.isArray(sourceGame.chat) ? sourceGame.chat : [],
      };
    },
    []
  );

  const handleResignActiveGame = useCallback(async () => {
    const initialGame = latestGameRef.current;
    const curProfile = profileRef.current;
    if (!initialGame?.id) return;

    const targetGameId = initialGame.id;
    if (isLocalGameId(targetGameId)) {
      const localGame = localGamesByIdRef.current[targetGameId] || initialGame;
      if (localGame.status !== 'active') return;
      const myColor: PieceColor = !localGame.white.isBot ? 'w' : 'b';
      const actorName =
        curProfile?.username ||
        (myColor === 'w' ? localGame.white?.username : localGame.black?.username) ||
        'Player';
      soundFX.unlock();
      const resignedGame = applyLocalResign({
        game: localGame,
        myColor,
        actorName,
        lang: activeLangRef.current,
      });
      lastLocallyPlayedMoveRef.current = {
        gameId: targetGameId,
        ply: resignedGame.moves.length,
      };
      soundFX.playGameOver(false);
      setGameError(null);
      commitLocalGameState(resignedGame);
      return;
    }

    const currentUser = authUserRef.current;
    const initialDoc = activeGameDocRef.current;
    if (!currentUser) return;

    if (resignInFlightGameIdRef.current === targetGameId) return;
    if (!initialDoc || initialDoc.id !== targetGameId) return;
    if (initialDoc.status !== 'active') return;

    const myColor: PieceColor =
      !initialDoc.whiteIsBot && initialDoc.whiteUid === currentUser.uid
        ? 'w'
        : !initialDoc.blackIsBot && initialDoc.blackUid === currentUser.uid
          ? 'b'
          : !initialGame.white?.isBot && initialGame.white?.uid === currentUser.uid
            ? 'w'
            : 'b';
    const winner: PieceColor = myColor === 'w' ? 'b' : 'w';
    const actorName =
      curProfile?.username ||
      (myColor === 'w' ? initialGame.white?.username : initialGame.black?.username) ||
      'Player';
    const optimisticEndReason = buildResignedEndReason(actorName, activeLangRef.current);

    // Force immediate local game-over update without waiting for the move queue flush
    const nextOptimisticResign: OptimisticResignEntry = {
      gameId: targetGameId,
      winner,
      endReason: optimisticEndReason,
    };
    optimisticResignRef.current = nextOptimisticResign;
    setOptimisticResign(nextOptimisticResign);
    soundFX.unlock();

    resignInFlightGameIdRef.current = targetGameId;
    setIsResignSubmitting(true);
    setGameError(null);

    const runResignCommit = (async () => {
      try {
        try {
          await waitForActiveMoveQueueDrain(targetGameId);
        } catch {
          // Proceed with resignation even if a trailing move in queue failed
        }

        const resolvedDoc = activeGameDocRef.current;
        const resolvedGame = latestGameRef.current;
        const authoritativeGame =
          resolvedGame && resolvedGame.id === targetGameId ? resolvedGame : initialGame;
        const authoritativeStatus =
          resolvedDoc && resolvedDoc.id === targetGameId
            ? resolvedDoc.status
            : initialDoc.status;

        const cachedEnd = lastCommittedInFlushRef.current;
        if (
          cachedEnd &&
          cachedEnd.gameId === targetGameId &&
          cachedEnd.status !== 'active'
        ) {
          clearOptimisticResign(targetGameId);
          return;
        }

        if (authoritativeStatus !== 'active') {
          clearOptimisticResign(targetGameId);
          return;
        }

        const resolvedColor: PieceColor =
          resolvedDoc && resolvedDoc.id === targetGameId
            ? !resolvedDoc.whiteIsBot && resolvedDoc.whiteUid === currentUser.uid
              ? 'w'
              : !resolvedDoc.blackIsBot && resolvedDoc.blackUid === currentUser.uid
                ? 'b'
                : myColor
            : myColor;
        const resolvedActorName =
          profileRef.current?.username ||
          (resolvedColor === 'w'
            ? authoritativeGame.white?.username
            : authoritativeGame.black?.username) ||
          actorName;

        await resignGameInFirestore(
          { ...authoritativeGame, status: authoritativeStatus },
          resolvedColor,
          resolvedActorName,
          currentUser.uid,
          activeLangRef.current
        );
      } catch (err) {
        console.error('[BioChess][Resign] Failed to finish/resign game:', err);
        const latestDoc = activeGameDocRef.current;
        if (!latestDoc || latestDoc.id !== targetGameId || latestDoc.status === 'active') {
          clearOptimisticResign(targetGameId);
        }
        const curDict = getUiDict(activeLangRef.current);
        const code = classifyMoveFirestoreError(err);
        const msg =
          code === 'connection'
            ? curDict.errMoveConnection
            : code === 'sync_error'
              ? curDict.errMoveSync
              : curDict.errResignFailed;
        showTransientGameError(msg);
      } finally {
        if (resignInFlightGameIdRef.current === targetGameId) {
          resignInFlightGameIdRef.current = null;
        }
        if (resignInFlightPromiseRef.current?.gameId === targetGameId) {
          resignInFlightPromiseRef.current = null;
        }
        setIsResignSubmitting(false);
      }
    })();

    resignInFlightPromiseRef.current = { gameId: targetGameId, promise: runResignCommit };
    await runResignCommit;
  }, [clearOptimisticResign, commitLocalGameState, showTransientGameError, waitForActiveMoveQueueDrain]);

  const resolveLatestSnapshotWithFlush = useCallback(
    (targetGameId: string, fallbackUsername: string): GameState | null => {
      const baseSnapshot = buildSafeReviewGameSnapshot(
        latestGameRef.current,
        fallbackUsername
      );
      if (!baseSnapshot || baseSnapshot.id !== targetGameId) return baseSnapshot;

      const flushed = lastCommittedInFlushRef.current;
      if (
        flushed &&
        flushed.gameId === targetGameId &&
        flushed.moves.length > baseSnapshot.moves.length
      ) {
        return buildSafeReviewGameSnapshot(
          {
            ...baseSnapshot,
            fen: flushed.fen || baseSnapshot.fen,
            pgn: flushed.pgn || baseSnapshot.pgn,
            turn: flushed.turn || baseSnapshot.turn,
            moves: flushed.moves,
          },
          fallbackUsername
        );
      }
      return baseSnapshot;
    },
    [buildSafeReviewGameSnapshot]
  );

  const handleOpenCoachStudio = useCallback(async () => {
    const curProfile = profileRef.current;
    const preSnapshot = buildSafeReviewGameSnapshot(
      latestGameRef.current,
      curProfile?.username || ''
    );
    if (!preSnapshot) return;

    const targetGameId = preSnapshot.id;
    const hasPending =
      isFlushingQueueRef.current ||
      pendingCommitQueueRef.current.some((q) => q.gameId === targetGameId);
    if (hasPending) {
      try {
        await waitForActiveMoveQueueDrain(targetGameId);
      } catch {
        // continue with preSnapshot fallback
      }
    }

    const postSnapshot =
      resolveLatestSnapshotWithFlush(targetGameId, curProfile?.username || '') ||
      preSnapshot;
    setCoachTargetGame(postSnapshot);
    setCoachTargetPgn(null);
    setCoachSessionKey((k) => k + 1);
    viewModeRef.current = 'coach';
    setViewMode('coach');
  }, [buildSafeReviewGameSnapshot, resolveLatestSnapshotWithFlush, waitForActiveMoveQueueDrain]);

  const handleFinishAndReviewDummy = useCallback(async () => {
    const curProfile = profileRef.current;
    const initialGame = latestGameRef.current;
    if (!initialGame?.id) return;

    const targetGameId = initialGame.id;
    if (isLocalGameId(targetGameId)) {
      const localGame = localGamesByIdRef.current[targetGameId] || initialGame;
      let resolvedGame = localGame;
      if (localGame.status === 'active') {
        const myColor: PieceColor = !localGame.white.isBot ? 'w' : 'b';
        const actorName =
          curProfile?.username ||
          (myColor === 'w' ? localGame.white?.username : localGame.black?.username) ||
          'Player';
        resolvedGame = applyLocalResign({
          game: localGame,
          myColor,
          actorName,
          lang: activeLangRef.current,
        });
        commitLocalGameState(resolvedGame);
      }
      const reviewSnapshot = buildSafeReviewGameSnapshot(
        resolvedGame,
        curProfile?.username || ''
      );
      if (reviewSnapshot && reviewSnapshot.moves.length > 0) {
        setCoachTargetGame(reviewSnapshot);
        setCoachTargetPgn(null);
        setCoachSessionKey((k) => k + 1);
        viewModeRef.current = 'coach';
        setViewMode('coach');
      }
      return;
    }

    const currentUser = authUserRef.current;
    if (!currentUser) return;
    if (resignInFlightGameIdRef.current === targetGameId) return;

    resignInFlightGameIdRef.current = targetGameId;
    setIsResignSubmitting(true);
    setGameError(null);

    try {
      try {
        await waitForActiveMoveQueueDrain(targetGameId);
      } catch {
        // proceed with latest available snapshot
      }

      const preResignSnapshot = resolveLatestSnapshotWithFlush(
        targetGameId,
        curProfile?.username || ''
      );

      const resolvedDoc = activeGameDocRef.current;
      const resolvedGame = latestGameRef.current;
      const isDummyTarget = Boolean(
        (resolvedDoc && resolvedDoc.isBotGame && resolvedDoc.botId === 'dummy') ||
          (resolvedGame && resolvedGame.isBotGame && resolvedGame.botId === 'dummy')
      );

      let resignFailed = false;
      if (
        resolvedDoc &&
        resolvedDoc.id === targetGameId &&
        resolvedGame &&
        resolvedGame.id === targetGameId &&
        resolvedDoc.status === 'active' &&
        resolvedGame.status === 'active'
      ) {
        const myColor: PieceColor =
          !resolvedDoc.whiteIsBot && resolvedDoc.whiteUid === currentUser.uid
            ? 'w'
            : !resolvedDoc.blackIsBot && resolvedDoc.blackUid === currentUser.uid
              ? 'b'
              : !resolvedGame.white?.isBot && resolvedGame.white?.uid === currentUser.uid
                ? 'w'
                : 'b';
        const actorName =
          curProfile?.username ||
          (myColor === 'w' ? resolvedGame.white?.username : resolvedGame.black?.username) ||
          'Player';

        try {
          await resignGameInFirestore(
            resolvedGame,
            myColor,
            actorName,
            currentUser.uid,
            activeLangRef.current
          );
        } catch (err) {
          resignFailed = true;
          console.error('[BioChess][FinishAndReview] Failed finishing game in Firestore:', err);
          const hasReviewableMoves = Boolean(preResignSnapshot && preResignSnapshot.moves.length > 0);
          if (!isDummyTarget || !hasReviewableMoves) {
            const curDict = getUiDict(activeLangRef.current);
            const code = classifyMoveFirestoreError(err);
            const msg =
              code === 'connection'
                ? curDict.errMoveConnection
                : code === 'sync_error'
                  ? curDict.errMoveSync
                  : curDict.errResignFailed;
            showTransientGameError(msg);
          }
        }
      }

      const finalSnapshot =
        resolveLatestSnapshotWithFlush(targetGameId, curProfile?.username || '') ||
        preResignSnapshot;

      if (finalSnapshot && finalSnapshot.moves.length > 0) {
        const normalizedReviewGame: GameState =
          finalSnapshot.status === 'active' && !resignFailed
            ? {
                ...finalSnapshot,
                status: 'resigned',
              }
            : finalSnapshot;
        setCoachTargetGame(normalizedReviewGame);
        setCoachTargetPgn(null);
        setCoachSessionKey((k) => k + 1);
        viewModeRef.current = 'coach';
        setViewMode('coach');
      }
    } finally {
      if (resignInFlightGameIdRef.current === targetGameId) {
        resignInFlightGameIdRef.current = null;
      }
      setIsResignSubmitting(false);
    }
  }, [
    buildSafeReviewGameSnapshot,
    commitLocalGameState,
    resolveLatestSnapshotWithFlush,
    showTransientGameError,
    waitForActiveMoveQueueDrain,
  ]);

  const needsUsernameChoice = Boolean(authReady && authUser && profileLoaded && !profile);

  function navigateToLobbyTab(tab?: LobbyTab) {
    workspaceModeRef.current = 'match';
    setWorkspaceMode('match');
    if (!activeGame || activeGame.status !== 'active') {
      const staleGameId = activeGameIdRef.current;
      activeGameIdRef.current = null;
      activeGameDocRef.current = null;
      activeMovesStateRef.current = { gameId: '', moves: [] };
      clearOptimisticResign(staleGameId || undefined);
      setActiveGameId(null);
      setActiveGameDoc(null);
      setActiveMovesState({ gameId: '', moves: [] });
      setActiveMessagesState({ gameId: '', messages: [] });
      if (
        authUser &&
        staleGameId &&
        !isLocalGameId(staleGameId) &&
        settledGameIdsRef.current.has(staleGameId)
      ) {
        void setPresence(authUser.uid, true, '').catch(() => {});
      }
    }
    if (tab) {
      setLobbyTab(tab);
    }
    setViewMode('lobby');
  }

  return (
    <BoardThemeProvider
      syncedUid={authUser && profile ? authUser.uid : null}
      syncedBoardTheme={profile?.boardTheme}
      syncedPieceSet={profile?.pieceSet}
      onSyncPreferences={handleBoardPreferencesSync}
    >
    <div className="min-h-screen flex flex-col bg-[#302E2B] text-[#F3F3F2]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-[#3C3A36] bg-[#262421] pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="max-w-[1160px] mx-auto px-3 sm:px-6 h-12 md:h-14 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
          {/* Zone 1: BioChess Header Wordmark Logo (symbol + BioChess text) */}
          <button
            type="button"
            onClick={() => navigateToLobbyTab()}
            aria-label="BioChess"
            className="inline-flex items-center whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#81B64C]/60 rounded"
          >
            <Image
              src={BIOCHESS_HEADER_LOGO}
              alt="BioChess"
              width={1062}
              height={230}
              priority
              unoptimized
              className="h-6 sm:h-7 md:h-8 w-auto object-contain block"
              referrerPolicy="no-referrer"
            />
          </button>

          {/* Zone 2: Clean Chess.com-style single-line navigation links */}
          {effectiveProfile && (
            <nav className="hidden md:flex items-center gap-3 lg:gap-4 text-xs lg:text-sm font-bold text-[#BABABA]">
              <button
                type="button"
                onClick={() => navigateToLobbyTab('challenge')}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'lobby' && lobbyTab === 'challenge' ? 'text-white' : ''
                }`}
              >
                <Swords className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.navPlay}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateToLobbyTab('bots')}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'lobby' && lobbyTab === 'bots' ? 'text-white' : ''
                }`}
              >
                <Bot className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.navBots}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('puzzles')}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'puzzles' || (viewMode === 'game' && workspaceMode === 'puzzle')
                    ? 'text-white'
                    : ''
                }`}
              >
                <Puzzle className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.navPuzzle}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('academy')}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'academy' ? 'text-white' : ''
                }`}
              >
                <BookOpen className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.navAcademy}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCoachTargetGame(null);
                  setCoachTargetPgn(null);
                  setCoachSessionKey((k) => k + 1);
                  setViewMode('coach');
                }}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'coach' ? 'text-white' : ''
                }`}
              >
                <GraduationCap className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.navCoach}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('stats')}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'stats' ? 'text-white' : ''
                }`}
              >
                <TrendingUp className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.navStats}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateToLobbyTab('leaderboard')}
                className={`inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'lobby' && lobbyTab === 'leaderboard' ? 'text-white' : ''
                }`}
              >
                <Trophy className="w-4 h-4 text-[#E6912C]" />
                <span>{dict.navLeaderboard}</span>
              </button>
            </nav>
          )}

          {/* Zone 3 (Desktop): Install Game + Style selector + Language selector + 1 primary user action */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <PWAInstallButton dict={dict} variant="desktop" />
            <BoardStylePicker label={dict.navStyle} lang={activeLang} />
            <LanguagePicker
              lang={activeLang}
              country={activeCountry}
              onChange={handleLocaleChange}
              searchPlaceholder={dict.searchLanguage}
              variant="compact"
            />
            {effectiveProfile ? (
              activeGame && activeGame.status === 'active' && (viewMode !== 'game' || workspaceMode === 'puzzle') ? (
                <button
                  type="button"
                  onClick={() => {
                    workspaceModeRef.current = 'match';
                    setWorkspaceMode('match');
                    setViewMode('game');
                  }}
                  className="px-3.5 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-bold border-b-2 border-[#5D8A32] whitespace-nowrap shrink-0"
                >
                  {dict.backToGame}
                </button>
              ) : isOfflineGuest ? (
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  className="px-3 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-bold border-b-2 border-[#5D8A32] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{dict.signInWithGoogle}</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openPlayerProfile(effectiveProfile.uid)}
                    title={effectiveProfile.username}
                    aria-label={effectiveProfile.username}
                    className={`pl-1.5 pr-2.5 py-1 rounded border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      viewMode === 'profile' &&
                      (!profileTargetUid || profileTargetUid === effectiveProfile.uid)
                        ? 'bg-[#3C3A36] border-[#81B64C] text-white'
                        : 'bg-[#302E2B] hover:bg-[#3C3A36] border-[#3C3A36] text-[#E5E4E2]'
                    }`}
                  >
                    <PlayerAvatar
                      uid={effectiveProfile.uid}
                      username={effectiveProfile.username}
                      photoUrl={effectiveProfile.photoUrl}
                      avatarVersion={effectiveProfile.avatarVersion}
                      size="xs"
                    />
                    {countryCodeToFlag(effectiveProfile.country) && (
                      <span className="text-sm leading-none shrink-0" aria-hidden="true">
                        {countryCodeToFlag(effectiveProfile.country)}
                      </span>
                    )}
                    <ChessTitleBadge elo={effectiveProfile.elo} size="xs" />
                    <span className="max-w-[110px] truncate">{effectiveProfile.username}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    title={dict.logoutAria}
                    aria-label={dict.logoutAria}
                    className="p-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#9E9D9A] hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            ) : (
              <span className="text-xs font-semibold text-[#9E9D9A] whitespace-nowrap shrink-0">
                {authReady ? dict.ready : dict.connecting}
              </span>
            )}
          </div>

          {/* Zone 3 (Mobile): Install Game + top-bar status; Style/Language/Logout live in thumb-zone bottom dock */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <PWAInstallButton dict={dict} variant="mobile-top" />
            {effectiveProfile ? (
              activeGame && activeGame.status === 'active' && (viewMode !== 'game' || workspaceMode === 'puzzle') ? (
                <button
                  type="button"
                  onClick={() => {
                    workspaceModeRef.current = 'match';
                    setWorkspaceMode('match');
                    setViewMode('game');
                  }}
                  className="px-2.5 py-1 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-[11px] font-bold border-b-2 border-[#5D8A32] whitespace-nowrap shrink-0"
                >
                  {dict.backToGame}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openPlayerProfile(effectiveProfile.uid)}
                  aria-label={effectiveProfile.username}
                  className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded border text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    viewMode === 'profile' &&
                    (!profileTargetUid || profileTargetUid === effectiveProfile.uid)
                      ? 'bg-[#3C3A36] border-[#81B64C] text-white'
                      : 'bg-[#302E2B] hover:bg-[#3C3A36] border-[#3C3A36] text-[#E5E4E2]'
                  }`}
                >
                  <PlayerAvatar
                    uid={effectiveProfile.uid}
                    username={effectiveProfile.username}
                    photoUrl={effectiveProfile.photoUrl}
                    avatarVersion={effectiveProfile.avatarVersion}
                    size="xs"
                  />
                  <ChessTitleBadge elo={effectiveProfile.elo} size="xs" />
                  <span className="max-w-[78px] truncate">{effectiveProfile.username}</span>
                  <span className="text-[#81B64C] font-mono-tabular">{effectiveProfile.elo}</span>
                </button>
              )
            ) : (
              <span className="text-[11px] font-semibold text-[#9E9D9A] whitespace-nowrap shrink-0">
                {authReady ? dict.ready : dict.connecting}
              </span>
            )}
          </div>
        </div>
      </header>

      <main
        className={
          effectiveProfile
            ? 'flex-1 pb-[calc(env(safe-area-inset-bottom,0px)+108px)] md:pb-0'
            : 'flex-1 pb-[env(safe-area-inset-bottom,0px)]'
        }
      >
        {!effectiveProfile ? (
          <UsernameGateModal
            step={needsUsernameChoice ? 'choose_username' : 'google'}
            lang={activeLang}
            country={activeCountry}
            dict={dict}
            error={authError}
            connecting={
              !authReady ||
              connecting ||
              Boolean(authUser && !profileLoaded)
            }
            onLocaleChange={handleLocaleChange}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onPlayOffline={handleEnterOfflineMode}
            onCreateProfile={(u) => void handleCreateProfile(u)}
            onSwitchGoogleAccount={() => void handleLogout()}
            onClearError={() => setAuthError(null)}
          />
        ) : viewMode === 'game' ? (
          workspaceMode === 'puzzle' && activePuzzle ? (
            <motion.div
              key={`puzzle-${activePuzzle.id}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
            >
              <GameWorkspace
                key={`puzzle-${activePuzzle.id}`}
                mode="puzzle"
                puzzle={activePuzzle}
                myUsername={effectiveProfile.username}
                dict={dict}
                lang={activeLang}
                muted={muted}
                onToggleMute={handleToggleMute}
                isPuzzleSolved={solvedPuzzleIds.has(activePuzzle.id)}
                onBackToPuzzles={() => {
                  workspaceModeRef.current = 'match';
                  setWorkspaceMode('match');
                  setViewMode('puzzles');
                }}
                onNextPuzzle={() => {
                  const curIdx = DAILY_PUZZLES.findIndex((p) => p.id === activePuzzle.id);
                  const nextPuzzle =
                    DAILY_PUZZLES[(curIdx + 1) % DAILY_PUZZLES.length] || DAILY_PUZZLES[0];
                  if (nextPuzzle) {
                    setActivePuzzleId(nextPuzzle.id);
                    workspaceModeRef.current = 'puzzle';
                    setWorkspaceMode('puzzle');
                    setViewMode('game');
                  }
                }}
                onPuzzleSolved={handlePuzzleSolved}
              />
            </motion.div>
          ) : activeGame ? (
            <motion.div
              key={`game-${activeGame.id}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
            >
              {gameError && (
                <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-3">
                  <p className="text-xs text-red-200 bg-red-950/70 border border-red-500/40 rounded px-3 py-2">
                    {gameError}
                  </p>
                </div>
              )}
              <GameWorkspace
                key={activeGame.id}
                mode="match"
                game={activeGame}
                myUid={isLocalGameId(activeGame.id) ? effectiveProfile.uid : authUser?.uid}
                myUsername={effectiveProfile.username}
                dict={dict}
                lang={activeLang}
                whiteTimeMs={whiteTimeMs}
                blackTimeMs={blackTimeMs}
                isBoardSynced={isBoardSynced}
                confirmedCheckmate={confirmedCheckmate}
                muted={muted}
                onToggleMute={handleToggleMute}
                onOpenProfile={openPlayerProfile}
                playerAvatarsByUid={playerAvatarsByUid}
                onMove={handlePlayerMove}
                onSendChat={(text) => {
                  if (isLocalGameId(activeGame.id)) {
                    const currentLocal = localGamesByIdRef.current[activeGame.id] || activeGame;
                    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 400);
                    if (!clean) return;
                    const withPlayerMsg = appendLocalChatMessage(currentLocal, {
                      sender: effectiveProfile.username,
                      text: clean,
                      kind: 'player',
                    });
                    commitLocalGameState(withPlayerMsg);
                    if (withPlayerMsg.isBotGame && withPlayerMsg.botId) {
                      const botId = withPlayerMsg.botId;
                      const botColor: PieceColor = withPlayerMsg.white.isBot ? 'w' : 'b';
                      const replyText = getBotChatReply(
                        botId,
                        clean,
                        withPlayerMsg.fen,
                        botColor,
                        withPlayerMsg.moves.length,
                        activeLang
                      );
                      const targetId = withPlayerMsg.id;
                      setTimeout(() => {
                        const latestLocal = localGamesByIdRef.current[targetId];
                        if (!latestLocal) return;
                        commitLocalGameState(
                          appendLocalChatMessage(latestLocal, {
                            sender: BOT_DEFINITIONS[botId].name,
                            text: replyText,
                            kind: 'bot',
                          })
                        );
                      }, 350);
                    }
                    return;
                  }
                  if (!authUser) return;
                  void sendPlayerChatAndMaybeBotReply(
                    activeGame,
                    authUser.uid,
                    effectiveProfile.username,
                    text,
                    activeLang
                  ).catch((err: Error) => {
                    console.warn('[BioChess][Chat] Send chat warning:', err);
                    showTransientGameError(dict.errMoveConnection);
                  });
                }}
                resignPending={isResignSubmitting}
                onResign={() => {
                  void handleResignActiveGame();
                }}
                onOfferDraw={() => {
                  if (isLocalGameId(activeGame.id)) {
                    const currentLocal = localGamesByIdRef.current[activeGame.id] || activeGame;
                    if (currentLocal.status !== 'active') return;
                    const myColor: PieceColor = !currentLocal.white.isBot ? 'w' : 'b';
                    const { nextGame, botAccepts } = applyLocalDrawOffer({
                      game: currentLocal,
                      myColor,
                      myUsername: effectiveProfile.username,
                      lang: activeLangRef.current,
                    });
                    commitLocalGameState(nextGame);
                    if (nextGame.isBotGame && nextGame.botId) {
                      const targetId = nextGame.id;
                      const responderName = BOT_DEFINITIONS[nextGame.botId].name;
                      setTimeout(() => {
                        const latestLocal = localGamesByIdRef.current[targetId];
                        if (!latestLocal || latestLocal.status !== 'active' || !latestLocal.drawOfferBy) {
                          return;
                        }
                        const resolved = applyLocalDrawResponse({
                          game: latestLocal,
                          accept: botAccepts,
                          responderName,
                          lang: activeLangRef.current,
                        });
                        if (resolved.status !== 'active') {
                          soundFX.playGameOver(false);
                        }
                        commitLocalGameState(resolved);
                      }, 380);
                    }
                    return;
                  }
                  if (!authUser) return;
                  const targetGame = activeGame;
                  void waitForActiveMoveQueueDrain(targetGame.id)
                    .then(() => {
                      const latest = latestGameRef.current;
                      if (!latest || latest.id !== targetGame.id || latest.status !== 'active') return;
                      const myColor: PieceColor =
                        !latest.white?.isBot && latest.white?.uid === authUser.uid ? 'w' : 'b';
                      return offerDrawInFirestore(
                        latest,
                        myColor,
                        effectiveProfile.username,
                        authUser.uid,
                        activeLang
                      );
                    })
                    .catch((err: Error) => {
                      console.warn('[BioChess][Draw] Offer draw warning:', err);
                      showTransientGameError(dict.errMoveServer);
                    });
                }}
                onRespondDraw={(accept) => {
                  if (isLocalGameId(activeGame.id)) {
                    const currentLocal = localGamesByIdRef.current[activeGame.id] || activeGame;
                    if (currentLocal.status !== 'active' || !currentLocal.drawOfferBy) return;
                    const resolved = applyLocalDrawResponse({
                      game: currentLocal,
                      accept,
                      responderName: effectiveProfile.username,
                      lang: activeLangRef.current,
                    });
                    if (resolved.status !== 'active') {
                      soundFX.playGameOver(false);
                    }
                    commitLocalGameState(resolved);
                    return;
                  }
                  if (!authUser) return;
                  const targetGame = activeGame;
                  void waitForActiveMoveQueueDrain(targetGame.id)
                    .then(() => {
                      const latest = latestGameRef.current;
                      if (!latest || latest.id !== targetGame.id || latest.status !== 'active') return;
                      return respondDrawInFirestore(
                        latest,
                        accept,
                        effectiveProfile.username,
                        authUser.uid,
                        activeLang
                      );
                    })
                    .catch((err: Error) => {
                      console.warn('[BioChess][Draw] Respond draw warning:', err);
                      showTransientGameError(dict.errMoveServer);
                    });
                }}
                rematchPending={isRematchSubmitting}
                onRematch={() => {
                  if (isLocalGameId(activeGame.id)) {
                    const currentLocal = localGamesByIdRef.current[activeGame.id] || activeGame;
                    if (currentLocal.status === 'active' || !currentLocal.botId) return;
                    const nextColorPref: ColorPref = currentLocal.white.isBot ? 'w' : 'b';
                    const nextGame = createLocalBotGame({
                      playerName: effectiveProfile.username,
                      playerUid: effectiveProfile.uid,
                      playerElo: effectiveProfile.elo,
                      playerCountry: effectiveProfile.country,
                      botId: currentLocal.botId,
                      timeControl: currentLocal.timeControl,
                      colorPref: nextColorPref,
                      lang: activeLangRef.current,
                    });
                    commitLocalGameState(nextGame);
                    openGameRoom(nextGame.id);
                    soundFX.playChallenge();
                    return;
                  }
                  if (!authUser) return;
                  const targetGame = activeGame;
                  if (rematchInFlightGameIdRef.current === targetGame.id) return;
                  rematchInFlightGameIdRef.current = targetGame.id;
                  setIsRematchSubmitting(true);
                  setGameError(null);
                  const myColor: PieceColor =
                    !targetGame.white.isBot && targetGame.white.uid === authUser.uid ? 'w' : 'b';
                  void (async () => {
                    try {
                      if (resignInFlightPromiseRef.current?.gameId === targetGame.id) {
                        await resignInFlightPromiseRef.current.promise;
                      }
                      const latestDocForRematch = activeGameDocRef.current;
                      const latestStateForRematch =
                        latestGameRef.current && latestGameRef.current.id === targetGame.id
                          ? latestGameRef.current
                          : targetGame;
                      const effectiveForRematch: GameState =
                        latestDocForRematch && latestDocForRematch.id === targetGame.id
                          ? { ...latestStateForRematch, status: latestDocForRematch.status }
                          : latestStateForRematch;
                      if (effectiveForRematch.status === 'active') return;
                      const newId = await requestOrAcceptRematchInFirestore(
                        effectiveForRematch,
                        myColor,
                        authUser.uid,
                        activeLang
                      );
                      if (newId) {
                        openGameRoom(newId);
                        soundFX.playChallenge();
                      }
                    } catch (err) {
                      console.error('Rematch warning:', err);
                      let reason = '';
                      try {
                        const parsed = JSON.parse((err as Error).message) as {
                          error?: string;
                          path?: string;
                        };
                        if (parsed?.error) {
                          reason = ` (${parsed.error.slice(0, 90)})`;
                        }
                      } catch {
                        if (err instanceof Error && err.message) {
                          reason = ` (${err.message.slice(0, 90)})`;
                        }
                      }
                      setGameError(dict.errRematchFailed.replace('{reason}', reason));
                      setTimeout(() => setGameError(null), 5000);
                    } finally {
                      if (rematchInFlightGameIdRef.current === targetGame.id) {
                        rematchInFlightGameIdRef.current = null;
                      }
                      setIsRematchSubmitting(false);
                    }
                  })();
                }}
                onBackToLobby={() => navigateToLobbyTab()}
                onFinishAndReview={() => {
                  void handleFinishAndReviewDummy();
                }}
                onOpenCoachStudio={() => {
                  void handleOpenCoachStudio();
                }}
                onNewBot={() => navigateToLobbyTab('bots')}
                onNewOnlineGame={() => navigateToLobbyTab('challenge')}
                onNewDummyGame={() => {
                  const currentLocal = localGamesByIdRef.current[activeGame.id] || activeGame;
                  const nextColorPref: ColorPref = currentLocal.white.isBot ? 'w' : 'b';
                  const nextGame = createLocalBotGame({
                    playerName: effectiveProfile.username,
                    playerUid: effectiveProfile.uid,
                    playerElo: effectiveProfile.elo,
                    playerCountry: effectiveProfile.country,
                    botId: 'dummy',
                    timeControl: currentLocal.timeControl,
                    colorPref: nextColorPref,
                    lang: activeLangRef.current,
                  });
                  commitLocalGameState(nextGame);
                  openGameRoom(nextGame.id);
                  soundFX.playChallenge();
                }}
              />
            </motion.div>
          ) : (
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#81B64C]" />
              <p className="text-sm font-semibold text-[#DAD9D7]">{dict.connecting}</p>
              <button
                type="button"
                onClick={() => navigateToLobbyTab()}
                className="px-3.5 py-1.5 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-xs font-bold text-white"
              >
                {dict.lobby}
              </button>
            </div>
          )
        ) : viewMode === 'coach' ? (
          <motion.div
            key={`coach-${coachSessionKey}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            <CoachReviewStudio
              myUsername={effectiveProfile.username}
              myElo={effectiveProfile.elo}
              lang={activeLang}
              initialGame={coachTargetGame}
              initialPgn={coachTargetPgn}
              savedReviews={mergedSavedReviews}
              onSaveReview={(review) => {
                if (authUser && hasProfile) {
                  void saveGameReviewToFirestore(authUser.uid, review).catch((err: Error) => {
                    console.warn('[BioChess][Review] Save review warning:', err);
                    setOfflineSavedReviews(saveLocalOfflineReview(review));
                  });
                } else {
                  setOfflineSavedReviews(saveLocalOfflineReview(review));
                }
              }}
              onBackToLobby={() => navigateToLobbyTab()}
              onBackToGame={
                activeGame
                  ? () => {
                      workspaceModeRef.current = 'match';
                      setWorkspaceMode('match');
                      setViewMode('game');
                    }
                  : undefined
              }
              onRequestOpenStats={() => setViewMode('stats')}
            />
          </motion.div>
        ) : viewMode === 'academy' ? (
          <motion.div
            key="academy"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            <AcademyView
              uid={authUser?.uid}
              lang={activeLang}
              muted={muted}
              onToggleMute={handleToggleMute}
              onBackToLobby={() => navigateToLobbyTab()}
            />
          </motion.div>
        ) : viewMode === 'puzzles' ? (
          <motion.div
            key="puzzles"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            <PuzzleLobby
              dict={dict}
              lang={activeLang}
              solvedPuzzleIds={solvedPuzzleIds}
              onSolvePuzzle={(puzzle) => {
                setActivePuzzleId(puzzle.id);
                workspaceModeRef.current = 'puzzle';
                setWorkspaceMode('puzzle');
                viewModeRef.current = 'game';
                setViewMode('game');
              }}
            />
          </motion.div>
        ) : viewMode === 'stats' ? (
          <motion.div
            key="stats"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            <StatsDashboard
              profile={effectiveProfile}
              reviews={mergedSavedReviews}
              dict={dict}
              lang={activeLang}
              onOpenReviewInCoach={(rev) => {
                setCoachTargetGame(null);
                setCoachTargetPgn({
                  pgn: rev.pgn,
                  playerColor: rev.playerColor,
                  id: rev.id,
                });
                setCoachSessionKey((k) => k + 1);
                setViewMode('coach');
              }}
              onOpenImportPgn={() => {
                setCoachTargetGame(null);
                setCoachTargetPgn(null);
                setCoachSessionKey((k) => k + 1);
                setViewMode('coach');
              }}
              onBackToLobby={() => navigateToLobbyTab()}
            />
          </motion.div>
        ) : viewMode === 'profile' ? (
          <motion.div
            key={`profile-${profileTargetUid || effectiveProfile.uid || 'me'}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            {(() => {
              const isOwnProfile = Boolean(
                !profileTargetUid ||
                  (authUser?.uid && profileTargetUid === authUser.uid) ||
                  profileTargetUid === effectiveProfile.uid
              );
              const cachedOther =
                !isOwnProfile && profileTargetUid
                  ? leaderboard.find((p) => p.uid === profileTargetUid) ||
                    onlinePlayers.find((p) => p.uid === profileTargetUid) ||
                    null
                  : null;
              const fetchedOther =
                !isOwnProfile && viewedProfileState?.uid === profileTargetUid
                  ? viewedProfileState
                  : null;
              const targetProfile = isOwnProfile
                ? effectiveProfile
                : fetchedOther?.profile || cachedOther;
              const targetStats = isOwnProfile ? ownProfileStats : (fetchedOther?.stats ?? null);
              const loadingTargetStats = isOwnProfile ? false : !fetchedOther?.loaded;
              if (!targetProfile) {
                return (
                  <div className="max-w-3xl mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3 text-center">
                    <Loader2 className="w-7 h-7 animate-spin text-[#81B64C]" />
                    <p className="text-sm text-[#BABABA]">
                      {activeLang.startsWith('it')
                        ? 'Caricamento profilo...'
                        : 'Loading profile...'}
                    </p>
                  </div>
                );
              }
              return (
                <PlayerProfileView
                  profile={targetProfile}
                  isOwnProfile={isOwnProfile}
                  stats={targetStats}
                  loadingStats={loadingTargetStats}
                  lang={activeLang}
                  isOfflineGuest={isOwnProfile && isOfflineGuest}
                  backLabel={
                    profilePreviousView === 'game'
                      ? dict.backToGame
                      : activeLang.startsWith('it')
                        ? 'Indietro'
                        : 'Back'
                  }
                  onBack={() => {
                    const dest =
                      profilePreviousView === 'game' && activeGame ? 'game' : profilePreviousView;
                    setViewMode(dest);
                  }}
                  onProfileUpdated={(patch) => {
                    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
                  }}
                  onSignOut={isOwnProfile && !isOfflineGuest ? () => void handleLogout() : undefined}
                />
              );
            })()}
          </motion.div>
        ) : (
          <motion.div
            key="lobby"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            <LobbyView
              myProfile={effectiveProfile}
              dict={dict}
              lang={activeLang}
              isOfflineGuest={isOfflineGuest}
              onRequestGoogleLogin={() => void handleGoogleSignIn()}
              activeTab={lobbyTab}
              onTabChange={setLobbyTab}
              onlinePlayers={onlinePlayers}
              leaderboard={leaderboard}
              recentMatches={recentMatches}
              incomingChallenges={incomingChallenges}
              outgoingChallenges={outgoingChallenges}
              challengeError={challengeError}
              onClearChallengeError={() => setChallengeError(null)}
              initialTargetUsername={inviteTarget}
              onOpenProfile={openPlayerProfile}
              onSendChallenge={(toUsername, timeControl, colorPref) => {
                if (!authUser || !profile) {
                  setChallengeError(offlineCopy.onlinePvpRequiresLogin);
                  return;
                }
                setChallengeError(null);
                void sendChallengeToUser(
                  profile,
                  authUser.uid,
                  toUsername,
                  timeControl,
                  colorPref,
                  activeLang
                )
                  .then((res) => {
                    if (!res.ok) setChallengeError(res.error);
                  })
                  .catch((err: Error) => {
                    console.warn('[BioChess][Challenge] Send challenge warning:', err);
                    setChallengeError(dict.errMoveConnection);
                  });
              }}
              onCancelChallenge={(challengeId) => {
                if (!authUser) return;
                void cancelPendingChallenge(challengeId).catch((err: Error) => {
                  console.warn('[BioChess][Challenge] Cancel challenge warning:', err);
                  setChallengeError(dict.errMoveConnection);
                });
              }}
              onRespondChallenge={(challengeId, accept) => {
                if (!authUser) return;
                setChallengeError(null);
                void respondToChallenge(challengeId, accept, authUser.uid, activeLang)
                  .then((res) => {
                    if (!res.ok) {
                      setChallengeError(res.error);
                    } else if (res.gameId) {
                      openGameRoom(res.gameId);
                      soundFX.playChallenge();
                    }
                  })
                  .catch((err: Error) => {
                    console.warn('[BioChess][Challenge] Respond challenge warning:', err);
                    setChallengeError(dict.errMoveConnection);
                  });
              }}
              onStartBotGame={(
                botId: BotId,
                timeControl: TimeControlId,
                colorPref: ColorPref
              ) => {
                setChallengeError(null);
                const newGame = createLocalBotGame({
                  playerName: effectiveProfile.username,
                  playerUid: effectiveProfile.uid,
                  playerElo: effectiveProfile.elo,
                  playerCountry: effectiveProfile.country,
                  botId,
                  timeControl,
                  colorPref,
                  lang: activeLang,
                });
                commitLocalGameState(newGame);
                openGameRoom(newGame.id);
                soundFX.playChallenge();
              }}
            />
          </motion.div>
        )}
      </main>

      {/* Mobile Thumb-Zone Bottom Dock (Style, Language, Auth & Primary Nav) */}
      {effectiveProfile && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#262421] border-t border-[#3C3A36] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
          <div className="px-3 py-1.5 bg-[#21201D] border-b border-[#33302C] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <BoardStylePicker
                label={dict.navStyle}
                lang={activeLang}
                mobilePlacement="bottom"
              />
              <LanguagePicker
                lang={activeLang}
                country={activeCountry}
                onChange={handleLocaleChange}
                searchPlaceholder={dict.searchLanguage}
                variant="compact"
                mobilePlacement="bottom"
              />
            </div>

            {isOfflineGuest ? (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="px-3 py-1 rounded bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{dict.signInWithGoogle}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleLogout()}
                title={effectiveProfile.username}
                aria-label={`${effectiveProfile.username} - ${dict.logoutAria}`}
                className="min-w-0 max-w-[58%] px-2.5 py-1 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#E5E4E2] text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {countryCodeToFlag(effectiveProfile.country) && (
                  <span className="text-xs leading-none shrink-0" aria-hidden="true">
                    {countryCodeToFlag(effectiveProfile.country)}
                  </span>
                )}
                <ChessTitleBadge elo={effectiveProfile.elo} size="xs" />
                <span className="truncate">{effectiveProfile.username}</span>
                <LogOut className="w-3.5 h-3.5 text-[#F16562] shrink-0" />
              </button>
            )}
          </div>

          <nav className="grid grid-cols-7 items-center px-1 py-1 text-[9.5px] font-bold text-[#BABABA]">
            <button
              type="button"
              onClick={() => navigateToLobbyTab('challenge')}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'lobby' && lobbyTab === 'challenge'
                  ? 'text-white bg-[#302E2B]'
                  : 'hover:text-white'
              }`}
            >
              <Swords className="w-4 h-4 text-[#81B64C] shrink-0" />
              <span className="truncate max-w-full">{dict.navPlay}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateToLobbyTab('bots')}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'lobby' && lobbyTab === 'bots'
                  ? 'text-white bg-[#302E2B]'
                  : 'hover:text-white'
              }`}
            >
              <Bot className="w-4 h-4 text-[#81B64C] shrink-0" />
              <span className="truncate max-w-full">{dict.navBots}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('puzzles')}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'puzzles' || (viewMode === 'game' && workspaceMode === 'puzzle')
                  ? 'text-white bg-[#302E2B]'
                  : 'hover:text-white'
              }`}
            >
              <Puzzle className="w-4 h-4 text-[#81B64C] shrink-0" />
              <span className="truncate max-w-full">{dict.navPuzzle}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('academy')}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'academy' ? 'text-white bg-[#302E2B]' : 'hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#81B64C] shrink-0" />
              <span className="truncate max-w-full">{dict.navAcademy}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCoachTargetGame(null);
                setCoachTargetPgn(null);
                setCoachSessionKey((k) => k + 1);
                setViewMode('coach');
              }}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'coach' ? 'text-[#81B64C] bg-[#302E2B]' : 'hover:text-white'
              }`}
            >
              <GraduationCap className="w-4 h-4 text-[#81B64C] shrink-0" />
              <span className="truncate max-w-full">{dict.navCoach}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('stats')}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'stats' ? 'text-[#81B64C] bg-[#302E2B]' : 'hover:text-white'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-[#81B64C] shrink-0" />
              <span className="truncate max-w-full">{dict.navStats}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateToLobbyTab('leaderboard')}
              className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded px-0.5 transition-colors ${
                viewMode === 'lobby' && lobbyTab === 'leaderboard'
                  ? 'text-white bg-[#302E2B]'
                  : 'hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4 text-[#E6912C] shrink-0" />
              <span className="truncate max-w-full">{dict.navLeaderboard}</span>
            </button>
          </nav>
        </div>
      )}

      {profile && incomingChallenges.length > 0 && viewMode === 'game' && (
        <IncomingChallengeToast
          challenge={incomingChallenges[0]}
          dict={dict}
          lang={activeLang}
          onAccept={() => {
            if (!authUser) return;
            void respondToChallenge(incomingChallenges[0].id, true, authUser.uid, activeLang)
              .then((res) => {
                if (res.ok && res.gameId) {
                  openGameRoom(res.gameId);
                  soundFX.playChallenge();
                }
              })
              .catch((err: Error) => {
                console.warn('[BioChess][Challenge] Toast accept warning:', err);
                showTransientGameError(dict.errMoveConnection);
              });
          }}
          onDecline={() => {
            if (!authUser) return;
            void respondToChallenge(incomingChallenges[0].id, false, authUser.uid, activeLang).catch(
              (err: Error) => {
                console.warn('[BioChess][Challenge] Toast decline warning:', err);
              }
            );
          }}
        />
      )}
    </div>
    </BoardThemeProvider>
  );
}
