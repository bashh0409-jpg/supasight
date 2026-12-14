alter table public.project_canvas_states
  add column if not exists item_order jsonb not null default '[]'::jsonb;

alter table public.project_canvas_states
  drop constraint if exists project_canvas_states_item_order_check;

alter table public.project_canvas_states
  add constraint project_canvas_states_item_order_check
  check (jsonb_typeof(item_order) = 'array');
