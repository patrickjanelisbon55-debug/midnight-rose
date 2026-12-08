-- Free-tier Supabase schema. Apply once in the Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.participants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  college text not null check (char_length(trim(college)) between 2 and 120),
  college_normalized text not null,
  gender text not null check (gender in ('boy','girl')),
  gender_verified_by_google boolean not null default false,
  instagram_id text not null check (instagram_id ~ '^@[A-Za-z0-9._]{1,30}$'),
  college_preference text not null check (college_preference in ('any','same','cross')),
  interests text[] not null check (cardinality(interests) between 1 and 8),
  vibe_answers jsonb not null check (jsonb_typeof(vibe_answers) = 'object'),
  match_status text not null default 'waiting' check (match_status in ('waiting','matched')),
  matched_with uuid references auth.users(id),
  match_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((match_status = 'waiting' and matched_with is null and match_id is null)
      or (match_status = 'matched' and matched_with is not null and match_id is not null))
);

create table if not exists public.participant_private (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  dob date not null,
  age_verified_18_plus boolean not null check (age_verified_18_plus),
  consent_accepted_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ip_claims (
  ip_hash text primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.registration_attempts (
  ip_hash text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists registration_attempts_window_idx on public.registration_attempts(ip_hash, attempted_at desc);

create or replace function public.record_registration_attempt(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32 then raise exception 'IP check failed'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  insert into public.registration_attempts(ip_hash) values (p_ip_hash);
  select count(*) into v_count from public.registration_attempts
    where ip_hash=p_ip_hash and attempted_at > now()-interval '1 hour';
  return v_count <= 5;
end $$;
revoke all on function public.record_registration_attempt(text) from public, anon, authenticated;
grant execute on function public.record_registration_attempt(text) to service_role;

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  boy_uid uuid not null references auth.users(id),
  girl_uid uuid not null references auth.users(id),
  compatibility_score integer not null check (compatibility_score between 0 and 100),
  match_reasons text[] not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (boy_uid), unique (girl_uid),
  check (boy_uid <> girl_uid)
);
alter table public.participants add constraint participants_match_fk foreign key (match_id) references public.matches(id) deferrable initially deferred;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  recipient_uid uuid not null references auth.users(id) on delete cascade,
  delivery_status text not null default 'in_app' check (delivery_status in ('in_app','queued','sent','failed')),
  subject text not null,
  preview_text text not null,
  created_at timestamptz not null default now(),
  unique (match_id, recipient_uid)
);

create or replace function public.is_event_admin()
returns boolean language sql stable security invoker set search_path = '' as $$
  select lower(coalesce((select auth.jwt()->>'email'),'')) = 'patrickjanelisbon55@gmail.com'
$$;

alter table public.participants enable row level security;
alter table public.participant_private enable row level security;
alter table public.ip_claims enable row level security;
alter table public.registration_attempts enable row level security;
alter table public.matches enable row level security;
alter table public.notifications enable row level security;

revoke all on public.participants, public.participant_private, public.ip_claims, public.registration_attempts, public.matches, public.notifications from anon, authenticated;
grant select on public.participants, public.matches, public.notifications to authenticated;
grant update (full_name,college,college_normalized,instagram_id,college_preference,interests,vibe_answers,updated_at) on public.participants to authenticated;
grant select on public.participant_private to authenticated;
grant select on public.ip_claims to authenticated;

drop policy if exists participants_read_self_or_match_or_admin on public.participants;
create policy participants_read_self_or_match_or_admin on public.participants for select to authenticated using (
  user_id = (select auth.uid()) or public.is_event_admin() or exists (
    select 1 from public.matches m where m.id = participants.match_id and (m.boy_uid = (select auth.uid()) or m.girl_uid = (select auth.uid()))
  )
);
drop policy if exists participants_update_waiting_self on public.participants;
create policy participants_update_waiting_self on public.participants for update to authenticated using (
  user_id = (select auth.uid()) and match_status = 'waiting'
) with check (user_id = (select auth.uid()) and match_status = 'waiting');

drop policy if exists participant_private_owner_admin on public.participant_private;
create policy participant_private_owner_admin on public.participant_private for select to authenticated using (user_id = (select auth.uid()) or public.is_event_admin());
drop policy if exists ip_claims_admin_read on public.ip_claims;
create policy ip_claims_admin_read on public.ip_claims for select to authenticated using (public.is_event_admin());
drop policy if exists matches_member_admin_read on public.matches;
create policy matches_member_admin_read on public.matches for select to authenticated using (boy_uid = (select auth.uid()) or girl_uid = (select auth.uid()) or public.is_event_admin());
drop policy if exists notifications_owner_admin_read on public.notifications;
create policy notifications_owner_admin_read on public.notifications for select to authenticated using (recipient_uid = (select auth.uid()) or public.is_event_admin());

create or replace function public.get_event_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
   'boysCount', count(*) filter (where gender='boy'),
   'girlsCount', count(*) filter (where gender='girl'),
   'matchesCount', (select count(*) from public.matches)
 ) from public.participants
$$;
revoke all on function public.get_event_stats() from public;
grant execute on function public.get_event_stats() to anon, authenticated;

-- Only the Edge Function service role may register. It verifies the Supabase user,
-- validates DOB and consent, derives the IP hash server-side, and calls this RPC.
create or replace function public.register_participant(
  p_uid uuid, p_email text, p_dob date, p_consent boolean, p_ip_hash text,
  p_full_name text, p_college text, p_gender text, p_instagram_id text,
  p_college_preference text, p_interests text[], p_vibe_answers jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
begin
  if p_consent is distinct from true then raise exception 'Consent is required'; end if;
  if p_gender not in ('boy','girl') then raise exception 'Invalid event gender'; end if;
  if p_dob is null or p_dob > (current_date - interval '18 years')::date then raise exception 'Participants must be 18 or older'; end if;
  if p_email is null or length(p_email) > 160 then raise exception 'Verified email is required'; end if;
  if length(trim(p_full_name)) not between 2 and 80 or length(trim(p_college)) not between 2 and 120 then raise exception 'Name or college is invalid'; end if;
  if p_instagram_id !~ '^@[A-Za-z0-9._]{1,30}$' then raise exception 'Instagram handle is invalid'; end if;
  if p_college_preference not in ('any','same','cross') then raise exception 'College preference is invalid'; end if;
  if cardinality(p_interests) not between 1 and 8 or exists(select 1 from unnest(p_interests) as tags(tag) where length(tag) > 40) then raise exception 'Interest list is invalid'; end if;
  if jsonb_typeof(p_vibe_answers) <> 'object'
     or not (p_vibe_answers ?& array['music','pace','icebreaker','schedule','talkStyle'])
     or (select count(*) from jsonb_object_keys(p_vibe_answers)) <> 5
     or exists(select 1 from jsonb_each_text(p_vibe_answers) v where length(v.value) < 1 or length(v.value) > 40)
  then raise exception 'Vibe answers are invalid'; end if;
  if p_ip_hash is null or length(p_ip_hash) < 32 then raise exception 'IP check failed'; end if;
  perform pg_advisory_xact_lock(hashtextextended('midnight-rose-registration-cap', 0));
  if (select count(*) from public.participants) >= 2000 then raise exception 'Registration is full'; end if;
  if exists(select 1 from public.participants where user_id=p_uid) then raise exception 'This account is already registered'; end if;
  if exists(select 1 from public.ip_claims where ip_hash=p_ip_hash) then raise exception 'This network has already registered'; end if;
  insert into public.ip_claims(ip_hash,user_id) values (p_ip_hash,p_uid);
  insert into public.participant_private(user_id,email,dob,age_verified_18_plus,consent_accepted_at) values (p_uid,p_email,p_dob,true,now());
  insert into public.participants(user_id,full_name,college,college_normalized,gender,gender_verified_by_google,instagram_id,college_preference,interests,vibe_answers)
  values (p_uid,trim(p_full_name),trim(p_college),lower(regexp_replace(trim(p_college),'\s+',' ','g')),p_gender,false,p_instagram_id,p_college_preference,p_interests,p_vibe_answers);
end $$;
revoke all on function public.register_participant(uuid,text,date,boolean,text,text,text,text,text,text,text[],jsonb) from public, anon, authenticated;
grant execute on function public.register_participant(uuid,text,date,boolean,text,text,text,text,text,text,text[],jsonb) to service_role;

-- Admin matching only; participant clients cannot create or alter match records.
create or replace function public.compatibility_score(p_interests text[], q_interests text[], p_vibe jsonb, q_vibe jsonb, same_college boolean)
returns integer language sql immutable strict set search_path = '' as $$
  select least(100,
    round(40.0 * (select count(*) from unnest(p_interests) as i(tag) where tag=any(q_interests))
      / greatest(cardinality(p_interests), cardinality(q_interests), 1))::integer
    + round(40.0 * (select count(*) from jsonb_each_text(p_vibe) as a(k,v) where q_vibe->>k=v) / 5.0)::integer
    + case when same_college then 20 else 15 end
  )
$$;
revoke all on function public.compatibility_score(text[],text[],jsonb,jsonb,boolean) from public, anon;

create or replace function public.run_organizer_matching()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  b record; g record; v_match uuid; v_score integer; v_count integer := 0; v_shared integer;
begin
  if not public.is_event_admin() then raise exception 'Organizer access required'; end if;
  for b in select * from public.participants where gender='boy' and match_status='waiting' order by created_at for update skip locked loop
    select p.* into g from public.participants p
      where p.gender='girl' and p.match_status='waiting'
        and (b.college_preference <> 'same' or p.college_normalized=b.college_normalized)
        and (b.college_preference <> 'cross' or p.college_normalized<>b.college_normalized)
        and (p.college_preference <> 'same' or p.college_normalized=b.college_normalized)
        and (p.college_preference <> 'cross' or p.college_normalized<>b.college_normalized)
        and public.compatibility_score(b.interests,p.interests,b.vibe_answers,p.vibe_answers,b.college_normalized=p.college_normalized) >= 45
      order by public.compatibility_score(b.interests,p.interests,b.vibe_answers,p.vibe_answers,b.college_normalized=p.college_normalized) desc, p.created_at limit 1 for update skip locked;
    if g.user_id is null then continue; end if;
    v_score := public.compatibility_score(b.interests,g.interests,b.vibe_answers,g.vibe_answers,b.college_normalized=g.college_normalized);
    insert into public.matches(boy_uid,girl_uid,compatibility_score,match_reasons,created_by)
      values(b.user_id,g.user_id,v_score,array['Interests and vibe quiz compatibility'],auth.uid()) returning id into v_match;
    update public.participants set match_status='matched',matched_with=g.user_id,match_id=v_match,updated_at=now() where user_id=b.user_id;
    update public.participants set match_status='matched',matched_with=b.user_id,match_id=v_match,updated_at=now() where user_id=g.user_id;
    insert into public.notifications(match_id,recipient_uid,subject,preview_text)
      values (v_match,b.user_id,'Midnight Rose match found','Your match is ready in the Midnight Rose pass.'),
             (v_match,g.user_id,'Midnight Rose match found','Your match is ready in the Midnight Rose pass.');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke all on function public.run_organizer_matching() from public, anon;
grant execute on function public.run_organizer_matching() to authenticated;

create or replace function public.clear_organizer_ip_claim(p_ip_hash text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_event_admin() then raise exception 'Organizer access required'; end if;
  delete from public.ip_claims where ip_hash = p_ip_hash;
  delete from public.registration_attempts where ip_hash = p_ip_hash;
end $$;
revoke all on function public.clear_organizer_ip_claim(text) from public, anon;
grant execute on function public.clear_organizer_ip_claim(text) to authenticated;
