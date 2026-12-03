// Keeps the prefix and tail of a SID so list items stay on one line while remaining recognizable.
export function shortSid(sid: string): string {
  return sid.length > 18 ? `${sid.slice(0, 8)}…${sid.slice(-6)}` : sid
}
