-- SwapMate Supabase Schema & Row Level Security
-- Run this in your Supabase SQL Editor

create extension if not exists pgcrypto;

-- 1. Profiles table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  location text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are publicly viewable"
  on public.profiles for select
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trigger to auto-create profile on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, location)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    coalesce(new.raw_user_meta_data->>'location', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Items table
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  condition text not null check (condition in ('New', 'Like New', 'Good', 'Fair')),
  listing_type text not null default 'Swap' check (listing_type in ('Swap', 'Give away', 'Lend')),
  looking_for text,
  location text not null,
  images text[] not null default '{}',
  status text not null default 'available' check (status in ('available', 'pending', 'swapped', 'unavailable')),
  created_at timestamptz not null default now()
);

create index if not exists items_owner_id_idx on public.items(owner_id);
create index if not exists items_category_idx on public.items(category);
create index if not exists items_created_at_idx on public.items(created_at desc);

alter table public.items enable row level security;

create policy "Items are publicly viewable"
  on public.items for select
  using (true);

create policy "Authenticated users can create items"
  on public.items for insert
  with check (auth.uid() = owner_id);

create policy "Owners can update their own items"
  on public.items for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners can delete their own items"
  on public.items for delete
  using (auth.uid() = owner_id);

-- 3. Swap Requests table
create table if not exists public.swap_requests (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  offered_item_id uuid references public.items(id) on delete set null,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists swap_requests_item_id_idx on public.swap_requests(item_id);
create index if not exists swap_requests_requester_id_idx on public.swap_requests(requester_id);

alter table public.swap_requests enable row level security;

create policy "Participants can view swap requests"
  on public.swap_requests for select
  using (
    auth.uid() = requester_id
    or exists (
      select 1 from public.items
      where items.id = swap_requests.item_id
      and items.owner_id = auth.uid()
    )
  );

create policy "Authenticated users can create swap requests"
  on public.swap_requests for insert
  with check (
    auth.uid() = requester_id
    and not exists (
      select 1 from public.items
      where items.id = swap_requests.item_id
      and items.owner_id = auth.uid()
    )
  );

create policy "Participants can update swap requests"
  on public.swap_requests for update
  using (
    auth.uid() = requester_id
    or exists (
      select 1 from public.items
      where items.id = swap_requests.item_id
      and items.owner_id = auth.uid()
    )
  );

create policy "Requesters can delete their swap requests"
  on public.swap_requests for delete
  using (auth.uid() = requester_id);

-- 4. Saved Items table
create table if not exists public.saved_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.saved_items enable row level security;

create policy "Users can view their saved items"
  on public.saved_items for select
  using (auth.uid() = user_id);

create policy "Users can save items"
  on public.saved_items for insert
  with check (auth.uid() = user_id);

create policy "Users can remove saved items"
  on public.saved_items for delete
  using (auth.uid() = user_id);

-- 5. Storage bucket for item images
insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do nothing;

create policy "Item images are publicly accessible"
  on storage.objects for select
  using (bucket_id = 'item-images');

create policy "Authenticated users can upload item images"
  on storage.objects for insert
  with check (bucket_id = 'item-images' and auth.role() = 'authenticated');

create policy "Users can update their own item images"
  on storage.objects for update
  using (bucket_id = 'item-images' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete their own item images"
  on storage.objects for delete
  using (bucket_id = 'item-images' and auth.uid()::text = (storage.foldername(name))[1]);
