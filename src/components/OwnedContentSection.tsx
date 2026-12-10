import { useEffect, useMemo, useState } from 'react';
import { ownedContentApi } from '../lib/api/ownedContent';
import type { MyOwnedContent, OwnedCar, OwnedTrack } from '../types/ownedContent';

const CATEGORY_LABELS: Record<string, string> = {
  sports_car: 'Sports cars',
  formula_car: 'Formula cars',
  road: 'Road',
  oval: 'Oval',
  dirt_oval: 'Dirt oval',
  dirt_road: 'Dirt road',
};
const CATEGORY_ORDER = ['sports_car', 'road', 'formula_car', 'oval', 'dirt_road', 'dirt_oval'];
const categoryLabel = (c: string) => CATEGORY_LABELS[c] ?? 'Other';

function byCategory<T extends { category: string }>(items: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  const rank = (c: string) => (CATEGORY_ORDER.includes(c) ? CATEGORY_ORDER.indexOf(c) : CATEGORY_ORDER.length);
  return [...groups.entries()].sort(([a], [b]) => rank(a) - rank(b));
}

/** Owned without the member ticking it: iRacing says so, or it is free. */
const automatic = (item: { fromIracing: boolean; free: boolean }) => item.fromIracing || item.free;
const source = (item: { fromIracing: boolean; free: boolean }) => (item.free ? 'Free' : item.fromIracing ? 'iRacing' : null);
const key = (cars: Set<number>, tracks: Set<number>) => JSON.stringify([[...cars].sort(), [...tracks].sort()]);

/** The member's owned iRacing content: everything iRacing offers, read from their iRacing account, plus
 * anything they tick by hand (members who haven't linked iRacing, or content iRacing didn't report). Only
 * admins and team leads see what a member owns. Saves on its own, apart from the profile form. */
