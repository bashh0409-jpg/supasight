alter table public.project_canvas_images
  drop constraint if exists project_canvas_images_source_location_check;

alter table public.project_canvas_images
  add constraint project_canvas_images_source_location_check
  check (
    (
      storage_path is not null
      and mime_type is not null
      and (
        source_url is null
        or (
          source_url ~ '^https://'
          and length(source_url) <= 2048
        )
      )
    )
    or (
      storage_path is null
      and source_url is not null
      and source_url ~ '^https://'
      and length(source_url) <= 2048
      and mime_type is null
    )
  );

notify pgrst, 'reload schema';
