# Convex backend setup

OpenKit uses [Convex](https://convex.dev) to power **tool discovery** — the catalogue, the
categories, and the counts shown across the site — plus the anonymous feedback and
tool-suggestion forms.

The browser never touches the database. It calls the Convex functions over HTTP and knows
only the deployment URL, which is a public address rather than a credential. No secret is
compiled into the front end, and none of the seed key handling lives there either.

---

## 1. Create the deployment

```bash
npx convex login
npx convex dev               # creates the project and writes .env.local
```

`convex dev` asks for a project name the first time, provisions the deployment and writes
`CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` into `.env.local`. The CLI picks the variable
name from the framework it finds in `package.json`, and this is a Vite project, so the
front end is pointed at the deployment with no manual editing. `.env.local` is
git-ignored and is never bundled into the site.

> **Windows PowerShell.** PowerShell 5.1 has no `&&` operator, so run `npx convex login`
> and `npx convex dev` as two separate commands. `convex dev` is also a long-running
> process that watches for changes, so it belongs in its own terminal window.

The first run also regenerates `convex/_generated/`. Those files are checked into the
repository so the project typechecks without a deployment; `convex dev` rewrites them with
the same content.

---

## 2. Set the seed key

The mutations that write the published catalogue are guarded by a key that only exists in
the deployment's own environment:

```bash
npx convex env set CONVEX_SEED_KEY "a long random string"
```

When the deployment has no `CONVEX_SEED_KEY`, those mutations refuse to run at all rather
than accepting any caller. The key is never read by the browser and never ships in the
bundle.

---

## 3. The tables

[`convex/schema.ts`](../convex/schema.ts) defines four tables:

| Table | Purpose | Key columns |
| --- | --- | --- |
| `categories` | The 24 tool categories | `categoryId`, `name`, `slug`, `description`, `icon`, `accent`, `sortOrder`, `toolCount` |
| `tools` | The tool catalogue | `toolId`, `name`, `slug`, `description`, `categoryId`, `keywords`, `tags`, `aliases`, `featured`, `popular`, `status`, `processing`, `icon`, `sortOrder` |
| `toolFeedback` | Anonymous feedback | `toolId`, `toolName`, `feedbackType`, `message`, `createdAt` |
| `toolSuggestions` | Suggested tools | `name`, `description`, `category`, `status`, `createdAt` |

`tools` and `categories` are indexed on their id, their category and their sort order, so
the catalogue queries are index lookups rather than table scans.

---

## 4. Seed the catalogue

The registry in `src/tools/registry.ts` is the source of truth. Push it into the deployment:

```bash
npm run generate                                     # rebuilds convex/_seed/catalogue.json
CONVEX_URL="https://your-deployment.convex.cloud" \
CONVEX_SEED_KEY="the same value as on the deployment" \
  npm run seed:convex
```

On Windows PowerShell, set the variables first and then run the command:

```powershell
npm run generate
$env:CONVEX_URL = "https://your-deployment.convex.cloud"
$env:CONVEX_SEED_KEY = "the same value as on the deployment"
npm run seed:convex
```

The seed script also reads `.env.local`, which `npx convex dev` writes the deployment URL
into, so on a machine that has run it the URL does not have to be passed again. The
environment wins over the file. `.env.local` is git-ignored, so a `CONVEX_SEED_KEY` line
in it stays on your machine and never reaches the repository.

The seed is idempotent — the mutations match rows on their id, so running the seed again
after adding tools updates those rows instead of filling the table with copies. Tools
removed from the registry are pruned at the end of the run.

### Changing the key

The key is worth keeping unpredictable: it is the only thing standing between a stranger
and the catalogue write path. To replace it, set a new value on the deployment and seed
with the same value:

```bash
npx convex env set CONVEX_SEED_KEY "a new long random string"
```

Rotating it invalidates the old one immediately — the deployment compares the key it
holds, so a stale key simply refuses to write.

---

## 5. How the app reads it

`src/services/convex.ts` speaks the documented Convex HTTP contract: a POST to
`/api/query` or `/api/mutation` carrying the function path and its arguments.

```ts
await fetch(`${convexUrl()}/api/query`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ path: 'tools:listTools', args: {}, format: 'json' }),
})
```

The client keeps the Convex library out of the browser bundle and handles the two failure
modes the envelope allows: `{"status":"success","value":…}` and
`{"status":"error","errorMessage":…}`.

On top of it:

- `src/services/catalog.ts` reads the catalogue and falls back to the bundled registry.
- `src/services/api.ts` sends feedback and suggestions.

The functions themselves live in `convex/`:

| Module | Exports |
| --- | --- |
| `tools.ts` | `listTools` — the catalogue, filterable by `category` and `featuredOnly` |
| `categories.ts` | `listCategories` — the categories with their tool counts |
| `feedback.ts` | `submit` — stores anonymous feedback |
| `suggestions.ts` | `submit` — stores a suggested tool |
| `catalogue.ts` | `replaceTools`, `replaceCategories`, `pruneTools` — the guarded seed mutations |
| `lib/validation.ts` | the shared rules for the anonymous forms |
| `convex.config.ts` | registers the `@convex-dev/static-hosting` component that serves the site |

### Fallback behaviour

With no `VITE_CONVEX_URL` configured — the normal case in local development — the catalogue
comes from the bundled registry and the contact forms report that no backend is configured
rather than pretending to have sent anything. If the deployment is unreachable, the
catalogue falls back the same way.

The site therefore always works. With `VITE_CONVEX_URL` set at build time, a production
build shows the catalogue from the deployment; without it, the build ships the bundled
registry and the contact forms say plainly that nothing was sent.

---

## 6. The site is served by Convex too

The front end is not on a separate host. The `@convex-dev/static-hosting` component
serves the built `dist/` folder from the deployment's own storage, so the site lives at
`https://<deployment>.convex.site` and the functions at
`https://<deployment>.convex.cloud` — one project, one deployment, one command:

```bash
npm run deploy
```

The component is registered in [`convex/convex.config.ts`](../convex/convex.config.ts):

```ts
const app = defineApp({ httpPrefix: '/api' })
app.use(staticHosting, { httpPrefix: '/' })
```

It takes care of the content types, the one-year cache on the hashed assets, and the SPA
fallback that keeps client-side routes working on a reload. The deployment steps are in
[`DEPLOYMENT.md`](DEPLOYMENT.md).

One consequence worth knowing: the site and the catalogue share the deployment's usage
limits. The catalogue queries are cheap, but every asset request the site serves is
counted against the same deployment.


---

## 6. Verifying the integration

With the deployment up:

```bash
curl -X POST "https://your-deployment.convex.cloud/api/query" \
  -H 'Content-Type: application/json' \
  -d '{"path":"tools:listTools","args":{},"format":"json"}' | head -c 400
```

That should return `{"status":"success","value":[…]}`. Post a suggestion and check that a
row appears in `toolSuggestions`:

```bash
curl -X POST "https://your-deployment.convex.cloud/api/mutation" \
  -H 'Content-Type: application/json' \
  -d '{"path":"suggestions:submit","args":{"name":"Test Tool","description":"A test suggestion from the setup guide.","category":"utilities"},"format":"json"}'
```

In Windows PowerShell use `curl.exe` — the bare `curl` is an alias for `Invoke-WebRequest`,
which reads `-d` as a parameter rather than as the request body:

```powershell
curl.exe -X POST "https://your-deployment.convex.cloud/api/query" `
  -H "Content-Type: application/json" `
  -d '{"path":"tools:listTools","args":{},"format":"json"}'
```

### Automated tests

`src/test/convexFunctions.test.ts` covers the functions without a deployment: it uses
`convex-test`, which runs the real Convex runtime against an in-memory database. It
exercises the feedback and suggestion validation, the seed-key guard, and the catalogue
queries.

```bash
npx vitest run src/test/convexFunctions.test.ts
```

---

## Data handling rules

These are enforced by the implementation, not just documented:

- **No file contents.** Uploaded file contents are never written to the database, to
  analytics, or to logs. The only file data stored anywhere is the name, size and type kept
  in the user's own `localStorage` for the recent-files list.
- **No credentials in the frontend.** `convex/**` is the only place that touches the
  database, and `CONVEX_SEED_KEY` is only ever read on the server.
- **Anonymous.** Feedback and suggestions carry no account, email address or identifier.
- **Honest disclosure.** Tools that run entirely in the browser say so on their page; tools
  that need a server say that instead.
