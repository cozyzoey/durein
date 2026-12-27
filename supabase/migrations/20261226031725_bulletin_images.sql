insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bulletin-images',
  'bulletin-images',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy "bulletin images editors insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'bulletin-images' and (select public.is_editor()));
create policy "bulletin images editors update" on storage.objects for update to authenticated
  using (bucket_id = 'bulletin-images' and (select public.is_editor()))
  with check (bucket_id = 'bulletin-images' and (select public.is_editor()));
