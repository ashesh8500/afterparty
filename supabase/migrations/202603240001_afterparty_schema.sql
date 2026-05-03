create extension if not exists pgcrypto;

create type public.presence_status as enum ('offline', 'online', 'in_room', 'invisible');
create type public.visibility_mode as enum ('visible', 'invisible');
create type public.room_privacy as enum ('open', 'knock', 'invite_only', 'locked');
create type public.room_status as enum ('active', 'idle', 'ended');
create type public.room_role as enum ('owner', 'moderator', 'member');
create type public.friend_request_status as enum ('pending', 'accepted', 'rejected', 'cancelled');
create type public.room_invite_status as enum ('pending', 'accepted', 'declined', 'revoked');
create type public.room_knock_status as enum ('pending', 'accepted', 'rejected', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  display_name text,
  avatar_path text,
  avatar_url text,
  vibe text,
  presence_status public.presence_status not null default 'offline',
  visibility_mode public.visibility_mode not null default 'visible',
  current_room_id uuid,
  last_seen_at timestamptz,
  notification_preferences jsonb not null default '{"invites": true, "knocks": true, "friendActivity": true}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_username_format check (username is null or username ~ '^[a-z0-9_]{3,24}$')
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 48),
  privacy public.room_privacy not null default 'open',
  status public.room_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  last_activity_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz
);

alter table public.profiles
  add constraint profiles_current_room_id_fkey
  foreign key (current_room_id)
  references public.rooms (id)
  on delete set null;

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_one_id uuid not null references public.profiles (id) on delete cascade,
  user_two_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  constraint friendships_distinct_users check (user_one_id <> user_two_id),
  constraint friendships_unique_pair unique (user_one_id, user_two_id)
);

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status public.friend_request_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now()),
  responded_at timestamptz,
  constraint friend_requests_distinct_users check (sender_id <> receiver_id)
);

create unique index friend_requests_pending_pair_idx
  on public.friend_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'pending';

create table public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.room_role not null default 'member',
  joined_at timestamptz not null default timezone('utc', now()),
  last_seen_at timestamptz not null default timezone('utc', now()),
  left_at timestamptz
);

create unique index room_members_active_idx
  on public.room_members (room_id, user_id)
  where left_at is null;

create table public.room_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  status public.room_invite_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now()),
  responded_at timestamptz,
  constraint room_invites_no_self check (sender_id <> recipient_id),
  constraint room_invites_unique_pair unique (room_id, recipient_id)
);

create table public.room_knocks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  responder_id uuid references public.profiles (id) on delete set null,
  status public.room_knock_status not null default 'pending',
  created_at timestamptz not null default timezone('utc', now()),
  responded_at timestamptz,
  constraint room_knocks_unique_pending unique (room_id, requester_id, status)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  kind text not null default 'text' check (kind = 'text'),
  metadata jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique,
  platform text not null,
  device_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  type text not null,
  payload jsonb,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create trigger rooms_set_updated_at
before update on public.rooms
for each row
execute function public.set_updated_at();

