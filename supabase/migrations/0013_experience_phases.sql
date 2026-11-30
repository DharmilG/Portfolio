alter table experiences
  add column if not exists phases jsonb not null default '[]'::jsonb;

alter table experiences
  drop constraint if exists experiences_phases_array;
alter table experiences
  add constraint experiences_phases_array
  check (jsonb_typeof(phases) = 'array');
