import type { ActualStint, TeamTelemetry } from '../types/telemetry';

/** Live data this old (seconds) is shown as stale. */
export const STALE_AFTER_SECONDS = 30;

/** What the planner knows about one planned stint, for comparing it with the stint actually driven. */
export interface PlannedStintSummary {
  stintId: string;
  driverUserId: string | null;
  driverLabel: string;
  estLaps: number | null;
  lapTimeSeconds: number | null;
  fuelUsagePerLap: number | null;
  startMs: number | null;
}

export interface StintComparison {
  index: number;
  planned: PlannedStintSummary | null;
  actual: ActualStint | null;
  /** The actual driver is a known member and not the one planned for this stint. */
  driverMismatch: boolean;
}

/** Actual stint k is compared with planned stint k (in plan order). Every stint driven so far, plus the
 * next planned one. */
export function compareStints(planned: PlannedStintSummary[], actual: ActualStint[]): StintComparison[] {
  const count = Math.min(Math.max(actual.length + 1, 1), Math.max(planned.length, actual.length));
  return Array.from({ length: count }, (_, index) => {
    const p = planned[index] ?? null;
    const a = actual[index] ?? null;
    return {
      index,
      planned: p,
      actual: a,
      driverMismatch: Boolean(p && a && p.driverUserId && a.driverUserId && p.driverUserId !== a.driverUserId),
    };
  });
}

/** Wall-clock time of an iRacing session-clock moment, from the latest status (which says what the session
 * clock read when it arrived). Good to a second or two. */
export function sessionTimeToMs(telemetry: TeamTelemetry, sessionTime: number | null): number | null {
  const state = telemetry.state;
  if (!state || sessionTime === null) return null;
  return Date.parse(state.receivedAt) - (state.snapshot.session.sessionTime - sessionTime) * 1000;
}

/** The fuel is an estimate: from a team member watching, or marked so by the app. */
export function isFuelEstimated(telemetry: TeamTelemetry): boolean {
  const state = telemetry.state;
  if (!state) return false;
  return state.snapshot.status.fuel.source === 'estimated' || !state.reporterDriving;
}

/** Laps the fuel in the tank lasts at the current use (the app's own figure when it can't be worked out). */
export function lapsOfFuel(telemetry: TeamTelemetry): number | null {
  const fuel = telemetry.state?.snapshot.status.fuel;
  if (!fuel) return null;
  if (fuel.level !== null && fuel.avgPerLap) return fuel.level / fuel.avgPerLap;
  return fuel.lapsOfFuel;
}

/** How many laps the current fuel falls short of the planned end of the current stint (null when it
 * reaches it, or when it can't be told). */
export function fuelShortfall(lapsOfFuelLeft: number | null, plannedLapsLeft: number | null): number | null {
  if (lapsOfFuelLeft === null || plannedLapsLeft === null) return null;
  const short = plannedLapsLeft - lapsOfFuelLeft;
  return short > 0 ? Math.ceil(short * 10) / 10 : null;
}

/** Planned laps still to go in the stint being driven: its planned laps minus the laps it has done. */
export function plannedLapsLeft(comparison: StintComparison | undefined): number | null {
  if (!comparison?.planned?.estLaps || !comparison.actual) return null;
  return Math.max(0, comparison.planned.estLaps - comparison.actual.laps);
}

/** 1:42.871 */
export function formatLapTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '–';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

export function formatLiters(liters: number | null | undefined, digits = 1): string {
  return liters === null || liters === undefined || !Number.isFinite(liters) ? '–' : `${liters.toFixed(digits)} l`;
}

/** "2 s ago", "3 min ago" */
export function formatAge(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  return `${Math.round(seconds / 3600)} h ago`;
}
