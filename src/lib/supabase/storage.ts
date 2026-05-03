import { toByteArray } from 'base64-js';

import { supabase } from '@/src/lib/supabase/client';

export async function uploadAvatar(userId: string, base64: string, extension = 'jpg') {
  const bytes = toByteArray(base64);
  const path = `${userId}/${Date.now()}.${extension}`;

  const { error } = await supabase.storage.from('avatars').upload(path, bytes, {
    contentType: `image/${extension}`,
    upsert: true,
  });

  if (error) {
    throw error;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('avatars').getPublicUrl(path);

  return { path, publicUrl };
}
