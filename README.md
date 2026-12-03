# HOLD Foundation Volunteer Portal

Love · Devotion · Service

The public website introduces HOLD Foundation and its ten founding volunteer departments. Applicants can select several departments, answer a separate set of questions for each, and receive a reference after a confirmed database write. The admin portal supports review, assignment, filters, statistics, scoped exports, configuration and retention.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/main.tsx`, `src/styles` | Public routes, navigation and responsive design |
| `src/features/volunteer-registration` | Seven-step React Hook Form wizard |
| `src/features/admin` | Login, dashboard, applications and configuration |
| `src/services` | Supabase client and endpoint calls |
| `src/config` | Starting public catalog shown while the live catalog is unavailable |
| `supabase/functions/_shared/model.ts` | Shared Zod schemas and question validation |
| `supabase/functions/submit` | Edge Function for public submissions |
| `supabase/migrations` | Database, catalog seed and admin RPC |
| `tests`, `.github/workflows` | Vitest, PostgreSQL checks, Playwright and CI |
| `public` | Website image, Pages routing and response headers |

## Local development on Windows

Install Git and Node.js 22 LTS. Open the folder in IntelliJ IDEA or VS Code and run these commands in PowerShell.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
```

Use the localhost URL printed by Vite. The starting department catalog is available offline, and submissions open only when the live database, approved privacy notice, contact email and Turnstile site key are present. Admin sign-in requires the live Supabase project.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

## Database and authentication

