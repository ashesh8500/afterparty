-- After creating two real auth users through the app, replace the UUIDs below
-- and run this script in the Supabase SQL editor to seed a two-user demo graph.

-- Example:
-- select id, email from auth.users;

do $$
declare
  user_a uuid := '00000000-0000-0000-0000-000000000001';
  user_b uuid := '00000000-0000-0000-0000-000000000002';
  seeded_room uuid;
begin
  if user_a = '00000000-0000-0000-0000-000000000001'::uuid then
    raise notice 'Replace the demo UUIDs in supabase/seed_demo.sql before running.';
    return;
  end if;

  insert into public.friendships (user_one_id, user_two_id)
  values (least(user_a, user_b), greatest(user_a, user_b))
  on conflict do nothing;

  insert into public.rooms (host_id, name, privacy)
  values (user_a, 'Seeded Couch Circle', 'open')
  returning id into seeded_room;

  insert into public.room_members (room_id, user_id, role)
  values (seeded_room, user_a, 'owner')
  on conflict do nothing;

  update public.profiles
  set
    display_name = coalesce(display_name, 'Demo Host'),
    username = coalesce(username, 'demo_host')
  where id = user_a;

  update public.profiles
  set
    display_name = coalesce(display_name, 'Demo Friend'),
    username = coalesce(username, 'demo_friend')
  where id = user_b;

  insert into public.room_invites (room_id, sender_id, recipient_id, status)
  values (seeded_room, user_a, user_b, 'pending')
  on conflict (room_id, recipient_id) do nothing;
end
$$;
