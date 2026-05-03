import type { Database, NotificationPreferences, Profile, VisibilityMode } from '@/src/types/database';
import { supabase } from '@/src/lib/supabase/client';
import { uploadAvatar } from '@/src/lib/supabase/storage';

type SaveProfileInput = {
  userId: string;
  displayName: string;
  username: string;
  vibe?: string;
  avatarBase64?: string | null;
  avatarExtension?: string;
};

export async function fetchProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();

  if (error) throw error;
  return data;
}

export async function saveProfile(input: SaveProfileInput) {
  let avatarPath: string | null = null;
  let avatarUrl: string | null = null;

  if (input.avatarBase64) {
    const uploaded = await uploadAvatar(input.userId, input.avatarBase64, input.avatarExtension ?? 'jpg');
    avatarPath = uploaded.path;
    avatarUrl = uploaded.publicUrl;
  }

  const updates: Database['public']['Tables']['profiles']['Update'] = {
    display_name: input.displayName.trim(),
    username: input.username.trim().toLowerCase(),
    vibe: input.vibe?.trim() || null,
    ...(avatarPath ? { avatar_path: avatarPath, avatar_url: avatarUrl } : {}),
  };

  const { data, error } = await supabase.from('profiles').update(updates).eq('id', input.userId).select('*').single();

  if (error) throw error;
  return data;
}

export async function updateVisibilityMode(userId: string, mode: VisibilityMode) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ visibility_mode: mode, presence_status: mode === 'invisible' ? 'invisible' : 'online' })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function updateNotificationPreferences(
  userId: string,
  notificationPreferences: NotificationPreferences,
) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ notification_preferences: notificationPreferences })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}
