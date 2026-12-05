import { api } from '../api';
import type {
  CreateRaffleAdjustmentInput,
  CreateRaffleCycleInput,
  RaffleCycle,
  RaffleEntriesRow,
  RaffleOverview,
  UpdateRaffleDrawInput,
} from '../../types/raffle';

export const raffleApi = {
  overview: (cycleId?: string) => api.get<RaffleOverview>(`/raffle/overview${cycleId ? `?cycleId=${cycleId}` : ''}`),
  entries: (cycleId: string) => api.get<RaffleEntriesRow[]>(`/raffle/cycles/${cycleId}/entries`),
  pool: (drawId: string) => api.get<{ driverProfileId: string; displayName: string; entries: number }[]>(`/raffle/draws/${drawId}/pool`),
  createCycle: (input: CreateRaffleCycleInput) => api.post<RaffleCycle>('/raffle/cycles', input),
  updateCycle: (id: string, input: { name?: string; startsAt?: string; endsAt?: string }) =>
    api.patch<RaffleCycle>(`/raffle/cycles/${id}`, input),
  deleteCycle: (id: string) => api.delete<void>(`/raffle/cycles/${id}`),
  addAdjustment: (cycleId: string, input: CreateRaffleAdjustmentInput) =>
    api.post<void>(`/raffle/cycles/${cycleId}/adjustments`, input),
  removeAdjustment: (id: string) => api.delete<void>(`/raffle/adjustments/${id}`),
  updateDraw: (id: string, input: UpdateRaffleDrawInput) => api.patch<void>(`/raffle/draws/${id}`, input),
  runDraw: (id: string, early: boolean) => api.post<void>(`/raffle/draws/${id}/run`, { early }),
  setClaimed: (winnerId: string, claimed: boolean) => api.patch<void>(`/raffle/winners/${winnerId}`, { claimed }),
  redraw: (winnerId: string) => api.post<void>(`/raffle/winners/${winnerId}/redraw`),
};
