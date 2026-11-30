alter table profiles
  add column if not exists about jsonb not null default '{}'::jsonb;

alter table profiles
  drop constraint if exists profiles_about_object;
alter table profiles
  add constraint profiles_about_object
  check (jsonb_typeof(about) = 'object');
