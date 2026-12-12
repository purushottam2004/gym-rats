--IDEMPOTENT
-- A thread may point at one chapter from Echo's books. Clearing the link or
-- deleting the chapter leaves the thread in place.

alter table public.threads
  add column if not exists chapter_id uuid references public.book_chapters (id) on delete set null;

create index if not exists threads_chapter_idx
  on public.threads (chapter_id)
  where chapter_id is not null;

comment on column public.threads.chapter_id is
  'Optional chapter from public.book_chapters (the books Echo uses).';

create or replace function public.threads_set_chapter(p_id uuid, p_chapter_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not exists (
    select 1 from public.threads
    where id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Thread not found';
  end if;
  if p_chapter_id is not null and not exists (
    select 1
    from public.book_chapters chapter
    where chapter.id = p_chapter_id
      and public.can_see_book(chapter.book_id)
  ) then
    raise exception 'Chapter not found';
  end if;
  update public.threads
  set chapter_id = p_chapter_id
  where id = p_id
    and user_id = auth.uid();
end;
$$;

revoke all on function public.threads_set_chapter(uuid, uuid) from public;
grant execute on function public.threads_set_chapter(uuid, uuid) to authenticated;
