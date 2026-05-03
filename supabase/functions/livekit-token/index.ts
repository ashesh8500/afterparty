import { createClient } from 'npm:@supabase/supabase-js@2.100.0';
import { AccessToken } from 'npm:livekit-server-sdk@2.15.0';

import { corsHeaders } from '../_shared/cors.ts';

type RoomAccessSnapshot = {
  room_id: string;
  room_name: string;
  privacy: 'open' | 'knock' | 'invite_only' | 'locked';
  host_id: string;
  can_view: boolean;
  can_join: boolean;
  can_manage: boolean;
  occupancy: number;
  invite_status: string | null;
  knock_status: string | null;
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const livekitApiKey = Deno.env.get('LIVEKIT_API_KEY') ?? '';
  const livekitApiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? '';
  const livekitUrl = Deno.env.get('LIVEKIT_URL') ?? '';
  const authHeader = request.headers.get('Authorization');

  if (!supabaseUrl || !serviceRoleKey || !livekitApiKey || !livekitApiSecret || !livekitUrl) {
    return Response.json(
      { error: 'Server configuration is incomplete.' },
      { status: 500, headers: corsHeaders },
    );
  }

  if (!authHeader) {
    return Response.json({ error: 'Missing authorization header.' }, { status: 401, headers: corsHeaders });
  }
  const accessToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!accessToken) {
    return Response.json({ error: 'Missing bearer token.' }, { status: 401, headers: corsHeaders });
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

  const body = await request.json().catch(() => null);
  const roomId = typeof body?.roomId === 'string' ? body.roomId : null;

  if (!roomId) {
    return Response.json({ error: 'roomId is required.' }, { status: 400, headers: corsHeaders });
  }

  const { data: accessRows, error: accessError } = await adminClient.rpc('room_access_snapshot_for_user', {
    p_room_id: roomId,
    p_user_id: user.id,
  });

  if (accessError) {
    return Response.json({ error: accessError.message }, { status: 400, headers: corsHeaders });
  }

  const access = accessRows?.[0] as RoomAccessSnapshot | undefined;

  if (!access?.can_join) {
    return Response.json(
      {
        error: 'Join denied.',
        reason:
          access?.privacy === 'knock' && access.knock_status !== 'accepted'
            ? 'knock_pending'
            : 'room_locked',
      },
      { status: 403, headers: corsHeaders },
    );
  }

  const [{ data: room }, { data: profile }] = await Promise.all([
    adminClient.from('rooms').select('id, name, privacy').eq('id', roomId).single(),
    adminClient
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .eq('id', user.id)
      .single(),
  ]);

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: user.id,
    name: profile?.display_name ?? profile?.username ?? user.email ?? 'Afterparty friend',
    metadata: JSON.stringify({
      username: profile?.username ?? null,
      avatarUrl: profile?.avatar_url ?? null,
    }),
  });

  token.addGrant({
    roomJoin: true,
    room: roomId,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  return Response.json(
    {
      token: await token.toJwt(),
      url: livekitUrl,
      room: {
        id: room?.id ?? roomId,
        name: room?.name ?? access.room_name,
        privacy: room?.privacy ?? access.privacy,
      },
    },
    {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    },
  );
});
