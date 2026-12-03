import { requireDevice } from './guest.server';
import { moderateChat, REACTIONS, type AudienceView } from './tournamentAudience';

export interface AudienceInput {
  deviceId: string; secret: string; id: string; action: 'read' | 'chat' | 'reaction' | 'cheer' | 'vote' | 'prediction' | 'remove';
  name?: string; avatar?: number; content?: string; player?: string; match?: number; round?: number; pick?: number; event?: string;
}
export async function audienceAction(input: AudienceInput): Promise<AudienceView> {
  await requireDevice(input.deviceId, input.secret);
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data: member } = await db.from('tournament_members').select('role').eq('room_id', input.id).eq('device_id', input.deviceId).maybeSingle();
  if (!member) throw new Error('Join this tournament first');
  if (input.action === 'remove') {
    const { data: room } = await db.from('tournament_rooms').select('host_id').eq('id', input.id).single();
    if (room?.host_id !== input.deviceId) throw new Error('Only the host can moderate chat');
    const { error } = await db.from('tournament_events').delete().eq('id', input.event ?? '').eq('room_id', input.id).eq('kind', 'chat');
    if (error) throw new Error('Could not remove message');
  } else if (input.action !== 'read') {
    if (member.role !== 'spectator') throw new Error('Audience interactions are for spectators');
    let content = input.content ?? '';
    if (input.action === 'chat') content = moderateChat(content);
    if (input.action === 'reaction' && !REACTIONS.some(r => r === content)) throw new Error('Unknown reaction');
    if (input.action === 'cheer') content = '🙌';
    const { error } = await db.rpc('tournament_audience_submit', {
      p_room: input.id, p_device: input.deviceId, p_kind: input.action,
      p_name: input.name ?? 'Scholar', p_avatar: input.avatar ?? 1, p_content: content,
      ...(input.player ? { p_player: input.player } : {}),
      ...(input.match !== undefined ? { p_match: input.match } : {}),
      ...(input.round !== undefined ? { p_round: input.round } : {}),
      ...(input.pick !== undefined ? { p_pick: input.pick } : {}),
    });
    if (error) {
      const safe = ['Wait three seconds', 'Please pause', 'Prediction window closed', 'Prediction already saved', 'Your vote is already saved', 'Winner voting has closed'];
      throw new Error(safe.find(s => error.message.includes(s)) ?? 'Could not save audience interaction');
    }
  }
  const { data, error } = await db.rpc('tournament_audience_view', { p_room: input.id, p_device: input.deviceId, p_match: input.match ?? 0, p_round: input.round ?? 0 });
  if (error || !data) throw new Error('Could not load the audience');
  return data as unknown as AudienceView;
}