import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Signature from '../components/Signature.jsx';
import { allProjects, digits, links } from '../data/content.js';
import { useLang } from '../lib/lang.js';

function Tag({ href, children }) {
  return (
    <a className="tag" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={12} strokeWidth={1.8} aria-hidden="true" />
    </a>
  );
}

/** A sentence made of plain strings and { text, href } links. */
function Rich({ parts }) {
  return parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer">
        {part.text}
      </a>
    ),
  );
}

function Article({ byline, title, children, next }) {
  const { c, to } = useLang();
  return (
    <main className="article">
      <article className="column" aria-labelledby="article-title">
        <header>
          {byline && <p className="byline">{byline}</p>}
          <h1 id="article-title">{title}</h1>
        </header>
        <div className="prose">{children}</div>
        <footer className="article-foot">
          <div className="divider" />
          <div className="sig-row">
            <Link to={to('/')} className="sig" aria-label={c.ui.home}>
              <Signature />
            </Link>
            {next && (
              <Link to={to(next.to)} className="next-link">
                {next.label} <span aria-hidden="true">{c.ui.nextArrow}</span>
              </Link>
            )}
          </div>
        </footer>
      </article>
    </main>
  );
}

function Project({ p, builtWith }) {
  return (
    <section id={p.slug} className="entry">
      <h3>{p.title}</h3>
      <p className="entry-meta">
        <Tag href={p.link.href}>{p.link.label}</Tag>
        {p.meta && <span>{p.meta}</span>}
      </p>
      <p>{p.summary}</p>
      <ul className="stack" aria-label={builtWith}>
        {p.tech.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}

export function Work() {
  const { lang, c } = useLang();
  return (
    <Article
      byline={
        <>
          <Tag href={links.github}>{c.linkNames.github}</Tag>
          <span>{digits(c.work.count(allProjects(c).length), lang)}</span>
        </>
      }
      title={c.work.title}
      next={{ to: '/cv', label: c.cv.title }}
    >
      <p className="lede">
        <Rich parts={c.work.lede} />
      </p>
      {c.groups.map((g) => (
        <div key={g.id} className="group" id={g.id}>
          <h2>{g.title}</h2>
          {g.intro && <p className="group-intro">{g.intro}</p>}
          {g.projects.map((p) => (
            <Project key={p.slug} p={p} builtWith={c.ui.builtWith} />
          ))}
        </div>
      ))}
    </Article>
  );
}

function Timeline({ items }) {
  return (
    <ol className="timeline">
      {items.map((item) => (
        <li key={item.title + item.org}>
          <div className="timeline-head">
            <span className="timeline-title">{item.title}</span>
            {item.date && <time>{item.date}</time>}
          </div>
          {item.org && <div className="timeline-org">{item.org}</div>}
          {item.text && <p>{item.text}</p>}
        </li>
      ))}
    </ol>
  );
}

export function CV() {
  const { c } = useLang();
  return (
    <Article
      byline={
        <>
          <Tag href={links.linkedin}>{c.linkNames.linkedin}</Tag>
          <span>{c.person.title}</span>
        </>
      }
      title={c.cv.title}
      next={{ to: '/work', label: c.work.title }}
    >
      <p className="lede">
        <Rich parts={c.cv.lede} />
      </p>

      <h2 id="experience">{c.cv.experience}</h2>
      <Timeline items={c.experience} />

      <h2 id="education">{c.cv.education}</h2>
      <Timeline items={c.education} />

      <h2 id="achievements">{c.cv.achievements}</h2>
      <Timeline items={c.achievements} />

      <h2 id="skills">{c.cv.skills}</h2>
      <dl className="skills">
        {c.skills.map((s) => (
          <div key={s.group}>
            <dt>{s.group}</dt>
            <dd>
              <ul className="stack">
                {s.items.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </Article>
  );
}

export function NotFound() {
  const { c } = useLang();
  return (
    <Article title={c.notFound.title} next={{ to: '/', label: c.notFound.home }}>
      <p className="lede">{c.notFound.lede}</p>
    </Article>
  );
}
