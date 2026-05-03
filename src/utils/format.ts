import { formatDistanceToNowStrict } from 'date-fns';

import type { Profile, Room, RoomPrivacy } from '@/src/types/database';

export const privacyLabels: Record<RoomPrivacy, string> = {
  open: 'Open',
  knock: 'Knock',
  invite_only: 'Invite only',
  locked: 'Locked',
};

export function getInitials(profile?: Pick<Profile, 'display_name' | 'username'> | null) {
  const source = profile?.display_name || profile?.username || 'AP';
  return source
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function relativeNow(date?: string | null) {
  if (!date) return 'just now';
  return formatDistanceToNowStrict(new Date(date), { addSuffix: true });
}

export function roomOccupancyLabel(room: Pick<Room, 'name'>, names: string[], occupancy: number) {
  if (occupancy <= 1) return `${room.name} is warming up`;
  if (names.length === 0) return `${occupancy} people hanging out`;
  if (names.length === 1) return `${names[0]} is hanging out`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are hanging out`;
  return `${names[0]}, ${names[1]}, and ${occupancy - 2} others are hanging out`;
}
