import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Check, Pause, Play, X } from 'lucide-react';
import { GameButton, SoundButton } from './GameChrome.jsx';
import { blip, note } from '../lib/sound.js';
import { digits, formatNumber } from '../data/content.js';
import { useLang } from '../lib/lang.js';
import { text as TEXT } from './text/ledger.js';
import './games.css';
import './ledger.css';

// Ledger: bank reconciliation against the clock. The bank statement runs down one column and
// the company's books down the other. Every bank line has an entry in the books for the same
// amount, worded differently and dated a day or two apart. Later levels add near-miss amounts
// (two digits swapped) and bank-only lines, fees and interest, that never reached the books.

const LEVELS = [
  { pairs: 4, decoys: 0, fees: 0, time: 40 },
  { pairs: 5, decoys: 0, fees: 0, time: 46 },
  { pairs: 6, decoys: 1, fees: 0, time: 56 },
  { pairs: 6, decoys: 2, fees: 1, time: 64 },
  { pairs: 7, decoys: 2, fees: 2, time: 76 },
  { pairs: 8, decoys: 3, fees: 2, time: 86 },
];
const PENALTY = 5;
const BEST_KEY = 'ledger-best';
const COLS = ['bank', 'books'];
const NONE = { bank: null, books: null };
const COARSE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = (n) => String(n).padStart(2, '0');
// Only ever called from event handlers and the frame loop.
const clock = () => performance.now();

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A near-miss amount: the same figure with two neighbouring digits swapped (1,250,000 → 1,520,000). */
function swapDigits(amount, taken) {
  const s = String(amount);
  const sig = s.replace(/0+$/, '');
  const zeros = '0'.repeat(s.length - sig.length);
  const options = [];
  for (let i = 0; i < sig.length - 1; i++) {
    if (sig[i] === sig[i + 1] || (i === 0 && sig[1] === '0')) continue;
    const d = sig.split('');
    [d[i], d[i + 1]] = [d[i + 1], d[i]];
    const n = Number(d.join('') + zeros);
    if (!taken.has(n)) options.push({ n, lead: i === 0 });
  }
  // Swaps away from the leading digit are the ones an eye skims past.
  const quiet = options.filter((o) => !o.lead);
  const pick = quiet.length ? quiet : options;
  return pick.length ? pick[randInt(0, pick.length - 1)].n : null;
}

/**
 * One level's rows. Bank and pair rows share a `pair` number; decoys (books only) and fees
 * (bank only) have none. Days are December days 1–21, which are Azar 10–30 in 1405.
 */
