# Verification

For photo verification, use a synthetic JPEG, PNG, or WebP file and check that it previews and can be removed before submission. Photos are resized in the browser to a maximum 1,600 px edge and stored as private JPEGs up to 768 KiB in the database. Verify that photo retrieval respects application access and that permanent application deletion removes the associated photo.

Run `npm.cmd test` to validate form schemas, CSV escaping and the actual Supabase SQL migrations against embedded PostgreSQL. This uses an in-memory database with minimal local Auth role fixtures. Run `npm.cmd run test:e2e` for the browser suite. By default the browser uses the Playwright Chromium build. If Edge is already installed, set `$env:HOLD_PLAYWRIGHT_CHANNEL = 'msedge'` to use it.

The optional hosted tests require a stand-alone synthetic project:

| Variable | Use |
| --- | --- |
| `HOLD_TEST_PROJECT_URL`, `VITE_SUPABASE_URL` | Both set to the same synthetic project URL |
| `VITE_SUPABASE_ANON_KEY` | Public key for the synthetic project |
| `HOLD_TEST_ADMIN_EMAIL`, `HOLD_TEST_ADMIN_PASSWORD` | Test super admin |
| `HOLD_TEST_LEAD_EMAIL`, `HOLD_TEST_LEAD_PASSWORD` | Test department lead |
| `HOLD_TEST_UNRELATED_ID` | Application UUID outside the lead's department |
| `HOLD_TEST_REFERENCE` | Existing synthetic application reference |
| `VITE_TURNSTILE_SITE_KEY` | Test site key when running the submission smoke test |
| `HOLD_TEST_SUBMISSIONS` | Set to `true` only when testing submissions against the synthetic project |

For the optional browser submission smoke test, set the site key to Cloudflare's documented visible passing dummy key. Deploy the Edge Function to the synthetic project with `APP_ORIGIN=http://localhost:5173`, `TURNSTILE_HOSTNAME=localhost`, the passing dummy secret and a separate rate-limit secret. Approve the privacy notice using a synthetic contact address. The workflow's `synthetic-test` environment should contain only synthetic project variables and secrets. Hosted tests create or update synthetic rows when enabled.

For production, configure real keys and verify hostname/action with a manual smoke test. Cloudflare returns a fixed hostname and omits the action for dummy keys. The function accepts that documented response only with the matching dummy secret and a localhost origin. [Cloudflare testing guidance](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)
