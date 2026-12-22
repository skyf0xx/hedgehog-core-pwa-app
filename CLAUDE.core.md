## This project's core: pwa-app

Local-first PWA, one continuous pass per domain module: schema →
repository → hook → screen, then `join`. There is no backend/frontend
phase split — this core has no server tier, so there is nothing to
sequence a "Phase A" ahead of. See `.hedgehog/BMAD/` for the archival
planning intake output — BMAD-METHOD's brainstorming, brief, PRD, and UX
spec, written once by `planner` and never edited after. Its
`00-manifest.md` records which intake mode produced it; a compressed
archive holds the PRD and whatever flows the brief stated, and nothing
else.

`.hedgehog/addons.yaml` carries this core's two independent add-on
decisions — **sync** and **remote entities**, each on or off — decided
by `planner` during intake. Check it before assuming either's infra
exists; a project can have neither, either, or both.

### The skills


- **`hedgehog-orchestrating`** — the build loop every core shares, with
  the Correction Protocol and the Stop Condition.
- **`hedgehog-loop`** — this core's specifics for that loop: who builds
  each layer, the conventions inside a layer, and the per-module review
  checklist. Invoke both at the start of any build session and for
  "what's next".
<!-- hedgehog:bootstrap-only start -->
- **`hedgehog-bootstrap-pwa-app-core`** — run **once**, at project
  start, to scaffold the core stack, the enforcement config, and
  whichever of sync/remote entities planning intake turned on. Skip if
  `nx.json` already exists.
<!-- hedgehog:bootstrap-only end -->
- **`conventional-commits`** — splits a multi-layer working-tree pass back
  into per-layer commits (mainly Correction Protocol cleanups).

### The agents

`pwa-eng` builds every module's full vertical slice from claimed packets.
`reviewer` runs the per-module checks the mechanical gate can't make, once
a module's `join` task lands. `hedgehog-loop` owns which agent builds which
layer.

## The constants (do not deviate)

### Stack (locked, every project — no add-on varies the stack itself, only whether sync/remote-entity infra is wired)

Next.js (App Router, **static export** — no server runtime) · Nx
(generators) · pnpm · **Dexie 4** (the one
supported IndexedDB abstraction — raw `indexedDB` and `localStorage` for
app state are lint-forbidden) · **Zod** (entities, imports, external
responses — types inferred, never hand-maintained alongside) ·
**TanStack Query** (this core's `hook` layer for every module — wraps
calls to a module's Dexie- or Supabase-backed repository, and external
API responses too, never a substitute for the local DB itself) ·
Tailwind v4 + hand-built ShadCN base · **`@serwist/next`**
(manifest, service worker, precached app shell, offline fallback) ·
`sharp` via `tools/brand-assets.mjs` (favicon, apple-touch icon, manifest
icons, and the 1200x630 `og-image.png`, regenerated with `pnpm
brand-assets`) ·
client-generated string `id` keys (`crypto.randomUUID()`, collision-free
across devices; the table's `id` becomes Dexie Cloud's `@id` marker when
sync turns on — a hand-rolled or auto-increment ID scheme is not
substitutable once data exists) · Vitest +
`fake-indexeddb` + Testing Library (repository tests run against a real
IndexedDB implementation in-process) · Playwright (offline-mode and
install-manifest checks) · ESLint (path-pattern guardrails) + Prettier
· Conventional Commits + commitlint + lefthook.

**Off by default, wired only when `.hedgehog/addons.yaml` turns them
on** — independent booleans, a project can have neither, either, or
both:

| Add-on | Adds |
| --- | --- |
| Sync | `dexie-cloud-addon` — two-way sync, passwordless OTP/OAuth, server-enforced realm access control, added to the existing Dexie instance with `db.use()` + `db.cloud.configure()`. Nothing above the repository layer changes. |
| Remote entities | `@supabase/supabase-js`, `src/db/supabase.ts` — Postgres + RLS + Auth + Edge Functions, backing whichever entities a later `entity --remote` generator run declares server-authoritative. Same five-method repository interface as a Dexie-backed entity; a hook or screen cannot tell which backs it. |

Excluded from the core, lint-enforced: Prisma, Drizzle, NestJS, Redis,
GraphQL, Redux, Zustand, Jotai, and any second state-management or
persistence library beyond Dexie and TanStack Query. Postgres and Docker
are excluded from the app itself — Postgres appears only as Supabase's
own storage engine (never addressed directly) and as the self-hosting
target for Dexie Cloud, both deployment concerns, not application
architecture.

