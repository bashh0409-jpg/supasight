create table if not exists public.canvas_agent_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  scope_key text not null,
  messages jsonb not null default '[]'::jsonb
    check (jsonb_typeof(messages) = 'array'
      and jsonb_array_length(messages) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint canvas_agent_conversations_scope_check
    check (
      (project_id is null and scope_key = 'local')
      or (
        project_id is not null
        and scope_key = ('project:' || project_id::text)
      )
    ),
  constraint canvas_agent_conversations_user_scope_unique
    unique (user_id, scope_key)
);

create index if not exists canvas_agent_conversations_project_id_idx
  on public.canvas_agent_conversations (project_id);

alter table public.canvas_agent_conversations enable row level security;

grant select, insert, update, delete
  on table public.canvas_agent_conversations to authenticated;

drop policy if exists "Users manage their own canvas agent conversations"
  on public.canvas_agent_conversations;
create policy "Users manage their own canvas agent conversations"
  on public.canvas_agent_conversations
  for all to authenticated
  using (
    user_id = (select auth.uid())
    and (
      project_id is null
      or exists (
        select 1
        from public.projects
        where projects.id = canvas_agent_conversations.project_id
      )
    )
  )
  with check (
    user_id = (select auth.uid())
    and (
      project_id is null
      or exists (
        select 1
        from public.projects
        where projects.id = canvas_agent_conversations.project_id
      )
    )
  );

notify pgrst, 'reload schema';
