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
      values (v_match,b.user_id,'Freshers Night match found','Your match is ready in the Freshers Night pass.'),
             (v_match,g.user_id,'Freshers Night match found','Your match is ready in the Freshers Night pass.');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
