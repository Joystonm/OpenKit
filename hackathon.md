# Hackathon log

- **Project:** OpenKit
- **Event:** Build Break
- **What it does:** A catalogue of 652 free utilities — image, PDF, text, data, developer, design and web tools — that run in the visitor's browser, with no signup and no file uploads. The catalogue, the feedback form and the tool suggestions live in a Convex deployment.
- **Live app:** https://outgoing-mongoose-664.convex.site
- **Repo:** https://github.com/Joystonm/OpenKit
- **Frontend:** Convex static hosting
- **Convex deployment:** https://outgoing-mongoose-664.convex.cloud
- **Components:** @convex-dev/static-hosting
- **Partner stack:** convex
- **Convex features:** schema, tables, indexes, queries, mutations, HTTP actions
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-06T13:23:28Z
- **Last updated:** 2026-12-18T13:40:33Z

## Partner evidence

- **Convex:** schema, tables, indexes, queries and mutations for the tool
  catalogue and the anonymous forms, plus the static-hosting component that
  serves the site (`convex/schema.ts`, `convex/tools.ts`,
  `convex/categories.ts`, `convex/feedback.ts`, `convex/suggestions.ts`,
  `convex/catalogue.ts`, `convex/convex.config.ts`)

## Log

### before Build Break
Built OpenKit: a Vite + React + TypeScript app whose registry lists 652 working tools across
24 categories, each lazily loaded and running in the browser (`src/tools/registry.ts`).
Every tool has its own page, labelled controls and real output — the suite renders all of
them (`src/test/allToolsRender.test.tsx`) with a clean production build.
Added the neo-brutalist design system, search on Ctrl/Cmd+K, and favourites and recents kept
in `localStorage` (`src/App.tsx`, `src/hooks/useLibrary.ts`).
Finished the developer category with 13 more tools: semver ranges, NDJSON, JSON diff and
patch, HTTP headers, HAR, GraphQL, JWK, CSS specificity, and .gitignore, Dockerfile,
GitHub Actions and OpenAPI-to-Postman generators (`src/tools/developer/`).
Tool discovery ran through Netlify Functions over Netlify Database at that point, so no
credential reached the browser; the backend moved to Convex in the entry below.
The repository was initialised on 2026-12-18 with a single commit, so the dates before that
come from file modification times.

### 2026-12-15 - 6ffd004
Replaced the Netlify backend with a Convex deployment. The schema holds the tool catalogue,
the categories, and the anonymous feedback and suggestion messages (`convex/schema.ts`).
Convex features: schema, tables, indexes, queries, mutations. Queries read the catalogue;
mutations store feedback and suggestions and write the seeded catalogue, and the seed
mutations refuse to run without the deployment's `CONVEX_SEED_KEY` (`convex/tools.ts`,
`convex/categories.ts`, `convex/feedback.ts`, `convex/suggestions.ts`,
`convex/catalogue.ts`).
The browser calls the deployment over the documented HTTP contract and falls back to the
bundled registry when no deployment is configured (`src/services/convex.ts`,
`src/services/catalog.ts`).
Provisioned the deployment and pushed the functions to it; the catalogue queries answer
over HTTP and the seed mutations refuse to run without the deployment's key. The catalogue
is seeded from the registry — 652 tools and 24 categories — and re-running the seed updates
the same rows instead of adding copies.
Twenty-four tests run the real handlers against an in-memory database
(`src/test/convexFunctions.test.ts`).

### 2026-12-18 - 6ffd004
Fixed picking a related tool: the URL changed but the page kept the previous tool's
implementation. The lazy component was built inside the page, and React discards a memoised
value when the render it belongs to suspends, so every attempt to load the new tool built
another one and the switch never finished. The lazy components are now cached by their
loader, each tool gets its own instance, and a tool's implementation is fetched when its
card is hovered. Six tests cover the switch (`src/tools/lazyTool.ts`,
`src/test/lazyTool.test.tsx`, `src/test/toolNavigation.test.tsx`).
The project was published to GitHub in the same commit, so the repository holds the whole
app and this log.

### 2026-12-18 - working tree
Published the site on Convex static hosting: the `@convex-dev/static-hosting` component
serves the built `dist/` folder from the deployment's own storage, so the site and the
catalogue are one project at `https://outgoing-mongoose-664.convex.site`. The component
handles the content types, the one-year cache on the hashed assets and the SPA fallback, so
a reload on a tool URL still lands on the tool. `npm run deploy` now builds the front end,
deploys the functions and uploads the files in one command (`convex/convex.config.ts`,
`docs/DEPLOYMENT.md`).
Convex features: HTTP actions, on top of schema, tables, indexes, queries and mutations.
