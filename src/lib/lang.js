import { useLocation } from 'react-router-dom';
import { content } from '../data/content.js';

// English lives at /, /work, /cv; Persian at /fa, /fa/work, /fa/cv.
// GitHub Pages may add a trailing slash (/fa/), so paths are compared without it.

export function normalize(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function langOf(pathname) {
  return /^\/fa(\/|$)/.test(pathname) ? 'fa' : 'en';
}

/** The same page in the other language. */
export function counterpart(pathname) {
  const path = normalize(pathname);
  if (langOf(path) === 'fa') return path.replace(/^\/fa/, '') || '/';
  return path === '/' ? '/fa' : `/fa${path}`;
}

export function useLang() {
  const { pathname } = useLocation();
  const lang = langOf(pathname);
  const prefix = lang === 'fa' ? '/fa' : '';
  return {
    lang,
    c: content[lang],
    path: normalize(pathname),
    /** Turns a site path like /cv into this language's version of it. */
    to: (p) => (p === '/' ? prefix || '/' : `${prefix}${p}`),
    isHome: normalize(pathname) === (prefix || '/'),
  };
}