create trigger push_tokens_set_updated_at
before update on public.push_tokens
for each row
execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  email_name text;
begin
  email_name := split_part(coalesce(new.email, 'friend'), '@', 1);

  insert into public.profiles (id, display_name)
  values (new.id, email_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

create or replace function public.friendship_exists(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships
    where (user_one_id = least(p_user_a, p_user_b) and user_two_id = greatest(p_user_a, p_user_b))
       or (user_one_id = greatest(p_user_a, p_user_b) and user_two_id = least(p_user_a, p_user_b))
  );
$$;

create or replace function public.user_can_manage_room(p_room_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.rooms r
    where r.id = p_room_id
      and r.host_id = p_user_id
      and r.ended_at is null
  ) or exists (
    select 1
    from public.room_members rm
    where rm.room_id = p_room_id
      and rm.user_id = p_user_id
      and rm.left_at is null
      and rm.role in ('owner', 'moderator')
  );
$$;

create or replace function public.user_can_view_room(p_room_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  with target_room as (
    select *
    from public.rooms
    where id = p_room_id
      and ended_at is null
  )
  select exists (
    select 1
    from target_room r
    where r.host_id = p_user_id
       or public.user_can_manage_room(r.id, p_user_id)
       or exists (
         select 1 from public.room_members rm
         where rm.room_id = r.id
           and rm.user_id = p_user_id
           and rm.left_at is null
       )
       or (
         r.privacy in ('open', 'knock')
         and public.friendship_exists(r.host_id, p_user_id)
       )
       or exists (
         select 1 from public.room_invites ri
         where ri.room_id = r.id
           and ri.recipient_id = p_user_id
           and ri.status in ('pending', 'accepted')
       )
       or exists (
         select 1 from public.room_knocks rk
         where rk.room_id = r.id
           and rk.requester_id = p_user_id
           and rk.status = 'accepted'
       )
  );
$$;

create or replace function public.user_can_join_room(p_room_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  with target_room as (
    select *
    from public.rooms
    where id = p_room_id
      and ended_at is null
  )
  select exists (
    select 1
    from target_room r
    where r.host_id = p_user_id
       or exists (
         select 1 from public.room_members rm
         where rm.room_id = r.id
           and rm.user_id = p_user_id
           and rm.left_at is null
       )
       or (
         r.privacy = 'open'
         and public.friendship_exists(r.host_id, p_user_id)
       )
       or exists (
         select 1 from public.room_invites ri
         where ri.room_id = r.id
           and ri.recipient_id = p_user_id
           and ri.status in ('pending', 'accepted')
       )
       or exists (
         select 1 from public.room_knocks rk
         where rk.room_id = r.id
           and rk.requester_id = p_user_id
           and rk.status = 'accepted'
       )
  );
$$;

create or replace function public.room_access_snapshot(p_room_id uuid)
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
  with viewer as (
    select auth.uid() as user_id
  ),
  target_room as (
    select r.*
    from public.rooms r
    where r.id = p_room_id
  )
  select
    r.id as room_id,
    r.name as room_name,
    r.privacy,
    r.host_id,
    public.user_can_view_room(r.id, v.user_id) as can_view,
    public.user_can_join_room(r.id, v.user_id) as can_join,
    public.user_can_manage_room(r.id, v.user_id) as can_manage,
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
        and ri.recipient_id = v.user_id
      order by ri.created_at desc
      limit 1
    ) as invite_status,
    (
      select rk.status
      from public.room_knocks rk
      where rk.room_id = r.id
        and rk.requester_id = v.user_id
      order by rk.created_at desc
      limit 1
    ) as knock_status
  from target_room r
  cross join viewer v;
$$;

create or replace function public.request_friend(p_receiver_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  request_id uuid;
  sender_id uuid := auth.uid();
begin
  if sender_id is null then
    raise exception 'Authentication required';
  end if;

  if sender_id = p_receiver_id then
    raise exception 'You cannot friend yourself';
  end if;

  if public.friendship_exists(sender_id, p_receiver_id) then
    raise exception 'You are already friends';
  end if;

  select id
  into request_id
  from public.friend_requests
  where status = 'pending'
    and (
      (sender_id = auth.uid() and receiver_id = p_receiver_id)
      or (sender_id = p_receiver_id and receiver_id = auth.uid())
    )
  limit 1;

  if request_id is not null then
    return request_id;
  end if;

  insert into public.friend_requests (sender_id, receiver_id)
  values (sender_id, p_receiver_id)
  returning id into request_id;

  return request_id;
end;
$$;

create or replace function public.respond_to_friend_request(p_request_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  request_row public.friend_requests%rowtype;
  viewer_id uuid := auth.uid();
  first_id uuid;
  second_id uuid;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into request_row
  from public.friend_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Friend request not found';
  end if;

  if request_row.receiver_id <> viewer_id and request_row.sender_id <> viewer_id then
    raise exception 'Not allowed';
  end if;

  update public.friend_requests
  set
    status = case when p_accept then 'accepted' else 'rejected' end,
    responded_at = timezone('utc', now())
  where id = p_request_id;

  if p_accept then
    first_id := least(request_row.sender_id, request_row.receiver_id);
    second_id := greatest(request_row.sender_id, request_row.receiver_id);

    insert into public.friendships (user_one_id, user_two_id)
    values (first_id, second_id)
    on conflict (user_one_id, user_two_id) do nothing;
  end if;

  return true;
end;
$$;

create or replace function public.record_presence(
  p_state public.presence_status,
  p_room_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  effective_state public.presence_status;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  select
    case
      when visibility_mode = 'invisible' and p_state <> 'offline' then 'invisible'::public.presence_status
      else p_state
    end
  into effective_state
  from public.profiles
  where id = viewer_id;

  update public.profiles
  set
    presence_status = coalesce(effective_state, p_state),
    current_room_id = case when coalesce(effective_state, p_state) = 'in_room' then p_room_id else null end,
    last_seen_at = timezone('utc', now())
  where id = viewer_id;

  return true;
end;
$$;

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
    presence_status = case when visibility_mode = 'invisible' then 'invisible' else 'in_room' end,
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

create or replace function public.enter_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.user_can_join_room(p_room_id, viewer_id) then
    raise exception 'Not allowed to join this room';
  end if;

  update public.room_members
  set
    left_at = null,
    last_seen_at = timezone('utc', now())
  where room_id = p_room_id
    and user_id = viewer_id
    and left_at is null;

  if not found then
    insert into public.room_members (room_id, user_id)
    values (p_room_id, viewer_id)
    on conflict do nothing;
  end if;

  update public.rooms
  set
    status = 'active',
    ended_at = null,
    last_activity_at = timezone('utc', now())
  where id = p_room_id;

  perform public.record_presence('in_room', p_room_id);

  return true;
end;
$$;

create or replace function public.leave_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  remaining_count integer;
  next_presence public.presence_status;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  update public.room_members
  set
    left_at = timezone('utc', now()),
    last_seen_at = timezone('utc', now())
  where room_id = p_room_id
    and user_id = viewer_id
    and left_at is null;

  select count(*)
  into remaining_count
  from public.room_members
  where room_id = p_room_id
    and left_at is null;

  update public.rooms
  set
    last_activity_at = timezone('utc', now()),
    status = case when remaining_count = 0 then 'ended' else status end,
    ended_at = case when remaining_count = 0 then timezone('utc', now()) else ended_at end
  where id = p_room_id;

  select case when visibility_mode = 'invisible' then 'invisible'::public.presence_status else 'online'::public.presence_status end
  into next_presence
  from public.profiles
  where id = viewer_id;

  perform public.record_presence(next_presence, null);

  return true;
end;
$$;

create or replace function public.knock_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  room_row public.rooms%rowtype;
  knock_id uuid;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into room_row
  from public.rooms
  where id = p_room_id;

  if not found then
    raise exception 'Room not found';
  end if;

  if room_row.privacy <> 'knock' then
    raise exception 'This room does not accept knocks';
  end if;

  if not public.friendship_exists(room_row.host_id, viewer_id) then
    raise exception 'Only friends can knock';
  end if;

  select id
  into knock_id
  from public.room_knocks
  where room_id = p_room_id
    and requester_id = viewer_id
    and status in ('pending', 'accepted')
  order by created_at desc
  limit 1;

  if knock_id is not null then
    return knock_id;
  end if;

  insert into public.room_knocks (room_id, requester_id)
  values (p_room_id, viewer_id)
  returning id into knock_id;

  return knock_id;
end;
$$;

create or replace function public.respond_to_knock(p_knock_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  knock_row public.room_knocks%rowtype;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into knock_row
  from public.room_knocks
  where id = p_knock_id
  for update;

  if not found then
    raise exception 'Knock not found';
  end if;

  if not public.user_can_manage_room(knock_row.room_id, viewer_id) then
    raise exception 'Not allowed';
  end if;

  update public.room_knocks
  set
    status = case when p_accept then 'accepted' else 'rejected' end,
    responder_id = viewer_id,
    responded_at = timezone('utc', now())
  where id = p_knock_id;

  return true;
end;
$$;

create or replace function public.send_room_invites(p_room_id uuid, p_recipient_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  affected_count integer;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.user_can_manage_room(p_room_id, viewer_id) then
    raise exception 'Not allowed';
  end if;

  insert into public.room_invites (room_id, sender_id, recipient_id, status)
  select p_room_id, viewer_id, recipient_id, 'pending'
  from unnest(coalesce(p_recipient_ids, '{}')) as recipient_id
  where recipient_id <> viewer_id
  on conflict (room_id, recipient_id)
  do update set
    sender_id = excluded.sender_id,
    status = 'pending',
    responded_at = null,
    created_at = timezone('utc', now());

  get diagnostics affected_count = row_count;
  return affected_count;
end;
$$;

create or replace function public.respond_to_invite(p_invite_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer_id uuid := auth.uid();
  invite_row public.room_invites%rowtype;
begin
  if viewer_id is null then
    raise exception 'Authentication required';
  end if;

  select *
  into invite_row
  from public.room_invites
  where id = p_invite_id
  for update;

  if not found then
    raise exception 'Invite not found';
  end if;

  if invite_row.recipient_id <> viewer_id and invite_row.sender_id <> viewer_id and not public.user_can_manage_room(invite_row.room_id, viewer_id) then
    raise exception 'Not allowed';
  end if;

  update public.room_invites
  set
    status = case when p_accept then 'accepted' else 'declined' end,
    responded_at = timezone('utc', now())
  where id = p_invite_id;

  return true;
end;
$$;

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_requests enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_invites enable row level security;
alter table public.room_knocks enable row level security;
alter table public.messages enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notification_events enable row level security;

create policy "profiles_select_authenticated"
  on public.profiles
  for select
  to authenticated
  using (true);

create policy "profiles_update_self"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "friendships_select_participants"
  on public.friendships
  for select
  to authenticated
  using (user_one_id = auth.uid() or user_two_id = auth.uid());

create policy "friend_requests_select_participants"
  on public.friend_requests
  for select
  to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "friend_requests_insert_sender"
  on public.friend_requests
  for insert
  to authenticated
  with check (sender_id = auth.uid() and receiver_id <> auth.uid());

create policy "friend_requests_update_participants"
  on public.friend_requests
  for update
  to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid())
  with check (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "rooms_select_visible"
  on public.rooms
  for select
  to authenticated
  using (public.user_can_view_room(id, auth.uid()));

create policy "rooms_insert_host"
  on public.rooms
  for insert
  to authenticated
  with check (host_id = auth.uid());

create policy "rooms_update_managers"
  on public.rooms
  for update
  to authenticated
  using (public.user_can_manage_room(id, auth.uid()))
  with check (public.user_can_manage_room(id, auth.uid()));

create policy "room_members_select_visible"
  on public.room_members
  for select
  to authenticated
  using (public.user_can_view_room(room_id, auth.uid()));

create policy "room_members_insert_self"
  on public.room_members
  for insert
  to authenticated
  with check (user_id = auth.uid() and public.user_can_join_room(room_id, auth.uid()));

create policy "room_members_update_self_or_manager"
  on public.room_members
  for update
  to authenticated
  using (user_id = auth.uid() or public.user_can_manage_room(room_id, auth.uid()))
  with check (user_id = auth.uid() or public.user_can_manage_room(room_id, auth.uid()));

create policy "room_invites_select_participants"
  on public.room_invites
  for select
  to authenticated
  using (
    recipient_id = auth.uid()
    or sender_id = auth.uid()
    or public.user_can_manage_room(room_id, auth.uid())
  );

create policy "room_invites_insert_managers"
  on public.room_invites
  for insert
  to authenticated
  with check (sender_id = auth.uid() and public.user_can_manage_room(room_id, auth.uid()));

create policy "room_invites_update_participants"
  on public.room_invites
  for update
  to authenticated
  using (
    recipient_id = auth.uid()
    or sender_id = auth.uid()
    or public.user_can_manage_room(room_id, auth.uid())
  )
  with check (
    recipient_id = auth.uid()
    or sender_id = auth.uid()
    or public.user_can_manage_room(room_id, auth.uid())
  );

create policy "room_knocks_select_related"
  on public.room_knocks
  for select
  to authenticated
  using (requester_id = auth.uid() or public.user_can_manage_room(room_id, auth.uid()));

create policy "room_knocks_insert_requester"
  on public.room_knocks
  for insert
  to authenticated
  with check (requester_id = auth.uid());

create policy "room_knocks_update_related"
  on public.room_knocks
  for update
  to authenticated
  using (requester_id = auth.uid() or public.user_can_manage_room(room_id, auth.uid()))
  with check (requester_id = auth.uid() or public.user_can_manage_room(room_id, auth.uid()));

create policy "messages_select_visible"
  on public.messages
  for select
  to authenticated
  using (public.user_can_view_room(room_id, auth.uid()));

create policy "messages_insert_sender"
  on public.messages
  for insert
  to authenticated
  with check (sender_id = auth.uid() and public.user_can_view_room(room_id, auth.uid()));

create policy "push_tokens_select_self"
  on public.push_tokens
  for select
  to authenticated
  using (user_id = auth.uid());

create policy "push_tokens_insert_self"
  on public.push_tokens
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "push_tokens_update_self"
  on public.push_tokens
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notification_events_select_self"
  on public.notification_events
  for select
  to authenticated
  using (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatar_public_read"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'avatars');

create policy "avatar_upload_own_folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatar_update_own_folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'friend_requests'
  ) then
    alter publication supabase_realtime add table public.friend_requests;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'friendships'
  ) then
    alter publication supabase_realtime add table public.friendships;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_members'
  ) then
    alter publication supabase_realtime add table public.room_members;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_invites'
  ) then
    alter publication supabase_realtime add table public.room_invites;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_knocks'
  ) then
    alter publication supabase_realtime add table public.room_knocks;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;
