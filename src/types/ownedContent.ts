/** What a member owns of our iRacing cars and tracks (GET/PUT /owned-content/...). */
export type OwnStatus = 'OWNED' | 'NOT_OWNED' | 'UNKNOWN';

interface Ownership {
  status: OwnStatus;
  fromIracing: boolean;
  ticked: boolean;
  free: boolean;
}

/** One iRacing car in the member's own list. */
export interface OwnedCar extends Ownership {
  iracingId: number;
  name: string;
  /** sports_car, formula_car, oval, dirt_oval, dirt_road */
  category: string;
  /** One of the cars the team has set up. */
  usedByTeam: boolean;
}

/** One whole iRacing track (all layouts) in the member's own list. */
export interface OwnedTrack extends Ownership {
  key: string;
  name: string;
  /** road, oval, dirt_road, dirt_oval */
  category: string;
  /** Every layout's track id: ticking the track ticks them all. */
  iracingIds: number[];
  usedByTeam: boolean;
}

export interface MyOwnedContent {
  fromIracing: boolean;
  iracingSyncedAt: string | null;
  cars: OwnedCar[];
  tracks: OwnedTrack[];
}

export interface EventOwnership {
  applies: boolean;
  everyone: boolean;
  track: { id: string; name: string } | null;
  cars: { id: string; name: string; carClass: string }[];
  members: { userId: string; name: string; track: OwnStatus | null; cars: Record<string, OwnStatus> }[];
}

export type OwnCounts = Record<string, { owned: number; notOwned: number; unknown: number }>;

export interface OwnedContentCounts {
  members: number;
  cars: OwnCounts;
  tracks: OwnCounts;
}

/** iracing false: not an iRacing car/track (not in the catalog), so there's nothing to own. */
export interface ContentOwners {
  iracing: boolean;
  owners: ContentOwner[];
}

export interface ContentOwner {
  driverProfileId: string;
  name: string;
  status: OwnStatus;
}