export default function OwnedContentSection({ linked }: { linked: boolean }) {
  const [data, setData] = useState<MyOwnedContent | null>(null);
  const [tickedCars, setTickedCars] = useState<Set<number>>(new Set());
  const [tickedTracks, setTickedTracks] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [teamOnly, setTeamOnly] = useState(false);

  const apply = (loaded: MyOwnedContent) => {
    const cars = new Set(loaded.cars.filter((c) => c.ticked).map((c) => c.iracingId));
    const tracks = new Set(loaded.tracks.filter((t) => t.ticked).flatMap((t) => t.iracingIds));
    setData(loaded);
    setTickedCars(cars);
    setTickedTracks(tracks);
    setSaved(key(cars, tracks));
  };

  useEffect(() => {
    let cancelled = false;
    ownedContentApi
      .mine()
      .then((loaded) => {
        if (!cancelled) apply(loaded);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load what you own.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const q = filter.trim().toLowerCase();
  const cars = useMemo(
    () => (data?.cars ?? []).filter((c) => (!teamOnly || c.usedByTeam) && (!q || c.name.toLowerCase().includes(q))),
    [data, teamOnly, q],
  );
  const tracks = useMemo(
    () => (data?.tracks ?? []).filter((t) => (!teamOnly || t.usedByTeam) && (!q || t.name.toLowerCase().includes(q))),
    [data, teamOnly, q],
  );

  if (!data) {
    return (
      <section aria-labelledby="owned" className="cut flex flex-col gap-3 bg-ds-panel px-6 py-[22px]">
        <h2 id="owned" className="h2">
          Content you own
        </h2>
        <p role={error ? 'alert' : undefined} className={`m-0 text-sm ${error ? 'text-ds-danger' : 'text-ds-muted'}`}>
          {error ?? 'Loading...'}
        </p>
      </section>
    );
  }

  const ownsCar = (c: OwnedCar) => automatic(c) || tickedCars.has(c.iracingId);
  const ownsTrack = (t: OwnedTrack) => automatic(t) || t.iracingIds.some((id) => tickedTracks.has(id));
  const dirty = key(tickedCars, tickedTracks) !== saved;
  const scope = teamOnly ? { cars: data.cars.filter((c) => c.usedByTeam), tracks: data.tracks.filter((t) => t.usedByTeam) } : data;

  const toggleCar = (c: OwnedCar) =>
    setTickedCars((prev) => {
      const next = new Set(prev);
      if (next.has(c.iracingId)) next.delete(c.iracingId);
      else next.add(c.iracingId);
      return next;
    });
  const toggleTrack = (t: OwnedTrack) =>
    setTickedTracks((prev) => {
      const next = new Set(prev);
      const on = t.iracingIds.some((id) => next.has(id));
      for (const id of t.iracingIds) {
        if (on) next.delete(id);
        else next.add(id);
      }
      return next;
    });

  async function save() {
    setSaving(true);
    setError(null);
    try {
      apply(await ownedContentApi.setMine([...tickedCars], [...tickedTracks]));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save what you own.');
    } finally {
      setSaving(false);
    }
  }

  const row = (rowKey: string, checked: boolean, item: OwnedCar | OwnedTrack, onToggle: () => void) => {
    const locked = automatic(item) ? source(item) : null;
    return (
      <label key={rowKey} className="flex min-w-0 items-center gap-2.5 border-t border-ds-line py-1.5 text-[13px]">
        <input
          type="checkbox"
          checked={checked}
          disabled={locked !== null}
          onChange={onToggle}
          className="h-4 w-4 shrink-0 accent-w2w-red"
        />
        <span className="min-w-0 flex-1 truncate">{item.name}</span>
        {item.usedByTeam && !teamOnly && (
          <span className="chip chip-sm chip-accent" title="The team has this set up">
            Team
          </span>
        )}
        {locked && <span className="chip chip-sm chip-muted">{locked}</span>}
      </label>
    );
  };

  function column<T extends OwnedCar | OwnedTrack>(
    title: string,
    items: T[],
    owns: (item: T) => boolean,
    toggle: (item: T) => void,
    rowKey: (item: T) => string,
  ) {
    return (
      <fieldset className="m-0 flex min-w-[260px] flex-1 flex-col border-0 p-0">
        <legend className="lbl mb-1.5">{title}</legend>
        <div className="flex max-h-[420px] flex-col overflow-y-auto pr-1">
          {items.length === 0 ? (
            <span className="border-t border-ds-line py-2 text-[13px] text-ds-dim">Nothing matches.</span>
          ) : (
            byCategory(items).map(([category, list]) => (
              <div key={category} className="flex flex-col">
                <span className="pb-1 pt-2 text-[11px] font-bold uppercase text-ds-dim">{categoryLabel(category)}</span>
                {list.map((item) => row(rowKey(item), owns(item), item, () => toggle(item)))}
              </div>
            ))
          )}
        </div>
      </fieldset>
    );
  }

  return (
    <section aria-labelledby="owned" className="cut flex flex-col gap-3.5 bg-ds-panel px-6 py-[22px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="owned" className="h2">
          Content you own
        </h2>
        <span className="text-[13px] text-ds-muted">
          <span className="num font-bold text-ds-ink">{scope.cars.filter(ownsCar).length}</span> of {scope.cars.length}{' '}
          cars · <span className="num font-bold text-ds-ink">{scope.tracks.filter(ownsTrack).length}</span> of{' '}
          {scope.tracks.length} tracks
        </span>
      </div>
      <p className="m-0 text-sm text-ds-muted">
        {data.fromIracing
          ? `Read from your iRacing account${data.iracingSyncedAt ? ` on ${new Date(data.iracingSyncedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}, and again every week. Tick anything it missed.`
          : linked
            ? 'Not read from iRacing yet: it comes with the weekly refresh, or now with Re-link iRacing. Until then, tick what you own.'
            : 'Link your iRacing account to fill this in by itself, or tick what you own.'}{' '}
        Only admins and team leads see it, to pick cars and tracks the team can drive. It never keeps you off a team.
      </p>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="seg" role="group" aria-label="Which content">
          <button type="button" aria-pressed={!teamOnly} onClick={() => setTeamOnly(false)}>
            All iRacing
          </button>
          <button type="button" aria-pressed={teamOnly} onClick={() => setTeamOnly(true)}>
            Used by the team
          </button>
        </div>
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter cars and tracks"
          aria-label="Filter cars and tracks"
          className="input min-w-[200px] flex-1"
        />
      </div>

      {data.cars.length === 0 && data.tracks.length === 0 ? (
        <p className="m-0 text-sm text-ds-muted">iRacing's car and track lists haven't been loaded yet. An admin can sync them.</p>
      ) : (
        <div className="flex flex-wrap gap-x-6 gap-y-4">
          {column('Cars', cars, ownsCar, toggleCar, (c) => String(c.iracingId))}
          {column('Tracks', tracks, ownsTrack, toggleTrack, (t) => t.key)}
        </div>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-ds-danger">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-3">
        <span role="status" className="mr-auto text-[13px] text-ds-muted">
          {dirty ? 'Unsaved changes' : ''}
        </span>
        <button type="button" onClick={() => void save()} disabled={!dirty || saving} className="btn-secondary">
          {saving ? 'Saving...' : 'Save what I own'}
        </button>
      </div>
    </section>
  );
}
