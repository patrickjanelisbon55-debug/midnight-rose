# Freshers Night security model

- Supabase creates a temporary anonymous guest session when a participant taps Enter. No sign-in screen is shown. Registration still goes through the authenticated Edge Function; contact email is collected in the form but is not verified. Guest passes are only recoverable in the same browser while its session data remains.
- New registrations go through `supabase/functions/register-participant`. The function verifies the bearer session, contact email format, self-reported DOB age, consent and request network address, then sends validated data to the service-role-only `register_participant` RPC. Guest contact emails are not verified. This is not independent identity/document verification.
- PostgreSQL enforces one registration per guest account, records the network for organizer review, and applies a persistent sliding-window attempt limit per IP. Shared campus and household IPs may register multiple distinct guest accounts. Client roles cannot insert/delete claims or call the registration RPC.
- RLS restricts participant records to their owner, the matched partner, or the configured organizer. Anonymous guests use the authenticated database role with their own user ID. DOB/email and IP claim data are stored separately and are organizer/owner restricted.
- Clients cannot write matches. `run_organizer_matching` is the only matching mutation and checks the verified organizer email in the JWT.
- Never expose the service-role key. The public anon key is expected in the static frontend and must remain constrained by RLS and function authorization.
- Anonymous sign-in and registration attempts are rate-limited per IP to reduce automated abuse without blocking multiple legitimate attendees sharing campus Wi-Fi.
- The current version provides in-app match notifications. Email transport is not configured; no message is represented as delivered.
