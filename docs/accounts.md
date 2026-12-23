# Accounts, profile and workout history (plans 2 + 4)

RowApp works without an account: settings, history and fitness tests stay in the browser (`ruderspiel.*` in
localStorage). With an account (Neon Auth) they are also stored in Neon Postgres.

## How it works

| Part | Where |
|---|---|
| Sign-in / sign-up pages (Google + email/password) | `src/app/account/sign-in`, `sign-up`, `src/components/account/AuthForm.tsx` |
| User menu on the start page | `src/components/account/AccountMenu.tsx` |
| Profile wizard (name → body data → experience + device → step test) | `/account/profile`, `ProfileForm.tsx` |
| "My data" (JSON export, account deletion) | `/account/data`, `MyData.tsx` |
| History (totals, list, detail, fitness trend) | `/history`, `src/components/history/` |
| Browser sync (settings, first upload, queue, checkpoints, ghost boat) | `src/lib/account/sync.ts` |
| Validation (Zod, shared by browser and server) | `src/lib/account/schemas.ts` |
| API logic / storage | `src/lib/server/workouts.ts`, `store.ts`, `prismaStore.ts` |

### API (all routes need a session: 401 otherwise; other users' rows are 404)

| Route | Purpose |
|---|---|
| `GET/PUT /api/profile` | profile + the whole settings object (`settings` JSON, plus `refPower`, `coachStyle`, `lang` columns) |
| `GET /api/workouts`, `POST /api/workouts` | list (summaries), start a workout |
| `GET/PATCH/DELETE /api/workouts/{clientId}` | detail, checkpoint (about once a minute), delete |
| `POST /api/workouts/{clientId}/finish` | final upload; updates the personal best |
| `GET/POST /api/tests` | step tests |
| `DELETE /api/tests/{clientId}` | delete one step test (the history page deletes workouts and tests in the account and in this browser) |
| `PUT /api/diagnostics` | results of the test mode, replaced while it runs (table `Diagnostic`: steps, heart-rate gaps, raw strokes) |
| `POST /api/import` | one batch (≤ 10 workouts) of the local history; idempotent by client id |
| `GET /api/bests` | personal best per plan key with its track (ghost boat) |
| `GET /api/export` | everything as one JSON file |
| `DELETE /api/account` | delete all RowApp rows and the Neon Auth user |

Workouts are keyed by a client id (`userId + clientId` is unique): a UUID for new runs, `local-<date>-<key>` for runs
saved before accounts existed. Repeating an upload, a checkpoint or the import never creates duplicates, and a late
checkpoint never overwrites a finished workout. Payloads are loose: unknown fields are kept in `Workout.raw` /
`Profile.settings`, so fields added later (heart rate, drills, coach boat) are stored before they get columns.

### Sync rules

- **First sign-in on a device:** the local history and tests are uploaded once (batches of 10). The device's data goes
  to the first account that signs in there (`ruderspiel.importedBy`); deleting that account clears the flag.
- **Settings:** if the profile already has settings, they win and replace the local ones; otherwise the local
  settings are uploaded. Every later local change is pushed (debounced).
- **Workouts:** each finished run is queued (`ruderspiel.pending`) and uploaded when signed in and online. During a
  workout a snapshot is written to `ruderspiel.current` every minute and sent as a checkpoint; after a crash the
  snapshot is kept as a stopped run.
- **Ghost boat / personal best:** from `/api/bests` when signed in, else from localStorage. Both use
  `pickBest` (`src/lib/training/best.ts`), so the same run wins.

### Account deletion

Managed Neon Auth does not expose Better Auth's `delete-user` endpoint. `DELETE /api/account` therefore deletes the
row in the branch's `neon_auth."user"` table (sessions and linked accounts cascade), after deleting all RowApp rows.
The browser then signs out to clear the cached session cookie.

## Setup that needs your own credentials (TODO)

### Google (production)

Development uses Neon's shared Google keys. Before launch:

1. Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web application).
2. Authorised redirect URI: `{NEON_AUTH_BASE_URL}/callback/google` (production branch base URL).
3. `neon neon-auth oauth-provider update --provider-id google --oauth-client-id <id> --oauth-client-secret-file <file> --project-id jolly-frost-90778708 --profile rowapp`
4. Add the production origin as a trusted domain: `neon neon-auth domain add https://<your-domain> --project-id jolly-frost-90778708 --profile rowapp`
   (also each Vercel preview origin you want to sign in on).

### Sign in with Apple

Not enabled yet (Apple rejects shared credentials).

1. Apple Developer → Identifiers → a **Services ID** (e.g. `app.rowapp.signin`) with "Sign in with Apple".
   Return URL: `{NEON_AUTH_BASE_URL}/callback/apple` (HTTPS only, no localhost).
2. Keys → a key with "Sign in with Apple" → download the `.p8`, note the Key ID; Team ID is `GS338K2H7M`.
3. `neon neon-auth oauth-provider add --provider-id apple --oauth-client-id <services id> --oauth-client-secret-file AuthKey_XXXX.p8 --apple-team-id GS338K2H7M --apple-key-id <key id> --project-id jolly-frost-90778708 --profile rowapp`
4. Add an Apple button to `AuthForm.tsx` (`authClient.signIn.social({ provider: "apple", callbackURL: "/" })`) and
   its i18n string.

### Email

Neon's shared SMTP sender is fine for development. Production needs a custom SMTP provider
(`neon neon-auth config email-provider`), see https://neon.com/docs/auth/production-checklist.md.

### Strava (plan 2, not built yet)

Needs a dedicated Strava API application (client id/secret, callback URL on the Vercel domain). The `Workout` table
already has `stravaActivityId`; OAuth, token storage and the TCX upload are still open.
