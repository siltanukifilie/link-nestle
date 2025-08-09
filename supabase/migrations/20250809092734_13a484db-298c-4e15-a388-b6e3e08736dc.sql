-- Create a simple cloud backup table to store full app data per user
create table if not exists public.app_backups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.app_backups enable row level security;

-- Policies: users manage only their own backup
create policy if not exists "Users can view their own backup"
  on public.app_backups
  for select
  using (user_id = auth.uid());

create policy if not exists "Users can create their own backup"
  on public.app_backups
  for insert
  with check (user_id = auth.uid());

create policy if not exists "Users can update their own backup"
  on public.app_backups
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy if not exists "Users can delete their own backup"
  on public.app_backups
  for delete
  using (user_id = auth.uid());

-- Trigger to maintain updated_at
create trigger if not exists update_app_backups_updated_at
before update on public.app_backups
for each row execute function public.update_updated_at_column();