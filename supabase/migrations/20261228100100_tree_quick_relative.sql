-- Create the person and the explicit relationship in one transaction.
create function public.tree_add_relative(p_root_id text,p_relation text,p_existing_id text,p_person jsonb)
returns text language plpgsql security invoker set search_path='' as $$
declare
 v_id text; v_name text; v_gender text; v_root_gender text;
 v_a text; v_b text; v_kind text; v_label text; v_metadata jsonb;
begin
 if not exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')) then raise exception 'Недостаточно прав'; end if;
 if p_relation is null or p_relation not in ('father','mother','parent','son','daughter','child','brother','sister','sibling','partner','former') then raise exception 'Недопустимый тип связи'; end if;
 perform pg_catalog.pg_advisory_xact_lock(91320843);
 select metadata->>'gender' into v_root_gender from public.people where id=p_root_id and coalesce(metadata->>'archived_at','')='' and coalesce(metadata->>'merged_into','')='';
 if not found then raise exception 'Карточка больше не доступна'; end if;
 if nullif(p_existing_id,'') is not null then
  select id,metadata->>'gender' into v_id,v_gender from public.people where id=p_existing_id and coalesce(metadata->>'archived_at','')='' and coalesce(metadata->>'merged_into','')='';
  if not found then raise exception 'Родственник больше не доступен'; end if;
 else
  v_name:=trim(coalesce(p_person->>'full_name',''));
  if length(v_name)<1 or length(v_name)>250 then raise exception 'Укажите имя человека'; end if;
  if exists(select 1 from public.people where lower(trim(full_name))=lower(v_name) and coalesce(metadata->>'archived_at','')='' and coalesce(metadata->>'merged_into','')='') then raise exception 'Такое имя уже есть. Выберите существующего человека или уточните полное имя.'; end if;
  v_gender:=coalesce(p_person->>'gender','');
  if v_gender not in ('','male','female') then raise exception 'Недопустимое значение пола'; end if;
  v_id:=gen_random_uuid()::text;
  v_metadata:=jsonb_strip_nulls(jsonb_build_object('gender',nullif(v_gender,''),'birth_place',nullif(left(p_person->>'birth_place',500),''),'birth_surname',nullif(left(p_person->>'birth_surname',250),''),'life_status',nullif(left(p_person->>'life_status',20),''),'email',nullif(left(p_person->>'email',250),'')));
  insert into public.people(id,full_name,birth_date,death_date,biography,status,metadata) values(v_id,v_name,nullif(left(p_person->>'birth_date',80),''),nullif(left(p_person->>'death_date',80),''),nullif(left(p_person->>'biography',40000),''),'unverified',v_metadata);
 end if;
 if v_id=p_root_id then raise exception 'Нельзя связать человека с самим собой'; end if;
 if (p_relation in ('father','son','brother') and v_gender='female') or (p_relation in ('mother','daughter','sister') and v_gender='male') then raise exception 'Тип связи не соответствует указанному полу человека'; end if;
 if p_relation in ('father','mother','parent') then v_a:=v_id;v_b:=p_root_id;v_kind:='parent_child';v_label:=case p_relation when 'father' then 'Отец' when 'mother' then 'Мать' else 'Родитель' end;
 elsif p_relation in ('son','daughter','child') then v_a:=p_root_id;v_b:=v_id;v_kind:='parent_child';v_label:=case v_root_gender when 'male' then 'Отец' when 'female' then 'Мать' else 'Родитель' end;
 elsif p_relation in ('brother','sister','sibling') then v_a:=p_root_id;v_b:=v_id;v_kind:='sibling';v_label:='Брат / сестра';
 else v_a:=p_root_id;v_b:=v_id;v_kind:='partner';v_label:='Союз';
 end if;
 if exists(select 1 from public.relationships where status not in ('rejected','refuted','disputed') and kind=v_kind and ((person_id=v_a and related_id=v_b) or (v_kind<>'parent_child' and person_id=v_b and related_id=v_a))) then raise exception 'Такая связь уже существует'; end if;
 if v_kind='parent_child' and exists(with recursive descendants(id) as (select v_b union select r.related_id from public.relationships r join descendants d on r.person_id=d.id where r.kind='parent_child' and r.status not in ('rejected','refuted','disputed')) select 1 from descendants where id=v_a) then raise exception 'Связь создаёт цикл родства'; end if;
 insert into public.relationships(id,person_id,related_id,kind,status,metadata) values(gen_random_uuid()::text,v_a,v_b,v_kind,'unverified',jsonb_strip_nulls(jsonb_build_object('original_role',v_label,'partnership_status',case p_relation when 'former' then 'former' when 'partner' then 'current' end,'edited_by_family',true)));
 return v_id;
end $$;
revoke all on function public.tree_add_relative(text,text,text,jsonb) from public,anon;
grant execute on function public.tree_add_relative(text,text,text,jsonb) to authenticated;
