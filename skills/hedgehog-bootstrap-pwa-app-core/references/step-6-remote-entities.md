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

Which entities are `--remote` is decided per entity at build time by
whoever runs the `entity` generator. This branch wires the client only: no
domain schema, no migration, no `supabase/migrations/` directory (the
first `--remote` module's `schema` layer lands that).

If Supabase auth needs to share identity with Dexie Cloud (both branches
on), record the choice in `.hedgehog/addons.yaml` beside the two booleans
rather than deciding it here.
