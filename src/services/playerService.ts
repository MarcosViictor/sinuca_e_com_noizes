import type { Duo, DuoWithPlayers, Player, PlayerType } from '../domain/types';
import { compressAvatarImage } from './imageService';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabase';

export async function listPlayers(): Promise<Player[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from('players')
    .select('*')
    .order('name', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Player[];
}

async function uploadAvatarToStorage(
  playerId: string,
  file: File,
): Promise<string> {
  const client = requireSupabase();
  const { blob } = await compressAvatarImage(file);
  const path = `${playerId}/${Date.now()}.jpg`;

  const { error: uploadError } = await client.storage
    .from('avatars')
    .upload(path, blob, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Falha ao enviar foto: ${uploadError.message}`);
  }

  const { data } = client.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}

export async function createPlayer(
  name: string,
  playerType: PlayerType,
  nickname?: string,
  avatarFile?: File | null,
): Promise<Player> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('players')
    .insert({
      name: name.trim(),
      player_type: playerType,
      nickname: nickname?.trim() || null,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  const created = data as Player;

  if (avatarFile) {
    const publicUrl = await uploadAvatarToStorage(created.id, avatarFile);
    const { data: updated, error: updateError } = await client
      .from('players')
      .update({ avatar_url: publicUrl })
      .eq('id', created.id)
      .select('*')
      .single();

    if (updateError) throw new Error(updateError.message);
    return updated as Player;
  }

  return created;
}

export async function updatePlayer(
  playerId: string,
  patch: {
    name?: string;
    nickname?: string | null;
    player_type?: PlayerType;
    avatarFile?: File | null;
    removeAvatar?: boolean;
  },
): Promise<Player> {
  const client = requireSupabase();

  let nextAvatarUrl: string | null | undefined = undefined;
  if (patch.removeAvatar) {
    nextAvatarUrl = null;
  } else if (patch.avatarFile) {
    nextAvatarUrl = await uploadAvatarToStorage(playerId, patch.avatarFile);
  }

  const payload: Record<string, unknown> = {};
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.nickname !== undefined) {
    payload.nickname = patch.nickname?.trim() || null;
  }
  if (patch.player_type !== undefined) payload.player_type = patch.player_type;
  if (nextAvatarUrl !== undefined) payload.avatar_url = nextAvatarUrl;

  const { data, error } = await client
    .from('players')
    .update(payload)
    .eq('id', playerId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as Player;
}

export async function setPlayerActive(
  playerId: string,
  active: boolean,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('players')
    .update({ active })
    .eq('id', playerId);

  if (error) throw new Error(error.message);
}

export async function listDuosWithPlayers(): Promise<DuoWithPlayers[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const [duosRes, playersRes, marksRes] = await Promise.all([
    supabase.from('duos').select('*').order('name', { ascending: true }),
    supabase.from('players').select('*'),
    supabase.from('v_active_capote_marks').select('player_id'),
  ]);

  if (duosRes.error) throw new Error(duosRes.error.message);
  if (playersRes.error) throw new Error(playersRes.error.message);
  if (marksRes.error) throw new Error(marksRes.error.message);

  const playerMap = new Map<string, Player>(
    ((playersRes.data ?? []) as Player[]).map((p) => [p.id, p]),
  );
  const marksCount = new Map<string, number>();
  for (const row of (marksRes.data ?? []) as Array<{ player_id: string }>) {
    marksCount.set(row.player_id, (marksCount.get(row.player_id) ?? 0) + 1);
  }

  return ((duosRes.data ?? []) as Duo[])
    .map((duo) => {
      const pLow = playerMap.get(duo.player_low_id);
      const pHigh = playerMap.get(duo.player_high_id);
      if (!pLow || !pHigh) return null;
      return {
        ...duo,
        player_low: pLow,
        player_high: pHigh,
        active_capote_marks:
          (marksCount.get(pLow.id) ?? 0) + (marksCount.get(pHigh.id) ?? 0),
      };
    })
    .filter((d): d is DuoWithPlayers => d !== null);
}

export async function upsertDuo(
  player1Id: string,
  player2Id: string,
  customName?: string,
): Promise<Duo> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('upsert_duo', {
    p_player_1: player1Id,
    p_player_2: player2Id,
    p_custom_name: customName?.trim() || null,
  });

  if (error) throw new Error(error.message);
  return data as Duo;
}
