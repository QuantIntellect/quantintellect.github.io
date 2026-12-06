import { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowUpRight, Check, Link as LinkIcon, Moon, PanelLeft, Sun, Undo2 } from 'lucide-react';
import Home from './pages/Home.jsx';
import { CV, NotFound, Work } from './pages/Articles.jsx';
import { links } from './data/content.js';
import { counterpart, useLang } from './lib/lang.js';
import { useTheme } from './lib/theme.js';

const NARROW = '(max-width: 899px)';

// Pinned pages, then the work grouped by venture, then links out.
function useNav(lang, c, to) {
  return [
    {
      heading: c.nav.pinned,
      items: [
        { label: c.nav.cv, to: to('/cv') },
        { label: c.nav.allWork, to: to('/work') },
      ],
    },
    ...c.groups.map((g) => ({
      heading: g.title,
      items: g.projects.map((p) => ({ label: p.title, to: to(`/work#${p.slug}`) })),
    })),
    {
      heading: c.nav.elsewhere,
      items: [
        { label: c.linkNames.zharf, href: lang === 'fa' ? links.zharf : links.zharfEn },
        ...['github', 'linkedin', 'appleMusic'].map((k) => ({ label: c.linkNames[k], href: links[k] })),
      ],
    },
  ];
}

function useScrollToHash(location) {
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
      return;
    }
    const id = decodeURIComponent(location.hash.slice(1));
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);
}

function CopyLink({ ui }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      className="ctl ctl-copy"
      data-copied={copied || undefined}
      aria-label={copied ? ui.copied : ui.copy}
      onClick={() => navigator.clipboard?.writeText(window.location.href).then(() => setCopied(true))}
    >
      {copied ? <Check size={16} strokeWidth={1.6} /> : <LinkIcon size={16} strokeWidth={1.6} />}
    </button>
  );
}

const pages = (props) => [
  ['', <Home key="home" {...props} />],
  ['/work', <Work key="work" />],
  ['/cv', <CV key="cv" />],
];

export default function App() {
  const location = useLocation();
  const { lang, c, path, to, isHome } = useLang();
  const [sidebar, setSidebar] = useState(false);
  const [mode, setMode] = useState('idle'); // idle | depth
  const [theme, toggleTheme] = useTheme();
  const playing = mode !== 'idle';
  const nav = useNav(lang, c, to);

  useScrollToHash(location);

  // Language and direction live on <html>; index.html sets them before the first paint too.
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = c.dir;
    document.querySelector('meta[name="description"]')?.setAttribute('content', c.bioHeading);
  }, [lang, c]);

  useEffect(() => {
    const bare = path.replace(/^\/fa/, '') || '/';
    const name = { '/work': c.work.title, '/cv': c.cv.title }[bare];
    document.title = name ? c.pageTitle(name) : c.siteTitle;
  }, [path, c]);

  useEffect(() => {
    if (!sidebar) return;
    const onKey = (e) => e.key === 'Escape' && setSidebar(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebar]);

  const startGame = useCallback((next) => {
    setSidebar(false);
    setMode(next);
  }, []);
  const exitGame = useCallback(() => setMode('idle'), []);

  const closeIfNarrow = () => {
    if (window.matchMedia(NARROW).matches) setSidebar(false);
  };

  const here = path + location.hash;
  const homeProps = { mode, onStart: startGame, onExit: exitGame };

  return (
    <div className="shell" data-sidebar={sidebar ? 'open' : 'closed'} data-playing={playing || undefined}>
      <nav className="sidebar" aria-label={c.ui.siteNav} inert={!sidebar}>
        {nav.map((section) => (
          <section key={section.heading}>
            <h2 className="sidebar-heading">{section.heading}</h2>
            {section.items.map((item) =>
              item.href ? (
                <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer">
                  {item.label}
                  <ArrowUpRight className="sidebar-ext" size={13} strokeWidth={1.6} aria-hidden="true" />
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  aria-current={here === item.to ? 'page' : undefined}
                  onClick={closeIfNarrow}
                >
                  {item.label}
                </Link>
              ),
            )}
          </section>
        ))}
      </nav>

      <div className="frame">
        <Routes>
          {['', '/fa'].flatMap((prefix) =>
            pages(homeProps).map(([p, element]) => (
              <Route key={prefix + p} path={prefix + p || '/'} element={element} />
            )),
          )}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <button
          type="button"
          className="frame-dismiss"
          aria-label={c.ui.closeNav}
          tabIndex={-1}
          onClick={() => setSidebar(false)}
        />
      </div>

      <div className="controls" data-article={!isHome || undefined}>
        <div className="controls-group">
          <button
            type="button"
            className="ctl ctl-sidebar"
            aria-label={sidebar ? c.ui.closeNav : c.ui.openNav}
            aria-expanded={sidebar}
            onClick={() => setSidebar((s) => !s)}
          >
            <PanelLeft size={16} strokeWidth={1.6} />
          </button>
          {!isHome && (
            <Link className="ctl ctl-home" to={to('/')} aria-label={c.ui.home}>
              <Undo2 size={16} strokeWidth={1.6} />
            </Link>
          )}
          <Link
            className="ctl ctl-lang"
            to={counterpart(path) + location.hash}
            lang={lang === 'fa' ? 'en' : 'fa'}
            hrefLang={lang === 'fa' ? 'en' : 'fa'}
            aria-label={c.ui.switchLabel}
          >
            {c.ui.switchTo}
          </Link>
          <button
            type="button"
            className="ctl ctl-theme"
            aria-label={theme === 'dark' ? c.ui.themeLight : c.ui.themeDark}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.6} /> : <Moon size={16} strokeWidth={1.6} />}
          </button>
        </div>
        <div className="controls-group">{!isHome && <CopyLink ui={c.ui} />}</div>
      </div>
    </div>
  );
}
