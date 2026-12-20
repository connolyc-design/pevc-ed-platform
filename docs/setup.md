# Setup

## Current setup (Dec 20, 2026)

| Piece | Where |
| --- | --- |
| Supabase dev | project `pevc-ed-dev`, ref `xllwxqwoesjczkehzpoz` (us-east-1) |
| Supabase prod | project `pevc-ed-prod`, ref `ckaytyrvcomafnioohhm` (us-east-2) |
| Google OAuth | Google Cloud project `pevc-ed-platform` in the umich.edu organization; consent screen is **Internal**, so only umich.edu accounts can sign in at all; one web client used by both Supabase projects |
| Vercel | project `pevc-ed-platform`; production = https://pevc-ed-platform.vercel.app (prod Supabase); previews use dev Supabase |
| Owners | all on Connoly's personal accounts as of Dec 20, 2026; moving to the PEVC Ed umich.edu account, see `docs/handover.md` |
| Migrations applied | `20261220000001_people` on dev and prod (run in the SQL editor and recorded in `supabase_migrations.schema_migrations`, so `supabase db push` sees it as applied). `20261220000002_program` (curriculum, homework, storage buckets) is in PR 2 |


How the accounts fit together, and the one-time steps to get the site live.
Do every Supabase step twice: once for `pevc-ed-dev` and once for `pevc-ed-prod`.

## 1. Supabase

1. Create the project (US East). Keep the database password in a password manager.
2. **Project Settings > API:** note the Project URL and the publishable (anon) key.
   These two go in Vercel and `.env.local`. The secret / service role key never
   leaves Supabase.
3. **Apply the migrations** from this repo:
   ```sh
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
4. **Add the first admin** (one time only; after this, admins use the Roster page).
   In the SQL Editor:
   ```sql
   insert into public.cohorts (name, year) values ('Class of 2030', 2030);
   insert into public.roster (email, role) values ('<your-uniqname>@umich.edu', 'admin');
   ```

## 2. Google sign-in

1. In Google Cloud Console, create a project and set up the OAuth consent screen
   (External, app name "PEVC Education", publish it so it isn't limited to test users).
2. Create an OAuth client ID, type **Web application**:
   - Authorized JavaScript origins: the site address (e.g. `https://pevc-ed-platform.vercel.app`)
     and `http://localhost:3000`.
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`
     (one per Supabase project).
3. In Supabase, **Authentication > Sign In / Providers > Google:** turn it on and
   paste the client ID and secret.
4. **Authentication > URL Configuration:** Site URL = the site address; add
   `https://<site>/auth/callback` and `http://localhost:3000/auth/callback` to the
   redirect URLs. Vercel preview links need `https://*-<vercel-team>.vercel.app/auth/callback`
   on the dev project.

The `hd=umich.edu` hint only filters Google's account picker. The real gate is the
roster: `claim_profile()` refuses anyone not on it, and every table's row-level
security goes through `app_role()`, which is null for anyone removed from the roster.

## 3. Vercel

1. Import the GitHub repo. Framework: Next.js (detected).
2. Environment variables:
   - Production: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from **prod**.
   - Preview and Development: the same two from **dev**.
3. Every push to `main` deploys; every pull request gets a preview link.

## Local development

```sh
npm install
npx supabase start          # needs Docker; loads migrations and supabase/seed.sql
cp .env.example .env.local  # fill in the publishable key that `supabase start` prints
npm run dev
npm test && npm run test:db
```

Google sign-in does not work against the local database unless you add a Google
client to `supabase/config.jsonc`; the seed data uses fake `@umich.edu` people.
