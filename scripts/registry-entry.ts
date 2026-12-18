/**
 * Build-time entry point used by `scripts/generate-static.mjs`.
 *
 * It re-exports the parts of the registry that are needed to generate the
 * seed catalogue and the sitemap. It is never bundled into the app.
 */
export { TOOLS } from '@/tools/registry'
export { CATEGORIES } from '@/data/categories'
