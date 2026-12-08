# Freshers Night

Static React/Vite event app with Supabase Auth and Postgres for a short event targeting up to 1,000 couples (2,000 participants) over two days. It provides in-app match notices; automated email is not configured.

## Current status

- The frontend branding is Freshers Night.
- Google sign-in was removed from the frontend. No Google OAuth client was created and the Supabase Google provider was reported disabled. New sign-in and registration are paused until another authentication method is deliberately configured.
- The app uses an existing Supabase project and GitHub Pages deployment workflow. The repository slug remains `midnight-rose`, so its Pages path is unchanged.
- No billing plan is configured by these project files. Free-tier quotas and provider terms may change; monitor usage during the event and do not enable paid billing if a hard no-charge cap is required.

## Supabase setup

1. Keep the existing database schema, RLS policies, and registration Edge Function. They validate authenticated users and enforce the 2,000-participant cap.
2. Before reopening registration, configure a replacement Supabase Auth provider, update allowed redirect URLs, and implement the corresponding frontend sign-in flow.
3. Set the organizer email in the database `is_event_admin()` function and `VITE_ADMIN_EMAIL` Actions variable. The organizer must sign in with a verified email.
4. The registration Edge Function uses a server-side secret only in its runtime. Never put that key in a `VITE_` variable or commit it.

## GitHub Pages

1. Publish this folder from the intended public GitHub repository and enable **Pages → GitHub Actions**.
2. Set Actions variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable key), and `VITE_ADMIN_EMAIL`.
3. The workflow builds and publishes under the repository name. The expected URL is `https://patrickjanelisbon55-debug.github.io/midnight-rose/` while the repository slug remains unchanged.

## Security and event limits

- DOB is a self-declared age eligibility check, not identity/document verification.
- Participant details, DOB/email, IP claims, match records, and notifications are protected by separate RLS policies. Match creation is restricted to the organizer database function.
- Gender is self-declared. Email delivery is not configured; participants receive in-app notices only.
- One-IP-per-registration can block attendees sharing campus Wi-Fi; organizers can release a claim for an approved exception.
- A two-day load of 1,000 couples is a target, not a guarantee. Confirm current Supabase and GitHub quotas and observe usage during the event.
