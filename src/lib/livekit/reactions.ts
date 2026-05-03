export type ReactionPacket = {
  type: 'reaction';
  emoji: string;
};

export function encodeReactionPacket(emoji: string) {
  return new TextEncoder().encode(JSON.stringify({ type: 'reaction', emoji } satisfies ReactionPacket));
}

export function decodeReactionPacket(payload: Uint8Array) {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(payload)) as Partial<ReactionPacket>;
    if (parsed.type === 'reaction' && typeof parsed.emoji === 'string') {
      return parsed as ReactionPacket;
    }
  } catch {
    return null;
  }

  return null;
}
