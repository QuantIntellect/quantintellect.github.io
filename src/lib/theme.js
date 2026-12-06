import { useCallback, useEffect, useState } from 'react';

// The site follows the system's light or dark setting. Clicking the toggle shows the other
// one; that override is remembered until the visitor clicks back to the system's choice or
// the system setting itself changes, and then the site follows the system again.
// index.html applies the same rule before the first paint.

export const OVERRIDE_KEY = 'theme-override';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
const systemTheme = () => (media().matches ? 'dark' : 'light');

function readOverride() {
  try {
    const v = localStorage.getItem(OVERRIDE_KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

function writeOverride(v) {
  try {
    if (v) localStorage.setItem(OVERRIDE_KEY, v);
    else localStorage.removeItem(OVERRIDE_KEY);
  } catch {
    // Private mode: the toggle still works for this page view.
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(() => readOverride() ?? systemTheme());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111111' : '#F5F5F1');
  }, [theme]);

  // A change to the system setting always wins and clears any override.
  useEffect(() => {
    const m = media();
    const onChange = (e) => {
      writeOverride(null);
      setTheme(e.matches ? 'dark' : 'light');
    };
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      // Back to the system's own choice means "follow the system" again.
      writeOverride(next === systemTheme() ? null : next);
      return next;
    });
  }, []);

  return [theme, toggle];
}
