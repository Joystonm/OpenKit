# Hackathon log

- **Project:** OpenKit
- **Event:** Build Break
- **What it does:** A catalogue of 652 free utilities — image, PDF, text, data, code and developer tools — that run in the visitor's browser, with no signup and no file uploads. The catalogue, the feedback form and the tool suggestions live in a Convex deployment.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** Vercel
- **Convex deployment:** openkit / outgoing-mongoose-664
- **Components:** none
- **Partner stack:** convex
- **Convex features:** schema, tables, indexes, queries, mutations
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-06T13:23:28Z
- **Last updated:** 2026-12-18T12:17:17Z

## Partner evidence

- **Convex:** schema, tables, indexes, queries and mutations for the tool
  catalogue and the anonymous forms (`convex/schema.ts`, `convex/tools.ts`,
  `convex/categories.ts`, `convex/feedback.ts`, `convex/suggestions.ts`,
  `convex/catalogue.ts`)

## Log

### before Build Break
Built OpenKit: a Vite + React + TypeScript app whose registry lists 652 working tools across
24 categories, each lazily loaded and running in the browser (`src/tools/registry.ts`).
Every tool has its own page, labelled controls and real output — the suite renders all of
them (`src/tools/developer/developer-tools.render.test.tsx`), with 2,327 Vitest tests passing
and a clean production build.
Added the neo-brutalist design system, search on Ctrl/Cmd+K, and favourites and recents kept
in `localStorage` (`src/App.tsx`, `src/components/search`, `src/hooks/useLibrary.ts`).
Finished the developer category with 13 more tools: semver ranges, NDJSON, JSON diff and
patch, HTTP headers, HAR, GraphQL, JWK, CSS specificity, and .gitignore, Dockerfile,
GitHub Actions and OpenAPI-to-Postman generators (`src/tools/developer/`).
Tool discovery ran through Netlify Functions over Netlify Database at that point, so no
credential reached the browser; the backend moved to Convex in the entry below.
This folder has no Git history, so these dates come from file modification times.

### 2026-12-15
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
Twenty-four tests run the real handlers against an in-memory database
(`src/test/convexFunctions.test.ts`).
Provisioned the Convex deployment and pushed the functions to it; the catalogue
queries answer over HTTP and the seed mutations refuse to run without the
deployment's key. The catalogue is seeded from the registry — 652 tools and 24
categories — and re-running the seed updates the same rows instead of adding
copies.

### 2026-12-18
Fixed picking a related tool: the URL changed but the page kept the previous
tool's implementation. The lazy component was built inside the page, and React
discards a memoised value when the render it belongs to suspends, so every
attempt to load the new tool built another one and the switch never finished.
The lazy components are now cached by their loader and each tool gets its own
instance, and a tool's implementation is fetched when its card is hovered so
the page is ready before it is opened. Six tests cover the switch, including
one that pins the behaviour the cache prevents (`src/tools/lazyTool.ts`,
`src/test/lazyTool.test.tsx`, `src/test/toolNavigation.test.tsx`).
