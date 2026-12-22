---
name: hedgehog-bootstrap-pwa-app-core
description: Use once, at the start of a new Hedgehog project on the pwa-app core, before any domain module work, to land the pwa-app core workspace (Next.js static export, Dexie, the enforcement config) and verify it's green — then wire sync and/or remote entities if planning intake turned either on. Runs as the first move of the `bootstrap` agent, which `planner` invokes automatically after Confirm & Lock.
---

# Hedgehog Bootstrap — pwa-app Core

Lands the always-on core of a Hedgehog pwa-app project — the same
pieces on every project regardless of size — by copying a pre-built,
pre-verified workspace (this package's `workspace/`) rather than
generating it live: the Next.js static-export shell, `src/db/`, the
ShadCN/Tailwind base, PWA manifest and service worker, and every
enforcement file. These pieces are deterministic — the same commands
produce the same output on every project — so the output is committed
once, upstream, and copied here instead of re-derived by an agent on
every run.

This core has two independent add-ons — sync and remote entities — that
a project can take either, both, or neither of, decided by `planner`
during intake and recorded in `.hedgehog/addons.yaml` alongside module
scoping. This skill reads that file and runs the matching branch below.
Each boolean is either on or off for the whole project.

## What lands unconditionally

Everything under this package's `workspace/`, copied to the repo root,
regardless of which add-ons are on:

- Root: `package.json` (Next.js, Dexie, Zod, TanStack Query,
  `@serwist/next`, the ShadCN/Tailwind dependencies — see this core's
  `CLAUDE.core.md` for the full stack table), `core.yaml` (the shipped
  layer sequence `hedgehog plan`/`verify`/`next` read for this project —
  a different file from `.hedgehog/core.yaml`, which only exists on an
  authored core and never coexists with this one), `nx.json`,
  `tsconfig.base.json`, `tsconfig.json`, `eslint.config.mjs`,
  `lefthook.yml`, `commitlint.config.cjs`, `.env.example` (sync and
  remote-entity variables present but commented out — the matching branch
  below uncomments its block).
- `src/app/` — Next.js App Router shell, static export configured, no
  server runtime.
- `src/db/` — `database.ts` (the Dexie instance, sync wiring commented
  out until the sync branch below runs), `schema.ts` (the empty version
  chain barrel: `applySchema` with a single empty `version(1)`, until the
  first module's `schema` layer appends to it), `tables/` (empty until a
  module's generator lands one), `export.ts` (versioned export /
  validated import / clear, with its spec; no route uses it until a
  module's screen does), `errors.ts`, `types.ts`, `persistence.ts`.
- `src/components/` — hand-built ShadCN base (`cn()` util, `ui/` button,
  card, input, textarea), cross-feature UI only; the CSS variable theme
  lives in `src/styles/globals.css`.
- `src/features/` — empty until the first module lands.
- `src/integrations/` — empty until the first `integration` generator
  run.
- `src/styles/` — Tailwind v4 entry.
- `tools/generators/` — `feature`, `entity`, `integration`. Not
  built by this skill or by any build session; they ship pre-built in
  this package.
- PWA manifest, icons, and `@serwist/next` service-worker config wired
  in `src/app/`, precached app shell, offline fallback route.
- Brand assets in `public/`: `favicon.svg`, `favicon.ico`,
  `apple-touch-icon.png`, `og-image.png` (1200x630), and the manifest's
  `icons/` set, all written by `tools/brand-assets.mjs` (`pnpm
  brand-assets`). `src/app/layout.tsx` links them and carries the
  `og:*` and `twitter:*` tags.
- The full lint guardrail set — no `src/db/**` import outside
  `data/*.repository.ts`, no `indexedDB`/`localStorage` for app state
  beyond a named preferences allowlist, no deep feature import, no
  provider SDK import outside `integrations/*/[name].client.ts`, no
  non-`NEXT_PUBLIC_` env access in client code,
  `@typescript-eslint/no-floating-promises`/`no-explicit-any`, strict
  mode on.

`node_modules` is not part of the copy — `pnpm install` regenerates it
from the committed `pnpm-lock.yaml`, a fast resolve against a locked
graph, not a fresh solve.

## Steps

### 1. Confirm this hasn't already run

Check for `nx.json` at the repo root, or a prior `feat(config): workspace
+ shared config` commit (`git log --grep="^feat(config): workspace"`).
Either means core already landed — stop, don't re-copy. If something
about the landed core seems wrong, that's a Correction Protocol case
(`hedgehog-orchestrating`), not a re-copy: patch the specific file at its source.

### 2. Land this package's `workspace/`

`hedgehog init --pwa-app` copies this package's `workspace/` to the repo
root at install time, the same way it copies the engine's `src/agents`
to this host's own agents directory — check whether the core files are
already present (same check as step 1) before copying again. On a
project that ran plain `init` (no core flag) and only reaches `pwa-app`
because `planner` picked it at Phase 0, this hasn't happened yet: copy
`workspace/`'s contents to the repo root now. Also merge this core's
`CLAUDE.md` section into root `CLAUDE.md` (this package's
`CLAUDE.core.md` fills the shell's `{{CORE_SECTION}}` placeholder left
unfilled by a deferred install) — skip this if the section is already
filled. Either way, by the end of this step every file listed in "What
lands unconditionally" above should be on disk.

### 3. Install

```bash
pnpm install
cp .env.example .env.local
```

No Docker, no local database server, no infra to bring up — Dexie is
IndexedDB in the browser, and the app has no server tier. `.env.local`
matters only once one of step 5's or step 6's branches below writes a real value into
it; for a project taking neither branch, the copied `.env.example`'s
variables all stay commented out and the app runs with none of them
set.

`pnpm install` resolves against the committed `pnpm-lock.yaml` — this
should be fast and produce no lockfile changes. A lockfile diff here
means the shipped `pnpm-lock.yaml` doesn't match `package.json` — that's
a packaging bug in this package's `workspace/`, not something to patch
locally (see **If verification fails**, below).

### 3b. Brand the assets

The copied assets are neutral placeholders. Regenerate them with the
project's name and brand color from planning intake:

```bash
pnpm brand-assets --name "<project name>" --color "<brand hex>" --background "<contrast hex>"
```

Omit a flag the intake did not decide; its default stays. The share
image is a placeholder carrying the project name on the brand color,
present from the first build onward. Set `NEXT_PUBLIC_SITE_URL` in
`.env.local` once the deploy origin is known.

### 4. Read `.hedgehog/addons.yaml`

`planner` writes this file during intake, alongside module scoping.
Read the two booleans this core cares about:

```yaml
sync: true|false
remote_entities: true|false
```

Both `false` (the common case — most projects need neither) means skip
straight to step 7. Either or both `true` means run the matching branch
below, in either order, before step 7 — the two are genuinely
independent and neither depends on the other having run.

### 5. Sync branch (only if `sync: true`)

Read [Bootstrap step 5: sync branch](references/step-5-sync.md) when `.hedgehog/addons.yaml` sets `sync: true`.

### 6. Remote entities branch (only if `remote_entities: true`)

Read [Bootstrap step 6: remote entities branch](references/step-6-remote-entities.md) when `.hedgehog/addons.yaml` sets `remote_entities: true`.

### 7. Verify

```bash
pnpm typecheck
pnpm lint
pnpm vitest run
pnpm build
```

All four must be clean — the same chain `join`'s verify runs on every
module later, run once here against the bare workspace (plus whichever
of steps 5/6 ran) before any domain module work starts. This is the one
live check that replaces trusting the copy: core isn't proven correct by
assumption, it's proven correct by actually running the same gate every
layer in this discipline runs.

The commit gate is already active by this point: `lefthook.yml` came
with the copy, and lefthook's own postinstall ran `lefthook install -f`
during step 3's `pnpm install`. Run `pnpm dlx lefthook install` only if
`.git/hooks/pre-commit` is somehow absent.

Confirm the gate is real rather than assuming it, with:

```bash
hedgehog status
```

Its `COMMIT GATE` line reads `active` only when the hooks exist, were
generated with `lefthook.yml`'s `assert_lefthook_installed: true`, and
the lefthook binary actually resolves. Anything else is a gate that
isn't enforcing, and the line names the repair.

### 8. Commit

```
feat(config): workspace + shared config
```

One commit for core plus whichever of steps 5/6 ran — landed as a
verified copy plus verified add-on wiring. That commit existing is the
record that core landed — `bootstrap` checks for it via the commit log,
not a checklist line.

## If verification fails

A clean copy of `workspace/` that fails typecheck/lint/test/build, or
needs a lockfile change, means the shipped template itself is broken —
not a per-project problem to hand-patch around. Stop and report exactly
what failed (which command, which error). Fixing this means updating
`workspace/` at its source and shipping a new package version — never
patch a consuming project's copy to route around a broken template and
call core done.

A failure inside steps 5 or 6 (the add-on branches) is different: those
run live, against real external services (`dexie-cloud create`, a
Supabase project), so a failure there can be a genuine external issue
(network, quota, an expired CLI session) rather than a packaging bug.
Diagnose before assuming the workspace itself is broken.

## Hosting (do not default to Railway)

This is a static app plus, optionally, a stateful sync backend —
conflating the two hosting questions is how a zero-backend core ends up
recommending a server by default. Tell the user, once core has landed:

- **The app** is a Next.js static export — files, not a server. Point at
  **Vercel** by default (zero-config for a static Next export),
  Cloudflare Pages or Netlify equally valid. Free at this scale for the
  overwhelming majority of projects this core targets. Never suggest
  Railway for the app itself — there is no server process to run it on.
- **Sync**, only if step 5 ran, has its own hosted tier: Dexie Cloud's
  hosted offering (free for 3 production users and 100 MB, ~€3/month per
  25 seats beyond that) is the default, the same way `dexie-cloud
  create` above defaults to it rather than standing up infrastructure.
  **Railway** enters only as the self-host escalation path, named but
  not set up here: Dexie Cloud is Node + Postgres, which is exactly
  Railway's shape, so a project that outgrows the hosted tier has a
  documented one-step path — not a redesign, and not something this
  skill sets up preemptively.

## Constraints

- Run once per project, always as the `bootstrap` agent's first move —
  never invoked on its own by a user.
- Read `.hedgehog/addons.yaml` exactly once, at step 4, before deciding
  whether to run steps 5/6 — don't re-check it mid-branch or assume a
  value not actually written there.
- Don't hand-edit any file this step lands to work around a verification
  failure. Fix `workspace/` at the source instead (see **If
  verification fails**).
- Don't add domain schema, repositories, hooks, or any
  `src/features/*` content — that's the build loop (`hedgehog-loop`),
  after every Bootstrap step (core, and whichever of sync/remote
  entities are on) is checked.
- Don't provision Supabase or Dexie Cloud infrastructure for a project
  that didn't ask for it — both branches are strictly conditional on
  `.hedgehog/addons.yaml`, never run "just in case."
- Never suggest Railway as this core's default host for the app itself —
  see **Hosting**, above. Railway is named only inside the sync
  self-host escalation note, never as the first answer to "where do I
  deploy this."
