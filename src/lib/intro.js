// The home intro plays once, on a full page load of a home page (/ or /fa). Navigating
// back to home inside the site shows the page straight away, the way a native app would.
let pending = typeof window !== 'undefined' && /^\/(fa\/?)?$/.test(window.location.pathname);

/** Pure read, safe inside a useState initializer (StrictMode may call it twice). */
export function introPending() {
  if (!pending) return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Call from an effect once the intro has been scheduled. */
export function introDone() {
  pending = false;
}

export function whenFontsReady(timeout = 900) {
  const fonts = document.fonts?.ready ?? Promise.resolve();
  return Promise.race([fonts, new Promise((r) => setTimeout(r, timeout))]);
}
