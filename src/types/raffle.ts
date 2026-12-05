export type RaffleEntryReason = 'WEEKLY_RACE' | 'SPECIAL_EVENT' | 'FIRST_RACE' | 'STREAK' | 'ADJUSTMENT';
export type RaffleDrawKind = 'QUARTERLY' | 'YEARLY';
export type RaffleDrawStatus = 'PENDING' | 'DRAWN';
export type RaffleWinnerStatus = 'UNCLAIMED' | 'CLAIMED' | 'FORFEITED';

export interface RaffleCycle {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
}

export interface RaffleLine {
  reason: RaffleEntryReason;
  entries: number;
  at: string;
  eventId: string | null;
  eventTitle: string | null;
  note: string | null;
  adjustmentId: string | null;
}

export interface RaffleWinner {
  id: string;
  place: number;
  driverProfileId: string;
  displayName: string;
  prize: string;
  status: RaffleWinnerStatus;
  claimDeadline: string;
  claimedAt: string | null;
  isMe: boolean;
}

export interface RaffleDraw {
  id: string;
  name: string;
  kind: RaffleDrawKind;
  /** The draw counts the entries earned from here (the previous draw's cutoff; the start of the year for the
   * yearly draw) up to `cutoffAt`. */
  countsFrom: string;
  cutoffAt: string;
  status: RaffleDrawStatus;
  drawnAt: string | null;
  prizes: string[];
  poolTotal: number;
  myEntries: number;
  myChancePercent: number | null;
  winners: RaffleWinner[];
}

export interface RaffleStandingRow {
  driverProfileId: string;
  displayName: string;
  entries: number;
  isMe: boolean;
}

export interface RaffleOverview {
  cycles: RaffleCycle[];
  cycle: RaffleCycle | null;
  me: {
    hasProfile: boolean;
    total: number;
    rank: number | null;
    lines: RaffleLine[];
    streak: { current: number; target: number; longest: number };
  };
  draws: RaffleDraw[];
  leaderboard: RaffleStandingRow[];
}

export interface RaffleEntriesRow {
  driverProfileId: string;
  displayName: string;
  total: number;
  lines: RaffleLine[];
}

export interface CreateRaffleCycleInput {
  name: string;
  startsAt: string;
  endsAt: string;
  seasonEnds?: string[];
}

export interface UpdateRaffleDrawInput {
  name?: string;
  cutoffAt?: string;
  prizes?: string[];
}

export interface CreateRaffleAdjustmentInput {
  driverProfileId: string;
  delta: number;
  reason: string;
}
