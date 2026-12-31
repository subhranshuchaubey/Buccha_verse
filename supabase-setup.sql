-- Buccha Verse shared couple photo album
-- Run this entire script once in Supabase Dashboard > SQL Editor.
create table if not exists public.couple_photos (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  created_by text not null check (created_by in ('Buccha','Bubba')),
  pose text not null,
  caption text not null default '',
  image_data text not null,
  created_at timestamptz not null default now()
);

create index if not exists couple_photos_room_created_idx
  on public.couple_photos (room_code, created_at desc);

alter table public.couple_photos enable row level security;

drop policy if exists "Room members can view album photos" on public.couple_photos;
create policy "Room members can view album photos"
  on public.couple_photos for select to anon, authenticated
  using (length(room_code) between 4 and 12);

drop policy if exists "Room members can add album photos" on public.couple_photos;
create policy "Room members can add album photos"
  on public.couple_photos for insert to anon, authenticated
  with check (
    length(room_code) between 4 and 12
    and created_by in ('Buccha','Bubba')
    and length(image_data) < 1500000
  );
