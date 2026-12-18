# Deploying OpenKit

OpenKit is a static Vite build served by Convex static hosting, with the catalogue,
feedback and suggestions living in the same Convex deployment. One command ships both.

The live site is at `https://outgoing-mongoose-664.convex.site` and the functions are at
`https://outgoing-mongoose-664.convex.cloud`.

---

## One-time setup

### 1. Create the Convex deployment

```bash
npx convex login
npx convex dev          # creates the project, writes .env.local
npx convex env set CONVEX_SEED_KEY "a long random string"
```

Then seed the catalogue:

```bash
npm run generate
CONVEX_URL="https://your-deployment.convex.cloud" \
CONVEX_SEED_KEY="…" \
  npm run seed:convex
```

On Windows PowerShell, set the variables first — PowerShell 5.1 has no `&&` operator and
no `VAR=value command` prefix:

```powershell
npm run generate
$env:CONVEX_URL = "https://your-deployment.convex.cloud"
$env:CONVEX_SEED_KEY = "…"
npm run seed:convex
```

The seed script also falls back to `.env.local` for the deployment URL, which
`npx convex dev` writes there, so the URL only has to be given once.

See [`CONVEX.md`](CONVEX.md) for the details.

### 2. Ship it

```bash
npm run deploy
```

That runs `npx @convex-dev/static-hosting deploy`, which builds the front end, deploys the
Convex functions and uploads the built files — in one step. The site is then at
`https://<deployment>.convex.site`.

Two details make this work, and both are worth understanding before changing anything:

- **The build gets the right API URL.** The deploy command sets `VITE_CONVEX_URL` to the
  deployment it is shipping to before the build runs. Building by hand
  (`npm run build && npx @convex-dev/static-hosting upload --prod`) instead uses whatever
  `VITE_CONVEX_URL` is in `.env.local`, which after the first `convex dev` is the
  *development* deployment — the site would then talk to the wrong backend.
- **The files are published atomically.** Every file is uploaded first, then a single
  mutation swaps the live manifest over. A failed upload leaves the previous version
  serving rather than a half-updated site.

To ship the files without rebuilding:

```bash
npx @convex-dev/static-hosting upload --build --prod
```

### 3. Set the canonical origin

`VITE_SITE_URL` decides the canonical URLs, the sitemap, `robots.txt` and the Open Graph
tags. It has to match the origin the site is actually served from:

```bash
VITE_SITE_URL=https://outgoing-mongoose-664.convex.site
```

It lives in `.env`, which is committed because it holds nothing secret.

---

## How static hosting is wired

[`convex/convex.config.ts`](../convex/convex.config.ts) registers the
`@convex-dev/static-hosting` component and gives the static site the root of the
deployment's site domain:

```ts
import { defineApp } from 'convex/server'
import staticHosting from '@convex-dev/static-hosting/convex.config'

const app = defineApp({ httpPrefix: '/api' })
app.use(staticHosting, { httpPrefix: '/' })

export default app
```

The component handles the parts that are easy to get wrong: the right `Content-Type` for
every file, a one-year cache on the hashed assets, an ETag on the HTML, and the SPA
fallback — a path with no extension that is not a file is answered with `index.html`, so a
reload on `/tools/json-formatter` still lands on the tool. A path *with* an extension that
is missing gets a real 404.

`vercel.json` is still in the repository, so the site can also be hosted on Vercel if that
is ever wanted: it carries the build command, the output directory, the SPA rewrite and
the security headers.

---

## What happens where

| Request | Handled by |
| --- | --- |
| `https://<deployment>.convex.site/` , `/tools` , `/tools/:slug` , `/categories/…` | `index.html` (the React app) |
| any other path without a file extension | `index.html` (SPA fallback) |
| `/assets/*` | immutable, one-year cache |
| `https://<deployment>.convex.site/assets/missing.js` | 404 |
| `https://<deployment>.convex.cloud/api/query` | Convex — the catalogue |
| `https://<deployment>.convex.cloud/api/mutation` | Convex — feedback and suggestions |

The browser calls the Convex deployment directly, so there is no API proxy to configure
and no `/api` route on the static host.

---

## Environment variables

| Variable | Where | Required | Purpose |
| --- | --- | --- | --- |
| `CONVEX_SEED_KEY` | Deployment only | For seeding | The key the catalogue mutations check. Set it with `npx convex env set`. |
| `VITE_CONVEX_URL` | Build time | For the real backend | The deployment URL, e.g. `https://your-deployment.convex.cloud`. Without it the site uses the bundled registry. |
| `VITE_SITE_URL` | Build time | For the real backend | The canonical origin of the site. Used for canonical URLs, the sitemap, `robots.txt` and Open Graph tags. Set it to the `.convex.site` address. |
| `VITE_GITHUB_URL` | Build time | Optional | Adds the GitHub link to the footer. Omit it if there is no real repository — the link is not rendered at all. |

Never put a credential in a `VITE_`-prefixed variable: everything with that prefix is
compiled into the JavaScript bundle and is public. The deployment URL is public by design —
it is an address, not a secret — and `CONVEX_SEED_KEY` never leaves the server.

`VITE_SITE_URL` lives in `.env` (committed, since it holds no secret). `SITE_URL` does the
same job for the build script and overrides it for the sitemap and `robots.txt`.

---

## After deploying — checklist

1. `curl -X POST "https://<deployment>.convex.cloud/api/query" -H 'Content-Type: application/json' -d '{"path":"tools:listTools","args":{},"format":"json"}'` returns `{"status":"success",…}` (`curl.exe` in Windows PowerShell).
2. `https://<site>/sitemap.xml` lists every tool.
3. `https://<site>/robots.txt` points at the sitemap.
4. `https://<site>/tools/json-formatter` returns the app, not a 404 — that is the SPA
   fallback working.
5. Open a tool page, drop a file, and check the network tab: no file content leaves the
   browser for tools marked as local.
6. Post feedback from `/contact` and confirm a row in `toolFeedback`.
7. Check that the console is clean on the homepage, the directory and a tool page.

---

## Local development with the backend

```bash
npx convex dev        # terminal 1 — the backend
npm run dev           # terminal 2 — the Vite dev server with hot reload
```

`convex dev` writes `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` into `.env.local`, so the
front end talks to the development deployment while you work. Restart the Vite dev
server after the first `convex dev` so it picks the new environment file up.

The dev server, not the hosted site, is the main development loop — it keeps hot reload
and source maps. Upload the files to the hosted deployment as a smoke test before a
release:

```bash
npx @convex-dev/static-hosting upload --build
```

That catches differences in routing, cache headers and the SPA fallback that the dev
server cannot show.

Without a deployment the site still runs completely: the catalogue falls back to the
bundled registry and the feedback forms report that they were not persisted.
