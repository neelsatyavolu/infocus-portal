# Moving the Portal database from PlanetScale to Supabase (free plan)

**Status: done on December 17, 2026.** Writes froze on PlanetScale at 06:39:48 UTC and Hyperdrive switched to Supabase at 06:42:40 UTC (under 3 minutes). The final copy was checked row by row: 136 tables, 34,634 rows, every row identical. PlanetScale (HA PS-10, $30/month) is read-only as the fallback until it is deleted (section 6). The target is a new Supabase project on the free plan (Postgres 17, AWS us-west-2), used as plain Postgres, the same way the Portal used Supabase before November 12 (`DATABASE-MOVE-PLANETSCALE.md`). No app code changes: Prisma keeps the `pg` adapter, and Workers keep connecting through Hyperdrive.

Why: the free plan costs $0 and fits easily (49 MB of a 500 MB cap; about 5.4M rows read and 7.7k written a day). It has no automatic backups and no replica; the hourly Hub backup to R2 (`src/server/hub-backup.ts`, 7 days kept) is the backup. Cloudflare D1 was ruled out: Prisma's D1 adapter runs every transaction, including nested writes, as separate queries, so grades and approvals could be half-saved.

## 1. One-time setup on the Supabase project (done in the rehearsal)

Run as `postgres` through the session pooler. Order matters: lock the API roles out before any data goes in.

1. **Keep the Data API from serving Portal data.** Supabase serves `public` over REST to the `anon` and `authenticated` roles, and the publishable key is public. The Portal never uses the Data API.
   ```sql
   alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
   alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
   alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
   revoke usage on schema public from public;
   revoke usage on schema public from anon, authenticated;
   ```
   Check: `has_schema_privilege('anon','public','USAGE')` is false. Tables Prisma creates later (`db push`) get no API grants.
2. **Turn on Row Level Security** for every table in `public` after each restore (a second lock; no policies, and Prisma connects as the tables' owner, which RLS does not restrict):
   ```sql
   do $$ declare r record; begin
     for r in select c.oid::regclass as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'public' and c.relkind = 'r'
     loop execute format('alter table %s enable row level security', r.t); end loop;
   end $$;
   ```
3. **Exact floats.** Supabase's server config sets `extra_float_digits = 0`, which rounds every `double precision` the app reads to 15 digits (a read-then-save drifts). Put back the Postgres default for the app's role:
   ```sql
   alter role postgres set extra_float_digits = 1;
   ```
   Pooled connections opened before this keep 0 until they close; Hyperdrive opens new ones at the cutover. Check from a new connection: `show extra_float_digits` is 1.

Comparing the two databases: sort row lists the same way locally (`LC_ALL=C sort`), not with `ORDER BY` in each database. PlanetScale sorted text with libc and Supabase sorts with ICU, so the same rows come back in a different order.

## 2. Rehearsal results (Dec 16)

- `pg_dump --schema=public` of PlanetScale: 10.9 MB, 9 s. Restore into Supabase with the filtered list from the November doc: 19 s, no errors.
- All 136 tables, 34,634 rows: counts identical; a full-content checksum of every row identical apart from rows written live during the test.
- The app's Prisma client against Supabase: `findMany` with an `include` on all 136 models works, an interactive transaction works, one query round trip is about 30 ms from the Mac.
- The hourly Hub backup restores into Supabase once its two bugs are fixed (same branch): empty strings came back as NULL, and `text[]` columns were written as JSON. A backup taken with the fix restores with every table identical.
- Supabase allows `SET session_replication_role = replica`, which the backup's restore needs.

Restoring a Hub backup: create the tables first (`pg_restore` of a schema-only list, or `prisma db push` from the matching git revision), then `gunzip -c <backup>.sql.gz | psql "$SUPABASE_SESSION_URL" -v ON_ERROR_STOP=1`, then step 1.2.

## 3. The move (quiet night or weekend)

1. **Freeze writes on PlanetScale.** As the app's database role (it may set its own defaults):
   ```sql
   alter role current_user set default_transaction_read_only = on;
   select pg_terminate_backend(pid) from pg_stat_activity
   where usename = current_user and pid <> pg_backend_pid();
   ```
   Pages still load; saves fail until step 5. The every-minute cron and Inngest error meanwhile, as expected.
2. **Empty Supabase's `public` tables and enums** (left from the rehearsal), then **dump and restore**:
   ```sh
   pg_dump "$PLANETSCALE_DIRECT_URL" --schema=public --no-owner --no-privileges --format=custom --file="$DUMP"
   pg_restore -l "$DUMP" | grep -vE ' SCHEMA - public | COMMENT - SCHEMA public ' > restore.list
   pg_restore --dbname="$SUPABASE_SESSION_URL" --no-owner --no-privileges --exit-on-error --jobs=4 -L restore.list "$DUMP"
   ```
   Then step 1.2 (RLS).
3. **Check the copy**: per-table row counts on both sides are identical (the count loop in the November doc). Don't continue on a mismatch.
4. **Point Hyperdrive at Supabase** (owner), with the **session pooler** URL (IPv4; the direct host is IPv6-only). Keep the connection cap at 10: the free plan's pooler allows about 15 clients, and local scripts need a few.
   ```sh
   ! npx wrangler hyperdrive update <hyperdrive-id> \
       --connection-string "$(op --account <account> read 'op://<vault>/<supabase item>/session url')" \
       --origin-connection-limit 10
   ```
5. **Update the Worker secrets** `DATABASE_URL` and `DIRECT_URL` to the same URL (`op read ... | npx wrangler secret put NAME`).
6. **Update local `.env` and `.env.local`** to Supabase.

## 4. Verify

- `GET https://infocusportal.com/api/service/runtime-check` with `Authorization: Bearer $CRON_SECRET` returns ok.
- `npx wrangler tail infocus-portal` for a few minutes: the every-minute tick runs without database errors.
- One harmless write as a producer lands in Supabase.
- On Supabase, connections from Hyperdrive show `extra_float_digits` 1 (`select current_setting('extra_float_digits')` through the pooler).
- The next hourly Hub backup to R2 succeeds.

## 5. Rollback

Within the first hours, before important writes: on PlanetScale `alter role current_user reset default_transaction_read_only;`, then `wrangler hyperdrive update` back to the PlanetScale URL with `--origin-connection-limit 20`, and put the PlanetScale `DATABASE_URL`/`DIRECT_URL` back. After real writes land in Supabase, rolling back loses them; dump Supabase back into PlanetScale the same way instead.

## 6. After two weeks

- Take a final `pg_dump` of PlanetScale into R2, then delete the PlanetScale database (Cloudflare billing stops).
- Delete the local dump files.

## Code and docs to update in the cutover change

- `CLAUDE.md` / `AGENTS.md` (Deploying → Database) and the memory notes: production is Supabase free, Hyperdrive cap 10, session pooler.
- `src/lib/prisma-workers.ts` comments about the connection cap.
- `app/privacy/page.tsx`: hosting and database providers.
