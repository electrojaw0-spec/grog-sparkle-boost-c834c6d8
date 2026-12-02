import type { Question } from './questions';
import { roundPoints } from './versusRules';

export const MAX_COMPETITORS = 8;
export const MATCH_ROUNDS = 5;
export const DISCONNECT_GRACE = 90_000;
export const DIFFICULTY_SECONDS = { Easy: 60, Standard: 40, Challenge: 20 } as const;
export type Category = 'Science' | 'Arts' | 'Commerce';
export type Difficulty = keyof typeof DIFFICULTY_SECONDS;
export const CATEGORY_SUBJECTS: Record<Category, string[]> = {
  Science: ['physics', 'chemistry', 'biology', 'mathematics', 'electricity', 'agriculture'],
  Arts: ['english', 'government', 'literature', 'geography'],
  Commerce: ['accounting', 'commerce', 'economics', 'insurance', 'business-management'],
};
export interface Competitor { id: string; name: string; avatar: number; ready: boolean; left: boolean }
export interface TournamentMatch {
  id: number; stage: number; players: [string | null, string | null];
  status: 'pending' | 'playing' | 'done'; phase: 'answer' | 'reveal';
  round: number; scores: [number, number]; picks: [number | null, number | null];
  deadline: number; winner: string | null; reason: string | null;
}
export interface TournamentState {
  status: 'waiting' | 'playing' | 'done' | 'cancelled'; category: Category; difficulty: Difficulty;
  players: Competitor[]; matches: TournamentMatch[]; bank: Question[]; champion: string | null;
}
export type PublicMatch = TournamentMatch & { question: Omit<Question, 'answer' | 'explain'> & { answer: number | null; explain: string | null }; answered: [boolean, boolean] };
export interface TournamentView {
  id: string; code: string; host: boolean; role: 'competitor' | 'spectator'; me: string;
  status: TournamentState['status']; category: Category; difficulty: Difficulty; champion: string | null;
  players: (Competitor & { online: boolean; total: number; wins: number })[];
  matches: PublicMatch[]; spectators: number; serverNow: number;
}

export function joinCompetitor(state: TournamentState, player: Competitor) {
  const existing = state.players.find(p => p.id === player.id);
  if (existing && !existing.left) return;
  if (state.status !== 'waiting') throw new Error('This tournament has already started. You can watch instead.');
  if (state.players.filter(p => !p.left).length >= MAX_COMPETITORS) throw new Error('All 8 competitor places are taken. You can watch instead.');
  if (existing) Object.assign(existing, player);
  else state.players.push(player);
}
export function startTournament(state: TournamentState, now: number) {
  if (state.status !== 'waiting') throw new Error('Tournament already started');
  const players = state.players.filter(p => !p.left);
  if (players.length < 2) throw new Error('At least 2 competitors are needed');
  if (!players.every(p => p.ready)) throw new Error('Every competitor must be ready');
  state.status = 'playing';
  // Spread short fields across the bracket; empty slots are genuine byes.
  const seeds = [0, 7, 3, 4, 1, 6, 2, 5];
  state.matches = Array.from({ length: 7 }, (_, id): TournamentMatch => ({
    id, stage: id < 4 ? 0 : id < 6 ? 1 : 2,
    players: id < 4 ? [players[seeds[id * 2] ?? 0]?.id ?? null, players[seeds[id * 2 + 1] ?? 0]?.id ?? null] : [null, null],
    status: 'pending', phase: 'answer', round: 0, scores: [0, 0], picks: [null, null], deadline: now,
    winner: null, reason: null,
  }));
}
export function matchQuestion(state: TournamentState, match: TournamentMatch): Question {
  const q = state.bank[(match.id * 17 + match.round) % state.bank.length];
  if (!q) throw new Error('Tournament questions unavailable');
  return q;
}
export function submitAnswer(state: TournamentState, deviceId: string, matchId: number, round: number, pick: number, now: number) {
  const m = state.matches.find(m => m.id === matchId);
  if (!m || m.status !== 'playing' || m.phase !== 'answer' || m.round !== round) throw new Error('This question has ended');
  const seat = m.players.indexOf(deviceId);
  if (seat !== 0 && seat !== 1) throw new Error('Only the two competitors can answer');
  if (state.players.find(p => p.id === deviceId)?.left) throw new Error('You have left this tournament');
  if (m.picks[seat] !== null) throw new Error('Your answer has already been saved');
  if (now >= m.deadline) throw new Error('Time is up');
  if (!Number.isInteger(pick) || pick < 0 || pick > 3) throw new Error('Invalid answer');
  m.picks[seat] = pick;
}
export function advanceTournament(state: TournamentState, now: number, presence: Record<string, number>) {
  if (state.status !== 'playing') return;
  for (const m of state.matches) {
    if (m.status === 'done') continue;
    if (m.status === 'pending') {
      if (m.stage > 0) {
        const from = m.id === 4 ? [0, 1] : m.id === 5 ? [2, 3] : [4, 5];
        const a = state.matches[from[0] ?? 0], b = state.matches[from[1] ?? 0];
        if (!a || !b || a.status !== 'done' || b.status !== 'done') continue;
        m.players = [a.winner, b.winner];
      }
      if (!m.players[0] || !m.players[1]) {
        m.status = 'done'; m.winner = m.players[0] ?? m.players[1]; m.reason = 'Bye'; continue;
      }
      m.status = 'playing'; m.deadline = now + DIFFICULTY_SECONDS[state.difficulty] * 1000;
    }
    const unavailable = m.players.map(id => !id || state.players.find(p => p.id === id)?.left || now - (presence[id] ?? now) > DISCONNECT_GRACE);
    if (unavailable[0] || unavailable[1]) {
      m.status = 'done'; m.winner = unavailable[0] && unavailable[1] ? null : m.players[unavailable[0] ? 1 : 0];
      m.reason = 'Forfeit'; continue;
    }
    if (m.phase === 'answer') {
      if (now >= m.deadline) m.picks = [m.picks[0] ?? -1, m.picks[1] ?? -1];
      if (m.picks[0] === null || m.picks[1] === null) continue;
      const points = roundPoints([m.picks[0], m.picks[1]], matchQuestion(state, m).answer);
      m.scores = [m.scores[0] + points[0], m.scores[1] + points[1]];
      m.phase = 'reveal'; m.deadline = now + 4000;
    } else if (now >= m.deadline) {
      if (m.round >= MATCH_ROUNDS - 1 && m.scores[0] !== m.scores[1]) {
        m.status = 'done'; m.winner = m.players[m.scores[0] > m.scores[1] ? 0 : 1]; m.reason = 'Win';
      } else {
        m.round++; m.picks = [null, null]; m.phase = 'answer'; m.deadline = now + DIFFICULTY_SECONDS[state.difficulty] * 1000;
      }
    }
  }
  const final = state.matches[6];
  if (final?.status === 'done') { state.status = 'done'; state.champion = final.winner; }
}