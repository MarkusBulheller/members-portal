export interface IracingSeriesSeason {
  seasonId: number;
  seriesId: number;
  seriesName: string;
  seasonName: string;
  category: string | null;
  licenseGroup: number | null;
  official: boolean;
  active: boolean;
  /** Raw per-race-week entries exactly as iRacing returns them (track + weather per week) —
   * shape isn't fully pinned down yet, see lib/iracingWeather.ts for defensive rendering.
   * Absent from GET /iracing/series (the list is slim); use IracingSeriesSeasonDetail /
   * iracingSeriesApi.getById() when you need it. */
  schedule?: unknown[];
  logoUrl: string | null;
  syncedAt: string;
  /** Admin opt-in for the hourly car-usage scan (see IracingCarUsageSyncService on the backend) —
   * most series aren't worth tracking, so this defaults off. */
  trackCarUsage: boolean;
}

/** GET /iracing/series/:seasonId — one season including its full schedule. */
export type IracingSeriesSeasonDetail = IracingSeriesSeason & { schedule: unknown[] };

/** GET /iracing/series/:seasonId/car-usage/:raceWeekNum/summary — the total behind a week's tierlist. */
export interface IracingCarUsageSummary {
  seasonId: number;
  raceWeekNum: number;
  entriesScanned: number;
  carCount: number;
}

/** One car's tally for a race week's most-used-cars tierlist — see GET
 * /iracing/series/:seasonId/car-usage/:raceWeekNum. Already sorted by entryCount descending. */
export interface IracingCarUsageStat {
  id: string;
  seasonId: number;
  raceWeekNum: number;
  carId: number;
  carName: string;
  /** e.g. "GT3" — from the race result's own per-entry class, not iRacing's global car catalog
   * category. Lets a mixed-class series' tierlist split into tabs instead of one flat list. */
  carClass: string;
  entryCount: number;
  updatedAt: string;
}

export interface IracingPaceFigure {
  lapMs: number;
  /** Driver results (one per driver per race) behind the average. */
  count: number;
}

export interface IracingPaceWeek {
  seasonId: number;
  raceWeekNum: number;
  races: number;
  wetRaces: number;
  entries: {
    /** 1600 = 1600 to 1699. */
    irating: number;
    wet: boolean;
    carClass: string;
    /** null = the whole class. */
    carId: number | null;
    carName: string | null;
    race: IracingPaceFigure | null;
    quali: IracingPaceFigure | null;
  }[];
}
