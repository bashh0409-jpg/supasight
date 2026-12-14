-- Allow short videos (reels, pins, X clips) on the inspiration canvas.

update storage.buckets
set
  file_size_limit = 52428800,
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
where id = 'project-inspiration';

alter table public.project_canvas_images
  drop constraint if exists project_canvas_images_mime_type_check;

alter table public.project_canvas_images
  add constraint project_canvas_images_mime_type_check
  check (
    mime_type is null
    or mime_type in (
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/avif',
      'video/mp4',
      'video/webm',
      'video/quicktime'
    )
  );

alter table public.project_canvas_images
  drop constraint if exists project_canvas_images_file_size_check;

alter table public.project_canvas_images
  add constraint project_canvas_images_file_size_check
  check (file_size is null or file_size between 1 and 52428800);

notify pgrst, 'reload schema';
