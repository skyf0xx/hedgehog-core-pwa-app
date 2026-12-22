---
name: hedgehog-loop
description: Use for every unit of work once a Hedgehog project on the pwa-app core is bootstrapped — building one layer (schema, repository, hook, screen, join) per module, gated by `hedgehog verify` and committed one layer at a time. Triggers on "next step", "build this module", "what's next", or the start of any work session on a bootstrapped project. Supplies the pwa-app specifics `hedgehog-orchestrating`'s build loop runs with.
---

# Hedgehog Loop — pwa-app

`hedgehog-orchestrating` owns the build loop (cycle, debt and decisions,
intent check, test-depth rule, Friction log, Correction Protocol, Stop
Condition, graph exits). This skill supplies what is specific to the
pwa-app core. `hedgehog core show` prints the compiled layers (scope,
verify, commit); the root `core.yaml` is their source. Every layer's packet
is dispatched to `pwa-eng`, and a failing `join` is fixed in the module
layer that caused it through the Correction Protocol.

## The Domain Module Pattern

Root CLAUDE.md's Core rules own "one entity = one domain module" and
"FK-by-ID only"; this section is their mechanics. The Zod schema is the
source of truth for module boundaries. If a `todos` record references a
`projects` record, `todos`' schema holds a plain id field and its
repository and hook depend only on their own module. To get the related
row, resolve it at the hook layer (a second query against the other
module's own repository, composed in the consuming hook or screen) or join
against the other module's *table* inside the repository (a Dexie
`where`/`.and()` query, or a Supabase join for a `--remote` module), never
by importing another module's repository file.

`core.yaml` declares `pattern: vertical-slice`: every layer above `join`
carries `{module}` in its scope, so the chain runs once per module,
independently. Every layer except `join` scaffolds from a generator in
`tools/generators/`; see [scaffolding a layer](references/scaffolding.md)
for the command per layer and the flag contract.

## Domain Module — Steps

One pass per module, schema through screen, then the workspace-wide `join`
gate; `hedgehog core show` lists each layer's scope and commit. Every
module's `screen` scope lists the shared home page `src/app/page.tsx`, and
every `schema` scope lists `src/db/schema.ts`, so the scheduler serializes
any two modules' tasks of those layers.

### The `src/db/schema.ts` barrel and migration ordering

`src/db/schema.ts` is a hand-editable source file. Each module's `schema`
layer appends one import and one `.version(n).stores({...})` line to it,
folding every table file's exports into the one ordered version chain Dexie
requires. The generator writes each `src/db/tables/{module}.table.ts`
version once as `max(existing) + 1`; a hand-picked number is a defect.
`join`'s verify catches a version collision or a malformed chain.

### `--remote` modules

A module generated with `entity --remote` has the same five layers. Its
`schema` layer writes the Zod schema and a
`supabase/migrations/00000000000000_{module}.sql` stub (rename the
timestamp prefix to the generation time) instead of a Dexie table file.
Author the columns and RLS policies there; verify runs the schema spec
only, so policy coverage is checked at review (below). `repository`,
`hook`, and `screen` are unchanged: the repository interface (`list`,
`get`, `create`, `update`, `delete`) is identical either way.

## Intra-step conventions

ESLint guardrails own the structural rules (what imports what). These are
the conventions inside a step that they can't see, so module N is built the
way module 1 was. The mutation, transaction, and database-access rules are
root CLAUDE.md's Core rules and guardrails.

- **Errors are typed and discriminated**: validation, persistence,
  network, provider, and unexpected (`src/db/errors.ts`). A repository
  method surfaces one of these, never a raw Dexie or Supabase exception,
  and user-facing messages carry no internal detail.
- **Timestamps are UTC ISO 8601 strings at the domain boundary.** Locale
  formatting happens in the screen layer only.
- **All data crossing a trust boundary is Zod-validated**: imports,
  external API responses, and, once sync is on, synced records (another
  member's device is an untrusted writer). Client-side validation is a UX
  affordance; with sync on, Dexie Cloud's server-side realm rules are the
  boundary.
- **Offline handling is added only where a feature is genuinely local.**
  A feature that requires the network fails honestly rather than
  pretending to work offline.

## Phase Transition Checks

This core has no backend/frontend phase split to gate. Once per module,
after its `join` task lands, `reviewer` checks:

- **Module granularity**: is this actually one entity = one module, or
  has scope crept — two entities sharing a repository, or a join table
  absorbed into one side's module instead of standing alone?
- **Mutation discipline**: repository methods write only the fields they
  change; multi-table writes run inside `db.transaction("rw", …)`.
- **Sync readiness**: the table registration carries a plain
  client-generated string `id` plus `realmId` and `owner`, whether or not
  sync is on. A table still on plain `id` is not a defect: `id` -> `@id`
  happens when sync turns on.
- **`--remote` shape, if applicable**: do the migration's RLS policies
  cover every column the repository writes, and does every write the
  client must not make directly go through an Edge Function?
- **Tests cover the authored delta**: do the generated specs still
  describe the module after its fields and rules were added, or were
  they left at the skeleton?
- **Intra-step conventions** (above). Drift is a Warning unless it breaks
  a later layer.
- **Security/correctness**: unvalidated input reaching a Dexie or Supabase
  call outside the schema boundary, a secret or non-`NEXT_PUBLIC_` var
  reachable from client code, obvious logic errors, scoped to what is new
  since the module's last `join` commit.

Import boundaries (database access, deep imports, provider SDKs) are
lint-enforced in `join`'s verify and CI, so the review spends no time on
them. The review point is the module's `chore({module}): join` commit;
`git diff` from there, then read every layer of the module, since boundary
violations are invisible from a diff. `hedgehog why <path>` names the task
that wrote a file.
