import type { RaffleEntryReason, RaffleLine } from '../types/raffle';

export const REASON_LABELS: Record<RaffleEntryReason, string> = {
  WEEKLY_RACE: 'Weekly race',
  SPECIAL_EVENT: 'Special event',
  FIRST_RACE: 'First race with W2W',
  STREAK: '5 weekly races in a row',
  ADJUSTMENT: 'Adjustment',
};

/** What a line says it was for: the race or event, else the admin's reason. */
export function lineTitle(line: RaffleLine): string {
  if (line.reason === 'ADJUSTMENT') return line.note ?? REASON_LABELS.ADJUSTMENT;
  return line.eventTitle ?? REASON_LABELS[line.reason];
}

export function formatEntries(entries: number): string {
  return entries > 0 ? `+${entries}` : String(entries);
}

/** The dates on this page are whole days in UTC, like the cutoffs the backend stores. */
const DAY_MS = 86_400_000;

export function toStartIso(date: string): string {
  return `${date}T00:00:00.000Z`;
}

/** A last day picked by an admin, inclusive: the stored end is the start of the day after. */
export function toEndIso(lastDay: string): string {
  return new Date(Date.parse(`${lastDay}T00:00:00.000Z`) + DAY_MS).toISOString();
}

export function fromStartIso(iso: string): string {
  return iso.slice(0, 10);
}

export function fromEndIso(iso: string): string {
  return new Date(Date.parse(iso) - DAY_MS).toISOString().slice(0, 10);
}

/** `count` seasons of about equal length between two days (both inclusive), as the last day of each. */
export function evenSeasonEnds(firstDay: string, lastDay: string, count: number): string[] {
  const start = Date.parse(`${firstDay}T00:00:00.000Z`);
  const end = Date.parse(`${lastDay}T00:00:00.000Z`) + DAY_MS;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const totalDays = Math.round((end - start) / DAY_MS);
  return Array.from({ length: count }, (_, i) => {
    const days = i === count - 1 ? totalDays : Math.round((totalDays * (i + 1)) / count);
    return new Date(start + days * DAY_MS - DAY_MS).toISOString().slice(0, 10);
  });
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Which entries a draw counts, in words: a season's own entries, or the whole year. */
export function drawPeriod(draw: { kind: 'QUARTERLY' | 'YEARLY'; countsFrom: string; cutoffAt: string }): string {
  const lastDay = formatDay(fromEndIso(draw.cutoffAt));
  return draw.kind === 'YEARLY'
    ? `All entries of the year, up to ${lastDay}`
    : `Entries from ${formatDay(draw.countsFrom)} to ${lastDay}`;
}

/** Whole days from now until `iso` (negative once passed). */
export function daysUntil(iso: string, now = Date.now()): number {
  return Math.ceil((Date.parse(iso) - now) / DAY_MS);
}
