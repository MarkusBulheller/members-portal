import { api } from '../api';
import type { RaceResult, RaceResultSummary, RaceStory, StintReport } from '../../types/raceResult';

export const raceResultsApi = {
  /** Summary rows (no driverStints / laps). */
  list: () => api.get<RaceResultSummary[]>('/race-results'),
  listByDriver: (driverProfileId: string) =>
    api.get<RaceResult[]>(`/race-results/by-driver/${driverProfileId}`),
  listByCar: (carId: string) => api.get<RaceResultSummary[]>(`/race-results/by-car/${carId}`),
  listByTrack: (trackId: string) => api.get<RaceResultSummary[]>(`/race-results/by-track/${trackId}`),
  getById: (id: string) => api.get<RaceResult>(`/race-results/${id}`),
  getShared: (token: string) => api.get<RaceResult>(`/race-results/shared/${token}`),
  /** The class position chart data, from the live laps of that race; `story` is null when no app was sending. */
  story: (id: string) => api.get<{ story: RaceStory | null }>(`/race-results/${id}/story`),
  /** Stint by stint and driver by driver from the live laps (members only); `report` null without them. */
  stintReport: (id: string) => api.get<{ report: StintReport | null }>(`/race-results/${id}/stint-report`),
  sharedStory: (token: string) => api.get<{ story: RaceStory | null }>(`/race-results/shared/${token}/story`),
  import: (subsessionId: number, teamId: number) =>
    api.post<RaceResult>('/race-results', { subsessionId, teamId }),
  remove: (id: string) => api.delete<void>(`/race-results/${id}`),
  share: (id: string) => api.post<{ shareToken: string }>(`/race-results/${id}/share`),
  unshare: (id: string) => api.delete<void>(`/race-results/${id}/share`),
  /** A ready-to-edit race report: a Discord version and a short post. */
  report: (id: string) => api.get<{ discord: string; short: string }>(`/race-results/${id}/report`),
  /** Admin: posts the (edited) Discord text to the results channel. */
  postReport: (id: string, text: string) => api.post<{ posted: true }>(`/race-results/${id}/report/post`, { text }),
};
