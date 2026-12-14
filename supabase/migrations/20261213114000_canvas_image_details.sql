alter table public.project_canvas_images
  add column if not exists file_size bigint
  check (file_size is null or file_size between 1 and 10485760);

update public.project_canvas_images as canvas_image
set file_size = storage_size.bytes
from storage.objects as stored_object
cross join lateral (
  select case
    when stored_object.metadata ->> 'size' ~ '^[1-9][0-9]{0,7}$'
      then (stored_object.metadata ->> 'size')::bigint
    else null
  end as bytes
) as storage_size
where stored_object.bucket_id = 'project-inspiration'
  and stored_object.name = canvas_image.storage_path
  and canvas_image.file_size is null
  and storage_size.bytes between 1 and 10485760;

notify pgrst, 'reload schema';
