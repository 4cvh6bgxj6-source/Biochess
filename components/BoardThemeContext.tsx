'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getBoardTheme,
  getPieceSet,
  getSoundProfile,
  type BoardThemeDef,
  type BoardThemeId,
  type PieceSetDef,
  type PieceSetId,
  type SoundProfileId,
} from '@/lib/board-themes';
import { soundFX } from '@/lib/sound';

const BOARD_THEME_KEY = 'biochess_board_theme_v1';
const PIECE_SET_KEY = 'biochess_piece_set_v1';
const SOUND_PROFILE_KEY = 'biochess_sound_profile_v1';

interface BoardThemeContextValue {
  boardThemeId: BoardThemeId;
  pieceSetId: PieceSetId;
  soundProfileId: SoundProfileId;
  boardTheme: BoardThemeDef;
  pieceSet: PieceSetDef;
  setBoardThemeId: (id: BoardThemeId) => void;
  setPieceSetId: (id: PieceSetId) => void;
  setSoundProfileId: (id: SoundProfileId) => void;
}

const BoardThemeContext = createContext<BoardThemeContextValue>({
  boardThemeId: 'green',
  pieceSetId: 'neo',
  soundProfileId: 'neo',
  boardTheme: getBoardTheme('green'),
  pieceSet: getPieceSet('neo'),
  setBoardThemeId: () => {},
  setPieceSetId: () => {},
  setSoundProfileId: () => {},
});

interface BoardThemeProviderProps {
  children: React.ReactNode;
  syncedUid?: string | null;
  syncedBoardTheme?: BoardThemeId;
  syncedPieceSet?: PieceSetId;
  onSyncPreferences?: (prefs: { boardTheme?: BoardThemeId; pieceSet?: PieceSetId }) => void;
}

export function BoardThemeProvider({
  children,
  syncedUid = null,
  syncedBoardTheme,
  syncedPieceSet,
  onSyncPreferences,
}: BoardThemeProviderProps) {
  const [boardThemeId, setBoardThemeState] = useState<BoardThemeId>('green');
  const [pieceSetId, setPieceSetState] = useState<PieceSetId>('neo');
  const [soundProfileId, setSoundProfileState] = useState<SoundProfileId>('neo');
  const backfilledUidRef = useRef<string | null>(null);
  const onSyncRef = useRef(onSyncPreferences);

  useEffect(() => {
    onSyncRef.current = onSyncPreferences;
  }, [onSyncPreferences]);

  const applySoundProfile = useCallback((nextSound: SoundProfileId) => {
    setSoundProfileState(nextSound);
    soundFX.setProfile(nextSound);
    try {
      window.localStorage.setItem(SOUND_PROFILE_KEY, nextSound);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Load local preferences on mount (piece set drives sound profile; board theme is purely visual)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedBoard = window.localStorage.getItem(BOARD_THEME_KEY);
        const resolvedBoard = savedBoard ? getBoardTheme(savedBoard) : getBoardTheme('green');
        if (savedBoard) {
          setBoardThemeState(resolvedBoard.id);
        }

        const savedPieces = window.localStorage.getItem(PIECE_SET_KEY);
        const resolvedPieces = savedPieces ? getPieceSet(savedPieces) : getPieceSet('neo');
        if (savedPieces) {
          setPieceSetState(resolvedPieces.id);
        }

        const resolvedSound = resolvedPieces.soundProfile;
        setSoundProfileState(resolvedSound);
        soundFX.setProfile(resolvedSound);
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Real-time cross-device sync from Firestore user profile -> local state
  useEffect(() => {
    if (!syncedUid) {
      backfilledUidRef.current = null;
      return;
    }

    const timer = setTimeout(() => {
      if (syncedBoardTheme) {
        const def = getBoardTheme(syncedBoardTheme);
        setBoardThemeState(def.id);
        try {
          window.localStorage.setItem(BOARD_THEME_KEY, def.id);
        } catch {
          // ignore storage errors
        }
      }

      if (syncedPieceSet) {
        const def = getPieceSet(syncedPieceSet);
        setPieceSetState(def.id);
        applySoundProfile(def.soundProfile);
        try {
          window.localStorage.setItem(PIECE_SET_KEY, def.id);
        } catch {
          // ignore storage errors
        }
      }

      // If this account has not saved board/piece preferences in Firestore yet,
      // backfill any existing non-default local choice once so other devices receive it.
      if (
        backfilledUidRef.current !== syncedUid &&
        (!syncedBoardTheme || !syncedPieceSet)
      ) {
        backfilledUidRef.current = syncedUid;
        try {
          const savedBoard = !syncedBoardTheme ? window.localStorage.getItem(BOARD_THEME_KEY) : null;
          const savedPieces = !syncedPieceSet ? window.localStorage.getItem(PIECE_SET_KEY) : null;
          const payload: { boardTheme?: BoardThemeId; pieceSet?: PieceSetId } = {};
          if (savedBoard) {
            payload.boardTheme = getBoardTheme(savedBoard).id;
          }
          if (savedPieces) {
            payload.pieceSet = getPieceSet(savedPieces).id;
          }
          if (payload.boardTheme || payload.pieceSet) {
            onSyncRef.current?.(payload);
          }
        } catch {
          // ignore storage errors
        }
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [syncedUid, syncedBoardTheme, syncedPieceSet, applySoundProfile]);

  const setBoardThemeId = useCallback((id: BoardThemeId) => {
    const def = getBoardTheme(id);
    setBoardThemeState(def.id);
    try {
      window.localStorage.setItem(BOARD_THEME_KEY, def.id);
    } catch {
      // ignore storage errors
    }
    // Board theme changes ONLY visual colors (never sound). Sync to Firestore account:
    onSyncRef.current?.({ boardTheme: def.id });
  }, []);

  const setPieceSetId = useCallback(
    (id: PieceSetId) => {
      const def = getPieceSet(id);
      setPieceSetState(def.id);
      try {
        window.localStorage.setItem(PIECE_SET_KEY, def.id);
      } catch {
        // ignore storage errors
      }
      applySoundProfile(def.soundProfile);
      onSyncRef.current?.({ pieceSet: def.id });
    },
    [applySoundProfile]
  );

  const setSoundProfileId = useCallback(
    (id: SoundProfileId) => {
      applySoundProfile(getSoundProfile(id));
    },
    [applySoundProfile]
  );

  const value = useMemo<BoardThemeContextValue>(
    () => ({
      boardThemeId,
      pieceSetId,
      soundProfileId,
      boardTheme: getBoardTheme(boardThemeId),
      pieceSet: getPieceSet(pieceSetId),
      setBoardThemeId,
      setPieceSetId,
      setSoundProfileId,
    }),
    [boardThemeId, pieceSetId, soundProfileId, setBoardThemeId, setPieceSetId, setSoundProfileId]
  );

  return <BoardThemeContext.Provider value={value}>{children}</BoardThemeContext.Provider>;
}

export function useBoardStyle() {
  return useContext(BoardThemeContext);
}
