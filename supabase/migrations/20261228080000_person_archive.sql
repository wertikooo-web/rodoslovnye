create table public.person_archive_sources (
 id uuid primary key default gen_random_uuid(),
 person_id text not null references public.people(id) on delete restrict,
 kind text not null check(kind in ('note','image','pdf','audio','text','docx','file')),
 title text not null check(length(title) between 1 and 250),
 file_name text, mime_type text, byte_size bigint check(byte_size between 1 and 15728640),
 object_path text unique, original_text text check(length(original_text)<=40000),
 extracted_text text check(length(extracted_text)<=40000),
 processing_state text not null default 'pending' check(processing_state in ('pending','manual','processed')),
 analysis jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), created_by uuid not null default auth.uid(),
 check ((kind='note' and original_text is not null and object_path is null) or
 (kind<>'note' and original_text is null and object_path=id::text||'/original' and file_name is not null and byte_size is not null))
);
create index person_archive_sources_person_idx on public.person_archive_sources(person_id,created_at desc);
create table public.person_archive_drafts (
 id uuid primary key default gen_random_uuid(),
 person_id text not null references public.people(id) on delete restrict,
 biography text not null check(length(biography)<=100000),
 facts jsonb not null default '[]' check(jsonb_typeof(facts)='array'),
 warnings jsonb not null default '[]' check(jsonb_typeof(warnings)='array'),
 source_ids uuid[] not null check(cardinality(source_ids) between 1 and 30),
 instruction text not null default '' check(length(instruction)<=3000),
 mode text not null check(mode in ('manual','ai')),
 baseline jsonb not null,
 status text not null default 'draft' check(status in ('draft','applied')),
 created_at timestamptz not null default now(), applied_at timestamptz,
 created_by uuid not null default auth.uid()
);
create index person_archive_drafts_person_idx on public.person_archive_drafts(person_id,created_at desc);
alter table public.person_archive_sources enable row level security;
alter table public.person_archive_drafts enable row level security;
revoke all on public.person_archive_sources,public.person_archive_drafts from anon,authenticated;
grant select,insert on public.person_archive_sources,public.person_archive_drafts to authenticated;
grant update(extracted_text,processing_state,analysis) on public.person_archive_sources to authenticated;
grant update(biography,status,applied_at) on public.person_archive_drafts to authenticated;
create policy archive_source_read on public.person_archive_sources for select to authenticated using (exists(select 1 from public.family_members where user_id=(select auth.uid())));
create policy archive_source_insert on public.person_archive_sources for insert to authenticated with check(created_by=(select auth.uid()) and exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')));
create policy archive_source_edit on public.person_archive_sources for update to authenticated using(exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor'))) with check(exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')));
create policy archive_draft_read on public.person_archive_drafts for select to authenticated using(exists(select 1 from public.family_members where user_id=(select auth.uid())));
create policy archive_draft_insert on public.person_archive_drafts for insert to authenticated with check(created_by=(select auth.uid()) and status='draft' and applied_at is null and exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')) and not exists(select 1 from unnest(source_ids) as selected(id) where not exists(select 1 from public.person_archive_sources s where s.id=selected.id and s.person_id=person_archive_drafts.person_id)));
create policy archive_draft_edit on public.person_archive_drafts for update to authenticated using(status='draft' and exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor'))) with check(exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')));
insert into storage.buckets(id,name,public,file_size_limit) values('person-archive-originals','person-archive-originals',false,15728640);
create policy archive_original_read on storage.objects for select to authenticated using(bucket_id='person-archive-originals' and exists(select 1 from public.family_members where user_id=(select auth.uid())));
create policy archive_original_insert on storage.objects for insert to authenticated with check(bucket_id='person-archive-originals' and name ~ '^[0-9a-f-]{36}/original$' and exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')));
create policy archive_original_orphan_delete on storage.objects for delete to authenticated using(bucket_id='person-archive-originals' and owner_id=(select auth.uid())::text and exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')) and not exists(select 1 from public.person_archive_sources s where s.object_path=storage.objects.name));
create function public.apply_person_archive_biography(p_draft_id uuid,p_biography text) returns boolean language plpgsql security invoker set search_path='' as $$
declare d public.person_archive_drafts%rowtype; current_bio text;
begin
 if not exists(select 1 from public.family_members where user_id=(select auth.uid()) and role in ('owner','editor')) then raise exception 'Недостаточно прав'; end if;
 if p_biography is null or length(trim(p_biography))=0 or length(p_biography)>100000 then raise exception 'Недопустимый текст биографии'; end if;
 select * into d from public.person_archive_drafts where id=p_draft_id for update;
 if not found or d.status<>'draft' then raise exception 'Черновик недоступен или уже применён'; end if;
 select biography into current_bio from public.people where id=d.person_id for update;
 if not found then raise exception 'Карточка недоступна'; end if;
 if current_bio is distinct from d.baseline->>'biography' then raise exception 'Биография изменилась. Подготовьте новый черновик'; end if;
 update public.people set biography=p_biography where id=d.person_id;
 update public.person_archive_drafts set biography=p_biography,status='applied',applied_at=now() where id=d.id;
 return true;
end $$;
revoke all on function public.apply_person_archive_biography(uuid,text) from public,anon;
grant execute on function public.apply_person_archive_biography(uuid,text) to authenticated;
