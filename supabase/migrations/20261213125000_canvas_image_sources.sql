alter table public.project_canvas_images
  add column if not exists source_url text;

alter table public.project_canvas_images
  alter column storage_path drop not null,
  alter column mime_type drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.project_canvas_images'::regclass
      and conname = 'project_canvas_images_source_location_check'
  ) then
    alter table public.project_canvas_images
      add constraint project_canvas_images_source_location_check
      check (
        (
          storage_path is null
          and source_url is not null
          and source_url ~ '^https://'
          and length(source_url) <= 2048
          and mime_type is null
        )
        or (
          storage_path is not null
          and source_url is null
          and mime_type is not null
        )
      );
  end if;
end
$$;

notify pgrst, 'reload schema';
