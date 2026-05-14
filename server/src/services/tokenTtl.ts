/** Parse short TTL like 15m, 7d, 24h to milliseconds */
export function parseDurationToMs(s: string): number {
  const m = /^(\d+)([smhd])$/.exec(s.trim());
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(m[1]);
  const u = m[2];
  const mult =
    u === "s" ? 1000 : u === "m" ? 60_000 : u === "h" ? 3_600_000 : 86_400_000;
  return n * mult;
}