Create Supabase Free projects for the portal and synthetic integration tests. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) or use `npx.cmd supabase`. From this directory, link the intended project and apply its migrations. Docker is needed for the optional local Supabase stack.

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref "YOUR_PROJECT_REF"
npx.cmd supabase db push
npx.cmd supabase functions deploy submit
```

The migrations create and seed the 10 departments and 54 questions. Keep migrations in order. In Supabase Auth, disable new user signups on the hosted project and set the Site URL to the final HTTPS origin. In Authentication → Users, create the first administrator through the dashboard, confirm the email and use a unique password. In SQL Editor, paste the Auth UUID into this command:

```sql
insert into public.admin_profiles (user_id, role)
values ('PASTE-AUTH-USER-UUID', 'super_admin');
```

Create subsequent Auth accounts in the Supabase dashboard. Configure their permissions at **Admin Login → Portal settings → Administrator permissions**. Each department lead has one authorized department. The admin session is held in memory, so a full page reload requires signing in again. Set up a controlled break-glass procedure with a second super administrator.

### Schema

| Table | Purpose |
| --- | --- |
| `volunteers` | Profile, status, unique email/reference/request ID, timestamps and archive |
| `departments`, `department_questions` | Editable catalog, activities, visibility, order and question versions |
| `volunteer_departments`, `volunteer_answers` | Preferences, assignments and versioned answers with original question labels |
| `volunteer_availability`, `volunteer_skills` | Structured availability, selected skills and supporting details |
| `volunteer_agreements` | Consent responses, agreement and privacy versions, notice snapshot and timestamp |
| `admin_profiles`, `admin_notes`, `activity_logs` | Permissions, private notes and administrator audit events |
| `site_settings`, `submission_rate_limits` | Public content and launch gate, plus expiring request counters |

## Cloudflare Pages and Turnstile

1. Create a private GitHub repository and push the project. Keep environment files, applicant data and exports outside Git. For a new local repository, use the Git commands below.
2. Create a Cloudflare Pages Free project using Git integration. Select the private repository and production branch. Set the build command to `npm run build`, output to `dist` and `NODE_VERSION` to `22`. The files in `public` supply the SPA fallback and security headers. [Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
3. Use the assigned `https://PROJECT.pages.dev` address. Create a Turnstile managed widget and allow its hostname. [Turnstile setup](https://developers.cloudflare.com/turnstile/get-started/)
4. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (the Supabase publishable or legacy anon key), and `VITE_TURNSTILE_SITE_KEY` for the Pages production build, then redeploy.
5. Set the Edge Function secrets below through the Supabase dashboard. Supabase injects the server-side project URL and service credentials. [Function secrets](https://supabase.com/docs/guides/functions/secrets)
6. Sign in as a super administrator. In **Website and privacy**, configure a monitored contact email and any official content, including achievements, impact statistics, registration number and social links, review the notice, and approve it. Replace the placeholder brand icon when the official artwork is available.
7. Verify HTTPS and direct route loads for `/opportunities`, `/register` and `/admin/login`. Verify that the catalog loads, an unauthenticated admin route redirects to login, and anonymous database access is denied. Exercise submission, duplicate handling, department isolation and status changes in the synthetic environment first. If approved by the organization, submit one clearly identified operational smoke-test application on production and archive it through normal retention.

| Edge secret | Value |
| --- | --- |
| `APP_ORIGIN` | Exact portal origin with scheme and no trailing slash |
| `TURNSTILE_HOSTNAME` | Portal hostname without scheme or port |
| `TURNSTILE_SECRET_KEY` | Server-only widget secret |
| `RATE_LIMIT_SECRET` | Random secret of at least 32 characters |

A custom domain can be added through the Pages Domains panel. Update Supabase Auth’s site URL, the Turnstile hostname list and the Edge Function origin/hostname together. Configure a redirect for the old serving domain if both URLs remain reachable. [Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)

## Administration, export and retention

Filter the application list, then choose **Export CSV**. Exports apply the same scope and filters as the table, include a UTF-8 BOM for Excel, and escape spreadsheet formula prefixes. Narrow the filters when a result exceeds 1,000 rows. Store downloaded copies in access-controlled storage.

Use **Portal settings → Departments** to update activities, leads, question types, options, required flags and ordering. Use **Administrator permissions** to grant the corresponding account access. A department's display lead is independent from its access grants. Historical answers retain the original label, version and selected values.

Archive withdrawn or obsolete records as appropriate. Permanent deletion is manual and available only after the configured archive retention interval. Deletion cascades to the application and related personal records. The audit trail retains the action with the deleted volunteer identifier cleared. Run a periodic review of archived records and previously downloaded files. Notifications are disabled. See [notification design](docs/notifications.md).

For backups, use encrypted access-controlled logical dumps and rehearse recovery against a separate project. Confirm that recovery covers both application data and administrator identity mappings. Migrations restore schema and seed data. Store deployment secrets separately. Check the current Supabase backup options for your plan and document a restore test before launch. [Supabase backups](https://supabase.com/docs/guides/platform/backups)

## Security and verification

Every application table has RLS enabled and direct anonymous/authenticated table privileges revoked. The public catalog exposes curated content. The submission Edge Function validates inputs, limits payloads, verifies Turnstile and applies a database-backed rate limit with HMAC-derived IP buckets. Registration writes are atomic. The admin RPC checks permissions and department scope on the server, including exports and writes. Supabase service credentials stay server-side. Application drafts are held in memory. The app sends no applicant data to analytics.

The PostgreSQL suite runs migrations in an embedded PostgreSQL engine and checks production SQL behavior with synthetic data. Hosted integration tests additionally need a separate test project and administrator fixtures. Set `HOLD_TEST_PROJECT_URL` to the exact separate test project URL, matching `VITE_SUPABASE_URL`, and provide the variables documented in [the verification guide](docs/verification.md). Never point this suite at production.

## Troubleshooting and free-tier operation

- **Registration closed** — Check the public environment values, hosted catalog connectivity, configured contact email and notice approval.
- **Turnstile fails** — Verify the widget key pair, approved domain, expected action and exact `APP_ORIGIN`. Test keys require the dedicated localhost configuration.
- **Admin sign-in fails** — Confirm the Auth user and check their `admin_profiles` entry. Verify that the application points to the intended project.
- **A deep link returns 404** — Verify that Pages deployed `dist` and included `_redirects`.
- **Request fails on a custom Supabase hostname** — Update the `connect-src` policy in `public/_headers`.
- Monitor project database storage, frontend build limits, auth usage and function invocation usage in the provider dashboards. Track quota and inactivity behavior against the currently published free-plan terms. [Supabase pricing](https://supabase.com/pricing) · [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)

## Initial Git push

Run these once from the project directory after creating an empty private GitHub repository.

```powershell
git init -b main
git add .
git commit -m "Build HOLD Foundation volunteer portal"
git remote add origin https://github.com/YOUR-ORG/YOUR-PRIVATE-REPO.git
git push -u origin main
```