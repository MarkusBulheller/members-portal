/** Live telemetry of a team car, sent by the W2W Overlays desktop app (see the backend's
 * events/telemetry). Units are always litres and seconds. */

export type FuelSource = 'real' | 'estimated';

export interface TelemetryDriver {
  name: string;
  custId: number | null;
}

/** The app's latest body without its laps. */
export interface TelemetrySnapshot {
  version: number;
  sentAt: string;
  session: {
    sessionId: number;
    subSessionId: number;
    sessionNum: number;
    type: string;
    isRace: boolean;
    trackName: string;
    sessionTime: number;
    timeRemain: number | null;
    lapsTotal: number | null;
  };
  car: { carIdx: number; number: string; carName: string; className: string; teamName: string };
  reporter: { custId: number | null; driving: boolean };
  status: {
    driver: TelemetryDriver;
    lap: number;
    lapPct: number;
    onPitRoad: boolean;
    position: number;
    classPosition: number;
    lastLapTime: number | null;
    bestLapTime: number | null;
    stint: { number: number; laps: number } | null;
    fuel: {
      level: number | null;
      source: FuelSource | null;
      capacity: number;
      avgPerLap: number | null;
      /** Litres of the last lap and of the most a lap has taken (newer apps). */
      lastPerLap?: number | null;
      maxPerLap?: number | null;
      lapsOfFuel: number | null;
      lapsToGo: number | null;
      raceLapsEstimate: number | null;
    };
    pitStops: { lane: number; stall: number }[];
  };
}

export interface TelemetryLap {
  lap: number;
  lapTimeSeconds: number | null;
  pitLap: boolean;
  driverCustId: number | null;
  driverName: string;
  fuelAtLineLiters: number | null;
  fuelSource: FuelSource | null;
  sessionTimeSeconds: number;
  position: number;
  classPosition: number;
  reporterDriving: boolean;
}

export interface ActualStint {
  index: number;
  driverCustId: number | null;
  driverName: string;
  /** The member the driver is (matched by iRacing id), or null when not on the roster. */
  driverUserId: string | null;
  fromLap: number;
  toLap: number;
  laps: number;
  pitStops: number;
  avgLapTime: number | null;
  cleanLaps: number;
  fuelPerLap: number | null;
  fuelPerLapSource: FuelSource | null;
  startSessionTime: number | null;
  endSessionTime: number;
}

export interface TeamTelemetry {
  state: {
    snapshot: TelemetrySnapshot;
    receivedAt: string;
    ageSeconds: number;
    reporterDriving: boolean;
  } | null;
  session: { subSessionId: number; sessionNum: number } | null;
  laps: TelemetryLap[];
  stints: ActualStint[];
  /** The last driver change or refuelling stop, until someone says it was no new stint. */
  stintChange: { at: string; reason: 'driver-change' | 'refuel'; driverName: string | null; driverUserId: string | null } | null;
}

export interface TelemetryLink {
  enabled: boolean;
  token: string | null;
}

export interface PaceFigures {
  lapTime: number | null;
  cleanLaps: number;
  fuelPerLap: number | null;
  fuelPerLapSource: FuelSource | null;
  laps: number;
}

/** Pace from earlier races (and practice) with the same car on the same track. */
export interface TelemetryHistory {
  carId: string | null;
  trackId: string;
  sessions: number;
  lastAt: string | null;
  team: PaceFigures;
  drivers: (PaceFigures & { custId: number; userId: string | null; name: string })[];
}
