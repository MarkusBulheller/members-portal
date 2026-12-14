/** "Use live figures" and the live view: the pace and fuel figures measured in the stints actually driven (live telemetry).
 * The planner sizes every stint that hasn't finished as a full tank at its driver's pace, so new figures are
 * all a re-plan needs; the plan page runs its normal plan calculation with them for the preview. Pure, so it
 * can be tested on its own. */

/** A driver's own figures are used once they have this many clean laps; otherwise the team's. */
export const MIN_CLEAN_LAPS_PER_DRIVER = 3;

/** The plan works with the live numbers once the car has this many clean laps (fewer would be noise). */
export const MIN_CLEAN_LAPS_LIVE = 5;

export interface StintPace {
  driverUserId: string | null;
  avgLapTime: number | null;
  cleanLaps: number;
  fuelPerLap: number | null;
  fuelPerLapSource: 'real' | 'estimated' | null;
  laps: number;
}

export interface Pace {
  lapTime: number | null;
  cleanLaps: number;
  fuelPerLap: number | null;
  fuelPerLapSource: 'real' | 'estimated' | null;
}

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Pools stints into one pace: lap time weighted by clean laps, fuel by laps, real fuel readings over
 * estimated ones (same rule as the backend's history). */
export function poolPace(stints: StintPace[]): Pace {
  let timeSum = 0;
  let cleanLaps = 0;
  for (const s of stints) {
    if (s.avgLapTime === null || s.cleanLaps === 0) continue;
    timeSum += s.avgLapTime * s.cleanLaps;
    cleanLaps += s.cleanLaps;
  }
  const withFuel = stints.filter((s) => s.fuelPerLap !== null && s.laps > 0);
  const real = withFuel.filter((s) => s.fuelPerLapSource === 'real');
  const used = real.length > 0 ? real : withFuel;
  const fuelLaps = used.reduce((n, s) => n + s.laps, 0);
  return {
    lapTime: cleanLaps > 0 ? round(timeSum / cleanLaps, 3) : null,
    cleanLaps,
    fuelPerLap: fuelLaps > 0 ? round(used.reduce((n, s) => n + (s.fuelPerLap as number) * s.laps, 0) / fuelLaps, 3) : null,
    fuelPerLapSource: used.length === 0 ? null : real.length > 0 ? 'real' : 'estimated',
  };
}

/** The team's pace, and each driver's own where they have enough clean laps. */
export function actualPace(stints: StintPace[]): { team: Pace; drivers: Map<string, Pace> } {
  const byDriver = new Map<string, StintPace[]>();
  for (const s of stints) {
    if (!s.driverUserId) continue;
    byDriver.set(s.driverUserId, [...(byDriver.get(s.driverUserId) ?? []), s]);
  }
  const drivers = new Map<string, Pace>();
  for (const [userId, own] of byDriver) {
    const pace = poolPace(own);
    if (pace.cleanLaps >= MIN_CLEAN_LAPS_PER_DRIVER) drivers.set(userId, pace);
  }
  return { team: poolPace(stints), drivers };
}

/** The planner's fuel setting is the NORMAL use per lap; it takes the planned saving off on top. The
 * measured use already includes whatever saving was driven, so it is stored scaled back up: then the
 * plan's use after its saving equals what was measured. */
export function normalUsageFromMeasured(measuredPerLap: number, savePercent: number): number {
  const factor = 1 - Math.min(Math.max(savePercent, 0), 50) / 100;
  return round(measuredPerLap / factor, 3);
}

/** Key of a driver's live pace in one kind of conditions. */
export function livePaceKey(userId: string, wet: boolean): string {
  return `${userId}|${wet ? 'wet' : 'dry'}`;
}

export interface LiveDriverPace extends Pace {
  userId: string;
  wet: boolean;
  lapTime: number;
}

/** Live numbers: each driver's own pace, separately for the dry and the wet stints they drove, once there are
 * MIN_CLEAN_LAPS_LIVE clean laps of it. A driver's measured numbers only ever stand in for that same driver in
 * the same conditions; stints in unknown conditions don't count. */
export function liveDriverPace(stints: (StintPace & { wet: boolean | null })[]): LiveDriverPace[] {
  const groups = new Map<string, { userId: string; wet: boolean; stints: StintPace[] }>();
  for (const s of stints) {
    if (!s.driverUserId || s.wet === null) continue;
    const key = livePaceKey(s.driverUserId, s.wet);
    const group = groups.get(key) ?? { userId: s.driverUserId, wet: s.wet, stints: [] };
    group.stints.push(s);
    groups.set(key, group);
  }
  const result: LiveDriverPace[] = [];
  for (const { userId, wet, stints: own } of groups.values()) {
    const pace = poolPace(own);
    if (pace.lapTime !== null && pace.cleanLaps >= MIN_CLEAN_LAPS_LIVE) result.push({ ...pace, lapTime: pace.lapTime, userId, wet });
  }
  return result;
}
