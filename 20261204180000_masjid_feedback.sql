begin;

create table public.masjid_feedback (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references public.mosque_registrations(id) on delete restrict,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  author_role text not null check (author_role in (
    'admin', 'mosque_manager', 'accountant', 'property_manager',
    'imam', 'committee', 'tenant', 'worshipper'
  )),
  category text not null check (category in (
    'imam_staff', 'mosque_administration', 'committee', 'other'
  )),
  subject text not null check (length(btrim(subject)) between 1 and 160),
  message text not null check (length(btrim(message)) between 1 and 3000),
  recipient_role text not null check (recipient_role in ('committee', 'mosque_manager')),
  recipient_user_id uuid,
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved')),
  response text check (response is null or length(btrim(response)) between 1 and 3000),
  responded_by uuid references auth.users(id) on delete set null,
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

create index masjid_feedback_mosque_created_idx
  on public.masjid_feedback(mosque_id, created_at desc);
create index masjid_feedback_recipient_status_idx
  on public.masjid_feedback(recipient_role, status, created_at desc);
create index masjid_feedback_author_created_idx
  on public.masjid_feedback(created_by, created_at desc);

create or replace function public.prepare_masjid_feedback()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_role text := auth.jwt() -> 'app_metadata' ->> 'role';
begin
  if auth.uid() is null or current_role not in (
    'admin', 'mosque_manager', 'accountant', 'property_manager',
    'imam', 'committee', 'tenant', 'worshipper'
  ) then
    raise exception 'An authenticated masjid account is required.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if new.created_by is distinct from auth.uid() then
      raise exception 'Feedback must be submitted by the signed-in user.' using errcode = '42501';
    end if;
    new.author_role := current_role;
    new.recipient_role := case
      when new.category in ('imam_staff', 'mosque_administration') then 'committee'
      else 'mosque_manager'
    end;
    new.recipient_user_id := null;
    if new.category = 'imam_staff' then
      select account.auth_user_id into new.recipient_user_id
      from public.mosque_committees committee
      join public.mosque_committee_members member
        on member.committee_id = committee.id
       and member.member_position = 'supervisor'
       and member.status = 'active'
      join public.masjid_member_accounts account
        on lower(btrim(account.email)) = lower(btrim(member.email))
       and account.role = 'committee'
       and account.mosque_id = new.mosque_id
       and account.auth_user_id is not null
      where committee.mosque_id = new.mosque_id
        and committee.status = 'active'
      limit 1;
    end if;
    new.status := 'open';
    new.response := null;
    new.responded_by := null;
    new.responded_at := null;
    return new;
  end if;

  if new.id is distinct from old.id
    or new.mosque_id is distinct from old.mosque_id
    or new.created_by is distinct from old.created_by
    or new.author_role is distinct from old.author_role
    or new.category is distinct from old.category
    or new.subject is distinct from old.subject
    or new.message is distinct from old.message
    or new.recipient_role is distinct from old.recipient_role
    or new.recipient_user_id is distinct from old.recipient_user_id
    or new.created_at is distinct from old.created_at then
    raise exception 'Feedback details cannot be changed after submission.' using errcode = '42501';
  end if;

  new.responded_by := auth.uid();
  new.responded_at := now();
  return new;
end;
$$;

create trigger masjid_feedback_prepare
before insert or update on public.masjid_feedback
for each row execute function public.prepare_masjid_feedback();

alter table public.masjid_feedback enable row level security;
revoke all on public.masjid_feedback from public, anon, authenticated;
grant select on public.masjid_feedback to authenticated;
grant insert (mosque_id, created_by, author_role, category, subject, message, recipient_role)
  on public.masjid_feedback to authenticated;
grant update (response, status) on public.masjid_feedback to authenticated;

create policy masjid_feedback_mosque_scope on public.masjid_feedback
  as restrictive for all to authenticated
  using (public.has_masjid_access(mosque_id))
  with check (public.has_masjid_access(mosque_id));

create policy masjid_feedback_read on public.masjid_feedback for select to authenticated
  using (
    created_by = auth.uid()
    or public.has_masjid_role(array['admin'])
    or (
      recipient_role = auth.jwt() -> 'app_metadata' ->> 'role'
      and (recipient_user_id is null or recipient_user_id = auth.uid())
    )
  );

create policy masjid_feedback_submit on public.masjid_feedback for insert to authenticated
  with check (
    created_by = auth.uid()
    and author_role = auth.jwt() -> 'app_metadata' ->> 'role'
  );

create policy masjid_feedback_respond on public.masjid_feedback for update to authenticated
  using (
    public.has_masjid_role(array['admin'])
    or (
      recipient_role = auth.jwt() -> 'app_metadata' ->> 'role'
      and (recipient_user_id is null or recipient_user_id = auth.uid())
    )
  )
  with check (
    public.has_masjid_role(array['admin'])
    or recipient_role = auth.jwt() -> 'app_metadata' ->> 'role'
  );

revoke all on function public.prepare_masjid_feedback() from public, anon, authenticated;

commit;
