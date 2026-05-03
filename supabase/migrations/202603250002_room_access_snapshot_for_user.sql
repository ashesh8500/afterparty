create or replace function public.room_access_snapshot_for_user(
  p_room_id uuid,
  p_user_id uuid
)
returns table (
  room_id uuid,
  room_name text,
  privacy public.room_privacy,
  host_id uuid,
  can_view boolean,
  can_join boolean,
  can_manage boolean,
  occupancy integer,
  invite_status public.room_invite_status,
  knock_status public.room_knock_status
)
language sql
security definer
stable
set search_path = public
as $$
  with target_room as (
    select r.*
    from public.rooms r
    where r.id = p_room_id
  )
  select
    r.id as room_id,
    r.name as room_name,
    r.privacy,
    r.host_id,
    public.user_can_view_room(r.id, p_user_id) as can_view,
    public.user_can_join_room(r.id, p_user_id) as can_join,
    public.user_can_manage_room(r.id, p_user_id) as can_manage,
    (
      select count(*)
      from public.room_members rm
      where rm.room_id = r.id
        and rm.left_at is null
    )::int as occupancy,
    (
      select ri.status
      from public.room_invites ri
      where ri.room_id = r.id
        and ri.recipient_id = p_user_id
      order by ri.created_at desc
      limit 1
    ) as invite_status,
    (
      select rk.status
      from public.room_knocks rk
      where rk.room_id = r.id
        and rk.requester_id = p_user_id
      order by rk.created_at desc
      limit 1
    ) as knock_status
  from target_room r;
$$;

revoke all on function public.room_access_snapshot_for_user(uuid, uuid) from public;
revoke all on function public.room_access_snapshot_for_user(uuid, uuid) from anon;
revoke all on function public.room_access_snapshot_for_user(uuid, uuid) from authenticated;
grant execute on function public.room_access_snapshot_for_user(uuid, uuid) to service_role;
