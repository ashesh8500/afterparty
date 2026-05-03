create or replace function public.create_room(
  p_name text,
  p_privacy public.room_privacy,
  p_invited_user_ids uuid[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  new_room_id uuid;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.rooms (host_id, name, privacy)
  values (viewer_id, trim(p_name), p_privacy)
  returning id into new_room_id;

  insert into public.room_members (room_id, user_id, role)
  values (new_room_id, viewer_id, 'owner');

  update public.profiles
  set
    current_room_id = new_room_id,
    presence_status = case
      when visibility_mode = 'invisible' then 'invisible'::public.presence_status
      else 'in_room'::public.presence_status
    end,
    last_seen_at = timezone('utc', now())
  where id = viewer_id;

  insert into public.room_invites (room_id, sender_id, recipient_id, status)
  select new_room_id, viewer_id, invited_id, 'pending'
  from unnest(coalesce(p_invited_user_ids, '{}')) as invited_id
  where invited_id <> viewer_id
  on conflict (room_id, recipient_id)
  do update set
    sender_id = excluded.sender_id,
    status = 'pending',
    responded_at = null,
    created_at = timezone('utc', now());

  return new_room_id;
end;
$$;
