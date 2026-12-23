'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Camera,
  Check,
  Clock,
  Edit3,
  GraduationCap,
  Loader2,
  LogOut,
  Puzzle,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import type { PlayerSummary, PublicProfileStats, VisualMoveQuality } from '@/lib/types';
import {
  formatShortDate,
  getNextUsernameChangeMs,
  prepareAvatarImageFile,
} from '@/lib/avatar';
import {
  changeBioChessUsername,
  removeUserAvatar,
  uploadUserAvatar,
} from '@/lib/firestore-chess';
import { countryCodeToFlag } from '@/lib/world-languages';
import { ChessTitleBadge } from './ChessTitleBadge';
import { MoveQualityBadge } from './MoveQualityBadge';
import {
  clearPlayerAvatarCache,
  PlayerAvatar,
  primePlayerAvatarCache,
} from './PlayerAvatar';

interface PlayerProfileViewProps {
  profile: PlayerSummary;
  isOwnProfile: boolean;
  stats: PublicProfileStats | null;
  loadingStats: boolean;
  lang: string;
  isOfflineGuest?: boolean;
  backLabel?: string;
  onBack: () => void;
  onProfileUpdated?: (patch: Partial<PlayerSummary>) => void;
  onSignOut?: () => void;
}

const QUALITY_ORDER: VisualMoveQuality[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'tricky',
  'inaccuracy',
  'mistake',
  'blunder',
];

