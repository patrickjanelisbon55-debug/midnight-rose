import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function projectKey(legacyName: string, keySetName: string): string | undefined {
  const legacy = Deno.env.get(legacyName);
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get(keySetName) ?? '{}') as Record<string, string>;
    return keys.default;
  } catch {
    return undefined;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return Response.json({ error: 'Start registration first' }, { status: 401, headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = projectKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS');
  const serviceKey = projectKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS');
  if (!url || !anon || !serviceKey) return Response.json({ error: 'Registration service is not configured' }, { status: 503, headers: cors });
  const accessToken = authorization.slice('Bearer '.length);
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: userError } = await userClient.auth.getUser(accessToken);
  if (userError || !user) return Response.json({ error: 'Guest session is invalid. Please restart registration.' }, { status: 403, headers: cors });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400, headers: cors }); }
  const requiredStrings = ['dob','email','fullName','college','gender','instagramId','collegePreference'];
  if (requiredStrings.some((key) => typeof body[key] !== 'string')) return Response.json({ error: 'Missing required registration fields' }, { status: 400, headers: cors });
  const isAnonymous = user.is_anonymous === true;
  if (!isAnonymous && (!user.email || !user.email_confirmed_at)) return Response.json({ error: 'Verified email is required for this account' }, { status: 403, headers: cors });
  const submittedEmail = (body.email as string).trim().toLowerCase();
  if (submittedEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submittedEmail)) {
    return Response.json({ error: 'Enter a valid contact email address' }, { status: 400, headers: cors });
  }
  const registrationEmail = isAnonymous ? submittedEmail : user.email!;
  if (typeof body.consentAccepted !== 'boolean' || !Array.isArray(body.interests) || typeof body.vibeAnswers !== 'object' || !body.vibeAnswers) {
    return Response.json({ error: 'Invalid registration details' }, { status: 400, headers: cors });
  }

  // Supabase's gateway supplies the forwarding header; clients cannot set this header in browser fetch.
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (!forwarded) return Response.json({ error: 'Could not determine network address' }, { status: 400, headers: cors });
  const secret = Deno.env.get('IP_HASH_SECRET') || serviceKey;
  if (!secret) return Response.json({ error: 'Registration service is not configured' }, { status: 503, headers: cors });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(forwarded));
  const ipHash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');

  // New Supabase secret keys belong in the apikey header, not Authorization.
  // Strip the SDK's default bearer header so both modern and legacy keys work.
  const adminFetch: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set('apikey', serviceKey);
    headers.delete('authorization');
    return fetch(input, { ...init, headers });
  };
  const admin = createClient(url, serviceKey, {
    global: { fetch: adminFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: allowed, error: rateError } = await admin.rpc('record_registration_attempt', { p_ip_hash: ipHash });
  if (rateError) return Response.json({ error: 'Registration security check failed' }, { status: 503, headers: cors });
  if (!allowed) return Response.json({ error: 'Too many registration attempts from this network. Please try again later.' }, { status: 429, headers: cors });
  const { error } = await admin.rpc('register_participant', {
    p_uid: user.id, p_email: registrationEmail, p_dob: body.dob, p_consent: body.consentAccepted,
    p_ip_hash: ipHash, p_full_name: body.fullName, p_college: body.college, p_gender: body.gender,
    p_instagram_id: body.instagramId, p_college_preference: body.collegePreference,
    p_interests: body.interests, p_vibe_answers: body.vibeAnswers,
  });
  if (error) return Response.json({ error: error.message }, { status: 400, headers: cors });
  return Response.json({ ok: true, matchedImmediately: false }, { headers: cors });
});
