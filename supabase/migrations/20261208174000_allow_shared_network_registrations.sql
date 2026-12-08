-- Allow multiple real attendees behind a shared campus/household IP.
-- Keep one registration per guest account and retain a per-network abuse limit.
alter table public.ip_claims drop constraint if exists ip_claims_pkey;
alter table public.ip_claims add constraint ip_claims_pkey primary key (ip_hash, user_id);
create index if not exists ip_claims_ip_hash_idx on public.ip_claims(ip_hash);

create or replace function public.record_registration_attempt(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32 then raise exception 'IP check failed'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  insert into public.registration_attempts(ip_hash) values (p_ip_hash);
  select count(*) into v_count from public.registration_attempts
    where ip_hash=p_ip_hash and attempted_at > now()-interval '1 hour';
  return v_count <= 100;
end $$;

create or replace function public.register_participant(
  p_uid uuid, p_email text, p_dob date, p_consent boolean, p_ip_hash text,
  p_full_name text, p_college text, p_gender text, p_instagram_id text,
  p_college_preference text, p_interests text[], p_vibe_answers jsonb
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_consent is distinct from true then raise exception 'Consent is required'; end if;
  if p_gender not in ('boy','girl') then raise exception 'Invalid event gender'; end if;
  if p_dob is null or p_dob > (current_date - interval '18 years')::date then raise exception 'Participants must be 18 or older'; end if;
  if p_email is null or length(p_email) > 160 then raise exception 'Contact email is required'; end if;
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
  insert into public.ip_claims(ip_hash,user_id) values (p_ip_hash,p_uid);
  insert into public.participant_private(user_id,email,dob,age_verified_18_plus,consent_accepted_at) values (p_uid,p_email,p_dob,true,now());
  insert into public.participants(user_id,full_name,college,college_normalized,gender,gender_verified_by_google,instagram_id,college_preference,interests,vibe_answers)
  values (p_uid,trim(p_full_name),trim(p_college),lower(regexp_replace(trim(p_college),'\s+',' ','g')),p_gender,false,p_instagram_id,p_college_preference,p_interests,p_vibe_answers);
end $$;

revoke all on function public.register_participant(uuid,text,date,boolean,text,text,text,text,text,text,text[],jsonb) from public, anon, authenticated;
grant execute on function public.register_participant(uuid,text,date,boolean,text,text,text,text,text,text,text[],jsonb) to service_role;
