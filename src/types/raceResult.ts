export interface RaceResultDriverStint {
  id: string;
  driverProfileId: string | null;
  iracingCustId: number;
  displayName: string;
  startingPosition: number | null;
  finishingPosition: number | null;
  averageLapTimeMs: number | null;
  bestLapTimeMs: number | null;
  incidents: number | null;
  lapsComplete: number | null;
}

export interface RaceResultLap {
  id: string;
  driverProfileId: string | null;
  iracingCustId: number;
  displayName: string;
  lapNumber: number;
  lapTimeMs: number | null;
  incident: boolean;
  /** iRacing's own running session clock — not a real time unit, only used to sort laps into
   * true chronological order (see lib/stints.ts, which splits stints on driver changes). */
  sessionTime: number;
}

export interface RaceResult {
  id: string;
  subsessionId: number;
  teamId: number;
  /** Display name of the iRacing team (resolved from the synced team cache). Present on the
   * single-result endpoints only; null if the team was never synced. */
  teamName?: string | null;
  seriesName: string | null;
  trackName: string;
  trackConfig: string | null;
  carName: string | null;
  carId: string | null;
  trackId: string | null;
  startTime: string | null;
  endTime: string | null;
  startingPosition: number | null;
  finishingPosition: number | null;
  startingPositionInClass: number | null;
  finishingPositionInClass: number | null;
  teamLapsComplete: number | null;
  totalLaps: number | null;
  teamIncidents: number | null;
  splitNumber: number | null;
  totalSplits: number | null;
  shareToken: string | null;
  /** How the result got here: typed in by an admin or picked up by the auto-import job. Absent/null on older rows. */
  importSource?: 'MANUAL' | 'AUTO' | null;
  importedAt?: string | null;
  /** The event / event crew this result was matched to, if any. */
  eventId?: string | null;
  eventTeamId?: string | null;
  driverStints: RaceResultDriverStint[];
  laps: RaceResultLap[];
  createdAt: string;
}

/** A row of the race-result list endpoints (GET /race-results, /by-car/:id, /by-track/:id): the
 * result's own columns only — no driverStints and no laps. `by-driver` still returns full
 * RaceResult rows (the driver page reads the stints). */
export type RaceResultSummary = Omit<RaceResult, 'driverStints' | 'laps'>;

/** GET /race-results/:id/story and /race-results/shared/:token/story: the class position of the team car on
 * every lap, its stints and its stops, from the laps the W2W Overlays app sent live. No lap times or fuel. */
export type RaceStoryStopKind = 'driver-change' | 'refuel' | 'pit';

export interface RaceStory {
  positions: { lap: number; classPosition: number }[];
  stints: { driverCustId: number | null; driverName: string; fromLap: number; toLap: number }[];
  /** `lap` is the first lap after the stop. */
  stops: { lap: number; kind: RaceStoryStopKind }[];
  firstLap: number;
  lastLap: number;
}

/** How a stint ended: another driver took over, the same driver went on after a refuel, or the race ended. */
export type StintEnd = 'driver-change' | 'refuel' | 'finish';
export type TelemetryFuelSource = 'real' | 'estimated';

/** GET /race-results/:id/stint-report (members only): the race stint by stint and driver by driver from the
 * live laps. Times in seconds; spread is the standard deviation of the clean laps. */
export interface StintReport {
  stints: {
    number: number;
    driverCustId: number | null;
    driverName: string;
    fromLap: number;
    toLap: number;
    laps: number;
    durationSeconds: number | null;
    avgLapTime: number | null;
    bestLapTime: number | null;
    spread: number | null;
    cleanLaps: number;
    fuelPerLap: number | null;
    fuelPerLapSource: TelemetryFuelSource | null;
    endedWith: StintEnd;
    extraPitTrips: number;
  }[];
  drivers: {
    driverCustId: number | null;
    driverName: string;
    driverProfileId: string | null;
    stints: number;
    laps: number;
    drivenSeconds: number;
    avgLapTime: number | null;
    bestLapTime: number | null;
    spread: number | null;
    cleanLaps: number;
    fuelPerLap: number | null;
    fuelPerLapSource: TelemetryFuelSource | null;
    /** Seconds against the team's average clean lap (negative = faster). */
    lapDelta: number | null;
    /** Fraction against the team's fuel per lap (0.02 = 2% more). */
    fuelDelta: number | null;
  }[];
  team: { avgLapTime: number | null; fuelPerLap: number | null; fuelPerLapSource: TelemetryFuelSource | null; laps: number };
}
