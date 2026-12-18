# Deploying OpenKit

OpenKit is a static Vite build for the front end and a Convex deployment for the backend.
The two are independent: the front end is a folder of static files, and the backend is a
Convex project.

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

### 2. Deploy the backend

```bash
npm run convex:deploy          # or: npx convex deploy
```

### 3. Deploy the front end

The build output in `dist/` is a plain static bundle. It needs one rule: any path that is
not a file has to serve `index.html`, so client-side routes survive a reload.

**Vercel** — `vercel.json` is already in the repository with the build command, the output
directory, the SPA rewrite and the security headers:

```bash
npm i -g vercel
vercel            # first time; then vercel --prod
```

**Any other static host** — Cloudflare Pages, GitHub Pages, S3, nginx — the requirement is
the same:

- build command: `npm run build`
- output directory: `dist`
- rewrite every unmatched path to `/index.html`
- set `VITE_SITE_URL` to the origin the site is served from, so canonical URLs, the
  sitemap and the Open Graph tags are right
- set `VITE_CONVEX_URL` to the Convex deployment URL

---

## What happens where

| Request | Handled by |
| --- | --- |
| `/` , `/tools` , `/tools/:slug` , `/categories/…` | `index.html` (the React app) |
| any other path | `index.html` (SPA fallback) |
| `/assets/*` | immutable, one-year cache |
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
| `VITE_SITE_URL` | Build time | Optional | The canonical origin of the site. Used for canonical URLs, the sitemap, `robots.txt` and Open Graph tags. Defaults to `https://openkit.tools`. |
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
4. Open a tool page, drop a file, and check the network tab: no file content leaves the
   browser for tools marked as local.
5. Post feedback from `/contact` and confirm a row in `toolFeedback`.
6. Check that the console is clean on the homepage, the directory and a tool page.

---

## Local development with the backend

```bash
npx convex dev        # terminal 1 — the backend
npm run dev           # terminal 2 — the Vite dev server with hot reload
```

`convex dev` writes `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` into `.env.local`, so the
front end talks to the development deployment while you work. Restart the Vite dev
server after the first `convex dev` so it picks the new environment file up.

Without a deployment the site still runs completely: the catalogue falls back to the
bundled registry and the feedback forms report that they were not persisted.
