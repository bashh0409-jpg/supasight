create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  content text not null default '',
  is_pinned boolean not null default false,
  archived_at timestamptz,
  share_mode text not null default 'private'
    check (share_mode in ('private', 'everyone', 'specific')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists notes_id_user_id_share_fk_idx
  on public.notes (id, user_id);

create index if not exists notes_user_created_at_idx
  on public.notes (user_id, created_at desc);

create table if not exists public.note_shares (
  note_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  email text not null check (email = lower(btrim(email))),
  created_at timestamptz not null default now(),
  primary key (note_id, email),
  foreign key (note_id, owner_id)
    references public.notes(id, user_id) on delete cascade
);

alter table public.notes enable row level security;
alter table public.note_shares enable row level security;

grant select, insert, update, delete on table public.notes to authenticated;
grant select on table public.note_shares to authenticated;
revoke insert, update, delete on table public.note_shares from authenticated;

drop policy if exists "Owners and shared viewers can read notes" on public.notes;
create policy "Owners and shared viewers can read notes"
  on public.notes for select to authenticated
  using (
    (select auth.uid()) = user_id
    or share_mode = 'everyone'
    or exists (
      select 1
      from public.note_shares
      where note_shares.note_id = notes.id
        and note_shares.email = lower((select auth.jwt() ->> 'email'))
    )
  );

drop policy if exists "Users can create their own notes" on public.notes;
create policy "Users can create their own notes"
  on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own notes" on public.notes;
create policy "Users can update their own notes"
  on public.notes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own notes" on public.notes;
create policy "Users can delete their own notes"
  on public.notes for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Owners and invited viewers can read note shares"
  on public.note_shares;
create policy "Owners and invited viewers can read note shares"
  on public.note_shares for select to authenticated
  using (
    owner_id = (select auth.uid())
    or email = lower((select auth.jwt() ->> 'email'))
  );

create or replace function public.set_note_sharing(
  target_note_id uuid,
  target_share_mode text,
  target_emails text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  normalized_emails text[] := array[]::text[];
begin
  if current_user_id is null then
    raise exception 'Please sign in to change note sharing.'
      using errcode = '42501';
  end if;

  if target_share_mode is null
    or target_share_mode not in ('private', 'everyone', 'specific') then
    raise exception 'The selected sharing option is invalid.'
      using errcode = '22023';
  end if;

  if target_share_mode = 'specific' then
    if exists (
      select 1
      from unnest(coalesce(target_emails, array[]::text[])) as supplied(email)
      where btrim(supplied.email) = ''
        or length(btrim(supplied.email)) > 254
        or btrim(supplied.email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    ) then
      raise exception 'One or more email addresses are invalid.'
        using errcode = '22023';
    end if;

    select coalesce(
      array_agg(distinct lower(btrim(supplied.email))),
      array[]::text[]
    )
    into normalized_emails
    from unnest(coalesce(target_emails, array[]::text[])) as supplied(email);

    if cardinality(normalized_emails) = 0 then
      raise exception 'Add at least one email address or choose private access.'
        using errcode = '22023';
    end if;
    if cardinality(normalized_emails) > 50 then
      raise exception 'A note can be shared with at most 50 email addresses.'
        using errcode = '22023';
    end if;
  end if;

  update public.notes
  set share_mode = target_share_mode
  where id = target_note_id
    and user_id = current_user_id;

  if not found then
    raise exception 'This note could not be found or you do not have permission to share it.'
      using errcode = '42501';
  end if;

  delete from public.note_shares
  where note_id = target_note_id
    and owner_id = current_user_id;

  if target_share_mode = 'specific' then
    insert into public.note_shares (note_id, owner_id, email)
    select target_note_id, current_user_id, email
    from unnest(normalized_emails) as normalized(email);
  end if;
end;
$$;

revoke all on function public.set_note_sharing(uuid, text, text[]) from public;
revoke all on function public.set_note_sharing(uuid, text, text[]) from anon;
grant execute on function public.set_note_sharing(uuid, text, text[])
  to authenticated;

notify pgrst, 'reload schema';
