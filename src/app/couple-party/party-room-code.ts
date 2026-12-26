export const PARTY_ROOM_CODE = /^[0-9a-f]{32}$/;

export function extractRoomCode(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://')) {
      const param = new URL(trimmed).searchParams.get('room');
      if (param) return param.trim().toLowerCase();
    } else if (trimmed.includes('room=')) {
      const query = trimmed.includes('?') ? trimmed.slice(trimmed.indexOf('?') + 1) : trimmed;
      const param = new URLSearchParams(query).get('room');
      if (param) return param.trim().toLowerCase();
    }
  } catch {
    // Fall through to raw code normalization.
  }
  return trimmed.toLowerCase();
}