export function PlayerProfileView({
  profile,
  isOwnProfile,
  stats,
  loadingStats,
  lang,
  isOfflineGuest = false,
  backLabel,
  onBack,
  onProfileUpdated,
  onSignOut,
}: PlayerProfileViewProps) {
  const isIt = lang.startsWith('it');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const [editing, setEditing] = useState(false);
  const [usernameInput, setUsernameInput] = useState(profile.username);
  const [usernameBusy, setUsernameBusy] = useState(false);
  const [usernameMsg, setUsernameMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canEditOwnAccount = isOwnProfile && !isOfflineGuest && Boolean(profile.uid);
  const hasCustomAvatar = Boolean(
    profile.photoUrl || (typeof profile.avatarVersion === 'number' && profile.avatarVersion > 0)
  );

  const totalGames = (profile.wins || 0) + (profile.losses || 0) + (profile.draws || 0);
  const winRatePct = totalGames > 0 ? Math.round(((profile.wins || 0) / totalGames) * 100) : 0;
  const peakElo = Math.max(profile.elo || 100, profile.peakElo || 0, stats?.peakElo || 0);

  const nextRenameMs = useMemo(
    () => getNextUsernameChangeMs(profile.usernameChangedAtMs),
    [profile.usernameChangedAtMs]
  );

  const flag = countryCodeToFlag(profile.country);

  const qualityCounts = useMemo<Record<string, number>>(() => {
    if (!stats) return {} as Record<string, number>;
    return {
      brilliant: stats.brilliantCount,
      great: stats.greatCount,
      best: stats.bestCount,
      excellent: stats.excellentCount,
      good: stats.goodCount,
      tricky: stats.trickyCount,
      inaccuracy: stats.inaccuracyCount,
      mistake: stats.mistakeCount,
      blunder: stats.blunderCount,
    };
  }, [stats]);

  const qualityLabels: Record<string, string> = isIt
    ? {
        brilliant: 'Brillante',
        great: 'Ottima',
        best: 'Migliore',
        excellent: 'Eccellente',
        good: 'Buona',
        tricky: 'Insidiosa',
        inaccuracy: 'Imprecisione',
        mistake: 'Errore',
        blunder: 'Svista grave',
      }
    : {
        brilliant: 'Brilliant',
        great: 'Great',
        best: 'Best',
        excellent: 'Excellent',
        good: 'Good',
        tricky: 'Tricky',
        inaccuracy: 'Inaccuracy',
        mistake: 'Mistake',
        blunder: 'Blunder',
      };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEditOwnAccount || !profile.uid) return;

    setAvatarMsg(null);
    setAvatarBusy(true);
    try {
      const prepared = await prepareAvatarImageFile(file);
      if (!prepared.ok) {
        const msg =
          prepared.reason === 'format'
            ? isIt
              ? 'Formato non valido. Usa immagini JPG, PNG o WebP.'
              : 'Invalid format. Please use JPG, PNG, or WebP.'
            : prepared.reason === 'size'
              ? isIt
                ? 'Immagine troppo grande. Massimo 5 MB.'
                : 'Image too large. Maximum size is 5 MB.'
              : isIt
                ? 'Impossibile leggere questa immagine.'
                : 'Could not read this image.';
        setAvatarMsg({ type: 'err', text: msg });
        return;
      }

      const result = await uploadUserAvatar(profile.uid, prepared.assets, lang);
      if (!result.ok) {
        setAvatarMsg({ type: 'err', text: result.error });
        return;
      }
      clearPlayerAvatarCache(profile.uid);
      if (result.mode === 'firestore_fallback' && prepared.assets.fallbackDataUrl) {
        primePlayerAvatarCache(profile.uid, result.avatarVersion, prepared.assets.fallbackDataUrl);
      }
      onProfileUpdated?.({
        photoUrl: result.photoUrl || undefined,
        avatarVersion: result.avatarVersion,
      });
      if (result.mode === 'firestore_fallback') {
        setAvatarMsg({ type: 'warn', text: result.warning });
      } else {
        setAvatarMsg({
          type: 'ok',
          text: isIt ? 'Foto profilo aggiornata.' : 'Profile photo updated.',
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setAvatarMsg({
        type: 'err',
        text: isIt
          ? `Errore durante il caricamento della foto: ${detail}`
          : `Failed to upload photo: ${detail}`,
      });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!canEditOwnAccount || !profile.uid) return;
    setAvatarMsg(null);
    setAvatarBusy(true);
    try {
      const res = await removeUserAvatar(profile.uid, lang);
      if (!res.ok) {
        setAvatarMsg({ type: 'err', text: res.error });
        return;
      }
      clearPlayerAvatarCache(profile.uid);
      onProfileUpdated?.({ photoUrl: undefined, avatarVersion: 0 });
      setAvatarMsg({
        type: 'ok',
        text: isIt ? 'Foto profilo rimossa.' : 'Profile photo removed.',
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setAvatarMsg({
        type: 'err',
        text: isIt
          ? `Impossibile rimuovere la foto: ${detail}`
          : `Could not remove photo: ${detail}`,
      });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditOwnAccount || !profile.uid) return;
    setUsernameMsg(null);
    setUsernameBusy(true);
    try {
      const res = await changeBioChessUsername(profile.uid, profile.username, usernameInput, lang);
      if (!res.ok) {
        setUsernameMsg({ type: 'err', text: res.error });
        return;
      }
      onProfileUpdated?.({
        username: res.username,
        usernameChangedAtMs: res.usernameChangedAtMs,
      });
      setUsernameInput(res.username);
      setUsernameMsg({
        type: 'ok',
        text: isIt
          ? 'Nome utente aggiornato. Potrai cambiarlo nuovamente tra 30 giorni.'
          : 'Username updated. You can change it again in 30 days.',
      });
      setEditing(false);
    } finally {
      setUsernameBusy(false);
    }
  };

  const puzzlesTotal = stats?.puzzlesTotalCount || 0;
  const puzzlesSolved = stats?.puzzlesSolvedCount || 0;
  const puzzlesPct = puzzlesTotal > 0 ? Math.round((puzzlesSolved / puzzlesTotal) * 100) : 0;
  const puzzlesFirstTryPct =
    puzzlesSolved > 0 ? Math.round(((stats?.puzzlesFirstTryCount || 0) / puzzlesSolved) * 100) : 0;

  const academyLessonsTotal = stats?.academyLessonsTotal || 0;
  const academyLessonsDone = stats?.academyLessonsCompleted || 0;
  const academyStepsTotal = stats?.academyStepsTotal || 0;
  const academyStepsDone = stats?.academyStepsCompleted || 0;
  const academyPct =
    academyStepsTotal > 0 ? Math.round((academyStepsDone / academyStepsTotal) * 100) : 0;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Top navigation row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#262421] hover:bg-[#33312E] border border-[#3C3A36] text-xs sm:text-sm font-semibold text-[#EAEAEA] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel || (isIt ? 'Indietro' : 'Back')}</span>
        </button>

        {!isOwnProfile && (
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9E9D9A]">
            {isIt ? 'Profilo pubblico · Sola lettura' : 'Public Profile · Read-only'}
          </span>
        )}
        {isOwnProfile && onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#262421] hover:bg-[#CA3431]/20 border border-[#3C3A36] hover:border-[#CA3431]/50 text-xs font-semibold text-[#BABABA] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isIt ? 'Esci' : 'Sign out'}</span>
          </button>
        )}
      </div>

      {/* Header card */}
      <section className="rounded-xl bg-[#262421] border border-[#3C3A36] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {/* Avatar + owner controls */}
          <div className="flex items-center gap-4 sm:block shrink-0">
            <div className="relative inline-block">
              <PlayerAvatar
                uid={profile.uid}
                username={profile.username}
                photoUrl={profile.photoUrl}
                avatarVersion={profile.avatarVersion}
                size="xl"
              />
              {canEditOwnAccount && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  title={isIt ? 'Cambia foto profilo' : 'Change profile photo'}
                  aria-label={isIt ? 'Cambia foto profilo' : 'Change profile photo'}
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#81B64C] hover:bg-[#95C95F] disabled:opacity-60 text-[#1C1B19] flex items-center justify-center shadow-lg border-2 border-[#262421] transition-colors cursor-pointer"
                >
                  {avatarBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {canEditOwnAccount && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:mt-3">
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] font-semibold text-[#81B64C] hover:text-[#9FD668] disabled:opacity-50 cursor-pointer"
                >
                  {hasCustomAvatar
                    ? isIt
                      ? 'Cambia foto'
                      : 'Change photo'
                    : isIt
                      ? 'Carica foto'
                      : 'Upload photo'}
                </button>
                {hasCustomAvatar && (
                  <>
                    <span className="hidden sm:inline text-[#4D4B47] text-[11px]">·</span>
                    <button
                      type="button"
                      disabled={avatarBusy}
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E9D9A] hover:text-[#F66D6A] disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{isIt ? 'Rimuovi' : 'Remove'}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Identity + ELO */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {flag && (
                <span className="text-xl leading-none" aria-hidden="true">
                  {flag}
                </span>
              )}
              <ChessTitleBadge elo={profile.elo} size="sm" />
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight truncate">
                {profile.username}
              </h1>
              {!isOfflineGuest && (
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                    profile.status === 'online'
                      ? 'bg-[#81B64C]'
                      : profile.status === 'in_game'
                        ? 'bg-[#E6912C]'
                        : 'bg-[#6E6C68]'
                  }`}
                  title={
                    profile.status === 'online'
                      ? 'Online'
                      : profile.status === 'in_game'
                        ? isIt
                          ? 'In partita'
                          : 'In game'
                        : 'Offline'
                  }
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-2.5 text-xs sm:text-sm text-[#BABABA]">
              <div className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#81B64C]" />
                <span>
                  {isOfflineGuest
                    ? isIt
                      ? 'Account ospite locale'
                      : 'Local guest account'
                    : profile.createdAtMs
                      ? `${isIt ? 'Membro dal' : 'Joined'} ${formatShortDate(profile.createdAtMs, lang)}`
                      : isIt
                        ? 'Membro BioChess'
                        : 'BioChess member'}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 font-mono-tabular">
                <Trophy className="w-4 h-4 text-[#F2CB57]" />
                <span className="font-bold text-white">{profile.elo}</span>
                <span className="text-[#9E9D9A]">ELO</span>
              </div>

              {peakElo > profile.elo && (
                <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[#9E9D9A]">
                  <TrendingUp className="w-4 h-4 text-[#81B64C]" />
                  <span>
                    {isIt ? 'Picco:' : 'Peak:'} <strong className="text-[#EAEAEA]">{peakElo}</strong>
                  </span>
                </div>
              )}
            </div>

            {canEditOwnAccount && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUsernameInput(profile.username);
                    setUsernameMsg(null);
                    setEditing((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#3C3A36] hover:bg-[#4B4843] text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer"
                >
                  {editing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                  <span>
                    {editing
                      ? isIt
                        ? 'Chiudi modifica'
                        : 'Close editor'
                      : isIt
                        ? 'Modifica profilo'
                        : 'Edit profile'}
                  </span>
                </button>
              </div>
            )}

            {avatarMsg && (
              <p
                className={`mt-2.5 text-xs flex items-start gap-1.5 ${
                  avatarMsg.type === 'ok'
                    ? 'text-[#9FD668]'
                    : avatarMsg.type === 'warn'
                      ? 'text-[#F2CB57]'
                      : 'text-[#F66D6A]'
                }`}
              >
                {avatarMsg.type === 'ok' ? (
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                )}
                <span>{avatarMsg.text}</span>
              </p>
            )}
          </div>
        </div>

        {/* Inline Edit Profile Drawer (owner only) */}
        {canEditOwnAccount && editing && (
          <form
            onSubmit={handleSaveUsername}
            className="mt-5 pt-5 border-t border-[#3C3A36] max-w-md space-y-3"
          >
            <div>
              <label
                htmlFor="biochess-profile-username"
                className="block text-xs font-bold uppercase tracking-wider text-[#BABABA] mb-1.5"
              >
                {isIt ? 'Nome utente' : 'Username'}
              </label>
              <input
                id="biochess-profile-username"
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                disabled={usernameBusy || Boolean(nextRenameMs)}
                maxLength={20}
                autoComplete="off"
                className="w-full px-3 py-2 rounded-md bg-[#1C1B19] border border-[#3C3A36] focus:border-[#81B64C] focus:outline-none text-sm font-semibold text-white disabled:opacity-50"
              />
            </div>

            {nextRenameMs ? (
              <p className="text-xs text-[#F2CB57] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isIt
                    ? `Potrai cambiare nuovamente il nome utente dal ${formatShortDate(nextRenameMs, lang)}.`
                    : `You can change your username again on ${formatShortDate(nextRenameMs, lang)}.`}
                </span>
              </p>
            ) : (
              <p className="text-[11px] text-[#9E9D9A]">
                {isIt
                  ? 'Puoi cambiare nome utente una sola volta ogni 30 giorni (2-20 caratteri: lettere, numeri o _).'
                  : 'You can change your username once every 30 days (2-20 chars: letters, numbers, or _).'}
              </p>
            )}

            {usernameMsg && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  usernameMsg.type === 'ok' ? 'text-[#9FD668]' : 'text-[#F66D6A]'
                }`}
              >
                {usernameMsg.type === 'ok' ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{usernameMsg.text}</span>
              </p>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={usernameBusy || Boolean(nextRenameMs)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#81B64C] hover:bg-[#95C95F] disabled:opacity-50 text-xs font-bold text-[#1C1B19] transition-colors cursor-pointer"
              >
                {usernameBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isIt ? 'Salva nome utente' : 'Save username'}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-2 rounded-md bg-[#3C3A36] hover:bg-[#4B4843] text-xs font-semibold text-[#EAEAEA] cursor-pointer"
              >
                {isIt ? 'Annulla' : 'Cancel'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Online Match Stats Overview */}
      <section className="rounded-xl bg-[#262421] border border-[#3C3A36] p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Trophy className="w-4 h-4 text-[#81B64C]" />
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            {isIt ? 'Statistiche scacchistiche' : 'Chess Statistics'}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: isIt ? 'Partite' : 'Games', value: totalGames, accent: 'text-white' },
            { label: isIt ? 'Vittorie' : 'Wins', value: profile.wins || 0, accent: 'text-[#81B64C]' },
            { label: isIt ? 'Pareggi' : 'Draws', value: profile.draws || 0, accent: 'text-[#D6D4D0]' },
            { label: isIt ? 'Sconfitte' : 'Losses', value: profile.losses || 0, accent: 'text-[#F66D6A]' },
            { label: isIt ? '% Vittorie' : 'Win %', value: `${winRatePct}%`, accent: 'text-[#F2CB57]' },
            { label: isIt ? 'Picco ELO' : 'Peak ELO', value: peakElo, accent: 'text-[#84BBE8]' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg bg-[#1F1D1A] border border-[#34322E] px-3 py-2.5 text-center"
            >
              <div className={`text-lg sm:text-xl font-black font-mono-tabular ${item.accent}`}>
                {item.value}
              </div>
              <div className="text-[11px] font-medium text-[#9E9D9A] mt-0.5">{item.label}</div>
            </div>
          ))}
        </div>

        {/* Stockfish 19 Move Quality Breakdown */}
        <div className="mt-5 pt-5 border-t border-[#34322E]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#BABABA]">
              {isIt ? 'Qualità mosse (Stockfish 19)' : 'Move Quality (Stockfish 19)'}
            </h3>
            {stats && stats.reviewsCount > 0 && (
              <span className="text-[11px] text-[#9E9D9A] font-mono-tabular">
                {stats.reviewsCount} {isIt ? 'partite analizzate' : 'analyzed games'}
              </span>
            )}
          </div>

          {loadingStats ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#9E9D9A]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isIt ? 'Caricamento statistiche...' : 'Loading statistics...'}</span>
            </div>
          ) : !stats ? (
            <p className="text-xs text-[#9E9D9A] py-3">
              {isIt
                ? 'Le statistiche dettagliate non sono ancora disponibili per questo profilo.'
                : 'Detailed statistics are not available for this profile yet.'}
            </p>
          ) : stats.reviewsCount === 0 ? (
            <p className="text-xs text-[#9E9D9A] py-3">
              {isIt
                ? 'Nessuna partita ancora analizzata con Stockfish 19.'
                : 'No games analyzed with Stockfish 19 yet.'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                {QUALITY_ORDER.map((q) => (
                  <div
                    key={q}
                    className="rounded-lg bg-[#1F1D1A] border border-[#34322E] px-2 py-2.5 flex flex-col items-center gap-1"
                  >
                    <MoveQualityBadge quality={q} size="md" lang={lang} />
                    <span className="text-base font-black font-mono-tabular text-white leading-none mt-0.5">
                      {qualityCounts[q] ?? 0}
                    </span>
                    <span className="text-[10px] text-[#9E9D9A] text-center leading-tight">
                      {qualityLabels[q]}
                    </span>
                  </div>
                ))}
              </div>
              {!stats.hasSplitQualityCounts && (
                <p className="mt-2.5 text-[11px] text-[#9E9D9A]">
                  {isIt
                    ? 'Nota: nelle revisioni salvate prima di questo aggiornamento, Migliore, Eccellente e Insidiosa venivano conteggiate insieme a Buona.'
                    : 'Note: reviews saved before this update grouped Best, Excellent, and Tricky under Good.'}
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Training Progress: Puzzle, Academy, Review Training */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Puzzle Card */}
        <div className="rounded-xl bg-[#262421] border border-[#3C3A36] p-4 sm:p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <Puzzle className="w-4 h-4 text-[#F2CB57]" />
            <h2 className="text-xs font-black uppercase tracking-wider text-white">Puzzle</h2>
          </div>

          {!stats ? (
            <p className="text-xs text-[#9E9D9A]">
              {loadingStats ? '—' : isIt ? 'Nessun dato disponibile.' : 'No data available.'}
            </p>
          ) : (
            <div className="space-y-3 text-xs flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[#9E9D9A]">{isIt ? 'Completati' : 'Solved'}</span>
                <span className="font-mono-tabular text-base font-black text-white">
                  {puzzlesSolved}
                  {puzzlesTotal > 0 ? <span className="text-[#8B8987] font-semibold">/{puzzlesTotal}</span> : null}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#1C1B19] overflow-hidden">
                <div
                  className="h-full bg-[#81B64C] rounded-full transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, puzzlesPct))}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded bg-[#1F1D1A] border border-[#34322E] px-2.5 py-2">
                  <div className="text-sm font-black font-mono-tabular text-[#81B64C]">
                    {puzzlesFirstTryPct}%
                  </div>
                  <div className="text-[10px] text-[#9E9D9A]">
                    {isIt ? 'Al primo tentativo' : 'First-try accuracy'}
                  </div>
                </div>
                <div className="rounded bg-[#1F1D1A] border border-[#34322E] px-2.5 py-2">
                  <div className="text-sm font-black font-mono-tabular text-white">
                    {stats.puzzlesTotalAttempts}
                  </div>
                  <div className="text-[10px] text-[#9E9D9A]">
                    {isIt ? 'Tentativi totali' : 'Total attempts'}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#8B8987] mt-auto">
                {isIt ? `Completamento: ${puzzlesPct}%` : `Completion: ${puzzlesPct}%`}
              </div>
            </div>
          )}
        </div>

        {/* Academy Card */}
        <div className="rounded-xl bg-[#262421] border border-[#3C3A36] p-4 sm:p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <GraduationCap className="w-4 h-4 text-[#81B64C]" />
            <h2 className="text-xs font-black uppercase tracking-wider text-white">Academy</h2>
          </div>

          {!stats ? (
            <p className="text-xs text-[#9E9D9A]">
              {loadingStats ? '—' : isIt ? 'Nessun dato disponibile.' : 'No data available.'}
            </p>
          ) : (
            <div className="space-y-3 text-xs flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#9E9D9A]">{isIt ? 'Livello raggiunto' : 'Level reached'}</span>
                <span className="font-bold text-white truncate">{stats.academyLevelTitle}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#1C1B19] overflow-hidden">
                <div
                  className="h-full bg-[#81B64C] rounded-full transition-all"
                  style={{ width: `${Math.max(0, Math.min(100, academyPct))}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded bg-[#1F1D1A] border border-[#34322E] px-2.5 py-2">
                  <div className="text-sm font-black font-mono-tabular text-white">
                    {academyLessonsDone}/{academyLessonsTotal}
                  </div>
                  <div className="text-[10px] text-[#9E9D9A]">
                    {isIt ? 'Lezioni completate' : 'Lessons completed'}
                  </div>
                </div>
                <div className="rounded bg-[#1F1D1A] border border-[#34322E] px-2.5 py-2">
                  <div className="text-sm font-black font-mono-tabular text-white">
                    {academyStepsDone}/{academyStepsTotal}
                  </div>
                  <div className="text-[10px] text-[#9E9D9A]">
                    {isIt ? 'Esercizi svolti' : 'Steps completed'}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-[#8B8987] mt-auto">
                {isIt ? `Completamento totale: ${academyPct}%` : `Overall completion: ${academyPct}%`}
              </div>
            </div>
          )}
        </div>

        {/* Review Training Card */}
        <div className="rounded-xl bg-[#262421] border border-[#3C3A36] p-4 sm:p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="w-4 h-4 text-[#84BBE8]" />
            <h2 className="text-xs font-black uppercase tracking-wider text-white">
              {isIt ? 'Addestramento' : 'Training'}
            </h2>
          </div>

          {!stats ? (
            <p className="text-xs text-[#9E9D9A]">
              {loadingStats ? '—' : isIt ? 'Nessun dato disponibile.' : 'No data available.'}
            </p>
          ) : (
            <div className="space-y-3 text-xs flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[#9E9D9A]">
                  {isIt ? 'Precisione media' : 'Average accuracy'}
                </span>
                <span className="font-mono-tabular text-base font-black text-[#84BBE8]">
                  {stats.reviewsCount > 0 ? `${stats.avgAccuracyPct}%` : '—'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[
                  { label: isIt ? 'Apertura' : 'Opening', val: stats.openingAcc },
                  { label: isIt ? 'Mediogioco' : 'Middle', val: stats.middlegameAcc },
                  { label: isIt ? 'Finale' : 'Endgame', val: stats.endgameAcc },
                ].map((phase) => (
                  <div
                    key={phase.label}
                    className="rounded bg-[#1F1D1A] border border-[#34322E] px-2 py-2 text-center"
                  >
                    <div className="text-sm font-black font-mono-tabular text-white">
                      {stats.reviewsCount > 0 ? `${phase.val}%` : '—'}
                    </div>
                    <div className="text-[10px] text-[#9E9D9A] truncate">{phase.label}</div>
                  </div>
                ))}
              </div>
              <div className="text-[11px] text-[#8B8987] mt-auto">
                {stats.reviewsCount}{' '}
                {isIt ? 'partite analizzate salvate' : 'saved analyzed games'}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
