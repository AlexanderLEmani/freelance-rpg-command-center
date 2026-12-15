export function levelFloor(level: number): number {
  return 50 * (level - 1) * level;
}
export function progression(xp: number) {
  const level = Math.floor((1 + Math.sqrt(1 + 8 * xp / 100)) / 2);
  const floor = levelFloor(level);
  const next = levelFloor(level + 1);
  return { xp, level, skillPoints: level - 1, currentLevelXp: xp - floor, nextLevelXp: next - floor };
}
export function streak(days: string[], today: string): number {
  const completed = new Set(days);
  let cursor = today;
  const previous = (day: string) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0,10); };
  if (!completed.has(cursor)) cursor = previous(cursor);
  let count = 0;
  while (completed.has(cursor)) { count++; cursor = previous(cursor); }
  return count;
}
