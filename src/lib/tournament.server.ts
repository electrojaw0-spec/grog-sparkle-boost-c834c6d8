import { requireDevice } from './guest.server';
import { QUESTIONS } from './questions';
import type { Json } from '@/integrations/supabase/types';
import { advanceTournament, CATEGORY_SUBJECTS, joinCompetitor, matchQuestion, startTournament, submitAnswer, type Category, type Difficulty, type TournamentState, type TournamentView } from './tournamentRules';

export interface TournamentInput {
  deviceId: string; secret: string; action: 'create' | 'join' | 'watch' | 'read' | 'ready' | 'start' | 'answer' | 'leave';
  id?: string; code?: string; name?: string; avatar?: number; category?: Category; difficulty?: Difficulty;
  match?: number; round?: number; pick?: number; ready?: boolean;
}
function shuffle<T>(values: T[]) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const b = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
    const j = b % (i + 1), x = a[i], y = a[j];
    if (x !== undefined && y !== undefined) { a[i] = y; a[j] = x; }
  }
  return a;
}

export async function tournamentAction(input: TournamentInput): Promise<TournamentView> {
  const deviceId = await requireDevice(input.deviceId, input.secret);
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const player = { id: deviceId, name: (input.name ?? 'Scholar').trim().slice(0, 40), avatar: input.avatar ?? 1, ready: false, left: false };
  let roomId = input.id;
  if (input.action === 'create') {
    const category = input.category ?? 'Science', difficulty = input.difficulty ?? 'Standard';
    const bank = shuffle(CATEGORY_SUBJECTS[category].flatMap(s => QUESTIONS[s] ?? [])).slice(0, 150).map(q => {
      const order = shuffle([0, 1, 2, 3]);
      return { ...q, options: order.map(i => q.options[i] ?? ''), answer: order.indexOf(q.answer) };
    });
    const state: TournamentState = { status: 'waiting', category, difficulty, players: [player], bank, matches: [], champion: null };
    for (let i = 0; i < 5; i++) {
      const bytes = crypto.getRandomValues(new Uint8Array(6));
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = Array.from(bytes, b => chars[b % chars.length]).join('');
      const { data, error } = await db.from('tournament_rooms').insert({ host_id: deviceId, code, state: state as unknown as NonNullable<Json> }).select('id').single();
      if (data && !error) { roomId = data.id; break; }
    }
    if (!roomId) throw new Error('Could not create tournament. Please try again.');
    const { error } = await db.from('tournament_members').upsert({ room_id: roomId, device_id: deviceId, role: 'competitor' });
    if (error) throw new Error('Could not save your room membership');
  }
  if (input.action === 'join' || input.action === 'watch') {
    const { data } = await db.from('tournament_rooms').select('id').eq('code', (input.code ?? '').trim().toUpperCase()).maybeSingle();
    if (!data) throw new Error('Tournament not found. Check the room code.');
    roomId = data.id;
  }
  if (!roomId) throw new Error('Tournament not found');
  let finalRoom: { id: string; code: string; host_id: string; state: Json; version: number } | null = null;
  let finalState: TournamentState | null = null;
  let finalPresence: Record<string, number> = {};
  let role: 'competitor' | 'spectator' = 'spectator';
  const joining = input.action === 'join' || input.action === 'watch';
  for (let attempt = 0; attempt < 12; attempt++) {
    const { data: room } = await db.from('tournament_rooms').select('id,code,host_id,state,version').eq('id', roomId).single();
    if (!room) throw new Error('Tournament not found');
    const state = room.state as unknown as TournamentState;
    const before = JSON.stringify(state);
    const now = Date.now();
    const me = state.players.find(p => p.id === deviceId && !p.left);
    const { data: membership } = await db.from('tournament_members').select('role,last_seen').eq('room_id', roomId).eq('device_id', deviceId).maybeSingle();
    if (!joining && !membership && !me) throw new Error('Join this tournament using its room code first.');
    role = me ? 'competitor' : 'spectator';
    if (joining && state.status === 'cancelled') throw new Error('This tournament was cancelled');
    if (input.action === 'join') {
      joinCompetitor(state, player);
      role = 'competitor';
    }
    // A competitor who chooses Watch retains their competitor identity, not a second seat.
    const { error: presenceError } = await db.from('tournament_members').upsert({ room_id: roomId, device_id: deviceId, role, last_seen: new Date(now).toISOString() });
    if (presenceError) throw new Error('Could not reconnect to tournament');
    const ids = state.players.map(p => p.id);
    const { data: members } = await db.from('tournament_members').select('device_id,last_seen').eq('room_id', roomId).in('device_id', ids).limit(8);
    const presence: Record<string, number> = Object.fromEntries((members ?? []).map(m => [m.device_id, Date.parse(m.last_seen)]));
    advanceTournament(state, now, presence);
    if (input.action === 'ready') {
      const p = state.players.find(p => p.id === deviceId && !p.left);
      if (!p || state.status !== 'waiting') throw new Error('Only waiting competitors can change readiness');
      p.ready = input.ready ?? true;
    }
    if (input.action === 'start') {
      if (room.host_id !== deviceId) throw new Error('Only the host can start the tournament');
      startTournament(state, now);
      advanceTournament(state, now, presence);
    }
    if (input.action === 'answer') {
      if (role !== 'competitor') throw new Error('Spectators cannot submit competitor answers');
      submitAnswer(state, deviceId, input.match ?? -1, input.round ?? -1, input.pick ?? -1, now);
      advanceTournament(state, now, presence);
    }
    if (input.action === 'leave') {
      const p = state.players.find(p => p.id === deviceId);
      if (p) { p.left = true; p.ready = false; }
      if (state.status === 'waiting' && room.host_id === deviceId) state.status = 'cancelled';
      advanceTournament(state, now, presence);
    }
    if (before !== JSON.stringify(state)) {
      const { data: saved, error } = await db.rpc('tournament_compare_swap', { p_id: roomId, p_version: room.version, p_state: state as unknown as Json });
      if (error) throw new Error('Could not save tournament progress');
      if (!saved) continue;
    }
    finalRoom = room; finalState = state; finalPresence = presence; break;
  }
  if (!finalRoom || !finalState) throw new Error('Tournament is busy. Please try again.');
  if (input.action === 'leave') await db.from('tournament_members').delete().eq('room_id', roomId).eq('device_id', deviceId);
  const now = Date.now();
  const { count } = await db.from('tournament_members').select('device_id', { count: 'exact', head: true }).eq('room_id', roomId).eq('role', 'spectator').gte('last_seen', new Date(now - 30_000).toISOString());
  return {
    id: finalRoom.id, code: finalRoom.code, host: finalRoom.host_id === deviceId, role, me: deviceId,
    status: finalState.status, category: finalState.category, difficulty: finalState.difficulty, champion: finalState.champion,
    players: finalState.players.map(p => ({ ...p, online: now - (finalPresence[p.id] ?? 0) < 30_000,
      total: finalState.matches.reduce((sum, m) => sum + (m.scores[m.players.indexOf(p.id)] ?? 0), 0),
      wins: finalState.matches.filter(m => m.winner === p.id && m.reason !== 'Bye').length,
    })),
    matches: finalState.matches.map(m => {
      const q = matchQuestion(finalState, m), reveal = m.phase === 'reveal' || m.status === 'done';
      return { ...m, picks: reveal ? m.picks : [null, null], answered: [m.picks[0] !== null, m.picks[1] !== null],
        question: { id: q.id, q: q.q, topic: q.topic, options: q.options, answer: reveal ? q.answer : null, explain: reveal ? q.explain : null } };
    }), spectators: count ?? 0, serverNow: now,
  };
}