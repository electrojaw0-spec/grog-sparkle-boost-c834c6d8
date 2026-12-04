import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Send, Trash2, Trophy, MessageCircle, ThumbsUp } from 'lucide-react';
import { tournamentAudienceFn } from '@/lib/tournamentAudience.functions';
import { CHAT_COOLDOWN_MS, REACTIONS, type AudienceView } from '@/lib/tournamentAudience';
import { getGuest, getGuestAuth } from '@/lib/guest';
import type { PublicMatch, TournamentView } from '@/lib/tournamentRules';
import { UserAvatar } from './UserAvatar';
import { Button } from './ui/button';

export function TournamentAudience({ room, match, connected, displayName }: { room: TournamentView; match: PublicMatch | undefined; connected: boolean; displayName: string }) {
  const call = useServerFn(tournamentAudienceFn);
  const [audience, setAudience] = useState<AudienceView | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const requestLock = useRef(false);
  const lastChat = useRef(0);
  const spectator = room.role === 'spectator';
  const focused = useRef(match); focused.current = match;
  useEffect(() => {
    let stopped = false, loading = false;
    const read = async () => {
      if (loading || requestLock.current) return;
      loading = true;
      try {
        const result = await call({ data: { ...getGuestAuth(), id: room.id, action: 'read', match: focused.current?.id ?? 0, round: focused.current?.round ?? 0 } });
        if (!stopped) setAudience(result);
      } catch { /* Tournament connection indicator owns network status. */ }
      finally { loading = false; }
    };
    void read(); const interval = window.setInterval(read, 2000);
    return () => { stopped = true; clearInterval(interval); };
  }, [room.id, call, match?.id, match?.round, match?.phase]);
  const interact = async (action: 'chat' | 'reaction' | 'cheer' | 'vote' | 'prediction' | 'remove', extra: { content?: string; player?: string; pick?: number; event?: string } = {}) => {
    if (requestLock.current) return;
    requestLock.current = true; setBusy(true); setError('');
    try {
      const g = getGuest();
      const result = await call({ data: { ...getGuestAuth(), id: room.id, action, name: displayName.trim() || g.display_name, avatar: g.avatar_id, match: match?.id ?? 0, round: match?.round ?? 0, ...extra } });
      setAudience(result);
      if (action === 'chat') { setText(''); lastChat.current = Date.now(); setCooldown(true); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save interaction'); }
    finally { requestLock.current = false; setBusy(false); }
  };
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(false), Math.max(0, CHAT_COOLDOWN_MS - (Date.now() - lastChat.current)));
    return () => clearTimeout(timer);
  }, [cooldown]);
  const disabled = !connected || busy;
  return <section className="space-y-5 min-w-0" aria-label="Tournament audience">
    <header className="flex items-center justify-between"><h2 className="font-display text-lg font-bold">The audience</h2><span className="text-xs text-muted-foreground">{room.spectators} watching</span></header>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {spectator && <div className="flex gap-2">{REACTIONS.map((emoji, i) => <Button key={emoji} variant="secondary" size="icon" aria-label={['Applaud', 'Fire reaction', 'Cheer reaction', 'Laugh reaction'][i]} title={['Applaud', 'Fire', 'Cheer', 'Laugh'][i]} disabled={disabled} onClick={() => void interact('reaction', { content: emoji })}><span className="text-xl">{emoji}</span></Button>)}</div>}
    <div className="flex flex-wrap gap-2 min-h-7 text-xs" aria-live="polite">{audience?.reactions.slice(0, 5).map(r => <span key={r.id} className="bg-secondary rounded-md px-2 py-1 break-words">{r.content} {r.name}{r.player_id ? ` → ${room.players.find(p => p.id === r.player_id)?.name ?? 'competitor'}` : ''}</span>)}</div>
    {spectator && match?.status === 'playing' && <div className="space-y-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">Your answer prediction</h3>
      <div className="grid grid-cols-4 gap-2">{match.question.options.map((_, i) => <Button key={i} variant={audience?.myPick === i ? 'default' : 'outline'} disabled={disabled || match.phase !== 'answer' || audience?.myPick != null} onClick={() => void interact('prediction', { pick: i })} aria-label={`Predict answer ${String.fromCharCode(65 + i)}`}>{String.fromCharCode(65 + i)}</Button>)}</div>
      <p className="text-xs text-muted-foreground">{audience?.myPick != null ? `Prediction ${String.fromCharCode(65 + audience.myPick)} locked in` : 'Correct prediction: +10 audience XP'}</p>
    </div>}
    {match && match.question.answer !== null && <div className="text-xs space-y-1"><h3 className="font-semibold">Audience predictions</h3>{audience?.predictions.length ? audience.predictions.map(p => <div key={p.pick} className="flex justify-between"><span>Answer {String.fromCharCode(65 + p.pick)}</span><span>{p.votes} votes</span></div>) : <p className="text-muted-foreground">No predictions this question</p>}</div>}
    <div className="border-t border-border pt-4 space-y-2"><h3 className="text-sm font-semibold flex items-center gap-2"><ThumbsUp className="h-4 w-4 text-gold" />Who will be champion?</h3>
      {room.players.filter(p => !p.left).map(p => <div key={p.id} className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 break-words">{p.name} · {audience?.votes.find(v => v.player_id === p.id)?.votes ?? 0} votes</span>{spectator && <div className="flex gap-1"><Button size="icon" variant="ghost" title={`Cheer for ${p.name}`} aria-label={`Cheer for ${p.name}`} disabled={disabled} onClick={() => void interact('cheer', { player: p.id })}><span>🙌</span></Button><Button size="sm" variant={audience?.myVote === p.id ? 'default' : 'outline'} disabled={disabled || !!audience?.myVote || room.status === 'done'} onClick={() => void interact('vote', { player: p.id })}>{audience?.myVote === p.id ? 'Voted' : 'Vote'}</Button></div>}</div>)}
    </div>
    <div className="border-t border-border pt-4"><h3 className="text-sm font-semibold flex items-center gap-2 mb-3"><MessageCircle className="h-4 w-4" />Spectator chat</h3>
      <div className="max-h-64 overflow-y-auto space-y-3 overscroll-contain" aria-label="Spectator messages">{audience?.chat.length ? audience.chat.map(m => <div key={m.id} className="flex items-start gap-2"><UserAvatar avatarId={m.avatar} size={28} name={m.name} /><div className="flex-1 min-w-0"><div className="text-xs font-semibold">{m.name}</div><p className="text-sm break-words whitespace-pre-wrap">{m.content}</p></div>{room.host && <Button variant="ghost" size="icon" title="Remove chat message" aria-label={`Remove message by ${m.name}`} onClick={() => void interact('remove', { event: m.id })}><Trash2 /></Button>}</div>) : <p className="text-xs text-muted-foreground py-3">No messages yet</p>}</div>
      {spectator && <form className="flex gap-2 mt-3" onSubmit={e => { e.preventDefault(); if (text.trim() && !cooldown) void interact('chat', { content: text }); }}><input aria-label="Spectator chat message" value={text} maxLength={280} onChange={e => setText(e.target.value)} placeholder="Message the audience…" className="w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm" /><Button type="submit" size="icon" aria-label="Send spectator message" title={cooldown ? 'Wait three seconds' : 'Send message'} disabled={disabled || cooldown || !text.trim()}><Send /></Button></form>}
    </div>
    <div className="border-t border-border pt-4 space-y-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><Trophy className="h-4 w-4 text-gold" />Audience leaderboard</h3>{audience?.leaders.length ? audience.leaders.map((p, i) => <div key={p.device_id} className="flex items-center gap-2 text-xs"><span className="text-muted-foreground w-4">{i + 1}</span><UserAvatar size={24} avatarId={p.avatar} name={p.name} /><span className="flex-1 min-w-0 break-words">{p.name}</span><span className="font-semibold text-primary">{p.xp} XP</span></div>) : <p className="text-xs text-muted-foreground">The first correct predictions start the rankings.</p>}</div>
  </section>;
}