export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
export const daysAgo = (days: number) => hoursAgo(days * 24);

export function uptimePercent(up: number, total: number): number | null {
  if (total === 0) return null;
  return Math.round((up / total) * 10_000) / 100;
}
