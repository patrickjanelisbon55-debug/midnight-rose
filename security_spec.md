# Freshers Night security model

- Supabase Auth authenticates accounts; the Google sign-in flow has been removed. Gender is self-declared. New sign-ins are paused until a replacement provider is configured.
- New registrations go through `supabase/functions/register-participant`. The function verifies the bearer session, confirmed email, self-reported DOB age, consent and request network address, then sends validated data to the service-role-only `register_participant` RPC. This is not independent identity/document verification.
- PostgreSQL owns registration uniqueness, the IP claim, and a persistent sliding-window attempt count. Client roles cannot insert/delete claims or call the registration RPC.
- RLS restricts participant records to their owner, the matched partner, or the configured organizer. DOB/email and IP claim data are stored separately and are organizer/owner restricted.
- Clients cannot write matches. `run_organizer_matching` is the only matching mutation and checks the verified organizer email in the JWT.
- Never expose the service-role key. The public anon key is expected in the static frontend and must remain constrained by RLS and function authorization.
- The one-IP rule can block legitimate attendees sharing campus Wi-Fi. Organizers may release a claim for a verified exception.
- The current version provides in-app match notifications. Email transport is not configured; no message is represented as delivered.
