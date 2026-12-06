import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChartCandlestick, Mountain, NotebookTabs } from 'lucide-react';
import Signature from '../components/Signature.jsx';
import { digits, links } from '../data/content.js';
import { introDone, introPending, whenFontsReady } from '../lib/intro.js';
import { useLang } from '../lib/lang.js';

const Kavir = lazy(() => import('../games/Kavir.jsx'));
const Depth = lazy(() => import('../games/Depth.jsx'));
const Ledger = lazy(() => import('../games/Ledger.jsx'));

/** A paragraph of plain strings and { text, href } links. */
function Rich({ parts }) {
  return parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <a key={i} className="hl" href={part.href} target="_blank" rel="noopener noreferrer">
        {part.text}
      </a>
    ),
  );
}

/** During the intro a year counts up from a few years earlier, like a ticker settling. */
function Year({ value, lang, phase }) {
  const [shown, setShown] = useState(phase === 'done' ? value : value - 6);
  useEffect(() => {
    if (phase !== 'run' || shown >= value) return;
    const t = setTimeout(() => setShown((s) => s + 1), 75);
    return () => clearTimeout(t);
  }, [phase, shown, value]);
  return <span className="year">{digits(phase === 'done' ? value : shown, lang)}</span>;
}

function Ventures({ lang, c, to, phase }) {
  const v = c.ventures;
  return (
    <section className="ventures" aria-label={v.label}>
      <ol>
        {v.rows.map((row, i) => {
          const live = row.until == null;
          const inner = (
            <>
              <span className="v-name">
                <i className="v-dot" data-live={live || undefined} aria-hidden="true" />
                {row.name}
              </span>
              <span className="v-role">{row.role}</span>
              <span className="v-years">
                <Year value={row.from} lang={lang} phase={phase} />
                {live ? (
                  <span className="v-now">{v.now}</span>
                ) : (
                  <>
                    <span>{v.to}</span>
                    <Year value={row.until} lang={lang} phase={phase} />
                  </>
                )}
              </span>
              {row.href && <ArrowUpRight className="v-ext" size={13} strokeWidth={1.6} aria-hidden="true" />}
            </>
          );
          return (
            <li key={row.name} style={{ '--row': i }}>
              {row.href ? (
                <a className="v-row" href={row.href} target="_blank" rel="noopener noreferrer">
                  {inner}
                </a>
              ) : (
                <Link className="v-row" to={to(row.to)}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// Each game is a lazy chunk with the same contract: ({ onExit }) and its own HUD, Esc to leave.
const GAMES = [
  { id: 'kavir', key: 'ArrowRight', Icon: Mountain },
  { id: 'depth', key: 'ArrowUp', Icon: ChartCandlestick },
  { id: 'ledger', key: 'ArrowDown', Icon: NotebookTabs },
];

export default function Home({ mode, onStart, onExit }) {
  const { lang, c, to } = useLang();
  const [intro] = useState(introPending);
  const [phase, setPhase] = useState(intro ? 'wait' : 'done');
  const [returning, setReturning] = useState(false);
  const exitGame = useCallback(() => {
    setReturning(true);
    onExit();
  }, [onExit]);

  useEffect(() => {
    if (!intro) return;
    introDone();
    let live = true;
    let timer = 0;
    whenFontsReady().then(() => {
      if (!live) return;
      setPhase('run');
      timer = setTimeout(() => live && setPhase('done'), 2600);
    });
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [intro]);

  // Leaving home mid-game (browser back, say) must not leave the shell in game mode.
  useEffect(() => () => onExit(), [onExit]);

  useEffect(() => {
    if (mode !== 'idle') return;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (document.querySelector('.shell[data-sidebar="open"]')) return;
      const game = GAMES.find((g) => g.key === e.key);
      if (!game) return;
      e.preventDefault();
      onStart(game.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onStart]);

  const mark = lang === 'fa' ? 'zharfai-logo-fa' : 'zharfai-logo-en';

  return (
    <main
      className="home"
      data-intro={phase}
      data-mode={mode}
      data-return={returning || undefined}
      onAnimationEnd={(e) => e.target.classList?.contains('bio') && setReturning(false)}
    >
      <h1 className="sr-only">{c.bioHeading}</h1>

      <div className="bio" key={lang}>
        {c.bio.map((p, i) => (
          <p key={i} style={{ '--p': i }}>
            <Rich parts={p} />
          </p>
        ))}
      </div>

      <Ventures key={`v-${lang}`} lang={lang} c={c} to={to} phase={phase} />

      <footer className="home-foot" inert={mode !== 'idle'}>
        <div className="divider" />
        <div className="sig-row">
          <a className="sig" href={links.github} target="_blank" rel="noopener noreferrer" aria-label={c.ui.onGithub}>
            <Signature />
          </a>
          <a
            className="zharf-mark"
            data-script={lang}
            href={lang === 'fa' ? links.zharf : links.zharfEn}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.ui.zharfMark}
          >
            <img className="on-light" src={`/brand/${mark}.svg`} alt="" />
            <img className="on-dark" src={`/brand/${mark}-white.svg`} alt="" />
          </a>
        </div>
      </footer>

      <div className="game-starts" inert={mode !== 'idle' || phase === 'wait'}>
        {GAMES.map((game) => {
          const { Icon } = game;
          const text = c.games[game.id];
          return (
            <button
              key={game.id}
              type="button"
              className="game-start"
              data-game={game.id}
              aria-label={text.label}
              onClick={() => onStart(game.id)}
            >
              <span className="game-name">{text.name}</span>
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <Suspense fallback={null}>
        {mode === 'kavir' && <Kavir onExit={exitGame} />}
        {mode === 'depth' && <Depth onExit={exitGame} />}
        {mode === 'ledger' && <Ledger onExit={exitGame} />}
      </Suspense>
    </main>
  );
}
