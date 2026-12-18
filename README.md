# OpenKit

**652 free online tools that run in your browser. No signup. No subscriptions. Just tools.**

OpenKit is a growing catalogue of genuinely working utilities — image editors, PDF tools,
developer helpers, text utilities, data converters, generators and more. Every tool is free,
nothing asks for an account, and wherever the format allows the work happens entirely on the
user's device.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Regenerate the catalogue seed, then start the Vite dev server with hot reload |
| `npm run build` | Regenerate static assets, typecheck, then build for production |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Typecheck the app, the Vite config and the Convex functions |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run the Vitest suite in watch mode |
| `npm run generate` | Rebuild the catalogue seed, `sitemap.xml` and `robots.txt` from the registry |
| `npm run seed:convex` | Push the registry into a Convex deployment (needs `CONVEX_SEED_KEY`; the deployment URL comes from `.env.local`) |
| `npm run convex:dev` | Run the Convex backend locally (needs a deployment) |
| `npm run convex:deploy` | Deploy the Convex backend |
| `npm run deploy` | Build the front end, deploy the backend and publish the site to Convex static hosting |

---

## How it is put together

```
src/
  components/    layout (Nav, Footer), search dialog, tool cards, shared UI primitives
  data/          the 24 categories and their metadata
  hooks/         theme, localStorage library (favourites, recents), catalogue, SEO, copy
  pages/         Home, All Tools, Category, Tool, Favorites, Recent, About, Privacy, Contact
  services/      the Convex client, the catalogue client and the public API helpers
  tools/         one folder per category — the registry entries plus the implementations
  types/         the shared ToolMeta / Category types
  utils/         text, search, download and file-suggestion helpers
convex/
  schema.ts      the tables: tools, categories, toolFeedback, toolSuggestions
  tools.ts       the catalogue query
  categories.ts  the category query
  feedback.ts    the anonymous feedback mutation
  suggestions.ts the tool suggestion mutation
  catalogue.ts   the guarded mutations that seed the published catalogue
  convex.config.ts  registers the static-hosting component that serves the site
  _generated/    the code Convex generates (checked in so the project typechecks offline)
scripts/         build-time generators and the Convex seed script
docs/            authoring guide, backend and deployment notes
```

### The tool registry

`src/tools/registry.ts` is the single source of truth. Every tool is one entry:

```ts
{
  id: 'word-counter',
  name: 'Word Counter',
  slug: 'word-counter',
  description: 'Count words, characters, sentences and paragraphs in real time.',
  categoryId: 'text',
  icon: 'Type',
  keywords: ['word count', 'character count'],
  tags: ['text', 'count'],
  aliases: ['how many words'],
  featured: true,
  popular: true,
  status: 'live',
  processing: 'local',
  requires: [],
  load: () => import('./analysis'),
}
```

`load` is a dynamic import, so a tool's implementation is only fetched when its route is
visited. One implementation file can serve several registry entries by branching on
`tool.id` — that keeps the number of files manageable while the catalogue grows.

Adding a tool means adding an entry and a component. The directory, the search index, the
category counts, the sitemap and the catalogue seed all follow automatically.

See [`docs/TOOL_AUTHORING.md`](docs/TOOL_AUTHORING.md) for the full contract.

### Privacy-first by default

Tools marked `processing: 'local'` do all of their work with browser APIs — Canvas for
images, `File`/`Blob` for files, `crypto.subtle` for hashing and randomness,
`MediaRecorder` for audio and video. Files are never uploaded. Where a tool genuinely
needs a server, its page says so before you use it, and the registry records it as
`processing: 'server'`.

Favourites, recently used tools, recent searches, recent categories, the theme and the
recent-files list (name, size and type only — never contents) live in `localStorage`. There
is no account system and no server-side user data.

---

## Convex backend

Tool discovery is powered by [Convex](https://convex.dev). The browser never talks to the
database directly and never sees a credential — it calls the Convex functions over HTTP, and
the deployment URL is the only thing the front end knows.

The site itself is served by Convex too, through the
[`@convex-dev/static-hosting`](https://www.npmjs.com/package/@convex-dev/static-hosting)
component: the built `dist/` folder is uploaded to the deployment's storage and served at
`https://<deployment>.convex.site`, with the SPA fallback and the asset caching handled for
you. `npm run deploy` builds the front end, deploys the functions and publishes the site in
one command.

| Function | Kind | Purpose |
| --- | --- | --- |
| `tools:listTools` | query | The active tool catalogue (filterable by `category` and `featuredOnly`) |
| `categories:listCategories` | query | Categories with their live tool counts |
| `feedback:submit` | mutation | Anonymous feedback about a tool |
| `suggestions:submit` | mutation | A suggested tool, no account required |
| `catalogue:replaceTools` / `catalogue:replaceCategories` / `catalogue:pruneTools` | mutation | Seeding the published catalogue, guarded by `CONVEX_SEED_KEY` |

Full setup instructions are in [`docs/CONVEX.md`](docs/CONVEX.md); deployment steps are in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

Locally the catalogue falls back to the bundled registry, so the site works with no backend
at all. A build made with `VITE_CONVEX_URL` set reads the catalogue from the deployment
instead; without it, the build ships the bundled registry and the contact forms say plainly
that nothing was sent.

---

## Design

Neo-brutalist: hard black borders, offset shadows, bold geometric type and a high-contrast
palette (`#F7F5EF` paper, `#171717` ink, with yellow / blue / coral / mint accents). Every
colour is a CSS custom property, so the light and dark themes come from the same source of
truth and no component needs theme-specific code.

Type is Space Grotesk for display and Inter for body text.

---

## Privacy

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and the in-app Privacy page at `/privacy`.
