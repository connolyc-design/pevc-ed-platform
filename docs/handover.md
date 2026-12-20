# Moving PEVC Ed to new owner accounts

Use this when the platform moves from one person's accounts to another's: from
Connoly's personal accounts to the PEVC Ed umich.edu account now, and from one
VP Ed to the next every year after that.

Nothing in the code is tied to a person. The app reads only two settings
(`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), and admin
rights come from the `roster` table, not from who owns the accounts. So a handover
is only about who owns five services.

## What exists and who owns it

Fill in the last column as each step is done.

| Service | What it is | Owner before | Owner after |
| --- | --- | --- | --- |
| GitHub | repo `pevc-ed-platform` (private) | personal account `connolyc-design` | |
| Vercel | project `pevc-ed-platform`, live at https://pevc-ed-platform.vercel.app | personal Hobby account | |
| Supabase | org holding `pevc-ed-dev` (ref `xllwxqwoesjczkehzpoz`) and `pevc-ed-prod` (ref `ckaytyrvcomafnioohhm`) | personal account | |
| Google Cloud | project `pevc-ed-platform` (OAuth client for sign-in), in the umich.edu org | connolyc@umich.edu | |
| Claude | the "PEVC-Ed" Claude project: chat history, project files, project memory | personal Claude account | |

## Order

Do the steps in this order. Each one keeps the live site running; members never
notice. Budget about an hour in total.

1. GitHub (the others point at the repo, so it moves first)
2. Vercel
3. Supabase
4. Google Cloud
5. Claude
6. Check the live site, then remove the old accounts

---

## 1. GitHub: move the repo to an organization

A free GitHub organization is better than a second personal account: next year's
VP Ed is added as an owner and nothing has to move again.

1. Sign in to GitHub with the new account and create a free organization
   (github.com > your picture > **Your organizations** > **New organization** >
   Free), for example `michigan-pevc-ed`.
2. In the organization, **People** > **Invite member**: invite `connolyc-design` as
   **Owner**, and accept the invite from that account. (A repo can only be moved
   into an org where the mover can create repos.)
3. Signed in as `connolyc-design`, open the repo > **Settings** > **General** >
   **Danger Zone** > **Transfer ownership**, and pick the new organization.
4. Old links (`github.com/connolyc-design/pevc-ed-platform`) redirect
   automatically, and open pull requests, issues and history all move with it.
5. On your computer, if you have a clone:
   `git remote set-url origin https://github.com/<org>/pevc-ed-platform.git`

## 2. Vercel: move the project

Vercel moves a project between two accounts with no downtime, and keeps the
`pevc-ed-platform.vercel.app` address, deployments and environment variables.

1. Sign up for Vercel with the new account (Hobby, free), signing in with GitHub
   as the new GitHub account.
2. Signed in to the **old** Vercel account: **Account Settings** > **Tokens** >
   create a token (expires in 1 day is fine).
3. Create a transfer request (run in a terminal, with the token pasted in):
   ```sh
   curl -X POST 'https://api.vercel.com/projects/pevc-ed-platform/transfer-request?slug=connoly-chavez' \
     -H 'Authorization: Bearer <old account token>' \
     -H 'Content-Type: application/json' -d '{}'
   ```
   It answers `{"code":"..."}`. The code lasts 24 hours.
4. Signed in to the **new** Vercel account, open
   `https://vercel.com/claim-deployment?code=<code>` and pick its Hobby team.
5. In the moved project: **Settings** > **Git** > disconnect, then connect the repo
   at its new home (`<org>/pevc-ed-platform`). Vercel asks to install its GitHub
   app on the organization; allow it for this repo.
6. **Settings** > **Environment Variables**: check that Production has the two
   prod values and Preview / Development have the two dev values (see
   `docs/setup.md`).
7. Delete the token from the old account.

If the transfer request is refused, the fallback is a fresh import: import the
repo in the new Vercel account, add the two environment variables per
environment, delete the old project, then rename the new one to
`pevc-ed-platform` so it gets the same address. The site is down for a few
minutes between deleting and renaming.

## 3. Supabase: hand over the organization

No project transfer is needed. Add the new account to the existing Supabase
organization as an owner; the database, keys, URLs, sign-in settings and files
stay exactly as they are.

1. Signed in to Supabase with the old account: **Organization settings** >
   **Team** > **Invite**: the new account's email, role **Owner**.
2. Accept the invite from the new account (Supabase emails it).
3. Optional: **Organization settings** > **General**: rename the organization to
   "PEVC Ed".
4. If either project is connected to GitHub (**Project settings** >
   **Integrations**), reconnect it to the repo's new home. As built, neither is.
5. Leave the old account in the organization until step 6 is checked.

Notes: the Free plan allows each owner two active free projects, and dev plus
prod are exactly two. The database password does not change; keep it in the new
account's password manager. The Google client ID and secret are stored inside
Supabase (**Authentication** > **Sign In / Providers** > **Google**), so they come
along.

## 4. Google Cloud: add the new owner

The Google Cloud project is already inside the umich.edu organization.

- If the new account **is** connolyc@umich.edu, there is nothing to move.
- Otherwise, at console.cloud.google.com, project `pevc-ed-platform` > **IAM &
  Admin** > **IAM** > **Grant access**: the new account, role **Owner**. Then
  remove the old account.

Either way, add a second admin (Shruthi) as Owner, so the OAuth client is never
stuck with one person. The OAuth client ID, secret and redirect URIs do not
change.

## 5. Claude: start the project in the new account

A Claude project can't be moved between accounts, but everything it holds is in
the handoff bundle (`pevc-ed-handoff.zip`, made Dec 20, 2026).

1. Download `pevc-ed-handoff.zip` from the old Claude project's files, and unzip it.
2. In the new Claude account, connect GitHub (as the new GitHub account) at
   https://claude.ai/connect-github and install the Claude GitHub app on the
   organization.
3. Create a Claude Code project and add the repo `<org>/pevc-ed-platform`.
4. Upload the bundle's `content/raw/` files to the project's files, keeping the
   `content/raw/` folder (the build reads them from there, and they must never
   go in the repo).
5. Send the new project's first message as written in the bundle's
   `START-HERE.md`, so the new Claude saves the project notes to its memory.

## 6. Check, then clean up

1. Open https://pevc-ed-platform.vercel.app and sign in as an admin. Open a
   module, a homework page and the Roster page.
2. Push a small change (or open a pull request) and check that Vercel builds a
   preview from the new repo location.
3. Only then remove the old accounts: leave the Supabase organization, delete
   the old Vercel account's leftover project if there is one, remove
   `connolyc-design` from the GitHub organization (or keep it as a member), and
   archive the old Claude project.
4. Update the "Current setup" table in `docs/setup.md` with the new owners.

## Every year after: handing over to the next VP Ed

1. GitHub organization: add them as Owner.
2. Vercel: transfer the project with steps 2.2 to 2.5 above.
3. Supabase organization: invite them as Owner.
4. Google Cloud: grant them Owner.
5. Roster page on the site: add them as admin, and set the outgoing admin to
   member or remove them.
6. Give them this file and `CLAUDE.md`.
