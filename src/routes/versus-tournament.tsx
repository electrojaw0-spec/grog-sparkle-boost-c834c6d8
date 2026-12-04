import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useRef, useState } from 'react';
import { Trophy, Users, Eye, Swords, Crown, Copy, ArrowLeft, Check, Loader2, LogOut, Timer } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/UserAvatar';
import { TournamentVoice } from '@/components/TournamentVoice';
import { TournamentAudience } from '@/components/TournamentAudience';
import { tournamentFn } from '@/lib/tournament.functions';
import { getGuest, getGuestAuth } from '@/lib/guest';
import { DIFFICULTY_SECONDS, type Category, type Difficulty, type TournamentView } from '@/lib/tournamentRules';
import schollyLogo from '@/assets/scholly-logo.png';

export const Route = createFileRoute('/versus-tournament')({
  component: TournamentPage,
  head: () => ({ meta: [
    { title: 'Tournament Mode — Scholly AI' },
    { name: 'description', content: 'Compete in live Scholly AI quiz tournaments with up to eight students, tournament brackets, audience predictions and a voice quiz host.' },
    { property: 'og:title', content: 'Tournament Mode — Scholly AI' },
    { property: 'og:description', content: 'Join a real quiz championship, cheer for classmates and watch the champion emerge.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
});
const SAVE_KEY = 'scholly-tournament-v1';
const STAGES = ['Quarterfinals', 'Semifinals', 'Final'];
type ActionKind = 'create' | 'join' | 'watch' | 'read' | 'ready' | 'start' | 'answer' | 'leave';
type ActionExtra = {
  id?: string;
  code?: string;
  name?: string;
  avatar?: number;
  category?: Category;
  difficulty?: Difficulty;
  match?: number;
  round?: number;
  pick?: number;
  ready?: boolean;
};

function TournamentPage() {
  const call = useServerFn(tournamentFn);
  const [room, setRoom] = useState<TournamentView | null>(null);
  const [mode, setMode] = useState<'create' | 'join' | 'watch'>('create');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('Science');
  const [difficulty, setDifficulty] = useState<Difficulty>('Standard');
  const [code, setCode] = useState('');
  const [selectedMatch, setSelectedMatch] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(0);
  const offset = useRef(0);
  const lock = useRef(false);
  const latest = useRef<TournamentView | null>(null);
  const accept = (view: TournamentView) => {
    latest.current = view; offset.current = view.serverNow - Date.now();
    setRoom(view); setNow(view.serverNow); setConnected(true);
    localStorage.setItem(SAVE_KEY, JSON.stringify({ id: view.id }));
  };
  const act = async (action: ActionKind, extra: ActionExtra = {}) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const g = getGuest();
      const view = await call({ data: { ...getGuestAuth(), action, name: name.trim() || g.display_name, avatar: g.avatar_id,
        ...(latest.current ? { id: latest.current.id } : {}), ...extra } });
      if (action === 'leave') { latest.current = null; setRoom(null); localStorage.removeItem(SAVE_KEY); setSelectedMatch(null); }
      else accept(view);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not connect to tournament'); }
    finally { lock.current = false; setBusy(false); }
  };
  useEffect(() => {
    let stopped = false;
    const g = getGuest(); setName(g.display_name);
    try {
      const stored = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as { id?: string } | null;
      if (stored?.id) {
        setBusy(true); lock.current = true;
        void call({ data: { ...getGuestAuth(), id: stored.id, action: 'read' } }).then(view => { if (!stopped) accept(view); })
          .catch(() => { if (!stopped) { setError('Could not restore your tournament. Rejoin using its room code.'); localStorage.removeItem(SAVE_KEY); } })
          .finally(() => { lock.current = false; if (!stopped) setBusy(false); });
      }
    } catch { localStorage.removeItem(SAVE_KEY); }
    return () => { stopped = true; };
  }, [call]);
  useEffect(() => {
    if (!room) return;
    let stopped = false, fetching = false;
    const refresh = async () => {
      if (fetching || lock.current) return;
      fetching = true;
      try { const view = await call({ data: { ...getGuestAuth(), id: room.id, action: 'read' } }); if (!stopped && !lock.current) accept(view); }
      catch { if (!stopped) setConnected(false); }
      finally { fetching = false; }
    };
    const poll = window.setInterval(refresh, 1500);
    const timer = window.setInterval(() => setNow(Date.now() + offset.current), 250);
    window.addEventListener('online', refresh); window.addEventListener('focus', refresh);
    return () => { stopped = true; clearInterval(poll); clearInterval(timer); window.removeEventListener('online', refresh); window.removeEventListener('focus', refresh); };
  }, [room?.id, call]);
  const myActive = room?.matches.find(m => m.status === 'playing' && m.players.includes(room.me));
  const watched = room?.matches.find(m => m.id === selectedMatch);
  const match = myActive ?? watched ?? room?.matches.find(m => m.status === 'playing') ?? room?.matches[6];
  const seat = room && match ? match.players.indexOf(room.me) : -1;
  const remaining = match ? Math.max(0, Math.ceil((match.deadline - now) / 1000)) : 0;
  const me = room?.players.find(p => p.id === room.me);
  const champion = room?.players.find(p => p.id === room.champion);
  const competitorName = (id: string | null) => room?.players.find(p => p.id === id)?.name ?? (room?.status === 'waiting' ? 'Open place' : 'Bye / waiting');
  return <AppShell><section className="max-w-6xl mx-auto px-4 py-6 md:py-10">
    <Button asChild variant="ghost" size="sm" className="mb-5"><Link to="/versus"><ArrowLeft />Versus modes</Link></Button>
    <header className="flex items-center gap-4 mb-7">
      <img src={schollyLogo} alt="Scholly AI" className="h-14 w-14 object-contain rounded-lg bg-card" />
      <div className="min-w-0"><div className="text-xs font-semibold text-primary uppercase">Scholly AI · Quiz arena</div><h1 className="text-3xl md:text-4xl font-display font-bold tracking-normal">Tournament Mode</h1></div>
      <Trophy className="hidden sm:block ml-auto h-12 w-12 text-gold" />
    </header>
    {error && <div role="alert" className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-3 mb-5 text-sm">{error}</div>}
    {!room ? <div className="max-w-2xl mx-auto">
      <div className="flex flex-wrap gap-2 border-b border-border pb-4 mb-6">{(['create', 'join', 'watch'] as const).map(m => <Button key={m} variant={mode === m ? 'default' : 'outline'} onClick={() => { setMode(m); setError(''); }} disabled={busy}>{m === 'create' ? <Trophy /> : m === 'join' ? <Users /> : <Eye />}{m === 'create' ? 'Create Tournament' : m === 'join' ? 'Join Tournament' : 'Watch Tournament'}</Button>)}</div>
      <form className="space-y-6" onSubmit={e => { e.preventDefault(); void act(mode, mode === 'create' ? { category, difficulty } : { code: code.trim().toUpperCase() }); }}>
        <label className="block text-sm font-medium">Your name<input aria-label="Your tournament name" required maxLength={40} value={name} onChange={e => setName(e.target.value)} className="mt-2 w-full rounded-lg border border-input bg-background px-4 py-3" /></label>
        {mode === 'create' ? <>
          <fieldset><legend className="text-sm font-medium mb-2">Question field</legend><div className="grid grid-cols-3 gap-2">{(['Science', 'Arts', 'Commerce'] as const).map(c => <Button key={c} type="button" variant={category === c ? 'default' : 'outline'} onClick={() => setCategory(c)}>{c}</Button>)}</div></fieldset>
          <fieldset><legend className="text-sm font-medium mb-2">Difficulty · time per question</legend><div className="grid grid-cols-3 gap-2">{(Object.keys(DIFFICULTY_SECONDS) as Difficulty[]).map(d => <Button key={d} type="button" className="h-auto py-3 flex-col gap-1" variant={difficulty === d ? 'default' : 'outline'} onClick={() => setDifficulty(d)}><span>{d}</span><span className="text-xs opacity-80">{DIFFICULTY_SECONDS[d]} seconds</span></Button>)}</div></fieldset>
          <div className="flex flex-wrap gap-5 border-y border-border py-4 text-sm text-muted-foreground"><span className="flex gap-2 items-center"><Users className="h-4 w-4" />2–8 competitors</span><span className="flex gap-2 items-center"><Swords className="h-4 w-4" />Single elimination</span><span className="flex gap-2 items-center"><Eye className="h-4 w-4" />Live audience</span></div>
        </> : <label className="block text-sm font-medium">Room code<input aria-label="Tournament room code" required pattern="[A-Za-z0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABC123" autoCapitalize="characters" className="mt-2 w-full rounded-lg border border-input bg-background px-4 py-3 font-mono text-2xl uppercase tracking-normal" /></label>}
        <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim()}>{busy ? <Loader2 className="animate-spin" /> : mode === 'watch' ? <Eye /> : <Trophy />}{busy ? 'Connecting…' : mode === 'create' ? 'Create tournament room' : mode === 'join' ? 'Join as competitor' : 'Join as spectator'}</Button>
      </form>
    </div> : <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3"><span className="font-mono text-2xl font-bold text-primary" aria-label="Room code">{room.code}</span><Button variant="ghost" size="icon" title="Copy room code" aria-label="Copy room code" onClick={async () => { try { await navigator.clipboard.writeText(room.code); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { setError('Copy the room code shown above and share it with your classmates.'); } }}>{copied ? <Check /> : <Copy />}</Button><span className="text-xs text-muted-foreground">{room.category} · {room.difficulty}</span></div>
        <div className="flex gap-3 items-center"><span role="status" className={`text-xs ${connected ? 'text-primary' : 'text-destructive'}`}>{connected ? '● Live' : 'Reconnecting…'}</span><Button variant="outline" size="sm" onClick={() => { if (window.confirm(room.status === 'waiting' && room.host ? 'Cancel this tournament for everyone?' : 'Leave tournament? An active competitor forfeits their match.')) void act('leave'); }} disabled={busy}><LogOut />Leave</Button></div>
      </div>
      <TournamentVoice room={room} match={match} remaining={remaining} />
      {!connected && <p className="text-sm text-destructive py-3">Connection interrupted. Your tournament is saved; reconnecting automatically.</p>}
      {room.status === 'cancelled' && <h2 className="text-center text-xl font-bold py-8">Tournament cancelled by the host</h2>}
      {room.status === 'done' && <div className="text-center py-8 border-b border-border mb-6"><Crown className="h-14 w-14 mx-auto text-gold mb-3" />{champion && <div className="flex justify-center mb-3"><UserAvatar avatarId={champion.avatar} name={champion.name} size={64} /></div>}<p className="text-sm font-semibold text-primary uppercase">{champion ? 'Tournament champion' : 'Tournament ended'}</p><h2 className="font-display text-3xl font-bold mt-2 tracking-normal">{champion?.name ?? 'No competitors remained'}</h2>{champion && <p className="text-muted-foreground mt-2">{champion.wins} match wins · {champion.total} points</p>}</div>}
      <div className="grid lg:grid-cols-[1fr_320px] gap-8 mt-6">
        <div className="min-w-0 space-y-7">
          <section><h2 className="text-lg font-bold mb-3 flex items-center gap-2"><Users className="h-5 w-5 text-primary" />Competitors <span className="text-xs text-muted-foreground font-normal">{room.players.filter(p => !p.left).length}/8</span><span className="ml-auto text-xs font-normal text-muted-foreground flex items-center gap-1"><Eye className="h-4 w-4" />{room.spectators}</span></h2>
            <div className="grid sm:grid-cols-2 gap-2">{room.players.map(p => <div key={p.id} className={`rounded-lg border px-3 py-3 flex items-center gap-3 ${p.id === room.me ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`}><UserAvatar avatarId={p.avatar} name={p.name} size={36} /><div className="min-w-0 flex-1"><div className="text-sm font-semibold break-words">{p.name} {p.id === room.me && <span className="text-xs text-primary">(you)</span>}</div><div className="text-xs text-muted-foreground">{p.left ? 'Left / forfeited' : !p.online ? 'Reconnecting' : room.status === 'waiting' ? p.ready ? 'Ready ✓' : 'Not ready' : `${p.total} points · ${p.wins} wins`}</div></div>{p.id === room.me && room.host && <Crown className="h-4 w-4 text-gold" />}</div>)}</div>
            {room.status === 'waiting' && <div className="flex flex-wrap gap-3 mt-4">{room.role === 'competitor' && <Button variant={me?.ready ? 'secondary' : 'default'} disabled={busy || !connected} onClick={() => void act('ready', { ready: !me?.ready })}><Check />{me?.ready ? 'Ready — undo' : 'I’m ready'}</Button>}{room.host ? <Button disabled={busy || !connected || room.players.filter(p => !p.left).length < 2 || !room.players.filter(p => !p.left).every(p => p.ready)} onClick={() => void act('start')}><Swords />Start tournament</Button> : <span className="text-sm text-muted-foreground self-center">Waiting for the host to start</span>}</div>}
          </section>
          {match && room.status === 'playing' && match.status === 'playing' && <section aria-label="Live tournament match" className="border-y border-border py-6">
            <div className="flex items-center justify-between mb-3"><span className="text-xs font-semibold text-primary uppercase">{STAGES[match.stage]} · {match.round >= 5 ? `Tiebreaker ${match.round - 4}` : `Question ${match.round + 1}/5`}</span><span className={`font-mono flex items-center gap-2 text-lg font-bold ${remaining <= 10 ? 'text-destructive' : 'text-primary'}`} aria-label="Question countdown"><Timer className="h-4 w-4" />{remaining}s</span></div>
            <div className="grid grid-cols-2 gap-3 mb-5">{match.players.map((p, i) => <div key={i} className="bg-secondary rounded-lg px-3 py-3"><div className="text-sm font-semibold break-words">{competitorName(p)}</div><div className="flex justify-between mt-2 items-center"><span className="text-2xl font-bold text-primary">{match.scores[i]}</span><span className="text-xs text-muted-foreground">{match.answered[i] ? 'Answer locked ✓' : 'Thinking…'}</span></div></div>)}</div>
            <p className="text-xs text-muted-foreground mb-2">{match.question.topic}</p><h2 className="text-xl font-semibold leading-relaxed tracking-normal">{match.question.q}</h2>
            <div className="grid gap-2 mt-4">{match.question.options.map((option, i) => <Button key={`${match.id}:${match.round}:${i}`} variant="outline" className={`h-auto whitespace-normal text-left justify-start py-3 px-4 ${match.question.answer === i ? 'border-primary bg-primary/10' : ''}`} disabled={busy || !connected || seat < 0 || match.phase !== 'answer' || match.answered[seat] || remaining === 0} onClick={() => void act('answer', { match: match.id, round: match.round, pick: i })}><span className="font-bold shrink-0">{String.fromCharCode(65 + i)}.</span><span className="break-words">{option}</span></Button>)}</div>
            {match.phase === 'reveal' ? <div className="mt-4 text-sm"><p className="font-semibold text-primary">Correct answer: {String.fromCharCode(65 + (match.question.answer ?? 0))}</p><p className="mt-1 text-muted-foreground">{match.question.explain}</p></div> : seat >= 0 && match.answered[seat] ? <p className="mt-3 text-sm text-primary">Your answer is locked. Waiting for your opponent.</p> : room.role === 'spectator' ? <p className="text-xs text-muted-foreground mt-3">Spectating · official answers stay hidden until both competitors finish</p> : null}
          </section>}
          {room.matches.length > 0 && <section aria-label="Tournament bracket"><h2 className="font-bold text-lg mb-4 flex gap-2 items-center"><Trophy className="h-5 w-5 text-gold" />Championship bracket</h2><div className="grid md:grid-cols-3 gap-5">{STAGES.map((stage, index) => <div key={stage}><h3 className="text-xs uppercase font-semibold text-muted-foreground mb-3">{stage}</h3><div className="space-y-3">{room.matches.filter(m => m.stage === index).map(m => <Button key={m.id} variant="outline" className={`w-full h-auto p-3 flex-col items-stretch whitespace-normal gap-2 ${m.id === match?.id ? 'border-primary/60 bg-primary/5' : ''}`} onClick={() => setSelectedMatch(m.id)} aria-label={`Watch match ${m.id + 1}`}><div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>Match {m.id + 1}</span><span>{m.status === 'playing' ? '● Live' : m.status === 'done' ? m.reason : 'Waiting'}</span></div>{m.players.map((p, i) => <div key={i} className={`flex items-center justify-between gap-2 text-sm ${p && p === m.winner ? 'text-primary font-bold' : ''}`}><span className="min-w-0 break-words">{competitorName(p)}</span><span className="shrink-0">{p === m.winner && p ? '✓ ' : ''}{m.scores[i]}</span></div>)}</Button>)}</div></div>)}</div></section>}
        </div>
        <aside className="min-w-0 lg:border-l lg:border-border lg:pl-6"><TournamentAudience room={room} match={match} connected={connected} displayName={name} /></aside>
      </div>
    </>}
  </section></AppShell>;
}