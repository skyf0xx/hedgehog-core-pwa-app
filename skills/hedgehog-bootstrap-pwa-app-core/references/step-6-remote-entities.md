# Bootstrap step 6: remote entities branch

Open this file when `.hedgehog/addons.yaml` sets `remote_entities: true`.

### 6. Remote entities branch (only if `remote_entities: true`)

```bash
pnpm add -w @supabase/supabase-js
```

Provision a Supabase project (via the Supabase CLI or dashboard, per
whatever this project's Supabase setup path is) and write its URL and
anon key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, uncommenting the matching block in
`.env.example`. Write `src/db/supabase.ts` — a single Supabase client
instance, initialized once, for the repository files of `--remote`
modules. The repository `entity --remote` generates builds its own
client from the same two variables; point it at `src/db/supabase.ts` in
that module's `repository` layer. Only those repository files and
`src/db/supabase.ts` import `@supabase/supabase-js`.

Which entities are actually `--remote` is a per-entity decision made
later, at build time, by whoever runs the `entity` generator for that
module — not a bootstrap decision. This branch only wires the
client those entities' repositories and Edge Functions will need to
exist; it creates no domain schema, no migration, and no
`supabase/migrations/` directory of its own. That first migration file
lands with the first `--remote` module's `schema` layer, in the normal
build loop, not here.

If a project's Supabase auth needs to share identity with Dexie Cloud
(both branches on), record that choice in `.hedgehog/addons.yaml`
alongside the two booleans rather than deciding it silently here — it's
a real per-project decision, and this skill
only wires the client, not the identity model on top of it.
