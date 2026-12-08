# Midnight Rose

Static React/Vite event app with Supabase Google Auth and Postgres. The project targets GitHub Pages plus Supabase Free for a short event of up to 1,000 couples (2,000 participants). It has an in-app match inbox. External match email delivery is not enabled by this free-tier setup.

## Deployment status

- Source repository: https://github.com/patrickjanelisbon55-debug/midnight-rose
- GitHub Pages is currently disabled while the repository is moved to its intended account. Once enabled, the expected site URL is https://patrickjanelisbon55-debug.github.io/midnight-rose/.
- Supabase backend: the connected `SECRETP` project; schema and registration Edge Function are deployed.
- The GitHub Pages workflow builds successfully. Google OAuth provider credentials and the Supabase redirect allowlist still need to be configured before sign-in and registration work.

## Free-tier fit and limits

The current Supabase Free plan lists 500 MB database storage, 5 GB egress, 50,000 monthly active users, and 500,000 Edge Function invocations. That is ample for the expected event size under ordinary traffic, but quotas and plan terms can change. Free projects can pause after inactivity. GitHub Pages is available for public repositories on GitHub Free. Exceeding limits can interrupt service; do not attach a paid billing plan if you want a hard no-charge ceiling.

This project deliberately does not promise automated email. Free email quotas are below 2,000 personalized match messages in a two-day event, and the app must not report those messages as sent. Participants receive an in-app notification. An email provider can be added later, but its free quota must be checked against event timing before enabling it.

## Supabase setup

1. Create or select a Supabase project on the Free plan.
2. In **SQL Editor**, run the SQL files in `supabase/migrations` in filename order. Registration closes automatically at 2,000 participants (1,000 couples).
3. In **Authentication → Providers**, enable Google and set the Google OAuth client ID/secret. Add Supabase's displayed callback URL to the Google OAuth client's authorized redirect URIs.
4. In **Authentication → URL Configuration**, set the Site URL to the GitHub Pages site and add the same URL under allowed redirect URLs.
5. The organizer email is currently set in the migration and app configuration. Change `patrickjanelisbon55@gmail.com` in the migration's `is_event_admin()` function and set the same value as `VITE_ADMIN_EMAIL` before deployment. The organizer Google account must have a verified email.
6. Deploy the registration Edge Function from this project (the connected setup uses Supabase's modern publishable key; the function validates the user's session itself):

   ```powershell
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy register-participant
   ```

   The function uses the Supabase project's server-side secret key only in its runtime. The IP hash uses that secret by default; `IP_HASH_SECRET` and `APP_ORIGIN` can optionally be set as function secrets. Never put a server-side secret in a `VITE_` variable or commit it.

## GitHub Pages setup

1. Push this folder to a **public** GitHub repository.
2. In the repository settings, enable **Pages → GitHub Actions** as the publishing source.
3. Add repository Actions variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (use the project's publishable key), and `VITE_ADMIN_EMAIL`. The publishable key is intended for browser use; database access still depends on RLS and function authorization. Do not add the server-side secret key.
4. The included workflow builds the static site and publishes it under the repository name. If the repository has a different intended site path, update the workflow's `VITE_BASE_PATH` value.

For local development, copy `.env.example` to `.env.local`, fill in the same public Supabase values, then run `npm install` and `npm run dev`.

## Security notes

- New registrations go through a Supabase Edge Function. It checks the authenticated Supabase user, confirmed email, self-reported DOB age, consent, per-IP hash, and a persistent registration attempt limit before calling the private database function. This is an age eligibility check, not independent identity or document verification.
- Participant details, DOB/email records, IP claims, match records, and notifications have separate RLS policies. DOB/email are limited to the owner and organizer; IP claims are organizer-only. Matching is an organizer-only Postgres function; browser clients cannot directly create or rewrite match rows.
- Gender is self-declared. Google OAuth verifies account access/email, not gender.
- One-IP-per-registration can block students sharing campus Wi-Fi. An organizer can release a claim for a documented NAT exception.
- The organizer email is public configuration, not a secret. Protect the associated Google account with MFA.

## Remaining launch setup

The site, Supabase schema, registration function, GitHub Pages publishing workflow, and Actions variables are in place. To enable sign-in:

1. In Supabase **Authentication → Providers → Google**, enter the Google OAuth client ID and secret.
2. In Google Cloud, add `https://gdsjysvjcudwojuwhlsb.supabase.co/auth/v1/callback` as an authorized redirect URI.
3. In Supabase **Authentication → URL Configuration**, set the Site URL to `https://patrickjanelisbon55-debug.github.io/midnight-rose/` and add that same URL to allowed redirect URLs.
4. Confirm the organizer's verified Google email matches the organizer address in `is_event_admin()` and the `VITE_ADMIN_EMAIL` repository variable.

Automated email delivery is not configured; participants receive in-app notices.
