/** True when the game is served as a static site (GitHub Pages) without server.ts. */
export function isStaticHost(): boolean {
  if (import.meta.env.VITE_STATIC_HOST === 'true') return true;
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('github.io');
}
