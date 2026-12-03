import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { BattleTimePicker, BattleTimer } from "@/components/BattleTimer";
import { battleSeconds, secondsLeft, roundPoints, TIMED_OUT } from "@/lib/versusRules";
import { SUBJECTS } from "@/lib/subjects";
import { QUESTIONS, type Question } from "@/lib/questions";
import { Swords, Trophy, RotateCcw, ChevronRight, Crown, Wifi, Smartphone, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/versus")({
  component: VersusPage,
  head: () => ({
    meta: [
      { title: "Versus Mode — Scholly.AI" },
      { name: "description", content: "Challenge a classmate. Take turns answering WAEC questions and see who wins." },
      { property: "og:title", content: "Versus — Scholly.AI" },
      { property: "og:description", content: "Pass the phone, answer the question, settle the score." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const ROUNDS = 5;

type Phase = "setup" | "ready" | "answer" | "reveal" | "done";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SAVE_KEY = "scholly-versus-local-v1";

function VersusPage() {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [subjectId, setSubjectId] = useState<string>(SUBJECTS[0].id);
  const [phase, setPhase] = useState<Phase>("setup");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [round, setRound] = useState(0); // 0..ROUNDS-1
  const [turn, setTurn] = useState<0 | 1>(0); // 0 = p1, 1 = p2
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [picks, setPicks] = useState<[number | null, number | null]>([null, null]);
  const [restored, setRestored] = useState(false);
  const [timeLimit, setTimeLimit] = useState(60);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const answerLock = useRef(false);

  // Restore an in-progress match (so leaving the page never resets the battle)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.phase && s.phase !== "setup") {
          setP1(s.p1 ?? "");
          setP2(s.p2 ?? "");
          setSubjectId(s.subjectId ?? SUBJECTS[0].id);
          setQuestions(s.questions ?? []);
          setRound(s.round ?? 0);
          setTurn(s.turn ?? 0);
          setScores(s.scores ?? [0, 0]);
          setPicks(s.picks ?? [null, null]);
          setTimeLimit(battleSeconds(s.timeLimit));
          setDeadline(s.deadline ?? (s.phase === "answer" ? Date.now() + battleSeconds(s.timeLimit) * 1000 : null));
          setPhase(s.phase);
        }
      }
    } catch {
      /* ignore */
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      if (phase === "setup") localStorage.removeItem(SAVE_KEY);
      else
        localStorage.setItem(
          SAVE_KEY,
          JSON.stringify({ p1, p2, subjectId, phase, questions, round, turn, scores, picks, timeLimit, deadline }),
        );
    } catch {
      /* ignore */
    }
  }, [restored, p1, p2, subjectId, phase, questions, round, turn, scores, picks, timeLimit, deadline]);

  const subject = useMemo(() => SUBJECTS.find((s) => s.id === subjectId) ?? SUBJECTS[0], [subjectId]);
  const names: [string, string] = [p1.trim() || "Player 1", p2.trim() || "Player 2"];
  const current = questions[round];


  const start = () => {
    const pool = QUESTIONS[subjectId] ?? [];
    if (pool.length === 0) return;
    setQuestions(shuffle(pool).slice(0, ROUNDS));
    setRound(0);
    setTurn(0);
    setScores([0, 0]);
    setPicks([null, null]);
    setDeadline(null);
    setPhase("ready");
  };

  const answer = (i: number) => {
    if (phase !== "answer" || !current || answerLock.current) return;
    answerLock.current = true;
    if (deadline !== null && Date.now() >= deadline) i = TIMED_OUT;
    setDeadline(null);
    const nextPicks: [number | null, number | null] = [...picks] as [number | null, number | null];
    nextPicks[turn] = i;
    setPicks(nextPicks);

    // If both players have answered, reveal
    if (nextPicks[0] !== null && nextPicks[1] !== null) {
      const nextScores: [number, number] = [...scores] as [number, number];
      const points = roundPoints([nextPicks[0], nextPicks[1]], current.answer);
      nextScores[0] += points[0];
      nextScores[1] += points[1];
      setScores(nextScores);
      setPhase("reveal");
    } else {
      // Pass phone to the other player
      setTurn(turn === 0 ? 1 : 0);
      setPhase("ready");
    }
  };

  const remaining = secondsLeft(deadline, now);
  useEffect(() => {
    answerLock.current = false;
    if (!restored || phase !== "answer" || deadline === null) return;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= deadline) answer(TIMED_OUT);
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [restored, phase, deadline, turn]);

  const next = () => {
    const isLastRound = round === ROUNDS - 1;
    if (isLastRound) {
      setPhase("done");
      return;
    }
    setRound((r) => r + 1);
    setTurn(0);
    setPicks([null, null]);
    setPhase("ready");
  };

  const reset = () => {
    setDeadline(null);
    setPhase("setup");
    setQuestions([]);
    setScores([0, 0]);
    setPicks([null, null]);
    setRound(0);
    setTurn(0);
  };

  return (
    <AppShell>
      <section className="container mx-auto px-4 py-10 max-w-2xl">
        <header className="text-center mb-8">
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium mb-4">
            <Swords className="h-4 w-4 text-gold" /> Versus mode
          </div>
          <h1 className="font-display text-3xl md:text-5xl font-bold">
            Challenge a <span className="text-gradient-gold">classmate</span>
          </h1>
          <p className="text-muted-foreground mt-3 text-sm md:text-base">
            Two players, one phone. Both answer the same question each round — the correct answer stays hidden until you both pick.
          </p>
        </header>

        {/* MODE PICKER — always visible on setup */}
        {phase === "setup" && (
          <div className="grid sm:grid-cols-2 gap-3 mb-5">
            <div className="rounded-2xl border-2 border-gold bg-gold/10 p-5">
              <div className="flex items-center gap-2 mb-2">
                <Smartphone className="h-5 w-5 text-gold" />
                <span className="text-xs font-bold uppercase tracking-wider text-gold">Selected</span>
              </div>
              <h3 className="font-display text-lg font-bold">Same phone (Offline)</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Two players share one device. Set up below.
              </p>
            </div>
            <Link
              to="/versus-online"
              className="group rounded-2xl border border-border bg-gradient-card p-5 hover:border-primary/50 transition-all hover:-translate-y-0.5"
            >
              <div className="flex items-center gap-2 mb-2">
                <Wifi className="h-5 w-5 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Switch to</span>
              </div>
              <h3 className="font-display text-lg font-bold">Online battle</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Play a friend on another phone with a 6‑letter room code.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                Open online mode <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
            <Button asChild variant="outline" className="sm:col-span-2 h-auto py-4 justify-between rounded-lg border-gold/40 bg-gold/5">
              <Link to="/versus-tournament"><span className="flex items-center gap-3"><Trophy className="h-6 w-6 text-gold" /><span className="text-left"><span className="block font-semibold">Tournament Mode</span><span className="block text-xs text-muted-foreground">2–8 competitors · Live audience · Championship bracket</span></span></span><ArrowRight /></Link>
            </Button>
          </div>
        )}

        {/* SETUP */}
        {phase === "setup" && (
          <div className="rounded-3xl bg-gradient-card border border-border p-6 md:p-8 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Player 1</span>
                <input
                  value={p1}
                  onChange={(e) => setP1(e.target.value)}
                  placeholder="Name"
                  className="mt-1 w-full rounded-xl bg-secondary border border-border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Player 2</span>
                <input
                  value={p2}
                  onChange={(e) => setP2(e.target.value)}
                  placeholder="Name"
                  className="mt-1 w-full rounded-xl bg-secondary border border-border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
            </div>

            <div>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Subject</span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {SUBJECTS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSubjectId(s.id)}
                    className={`rounded-xl border p-3 text-center transition-all ${
                      subjectId === s.id
                        ? "border-gold bg-gold/10"
                        : "border-border bg-secondary hover:border-gold/40"
                    }`}
                  >
                    <div className="text-xl">{s.emoji}</div>
                    <div className="text-[11px] mt-1 font-medium leading-tight">{s.short}</div>
                  </button>
                ))}
              </div>
            </div>

            <BattleTimePicker value={timeLimit} onChange={setTimeLimit} />
            <button
              onClick={start}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-gold px-6 py-3.5 text-base font-semibold text-gold-foreground glow-gold hover:scale-[1.01] transition-transform"
            >
              <Swords className="h-5 w-5" /> Start the battle
            </button>
          </div>
        )}

        {/* SCOREBOARD (during play) */}
        {(phase === "ready" || phase === "answer" || phase === "reveal") && (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              {[0, 1].map((i) => {
                const hasAnswered = picks[i] !== null;
                return (
                  <div
                    key={i}
                    className={`rounded-2xl border p-4 transition-all ${
                      turn === i && phase !== "reveal"
                        ? "border-gold bg-gold/10 glow-gold"
                        : "border-border bg-gradient-card"
                    }`}
                  >
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">
                      {turn === i && phase !== "reveal" ? "Your turn" : "Player " + (i + 1)}
                      {phase !== "reveal" && hasAnswered ? " · answered" : ""}
                    </div>
                    <div className="font-display font-bold text-lg truncate">{names[i]}</div>
                    <div className="text-3xl font-display font-bold text-gradient-gold">{scores[i]}</div>
                  </div>
                );
              })}
            </div>

            <div className="text-center text-xs text-muted-foreground mb-3">
              Round {round + 1} of {ROUNDS} · {subject.emoji} {subject.name}
            </div>

            <div className="text-center mb-3">
              <button
                onClick={() => {
                  if (confirm("Quit this battle? The match will be lost for both players.")) reset();
                }}
                className="text-[11px] text-muted-foreground underline hover:text-foreground"
              >
                Quit battle
              </button>
            </div>


            {/* READY screen — pass the phone */}
            {phase === "ready" && (
              <div className="rounded-3xl bg-gradient-card border border-border p-8 text-center">
                <div className="text-5xl mb-4">📱➡️</div>
                <h2 className="font-display text-2xl font-bold">Pass the phone to {names[turn]}</h2>
                <p className="text-muted-foreground text-sm mt-2">
                  {picks[turn === 0 ? 1 : 0] !== null
                    ? "Your opponent has answered. Now it's your turn — no peeking at the result yet."
                    : "Answer the question. The other player will answer the same question next."}
                </p>
                <button
                  onClick={() => { answerLock.current = false; setNow(Date.now()); setDeadline(Date.now() + timeLimit * 1000); setPhase("answer"); }}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-gold px-6 py-3 text-sm font-semibold text-gold-foreground glow-gold hover:scale-[1.02] transition-transform"
                >
                  I'm ready <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {phase === "answer" && <BattleTimer remaining={remaining} />}
            {/* QUESTION */}
            {(phase === "answer" || phase === "reveal") && current && (
              <div className="rounded-3xl bg-gradient-card border border-border p-6">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">{current.topic}</div>
                <h2 className="font-display text-lg md:text-xl font-semibold leading-snug">{current.q}</h2>
                <div className="mt-5 space-y-2">
                  {current.options.map((opt, i) => {
                    const isAnswer = i === current.answer;
                    const p1Pick = picks[0] === i;
                    const p2Pick = picks[1] === i;
                    let cls = "border-border bg-secondary hover:border-gold/40";
                    if (phase === "reveal") {
                      if (isAnswer) cls = "border-emerald-500 bg-emerald-500/10";
                      else if (p1Pick || p2Pick) cls = "border-destructive bg-destructive/10";
                      else cls = "border-border bg-secondary opacity-60";
                    }
                    return (
                      <button
                        key={i}
                        disabled={phase !== "answer" || remaining === 0}
                        onClick={() => answer(i)}
                        className={`w-full text-left rounded-xl border px-4 py-3 text-sm transition-all ${cls}`}
                      >
                        <span className="font-semibold mr-2">{String.fromCharCode(65 + i)}.</span>
                        {opt}
                        {phase === "reveal" && (p1Pick || p2Pick) && (
                          <span className="ml-2 text-[11px] font-semibold text-gold">
                            {p1Pick && p2Pick
                              ? `← ${names[0]} & ${names[1]}`
                              : p1Pick
                                ? `← ${names[0]}`
                                : `← ${names[1]}`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {phase === "reveal" && (
                  <div className="mt-5 rounded-xl bg-secondary border border-border p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-gold mb-2">
                      {names[0]}: {picks[0] === current.answer ? "✓ +1" : "✗"} · {names[1]}:{" "}
                      {picks[1] === current.answer ? "✓ +1" : "✗"}
                    </div>
                    {(picks[0] === TIMED_OUT || picks[1] === TIMED_OUT) && <p className="text-sm mb-2">{picks[0] === TIMED_OUT && picks[1] === TIMED_OUT ? "Both players ran out of time. No points awarded." : `${names[picks[0] === TIMED_OUT ? 0 : 1]} ran out of time. ${names[picks[0] === TIMED_OUT ? 1 : 0]} gets +1 point.`}</p>}
                    <p className="text-sm text-muted-foreground">{current.explain}</p>
                    <button
                      onClick={next}
                      className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-gold px-6 py-3 text-sm font-semibold text-gold-foreground glow-gold hover:scale-[1.01] transition-transform"
                    >
                      {round === ROUNDS - 1 ? "See the winner" : "Next round"}{" "}
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* DONE */}
        {phase === "done" && (
          <div className="rounded-3xl bg-gradient-card border border-border p-8 text-center">
            {scores[0] === scores[1] ? (
              <>
                <Trophy className="h-12 w-12 mx-auto text-gold mb-3" />
                <h2 className="font-display text-3xl font-bold">It's a tie!</h2>
                <p className="text-muted-foreground mt-2">{names[0]} and {names[1]} both scored {scores[0]}.</p>
              </>
            ) : (
              <>
                <Crown className="h-12 w-12 mx-auto text-gold mb-3" />
                <h2 className="font-display text-3xl font-bold">
                  {names[scores[0] > scores[1] ? 0 : 1]} wins!
                </h2>
                <p className="text-muted-foreground mt-2">
                  Final score — {names[0]}: {scores[0]} · {names[1]}: {scores[1]}
                </p>
              </>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={start}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-gold px-6 py-3 text-sm font-semibold text-gold-foreground glow-gold hover:scale-[1.02] transition-transform"
              >
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
              <button
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-full glass px-6 py-3 text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Change players
              </button>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
