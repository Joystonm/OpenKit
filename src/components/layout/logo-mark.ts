/**
 * The OpenKit mark: a solid "K" drawn on a 24-unit grid.
 *
 * The very same path data is used by the in-app mark, the favicon
 * (`public/icon.svg`), the inline favicon (`index.html`) and the Open Graph
 * image (`public/og-default.svg`). The Open Graph image scales it with a
 * `scale(4)` transform rather than re-typing the numbers, so the four copies
 * stay byte-identical — `src/test/logo.test.tsx` fails if they ever drift.
 */
export const LOGO_MARK_PATH =
  'M4.5 4.5H9.2V10L14.25 4.5H19.5L11.6 12L19.5 19.5H14.25L9.2 14V19.5H4.5Z'
