import type {
  BackupSnapshot,
  CapoteMark,
  DailySession,
  Duo,
  MatchParticipant,
  MatchRecord,
  Player,
  SessionPlayer,
} from '../domain/types';
import { requireSupabase } from './supabase';

export async function buildBackupSnapshot(): Promise<BackupSnapshot> {
  const client = requireSupabase();

  const [players, duos, sessions, sessionPlayers, matches, participants, marks] =
    await Promise.all([
      client.from('players').select('*').order('created_at', { ascending: true }),
      client.from('duos').select('*').order('created_at', { ascending: true }),
      client.from('daily_sessions').select('*').order('started_at', { ascending: true }),
      client.from('session_players').select('*'),
      client.from('matches').select('*').order('played_at', { ascending: true }),
      client.from('match_participants').select('*'),
      client.from('capote_marks').select('*').order('created_at', { ascending: true }),
    ]);

  const firstErr =
    players.error ||
    duos.error ||
    sessions.error ||
    sessionPlayers.error ||
    matches.error ||
    participants.error ||
    marks.error;

  if (firstErr) {
    throw new Error(firstErr.message);
  }

  return {
    exported_at: new Date().toISOString(),
    source: 'supabase',
    app_version: '1.1.0',
    data: {
      players: (players.data ?? []) as Player[],
      duos: (duos.data ?? []) as Duo[],
      daily_sessions: (sessions.data ?? []) as DailySession[],
      session_players: (sessionPlayers.data ?? []) as SessionPlayer[],
      matches: (matches.data ?? []) as MatchRecord[],
      match_participants: (participants.data ?? []) as MatchParticipant[],
      capote_marks: (marks.data ?? []) as CapoteMark[],
    },
  };
}

export async function downloadBackupJson(): Promise<string> {
  const snapshot = await buildBackupSnapshot();
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `sinuca-backup-${datePart}.json`;
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}