function buildLevel(li) {
  const cfg = LEVELS[li];
  const { pairs, bankOnly } = TEXT.en;
  const picks = shuffle(pairs.map((_, i) => i));
  const spare = picks.slice(cfg.pairs);
  const taken = new Set();
  const bank = [];
  const books = [];

  picks.slice(0, cfg.pairs).forEach((p, i) => {
    const day = randInt(3, 21);
    const amount = pairs[p].amount;
    taken.add(amount);
    bank.push({ id: `b${i}`, kind: 'pair', ref: p, amount, day, pair: i });
    // Books usually record a payment a day or two before it clears, and now and then after.
    books.push({ id: `k${i}`, kind: 'pair', ref: p, amount, day: clamp(day - randInt(-1, 2), 1, 21), pair: i });
  });

  let made = 0;
  for (const target of shuffle(bank)) {
    if (made >= cfg.decoys) break;
    const amount = swapDigits(target.amount, taken);
    if (amount == null) continue;
    taken.add(amount);
    const day = clamp(target.day + randInt(-2, 1), 1, 21);
    books.push({ id: `d${made}`, kind: 'decoy', ref: spare[made], amount, day, pair: null });
    made++;
  }

  shuffle(bankOnly.map((_, i) => i))
    .filter((f) => !taken.has(bankOnly[f].amount))
    .slice(0, cfg.fees)
    .forEach((f, i) => {
      bank.push({ id: `f${i}`, kind: 'fee', ref: f, amount: bankOnly[f].amount, day: randInt(1, 21), pair: null });
    });

  // A statement prints in date order; the books are listed in the order entries were posted.
  return { bank: shuffle(bank).sort((a, b) => a.day - b.day), books: shuffle(books) };
}

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export default function Ledger({ onExit }) {
  const { lang, c } = useLang();
  const t = TEXT[lang];
  const g = c.games;
  const num = (n) => formatNumber(n, lang);
  const dig = (n) => digits(n, lang);

  const [phase, setPhase] = useState('start'); // start | play | clear | over | won
  const [level, setLevel] = useState(0);
  const [board, setBoard] = useState(null);
  const [done, setDone] = useState({});
  const [sel, setSel] = useState(NONE);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(readBest);
  const [newBest, setNewBest] = useState(false);
  const [bonus, setBonus] = useState(0);
  const [secs, setSecs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [msg, setMsg] = useState({ text: '', tone: null });
  const [wrong, setWrong] = useState(null);

  // Mutable game state that changes without needing a render.
  const timeRef = useRef(0); // seconds left in this level
  const endedRef = useRef(false); // the clock has already run out once
  const matchNo = useRef(0);
  const armedAt = useRef(0); // panel buttons ignore presses until this time (held keys)
  const lastFocus = useRef({ bank: null, books: null });
  const stageRef = useRef(null);
  const barRef = useRef(null);
  const timers = useRef(new Set());

  const later = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const leftRef = useRef(false);
  const leave = useCallback(() => {
    if (leftRef.current) return;
    leftRef.current = true;
    setLeaving(true);
    later(onExit, 280);
  }, [onExit, later]);

  const say = (textValue, tone = null) => setMsg({ text: textValue, tone });

  // ── Focus: real DOM focus moves between row buttons, so screen readers follow along. ──
  const rowEl = (id) => stageRef.current?.querySelector(`[data-row="${id}"]`);
  const openRows = (col, d = done) => (board ? board[col].filter((r) => !d[r.id]) : []);

  function focusRow(col, id) {
    const el = id && rowEl(id);
    if (el) el.focus();
  }

  /** Focus the remembered row in a column, or the open row nearest to where the cursor was. */
  function focusColumn(col, d = done, near = 0) {
    const rows = openRows(col, d);
    if (!rows.length) return false;
    const remembered = rows.find((r) => r.id === lastFocus.current[col]);
    focusRow(col, (remembered ?? rows[clamp(near, 0, rows.length - 1)]).id);
    return true;
  }

  function focusedRow() {
    const el = document.activeElement;
    if (!el?.dataset?.row || !stageRef.current?.contains(el)) return null;
    return { col: el.dataset.col, id: el.dataset.row };
  }

  /** After a bank line is resolved, go to the next open one below it, or the first. */
  function focusNextBank(fromId, d) {
    const all = board.bank;
    const start = all.findIndex((r) => r.id === fromId);
    const next = [...all.slice(start + 1), ...all.slice(0, start + 1)].find((r) => !d[r.id]);
    if (next) focusRow('bank', next.id);
  }

  // ── The clock ──
  function paintTime() {
    const bar = barRef.current;
    const budget = LEVELS[level].time;
    if (bar) bar.style.transform = `scaleX(${clamp(timeRef.current / budget, 0, 1)})`;
    setSecs(Math.ceil(timeRef.current));
  }

  function endGame(kind, finalScore) {
    setPhase(kind);
    setSel(NONE);
    armedAt.current = clock() + 450;
    const record = finalScore > best;
    setNewBest(record);
    if (record) {
      setBest(finalScore);
      try {
        localStorage.setItem(BEST_KEY, String(finalScore));
      } catch {
        // Private mode: the best score lasts for this visit only.
      }
    }
  }

  function timeUp() {
    if (endedRef.current) return;
    endedRef.current = true;
    timeRef.current = 0;
    paintTime();
    say(t.over.title, 'error');
    blip(220, { dur: 0.28, type: 'triangle', gain: 0.1, slide: -60 });
    blip(147, { dur: 0.4, type: 'triangle', gain: 0.1, slide: -40, delay: 0.2 });
    endGame('over', score);
  }

  const tick = useEffectEvent((dt) => {
    if (endedRef.current) return;
    timeRef.current = Math.max(0, timeRef.current - dt);
    paintTime();
    if (timeRef.current <= 0) timeUp();
  });

  useEffect(() => {
    if (phase !== 'play' || paused) return;
    let raf = 0;
    let last = clock();
    const loop = (now) => {
      // Clamped, so a stalled tab or a long frame never eats a chunk of the clock.
      tick(Math.min((now - last) / 1000, 0.1));
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused]);

  // ── Levels ──
  function startLevel(li) {
    const next = buildLevel(li);
    timeRef.current = LEVELS[li].time;
    endedRef.current = false;
    matchNo.current = 0;
    lastFocus.current = { bank: null, books: null };
    setBoard(next);
    setLevel(li);
    setDone({});
    setSel(NONE);
    setWrong(null);
    setSecs(LEVELS[li].time);
    setPaused(false);
    setPhase('play');
    say(li === 2 ? t.status.decoys : li === 3 ? t.status.bankOnly : t.status.ready);
    blip(note(li, 392), { dur: 0.12, type: 'sine', gain: 0.07 });
  }

  function startGame() {
    setScore(0);
    setStreak(0);
    setNewBest(false);
    startLevel(0);
  }

  function finishLevel(scoreSoFar) {
    const timeBonus = Math.ceil(timeRef.current) * 10;
    const total = scoreSoFar + timeBonus;
    setScore(total);
    setBonus(timeBonus);
    setSel(NONE);
    [0, 2, 4, 5].forEach((s, i) => blip(note(s, 523), { dur: 0.18, type: 'sine', gain: 0.08, delay: i * 0.09 }));
    if (level === LEVELS.length - 1) {
      say(t.won.title, 'good');
      blip(note(7, 523), { dur: 0.4, type: 'sine', gain: 0.08, delay: 0.4 });
      endGame('won', total);
    } else {
      say(t.clear.title(dig(level + 1)), 'good');
      armedAt.current = clock() + 450;
      setPhase('clear');
    }
  }

  // ── Moves ──
  const live = phase === 'play' && !paused;

  /** Locks rows as resolved, scores the streak, and reports whether the level is still open. */
  function resolve(ids, entry, focusFrom, viaKeyboard) {
    const nextDone = { ...done };
    ids.forEach((id) => (nextDone[id] = entry));
    setDone(nextDone);
    const gain = 100 + 25 * Math.min(streak, 8);
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    blip(note(streak, 523), { dur: 0.16, type: 'sine', gain: 0.1 });
    if (board.bank.every((r) => nextDone[r.id])) {
      finishLevel(score + gain);
      return;
    }
    setScore(score + gain);
    if (viaKeyboard) focusNextBank(focusFrom, nextDone);
    return nextStreak;
  }

  function penalize(ids, message) {
    setStreak(0);
    timeRef.current = Math.max(0, timeRef.current - PENALTY);
    paintTime();
    blip(150, { dur: 0.24, type: 'triangle', gain: 0.1, slide: -50 });
    setWrong(ids);
    later(() => setWrong((w) => (w === ids ? null : w)), 520);
    say(message, 'error');
    if (timeRef.current <= 0) timeUp();
  }

  function check(bankId, booksId, viaKeyboard) {
    const b = board.bank.find((r) => r.id === bankId);
    const k = board.books.find((r) => r.id === booksId);
    if (b.pair != null && b.pair === k.pair) {
      matchNo.current += 1;
      setSel(NONE);
      const run = resolve([bankId, booksId], { kind: 'match', n: matchNo.current }, bankId, viaKeyboard);
      if (run) say(run > 1 ? t.status.streak(dig(run)) : t.status.matched, 'good');
    } else {
      // Keep the bank line selected so the next try is one press away.
      setSel({ bank: bankId, books: null });
      penalize([bankId, booksId], t.status.wrong);
      if (viaKeyboard) focusRow('books', booksId);
    }
  }

  function pick(col, id, viaKeyboard) {
    if (!live || done[id]) return;
    if (sel[col] === id) {
      setSel({ ...sel, [col]: null });
      blip(520, { dur: 0.04, type: 'triangle', gain: 0.03 });
      return;
    }
    const next = { ...sel, [col]: id };
    if (next.bank && next.books) {
      check(next.bank, next.books, viaKeyboard);
      return;
    }
    setSel(next);
    blip(880, { dur: 0.05, type: 'triangle', gain: 0.04 });
    if (col === 'bank') {
      say(t.status.pickBooks);
      if (viaKeyboard) focusColumn('books');
    } else {
      say(t.status.pickBank);
      if (viaKeyboard) focusColumn('bank');
    }
  }

  function markNotInBooks(viaKeyboard) {
    if (!live || level < 3) return;
    const focused = focusedRow();
    const id = sel.bank ?? (focused?.col === 'bank' && !done[focused.id] ? focused.id : null);
    if (!id) {
      say(t.status.needBank);
      return;
    }
    const row = board.bank.find((r) => r.id === id);
    setSel(NONE);
    if (row.kind === 'fee') {
      const run = resolve([id], { kind: 'noted' }, id, viaKeyboard || !!focused);
      if (run) say(t.status.noted, 'good');
    } else {
      penalize([id], t.status.wrongNoted);
    }
  }

  function nextLevel() {
    startLevel(level + 1);
  }

  /** Panel buttons: a held Enter from the last move must not skip the banner. */
  function panelAction(action) {
    if (clock() < armedAt.current) return;
    if (action === 'next') nextLevel();
    else startGame();
  }

  // ── Keyboard ──
  function move(delta) {
    const at = focusedRow();
    if (!at || done[at.id]) {
      focusColumn(at?.col ?? 'bank');
      return;
    }
    const rows = openRows(at.col);
    const i = rows.findIndex((r) => r.id === at.id);
    focusRow(at.col, rows[clamp(i + delta, 0, rows.length - 1)].id);
  }

  function switchColumn(target) {
    const at = focusedRow();
    const from = at?.col ?? 'books';
    const to = target ?? (from === 'bank' ? 'books' : 'bank');
    if (to === from && at) return;
    const i = at ? openRows(from).findIndex((r) => r.id === at.id) : 0;
    focusColumn(to, done, Math.max(0, i));
  }

  const onKey = useEffectEvent((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    const code = e.code;
    if (k === 'Escape') {
      e.preventDefault();
      leave();
      return;
    }
    if (code === 'KeyP' || k === 'p' || k === 'P') {
      if (phase !== 'play') return;
      e.preventDefault();
      setPaused((p) => !p);
      return;
    }
    if (k === 'Enter' || k === ' ') {
      // A focused button clicks itself; acting here as well would press it twice.
      if (e.target instanceof Element && e.target.closest('button')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'start' || phase === 'over' || phase === 'won') panelAction('start');
      else if (phase === 'clear') panelAction('next');
      else if (paused) setPaused(false);
      else focusColumn('bank');
      return;
    }
    if (!live) return;
    const rtl = document.documentElement.dir === 'rtl';
    if (k === 'Tab') {
      // Tab swaps columns. Shift+Tab from the bank column, or Tab from anywhere outside the
      // rows (the HUD, say), moves on as usual, so the HUD buttons stay reachable.
      const at = focusedRow();
      const onBody = !document.activeElement || document.activeElement === document.body;
      if ((!at && !onBody) || (e.shiftKey && at?.col === 'bank')) return;
      switchColumn(e.shiftKey ? 'bank' : undefined);
    } else if (code === 'KeyN' || k === 'n' || k === 'N') markNotInBooks(true);
    else if (k === 'ArrowDown' || code === 'KeyJ') move(1);
    else if (k === 'ArrowUp' || code === 'KeyK') move(-1);
    else if (k === 'ArrowLeft') switchColumn(rtl ? 'books' : 'bank');
    else if (k === 'ArrowRight') switchColumn(rtl ? 'bank' : 'books');
    else return;
    e.preventDefault();
  });

  const onHidden = useEffectEvent(() => {
    if (document.hidden && phase === 'play') setPaused(true);
  });

  useEffect(() => {
    const key = (e) => onKey(e);
    const vis = () => onHidden();
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  // A new level puts the cursor on its first bank line; resuming puts it back where it was.
  const focusStart = useEffectEvent(() => {
    if (phase === 'play' && !paused) focusColumn('bank');
  });
  useEffect(() => {
    focusStart();
  }, [board, paused]);

  // ── Render ──
  function dateOf(day) {
    return lang === 'fa' ? [digits('1405/', 'fa'), digits(`09/${pad(day + 9)}`, 'fa')] : ['2026-', `12-${pad(day)}`];
  }

  function descOf(col, row) {
    if (row.kind === 'fee') return t.bankOnly[row.ref].desc;
    return col === 'bank' ? t.pairs[row.ref].bank : t.pairs[row.ref].books;
  }

  function renderRow(col, row) {
    const state = done[row.id];
    const [year, monthDay] = dateOf(row.day);
    return (
      <li key={row.id}>
        <button
          type="button"
          className="ledger-row"
          data-row={row.id}
          data-col={col}
          data-state={state?.kind}
          data-wrong={wrong?.includes(row.id) || undefined}
          aria-pressed={sel[col] === row.id}
          aria-disabled={state ? true : undefined}
          tabIndex={state ? -1 : 0}
          onFocus={() => (lastFocus.current[col] = row.id)}
          onClick={(e) => pick(col, row.id, e.detail === 0)}
        >
          <span className="ledger-date">
            <span className="ledger-year">{year}</span>
            {monthDay}
          </span>
          <span className="ledger-desc">
            {descOf(col, row)}
            {state?.kind === 'noted' && (
              <>
                {' '}
                <span className="ledger-tag">{t.notInBooksTag}</span>
              </>
            )}
          </span>
          <span className="ledger-amount">{num(row.amount)}</span>
          <span className="ledger-mark">
            {state && <Check size={14} strokeWidth={2} aria-hidden="true" />}
            {state?.kind === 'match' && (
              <>
                <span aria-hidden="true">{dig(state.n)}</span>
                <span className="sr-only">{t.matched(dig(state.n))}</span>
              </>
            )}
          </span>
        </button>
      </li>
    );
  }

  const overlay = phase !== 'play' || paused;
  const outstanding = board ? openRows('books').length : 0;

  const primary = (label, action) => (
    <button type="button" className="ledger-primary" autoFocus onClick={() => panelAction(action)}>
      {!COARSE && <kbd className="key">enter</kbd>}
      <span>{label}</span>
    </button>
  );
  const secondary = (
    <button type="button" className="ledger-secondary" onClick={leave}>
      {!COARSE && <kbd className="key">esc</kbd>}
      <span>{g.quit}</span>
    </button>
  );
  const summary = (rows) => (
    <dl className="ledger-sum">
      {rows.map(([label, value, tag]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {tag && <span className="ledger-tag">{tag}</span>}
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );

  let panel = null;
  if (phase === 'start') {
    panel = (
      <div className="ledger-panel" data-kind="start">
        <p className="ledger-kicker">{t.start.kicker}</p>
        <h2>{g.ledger.name}</h2>
        {t.start.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {COARSE ? (
          <p className="ledger-touch">{t.start.touch}</p>
        ) : (
          <ul className="ledger-keylist">
            {t.keys.map(([key, label]) => (
              <li key={key}>
                <kbd className="key">{key}</kbd>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="ledger-panel-actions">{primary(t.start.go, 'start')}</div>
      </div>
    );
  } else if (phase === 'clear') {
    panel = (
      <div className="ledger-panel">
        <h2>{t.clear.title(dig(level + 1))}</h2>
        {summary([
          [t.clear.bonus, `+${num(bonus)}`],
          [t.score, num(score)],
        ])}
        {outstanding > 0 && <p className="ledger-note">{t.clear.outstanding(dig(outstanding), outstanding)}</p>}
        <div className="ledger-panel-actions">
          {primary(t.clear.next, 'next')}
          {secondary}
        </div>
      </div>
    );
  } else if (phase === 'over' || phase === 'won') {
    const won = phase === 'won';
    panel = (
      <div className="ledger-panel">
        <h2>{won ? t.won.title : t.over.title}</h2>
        <p>{won ? t.won.body : t.over.body(dig(level + 1))}</p>
        {summary([
          [t.score, num(score), newBest ? t.newBest : null],
          [t.best, num(best)],
        ])}
        <div className="ledger-panel-actions">
          {primary(t.again, 'start')}
          {secondary}
        </div>
      </div>
    );
  } else if (paused) {
    panel = (
      <div className="ledger-panel" data-kind="paused">
        <h2>{g.paused}</h2>
        <div className="ledger-panel-actions">
          <button type="button" className="ledger-primary" autoFocus onClick={() => setPaused(false)}>
            {!COARSE && <kbd className="key">p</kbd>}
            <span>{g.resume}</span>
          </button>
          {secondary}
        </div>
      </div>
    );
  }

  return (
    <div className="ledger" data-leaving={leaving || undefined} data-phase={phase}>
      <div className="game-hud" role="group" aria-label={g.ledger.name}>
        <div className="game-stats" aria-live="off">
          {phase !== 'start' && (
            <>
              <span>
                {t.score} <bdi className="game-score">{num(score)}</bdi>
              </span>
              {streak > 1 && <span className="ledger-streak">{t.streak(dig(streak))}</span>}
            </>
          )}
        </div>
        <div className="game-buttons">
          <SoundButton text={g} />
          {phase === 'play' && (
            <GameButton
              keyLabel="P"
              icon={paused ? Play : Pause}
              label={paused ? g.resumeLabel : g.pauseLabel}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? g.resume : g.pause}
            </GameButton>
          )}
          <GameButton keyLabel="esc" icon={X} label={t.quitLabel} onClick={leave}>
            {g.quit}
          </GameButton>
        </div>
      </div>

      <div className="ledger-stage" ref={stageRef} data-dim={overlay && board ? '' : undefined}>
        {board && (
          <div className="ledger-board" inert={overlay}>
            <div className="ledger-meta">
              <span>{t.level(dig(level + 1), dig(LEVELS.length))}</span>
              <span className="ledger-secs" data-low={secs <= 10 || undefined}>
                <span className="sr-only">{t.timeLeft} </span>
                {t.seconds(dig(secs))}
              </span>
            </div>
            <div className="ledger-timer" aria-hidden="true">
              <i ref={barRef} />
            </div>

            <div className="ledger-grid">
              {COLS.map((col) => (
                <section key={col} className="ledger-col" aria-labelledby={`ledger-${col}`}>
                  <header className="ledger-col-head">
                    <h2 id={`ledger-${col}`}>{t[col]}</h2>
                    <span>{t.left(dig(openRows(col).length))}</span>
                  </header>
                  <div className="ledger-labels" aria-hidden="true">
                    <span>{t.date}</span>
                    <span>{t.desc}</span>
                    <span>{t.amount}</span>
                  </div>
                  <ul className="ledger-list">{board[col].map((row) => renderRow(col, row))}</ul>
                </section>
              ))}
            </div>
          </div>
        )}

        {board && (
          <div className="ledger-actions">
            <p className="ledger-status" role="status" data-tone={msg.tone || undefined}>
              {msg.text}
            </p>
            {level >= 3 && (
              <button
                type="button"
                className="ledger-btn"
                disabled={!live}
                onClick={(e) => markNotInBooks(e.detail === 0)}
              >
                {!COARSE && <kbd className="key">n</kbd>}
                <span>{t.notInBooks}</span>
              </button>
            )}
          </div>
        )}
        {board && !COARSE && <p className="ledger-keys">{t.keysHint}</p>}
      </div>

      {panel && <div className="ledger-overlay">{panel}</div>}
    </div>
  );
}
