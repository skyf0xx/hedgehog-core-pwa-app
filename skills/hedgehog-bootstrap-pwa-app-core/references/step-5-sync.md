# Bootstrap step 5: sync branch

Open this file when `.hedgehog/addons.yaml` sets `sync: true`.

### 5. Sync branch (only if `sync: true`)

The workspace already lands sync-ready regardless of this branch —
plain, client-generated string `id` keys, `realmId`/`owner` on every
syncable table, field-level mutations — so turning sync on here is
wiring, not a data-shape change. The one shape change this branch makes
is the primary key marker itself, `id` -> `@id`, on each existing table
file:

```bash
pnpm add -w dexie-cloud-addon
npx dexie-cloud create
```

`dexie-cloud create` provisions a Dexie Cloud database and prints its
URL. Write that URL into `.env.local` as
`NEXT_PUBLIC_DEXIE_CLOUD_URL`, uncommenting the matching line in
`.env.example` too so the committed template documents it for the next
clone. In every existing `src/db/tables/*.table.ts` file, change the
schema string's leading `id` to `@id` — the one-line swap
`tools/generators/db-tables.ts`'s own doc comment describes, safe now
because the addon installed above intercepts `.stores()` and rewrites
`@id` before core Dexie ever sees it. No data migration: the id values
already have the right shape. Wire `src/db/database.ts` (already
scaffolded with this block commented out):

```ts
db.use(dexieCloud);
db.cloud.configure({
  databaseUrl: process.env.NEXT_PUBLIC_DEXIE_CLOUD_URL,
  requireAuth: true,
});
```

Write an auth adapter in `src/db/` exposing `currentUser`, `signIn`, and
`signOut` over `db.cloud.currentUser` — never leave feature code
reaching for `db.cloud` directly, the same isolation the guardrails
require for every provider SDK.

Nothing above the repository layer changes. Don't touch any file under
`src/features/` for this branch — if a module already exists at the
point sync turns on, its hook and screen code stays exactly as it is;
that's the property this branch exists to prove.
