import { api, apiUrl } from '../api';
import type { TeamTelemetry, TelemetryHistory, TelemetryLink } from '../../types/telemetry';

export const telemetryApi = {
  get: (eventId: string, teamId: string) => api.get<TeamTelemetry>(`/events/${eventId}/teams/${teamId}/telemetry`),
  history: (eventId: string, teamId: string) => api.get<TelemetryHistory>(`/events/${eventId}/teams/${teamId}/telemetry/history`),
  dismissStintChange: (eventId: string, teamId: string) => api.delete<void>(`/events/${eventId}/teams/${teamId}/telemetry/stint-change`),
  getLink: (eventId: string, teamId: string) => api.get<TelemetryLink>(`/events/${eventId}/teams/${teamId}/telemetry-link`),
  updateLink: (eventId: string, teamId: string, input: { enabled?: boolean; regenerate?: boolean }) =>
    api.put<TelemetryLink>(`/events/${eventId}/teams/${teamId}/telemetry-link`, input),
};

/** Where the desktop app sends its data: this backend's ingest route, as an absolute URL. */
export function telemetryIngestUrl(): string {
  return apiUrl('/telemetry/ingest');
}
