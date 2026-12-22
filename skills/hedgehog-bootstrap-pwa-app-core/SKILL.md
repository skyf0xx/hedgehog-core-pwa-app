---
name: hedgehog-bootstrap-pwa-app-core
description: Use once, at the start of a new Hedgehog project on the pwa-app core, before any domain module work, to land the pwa-app core workspace (Next.js static export, Dexie, the enforcement config) and verify it's green — then wire sync and/or remote entities if planning intake turned either on. Runs as the first move of the `bootstrap` agent, which `planner` invokes automatically after Confirm & Lock.
---

# Hedgehog Bootstrap — pwa-app Core

Lands the always-on core of a pwa-app project by copying this package's
pre-built, pre-verified `workspace/` (Next.js static-export shell,
`src/db/`, ShadCN/Tailwind base, PWA manifest and service worker, and every
enforcement file). The output is deterministic, so it is committed once
upstream rather than re-derived per project.

Two independent add-ons, sync and remote entities, are decided by `planner`
during intake and recorded as booleans in `.hedgehog/addons.yaml`; this
skill runs the matching branch below.

## What lands unconditionally

Everything under this package's `workspace/`, copied to the repo root
regardless of add-ons. The tree shows the files; these are the facts it
doesn't:

- Root `core.yaml` is the layer sequence `hedgehog plan`/`verify`/`next`
  read, a different file from `.hedgehog/core.yaml` (authored cores only).
  `.env.example` has the sync and remote-entity variables commented out;
  the matching branch uncomments its block. `CLAUDE.core.md` has the stack
  table.
- `src/db/`: `database.ts` is the Dexie instance with sync wiring
  commented out until the sync branch; `schema.ts` is the version-chain
  barrel (`applySchema` with one empty `version(1)`) the first module's
  `schema` layer appends to; `tables/` is empty until a generator lands
  one; `export.ts` is versioned export / validated import / clear with its
  spec, unused by any route until a module's screen uses it.
- `src/components/` is the hand-built ShadCN base (`cn()`, `ui/` button,
  card, input, textarea); the theme is in `src/styles/globals.css`.
- `tools/generators/` (`feature`, `entity`, `integration`) ship pre-built.
- Brand assets in `public/` (favicon set, `og-image.png` 1200x630, manifest
  `icons/`) come from `tools/brand-assets.mjs`; `src/app/layout.tsx`
  links them and carries the `og:*` and `twitter:*` tags.
- The lint guardrail set in root CLAUDE.md's Guardrails.

`node_modules` is not part of the copy; `pnpm install` regenerates it from
the committed `pnpm-lock.yaml`.

## Steps

### 1. Confirm this hasn't already run

Check for `nx.json` at the repo root, or a prior `feat(config): workspace
+ shared config` commit (`git log --grep="^feat(config): workspace"`).
Either means core already landed: stop. A landed core that seems wrong is
a Correction Protocol case (`hedgehog-orchestrating`), patched at the
specific file.

### 2. Land this package's `workspace/`

`hedgehog init --pwa-app` copies `workspace/` to the repo root at install
time. On a project that ran plain `init` and reached `pwa-app` through
`planner`'s Phase 0 pick, copy `workspace/`'s contents to the repo root
now, and fill root `CLAUDE.md`'s `{{CORE_SECTION}}` from this package's
`CLAUDE.core.md`. Skip whichever is already done.

### 3. Install

```bash
pnpm install
cp .env.example .env.local
```

There is no Docker or database server: Dexie is IndexedDB in the browser.
`.env.local` matters only once step 5 or 6 writes a value into it. Without
those branches the `.env.example` variables stay commented out.

`pnpm install` produces no lockfile changes. A diff means the shipped
`pnpm-lock.yaml` doesn't match `package.json`, a packaging bug (see **If
verification fails**).

### 3b. Brand the assets

The copied assets are neutral placeholders. Regenerate them with the
project's name and brand color from planning intake:

```bash
pnpm brand-assets --name "<project name>" --color "<brand hex>" --background "<contrast hex>"
```

Omit a flag the intake did not decide. Set `NEXT_PUBLIC_SITE_URL` in
`.env.local` once the deploy origin is known.

### 4. Read `.hedgehog/addons.yaml`

Read the two booleans `planner` wrote:

```yaml
sync: true|false
remote_entities: true|false
```

Both `false` (the common case) skips to step 7. Otherwise run each
matching branch, in either order, before step 7; they are independent.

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

All four must be clean: the chain `join`'s verify runs on every module
later, run once here against the bare workspace (plus whichever of steps
5/6 ran).

`lefthook.yml` came with the copy and lefthook's postinstall ran
`lefthook install -f` during step 3. `hedgehog status`'s `COMMIT GATE` line
reads `active` only when the hooks exist, were generated with
`assert_lefthook_installed: true`, and the binary resolves; otherwise it
names the repair (`src/db/gate.mjs`).

### 8. Commit

```
feat(config): workspace + shared config
```

One commit for core plus whichever of steps 5/6 ran. That commit is the
record that core landed; `bootstrap` checks the commit log for it.

## If verification fails

A clean copy of `workspace/` that fails typecheck/lint/test/build, or
needs a lockfile change, means the shipped template is broken. Stop and
report which command failed and its error; the fix is `workspace/` at its
source in a new package version.

A failure inside step 5 or 6 can be external (network, quota, an expired
CLI session), since those run live against `dexie-cloud create` or a
Supabase project. Diagnose before blaming the workspace.

## Hosting

The app is a static export and sync is an optional stateful backend, so
hosting is two questions. Tell the user, once core has landed:

- **The app** is files, not a server. Default to **Vercel** (zero-config
  for a static Next export); Cloudflare Pages or Netlify are equally valid
  and free at this scale. Railway has no server process to host here.
- **Sync**, only if step 5 ran, defaults to Dexie Cloud's hosted offering
  (free for 3 production users and 100 MB, about EUR 3/month per 25 seats
  beyond that). **Railway** is the self-host escalation path, named and not
  set up here: Dexie Cloud is Node + Postgres, so a project that outgrows
  the hosted tier has a one-step path rather than a redesign.

## Constraints

- Run once per project, as the `bootstrap` agent's first move.
- Read `.hedgehog/addons.yaml` once, at step 4; run steps 5 and 6 only for
  a boolean it sets, and provision no Supabase or Dexie Cloud
  infrastructure otherwise.
- Domain schema, repositories, hooks, and `src/features/*` content belong
  to the build loop (`hedgehog-loop`), after every Bootstrap step.
