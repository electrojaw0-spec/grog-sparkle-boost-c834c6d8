import { describe, expect, it } from 'vitest';
import { advanceTournament, joinCompetitor, startTournament, submitAnswer, type TournamentState } from './tournamentRules';

function room(n = 8): TournamentState {
  return { status: 'waiting', category: 'Science', difficulty: 'Standard', champion: null,
    bank: [{ id: 'q', q: 'Q', options: ['A', 'B', 'C', 'D'], answer: 0, explain: 'A', topic: 'Test' }],
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i}`, avatar: 1, ready: true, left: false })), matches: [] };
}
describe('Tournament rules', () => {
  it('limits the field to 8 including the host', () => {
    const s = room();
    expect(() => joinCompetitor(s, { id: 'ninth', name: 'Ninth', avatar: 1, ready: false, left: false })).toThrow('8');
    expect(s.players).toHaveLength(8);
  });
  it('deduplicates competitors and rejects late joining', () => {
    const s = room(2); joinCompetitor(s, { ...s.players[0], id: 'p0', name: 'P0', avatar: 1, ready: true, left: false });
    expect(s.players).toHaveLength(2); startTournament(s, 0);
    expect(() => joinCompetitor(s, { id: 'late', name: 'Late', avatar: 1, ready: true, left: false })).toThrow('started');
  });
  it('requires at least two ready competitors', () => {
    expect(() => startTournament(room(1), 0)).toThrow('2');
    const s = room(2); const p = s.players[1]; if (p) p.ready = false;
    expect(() => startTournament(s, 0)).toThrow('ready');
  });
  it('builds four quarterfinals, two semifinals and one final', () => {
    const s = room(); startTournament(s, 0); advanceTournament(s, 0, {});
    expect(s.matches.filter(m => m.stage === 0)).toHaveLength(4);
    expect(s.matches.filter(m => m.stage === 1)).toHaveLength(2);
    expect(s.matches.filter(m => m.stage === 2)).toHaveLength(1);
  });
  it('rejects spectator answers, duplicates, stale rounds and expired answers', () => {
    const s = room(); startTournament(s, 0); advanceTournament(s, 0, {}); const m = s.matches[0]; if (!m) throw Error('missing match');
    expect(() => submitAnswer(s, 'watcher', 0, 0, 0, 1)).toThrow('competitors');
    const p = m.players[0]; if (!p) throw Error('missing player'); submitAnswer(s, p, 0, 0, 0, 1);
    expect(() => submitAnswer(s, p, 0, 0, 1, 2)).toThrow('already');
    expect(() => submitAnswer(s, p, 0, 1, 0, 2)).toThrow('ended');
    const opponent = m.players[1]; if (!opponent) throw Error('missing opponent');
    expect(() => submitAnswer(s, opponent, 0, 0, 0, 40000)).toThrow('Time');
  });
  it('scores once only after both answers or the server deadline', () => {
    const s = room(); startTournament(s, 0); advanceTournament(s, 0, {}); const m = s.matches[0]; if (!m) throw Error('missing');
    m.picks[0] = 0; advanceTournament(s, 1, {}); expect(m.scores).toEqual([0, 0]);
    advanceTournament(s, 40000, {}); expect(m.scores).toEqual([1, 0]); expect(m.phase).toBe('reveal');
    advanceTournament(s, 40001, {}); expect(m.scores).toEqual([1, 0]);
  });
  it('adds sudden death questions when five rounds are tied', () => {
    const s = room(); startTournament(s, 0); advanceTournament(s, 0, {}); const m = s.matches[0]; if (!m) throw Error('missing');
    m.round = 4; m.picks = [0, 0]; advanceTournament(s, 1, {}); advanceTournament(s, 4001, {});
    expect(m.round).toBe(5); expect(m.status).toBe('playing');
  });
  it('allows reconnection within 90 seconds and forfeits an absent player afterward', () => {
    const s = room(); startTournament(s, 0); advanceTournament(s, 0, {}); const m = s.matches[0]; if (!m) throw Error('missing');
    const a = m.players[0], b = m.players[1]; if (!a || !b) throw Error('missing players');
    advanceTournament(s, 89_000, { [a]: 0, [b]: 89_000 }); expect(m.status).toBe('playing');
    advanceTournament(s, 91_000, { [a]: 0, [b]: 91_000 }); expect(m.winner).toBe(b); expect(m.reason).toBe('Forfeit');
  });
  for (const n of [2, 3, 4, 5, 6, 7, 8]) it(`advances a ${n}-player field to a champion`, () => {
    const s = room(n); startTournament(s, 0); let now = 0;
    for (let step = 0; step < 100 && s.status !== 'done'; step++) {
      advanceTournament(s, now, {});
      for (const m of s.matches) if (m.status === 'playing' && m.phase === 'answer') m.picks = [0, 1];
      advanceTournament(s, now + 1, {}); now += 4002; advanceTournament(s, now, {});
    }
    expect(s.status).toBe('done'); expect(s.champion).toBeTruthy(); expect(s.matches).toHaveLength(7);
  });
});