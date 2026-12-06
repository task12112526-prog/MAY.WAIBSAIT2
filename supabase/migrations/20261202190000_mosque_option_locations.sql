begin;

create sequence public.mosque_code_seq;

alter table public.mosque_registrations
  add column mosque_code text unique;

update public.mosque_registrations
set mosque_code = 'MSJ-' || lpad(nextval('public.mosque_code_seq')::text, 6, '0')
where mosque_code is null;

alter table public.mosque_registrations
  alter column mosque_code set default ('MSJ-' || lpad(nextval('public.mosque_code_seq')::text, 6, '0')),
  alter column mosque_code set not null;

alter sequence public.mosque_code_seq owned by public.mosque_registrations.mosque_code;
grant usage, select on sequence public.mosque_code_seq to authenticated;

drop function if exists public.list_mosque_options();

create function public.list_mosque_options()
returns table(
  id uuid,
  name text,
  mosque_code text,
  registration_number text,
  address text,
  area_path_en text,
  area_path_ur text
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive accessible_mosques as (
    select mosque.id, mosque.name, mosque.mosque_code, mosque.registration_number,
      mosque.address, mosque.administrative_area_id
    from public.mosque_registrations mosque
    where auth.uid() is not null
      and public.has_masjid_role(array['admin', 'mosque_manager', 'accountant', 'property_manager', 'imam', 'committee', 'tenant', 'worshipper'])
      and public.has_masjid_access(mosque.id)
  ),
  area_paths as (
    select mosque.id as mosque_id, area.parent_id, area.name_en::text as path_en,
      coalesce(area.name_ur, area.name_en)::text as path_ur, 0 as depth
    from accessible_mosques mosque
    join public.administrative_areas area on area.id = mosque.administrative_area_id
    union all
    select path.mosque_id, parent.parent_id,
      parent.name_en || ' / ' || path.path_en,
      coalesce(parent.name_ur, parent.name_en) || ' / ' || path.path_ur,
      path.depth + 1
    from area_paths path
    join public.administrative_areas parent on parent.id = path.parent_id
  ),
  full_area_paths as (
    select distinct on (mosque_id) mosque_id, path_en, path_ur
    from area_paths
    order by mosque_id, depth desc
  )
  select mosque.id, mosque.name, mosque.mosque_code, mosque.registration_number,
    mosque.address, path.path_en, path.path_ur
  from accessible_mosques mosque
  left join full_area_paths path on path.mosque_id = mosque.id
  order by mosque.name;
$$;

revoke all on function public.list_mosque_options() from public, anon;
grant execute on function public.list_mosque_options() to authenticated;

commit;
