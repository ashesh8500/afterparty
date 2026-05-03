import { createClient } from 'npm:@supabase/supabase-js@2.100.0';

import { corsHeaders } from '../_shared/cors.ts';

type NotificationType = 'room_invite' | 'room_knock' | 'room_knock_accepted' | 'friend_activity';

type NotificationPayload = {
  type: NotificationType;
  recipientIds: string[];
  roomId?: string;
  actorId?: string;
  title?: string;
  body?: string;
  data?: Record<string, string>;
};

type RoomAccessSnapshot = {
  can_view: boolean;
  can_manage: boolean;
  room_name: string;
};

function defaultCopy(input: {
  type: NotificationType;
  actorName: string;
  roomName?: string | null;
}) {
  const roomLabel = input.roomName ?? 'their room';

  switch (input.type) {
    case 'room_invite':
      return {
        title: `${input.actorName} invited you`,
        body: `Join ${roomLabel} on Afterparty.`,
      };
    case 'room_knock':
      return {
        title: `${input.actorName} is knocking`,
        body: `Let them into ${roomLabel}.`,
      };
    case 'room_knock_accepted':
      return {
        title: `${input.actorName} let you in`,
        body: `${roomLabel} is open for you now.`,
      };
    case 'friend_activity':
      return {
        title: `${input.actorName} started a room`,
        body: `Drop into ${roomLabel}.`,
      };
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authHeader = request.headers.get('Authorization');

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: 'Server configuration is incomplete.' }, { status: 500, headers: corsHeaders });
  }

  if (!authHeader) {
    return Response.json({ error: 'Missing authorization header.' }, { status: 401, headers: corsHeaders });
  }
  const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!accessToken) {
    return Response.json({ error: 'Missing bearer token.' }, { status: 401, headers: corsHeaders });
  }

  const body = (await request.json().catch(() => null)) as NotificationPayload | null;

  if (!body?.type || !Array.isArray(body.recipientIds) || body.recipientIds.length === 0) {
    return Response.json({ error: 'type and recipientIds are required.' }, { status: 400, headers: corsHeaders });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  const {
    data: userData,
    error: userError,
  } = await adminClient.auth.getUser(accessToken);
  const user = userData.user;

  if (userError || !user) {
    return Response.json(
      { error: userError?.message || 'Authentication failed.' },
      { status: 401, headers: corsHeaders },
    );
  }

  if (body.recipientIds.length > 32) {
    return Response.json({ error: 'Too many recipients.' }, { status: 400, headers: corsHeaders });
  }

  let roomName: string | null = null;

  if (body.roomId) {
    const { data: accessRows, error: accessError } = await adminClient.rpc('room_access_snapshot_for_user', {
      p_room_id: body.roomId,
      p_user_id: user.id,
    });

    if (accessError) {
      return Response.json({ error: accessError.message }, { status: 400, headers: corsHeaders });
    }

    const access = accessRows?.[0] as RoomAccessSnapshot | undefined;

    if (!access?.can_view) {
      return Response.json({ error: 'You cannot reference this room.' }, { status: 403, headers: corsHeaders });
    }

    if (body.type !== 'room_knock' && !access.can_manage) {
      return Response.json({ error: 'Only room managers can send this event.' }, { status: 403, headers: corsHeaders });
    }

    roomName = access.room_name;
  }

  const [{ data: actorProfile }, { data: recipientProfiles }, { data: pushTokens }] = await Promise.all([
    adminClient.from('profiles').select('display_name, username').eq('id', user.id).single(),
    adminClient
      .from('profiles')
      .select('id, notification_preferences')
      .in('id', body.recipientIds),
    adminClient
      .from('push_tokens')
      .select('user_id, token')
      .in('user_id', body.recipientIds)
      .eq('is_active', true),
  ]);

  const actorName = actorProfile?.display_name ?? actorProfile?.username ?? 'A friend';
  const copy = defaultCopy({
    type: body.type,
    actorName,
    roomName,
  });

  const filteredRecipientIds = (recipientProfiles ?? [])
    .filter((profile) => {
      if (body.type === 'room_invite') return profile.notification_preferences?.invites !== false;
      if (body.type === 'friend_activity') return profile.notification_preferences?.friendActivity !== false;
      return profile.notification_preferences?.knocks !== false;
    })
    .map((profile) => profile.id);

  if (!filteredRecipientIds.length) {
    return Response.json({ delivered: 0, queued: 0 }, { headers: corsHeaders });
  }

  await adminClient.from('notification_events').insert(
    filteredRecipientIds.map((recipientId) => ({
      user_id: recipientId,
      actor_id: user.id,
      room_id: body.roomId ?? null,
      type: body.type,
      payload: body.data ?? {},
    })),
  );

  const expoMessages = (pushTokens ?? [])
    .filter((token) => filteredRecipientIds.includes(token.user_id))
    .map((token) => ({
      to: token.token,
      sound: 'default',
      title: body.title ?? copy.title,
      body: body.body ?? copy.body,
      data: {
        type: body.type,
        roomId: body.roomId ?? '',
        ...(body.data ?? {}),
      },
    }));

  if (expoMessages.length) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(expoMessages),
    });
  }

  return Response.json(
    {
      delivered: expoMessages.length,
      queued: filteredRecipientIds.length,
    },
    { headers: corsHeaders },
  );
});
