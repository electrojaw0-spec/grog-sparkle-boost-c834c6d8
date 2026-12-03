import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, RotateCcw, AudioLines } from 'lucide-react';
import { Button } from './ui/button';
import type { PublicMatch, TournamentView } from '@/lib/tournamentRules';

export function TournamentVoice({ room, match, remaining }: { room: TournamentView; match: PublicMatch | undefined; remaining: number }) {
  const [enabled, setEnabled] = useState(false);
  const [available, setAvailable] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const seen = useRef(new Set<string>());
  const generation = useRef(0);
  const name = (id: string | null) => room.players.find(p => p.id === id)?.name ?? 'competitor';
  useEffect(() => {
    setAvailable('speechSynthesis' in window);
    return () => { generation.current++; window.speechSynthesis?.cancel(); };
  }, []);
  const stop = () => { generation.current++; window.speechSynthesis?.cancel(); setSpeaking(false); };
  const say = (text: string) => {
    if (!window.speechSynthesis) return;
    stop();
    const current = generation.current;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB'; utterance.rate = 1.05; utterance.volume = volume;
    const voices = window.speechSynthesis.getVoices();
    const english = voices.find(v => v.lang === 'en-GB' && v.localService) ?? voices.find(v => /^en/.test(v.lang));
    if (english) utterance.voice = english;
    utterance.onstart = () => { if (generation.current === current) setSpeaking(true); };
    utterance.onend = utterance.onerror = () => { if (generation.current === current) setSpeaking(false); };
    window.speechSynthesis.speak(utterance);
  };
  const questionText = () => match ? `Competitors, get ready! Question ${match.round + 1}. ${match.question.q}. ${match.question.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join('. ')}.` : '';
  useEffect(() => {
    if (!enabled) return;
    const statusKey = `${room.id}:${room.status}`;
    if (!seen.current.has(statusKey)) {
      seen.current.add(statusKey);
      if (room.status === 'done') { say(room.champion ? `We have a champion! Congratulations ${name(room.champion)}, our Scholly AI Tournament winner!` : 'The tournament has ended. Thank you for joining!'); return; }
      if (room.status === 'cancelled') { say('The host has cancelled this tournament.'); return; }
    }
    if (!match) return;
    const key = `${room.id}:${match.id}:${match.round}:${match.phase}:${match.status}`;
    if (!seen.current.has(key)) {
      seen.current.add(key);
      if (match.status === 'done') say(`${name(match.winner)} wins this match! The scores are ${match.scores[0]} to ${match.scores[1]}.`);
      else if (match.phase === 'answer') {
        const stage = match.stage === 1 ? 'Welcome to the semifinals! ' : match.stage === 2 ? 'Here comes the grand final! ' : '';
        say((match.round === 0 ? `${stage}${name(match.players[0])} faces ${name(match.players[1])}. ` : '') + questionText());
      } else say(`Time for the results! ${name(match.players[0])}, ${match.scores[0]} points. ${name(match.players[1])}, ${match.scores[1]} points.`);
    } else if (match.phase === 'answer' && match.status === 'playing') {
      const warningKey = `${key}:ten`;
      if (remaining <= 10 && remaining > 0 && !seen.current.has(warningKey)) { seen.current.add(warningKey); say('Ten seconds remaining!'); }
      const expiredKey = `${key}:expired`;
      if (remaining === 0 && !seen.current.has(expiredKey)) { seen.current.add(expiredKey); say('Time is up!'); }
    }
  }, [room, match, enabled, remaining]);
  if (!available) return <p className="text-xs text-muted-foreground">Voice narration is unavailable in this browser.</p>;
  return <div className="flex flex-wrap items-center gap-3 border-y border-border py-3">
    <Button variant="outline" size="sm" onClick={() => {
      if (enabled) { setEnabled(false); stop(); }
      else { setEnabled(true); say(`Welcome to Scholly AI Tournament! ${room.players.filter(p => !p.left).length} competitors and our audience are here. ${room.status === 'waiting' ? 'Get ready for the championship!' : questionText()}`);
        if (match) seen.current.add(`${room.id}:${match.id}:${match.round}:${match.phase}:${match.status}`);
      }
    }} aria-label={enabled ? 'Mute voice host' : 'Enable voice host'}>{enabled ? <Volume2 /> : <VolumeX />}{enabled ? 'Voice on' : 'Voice off'}</Button>
    <Button variant="ghost" size="icon" title="Replay question audio" aria-label="Replay question audio" disabled={!enabled || !match} onClick={() => say(questionText())}><RotateCcw /></Button>
    <label className="flex items-center gap-2 text-xs text-muted-foreground">Volume <input aria-label="Voice volume" type="range" min="0" max="1" step="0.1" value={volume} onChange={e => setVolume(Number(e.target.value))} className="w-20 accent-primary" /></label>
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" role="status"><AudioLines className={`h-4 w-4 ${speaking ? 'text-primary motion-safe:animate-pulse' : ''}`} />{speaking ? 'Speaking' : 'Quiz host'}</span>
  </div>;
}