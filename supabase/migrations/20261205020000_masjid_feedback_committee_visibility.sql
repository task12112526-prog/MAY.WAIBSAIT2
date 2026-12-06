begin;

drop policy if exists masjid_feedback_read on public.masjid_feedback;

create policy masjid_feedback_read on public.masjid_feedback for select to authenticated
  using (
    created_by = auth.uid()
    or public.has_masjid_role(array['admin', 'committee'])
    or (
      recipient_role = auth.jwt() -> 'app_metadata' ->> 'role'
      and (recipient_user_id is null or recipient_user_id = auth.uid())
    )
  );

commit;
