import { api } from '../api';
import type { ContentOwners, EventOwnership, MyOwnedContent, OwnedContentCounts } from '../../types/ownedContent';

export const ownedContentApi = {
  mine: () => api.get<MyOwnedContent>('/owned-content/me'),
  /** Replaces what the member ticked by hand: iRacing car ids and track ids (every layout of a track). */
  setMine: (iracingCarIds: number[], iracingTrackIds: number[]) =>
    api.put<MyOwnedContent>('/owned-content/me', { iracingCarIds, iracingTrackIds }),
  /** Admins and the event's team leads get everyone signed up; anyone else only themselves. */
  forEvent: (eventId: string) => api.get<EventOwnership>(`/owned-content/events/${eventId}`),
  /** Admins and team leads. */
  counts: () => api.get<OwnedContentCounts>('/owned-content/counts'),
  carOwners: (carId: string) => api.get<ContentOwners>(`/owned-content/cars/${carId}/owners`),
  trackOwners: (trackId: string) => api.get<ContentOwners>(`/owned-content/tracks/${trackId}/owners`),
};