The stack is locked. A package or generator name that changed upstream is
verified against current docs, and a felt need for a new library is a
stack question to flag first.

### Layer sequence

```
schema      Zod schema + Dexie table registration     — types before data
repository  Dexie or Supabase adapter, one interface   — the only door to src/db/**
hook        TanStack Query
screen      Next.js + ShadCN/Tailwind — UX judgment folded into this layer
join        workspace-wide, exclusive, once per module — the cross-module backstop
```

No `service`, `contract`, or `controller` layer: a local-first app has no
HTTP boundary to validate at, and a repository plus a hook covers what a
`service` would hold. It returns only if a module surfaces real domain
logic with nowhere else to live.

### Layout

```
src/
  app/                    Next.js App Router — static export, no server logic
  features/<module>/
    components/
    data/                 <module>.schema.ts, <module>.repository.ts, tests
    hooks/
    index.ts              the only public surface
  db/
    database.ts            Dexie instance (+ db.cloud.configure() if sync is on)
    schema.ts               version chain + table registration — barrel, append-only
    tables/                 per-module registration file, one per entity
    supabase.ts             Supabase client — only if remote entities are on
    export.ts                versioned export / validated import / clear
  integrations/<name>/     <name>.client.ts, .schema.ts, .adapter.ts
  components/              cross-feature UI only
  styles/
tools/generators/           feature, entity, integration — pre-built, not authored per project
core.yaml
nx.json
eslint.config.mjs
lefthook.yml
commitlint.config.cjs
.hedgehog/
  hedgehog.db               the build graph — gitignored, derived; `hedgehog db rebuild` restores it from the committed records
  intents/                   one committed JSON file per intent
  friction/ notes/ noop/ reopened/   committed build-graph records
  addons.yaml                sync / remote_entities, each on or off, from planner
  BMAD/                       archival planning intake output (brief, PRD, UX spec, research) — write-once, from planner
```

A feature owns its behavior; ESLint rejects `utils/`, `helpers/`, `misc/`,
and a top-level `services/`. Check `.hedgehog/addons.yaml` before assuming
`src/db/supabase.ts` or sync wiring in `database.ts` exists.

### Generators (invoke, don't hand-author)

Three Nx generators (`feature`, `entity`, `integration`) scaffold every
layer; `hedgehog` has no generator verbs. `hedgehog-loop`'s
`references/scaffolding.md` owns the commands, flags, and the `--layer`
contract.

### Guardrails (lint-enforced, run in `join`'s verify and in CI)

- No import of `src/db/**` from `components/`, `hooks/`, `app/`, or any
  `.tsx` file. Only `data/*.repository.ts` reaches the database — Dexie
  or Supabase alike.
- No `indexedDB` global and no `localStorage` for application state.
  `localStorage` is allowed only for a named allowlist of browser
  preferences.
- No deep import across features. `@/features/todos` is allowed;
  `@/features/todos/data/todo.repository` is not.
- No provider SDK imported from `features/**`. Provider imports are
  confined to `integrations/*/[name].client.ts` and `src/db/`'s own
  `database.ts`/`supabase.ts`.
- No non-`NEXT_PUBLIC_` env access in client code.
- `@typescript-eslint/no-floating-promises`, `no-explicit-any`, strict
  mode on.

Multi-table mutations run inside `db.transaction("rw", …)`.

### Core rules

- **One entity = one domain module.** Each carries the full step
  sequence.
- **Cross-module references are FK-by-ID only.** A repository resolves a
  related entity by a second query against the other module's own
  repository, or a same-store join against its table — never by
  importing another module's repository file directly.
- **One layer = one commit**, with the message the layer's packet carries
  (`hedgehog core show` lists them). A commit that fails
  typecheck/lint/test does not happen (lefthook gate).
- **Repository methods write only the fields they change**, never a
  read-modify-write over the whole record — required for Dexie Cloud's
  conflict semantics once sync is on, correct to do from the start.
- **`src/db/schema.ts` is a hand-editable barrel, appended to by each
  module's `schema` layer** — never regenerated wholesale, never
  restructured mid-build.
- **Export is a first-class feature, not an add-on.** `src/db/
  export.ts` ships in the workspace; import validates the whole payload
  against the current schema version, inside one transaction, before
  writing anything. Clear requires explicit confirmation.
- **The client is assumed compromised.** No secrets ship to the browser.
  All imported data, external responses, and — once sync is on — records
  arriving through sync are Zod-validated at the trust boundary.

### Hosting

Not Railway by default. `hedgehog-bootstrap-pwa-app-core`'s "Hosting"
section owns the app/sync split and the default providers.
