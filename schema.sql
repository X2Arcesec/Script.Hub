-- รันใน Supabase > SQL Editor (รันซ้ำได้)
create table if not exists public.owners (user_id uuid primary key references auth.users on delete cascade);
alter table public.owners enable row level security;  -- ไม่มี policy = ฝั่งเว็บอ่าน/แก้ไม่ได้

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.owners where user_id = auth.uid()) $$;

create table if not exists public.scripts (
  id uuid primary key default gen_random_uuid(),
  game_name text not null check (char_length(game_name) between 1 and 100),
  script_name text not null check (char_length(script_name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  content text not null check (octet_length(content) between 1 and 500000),
  file_ext text not null default 'lua' check (file_ext in ('lua','luau','txt')),
  image_path text,
  created_at timestamptz not null default now()
);
alter table public.scripts enable row level security;
grant select on public.scripts to anon, authenticated;
grant insert, update, delete on public.scripts to authenticated;

drop policy if exists "read" on public.scripts;
create policy "read" on public.scripts for select using (true);
drop policy if exists "owner write" on public.scripts;
create policy "owner write" on public.scripts for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers','covers',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "owner covers" on storage.objects;
create policy "owner covers" on storage.objects for all to authenticated
  using (bucket_id = 'covers' and public.is_owner())
  with check (bucket_id = 'covers' and public.is_owner());
