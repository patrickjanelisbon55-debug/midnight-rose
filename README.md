# Freshers Night

Static React/Vite event app with Supabase Auth and Postgres for a short event targeting up to 1,000 couples (2,000 participants) over two days. It provides in-app match notices; automated email is not configured.

## Current status

- The site is branded Freshers Night. Google sign-in was removed; no OAuth client was created.
- The Enter button creates a temporary Supabase anonymous guest session in the background, then opens the 18+ consent and participant details flow. The project’s Supabase Auth settings must have **Allow anonymous sign-ins** enabled for this flow to work. No sign-in screen or password is required.
- Guests provide a contact email in the registration form. It is not verified and is not used to sign in. Guest passes can only be recovered in the same browser while its session data remains; clearing browser data or switching devices loses access.
- The repository slug remains `midnight-rose`, so its GitHub Pages URL is unchanged: `https://patrickjanelisbon55-debug.github.io/midnight-rose/`.
- No paid billing plan is configured by these project files. Free-tier quotas and terms can change; monitor usage during the event and do not enable paid billing if a hard no-charge ceiling is required.

## Supabase setup

1. In Supabase **Authentication → Sign In / Providers → Anonymous Sign-Ins**, enable anonymous users. Supabase anonymous sessions still receive a user ID and authenticated JWT; RLS continues to restrict records to that ID.
2. Keep the existing schema, RLS policies, and registration function. Registration validates the guest session, 18+ declaration, contact email format, consent, a per-IP attempt limit, one registration per guest account, and the 2,000-participant cap. Multiple attendees can register from the same campus or household network.
3. Set the organizer email in the database `is_event_admin()` function and `VITE_ADMIN_EMAIL` Actions variable. The organizer account must use a verified email; guest sessions cannot access organizer controls.
4. The Edge Function uses its server-side secret only in its runtime. Never put that key in a `VITE_` variable or commit it.

## GitHub Pages

1. Publish this folder from the intended public GitHub repository and enable **Pages → GitHub Actions**.
2. Set Actions variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable key), and `VITE_ADMIN_EMAIL`.
3. The workflow builds and publishes under the repository name.

## Security and event limits

- DOB is a self-declared age eligibility check, not identity/document verification. Contact email is not verified.
- Participant details, DOB/email, IP claims, match records, and notifications are protected by separate RLS policies. Match creation is restricted to the organizer database function.
- Anonymous users use the authenticated database role, but policies scope participant data to the guest user ID. A guest cannot recover a pass after clearing browser storage or switching devices.
- Gender is self-declared. Email delivery is not configured; participants receive in-app notices only.
- Shared campus or household IP addresses can support many registrations; the database limits attempts per network and enforces one registration per guest account. Supabase Auth also rate-limits anonymous sign-ins per IP.
- Supabase recommends CAPTCHA for public anonymous sign-in to reduce abuse. The registration path also has a server-side per-IP attempt limit, but that limit is applied after a guest session is created.
- A two-day load of 1,000 couples is a target, not a guarantee. Confirm current Supabase and GitHub quotas and observe usage during the event.
