import { useEffect, useMemo, useState } from 'react';
import { iracingSeriesApi } from '../lib/api/iracingSeries';
import { composedTrackName, currentRaceWeekNum, type SeriesWeekOption } from '../lib/iracingSeriesWeeks';
import { formatLapTime } from '../lib/telemetryView';
import type { IracingPaceFigure, IracingPaceWeek } from '../types/iracingSeries';

/** Fewer results than this is one or two people, not the pace of a rating. */
const FEW_RESULTS = 5;
const DEFAULT_IRATING = 1600;

/** What pace an iRating drives in this series: average clean qualifying and race lap for one race week,
 * from the official races' lap charts (see the backend's iracing-pace-rules). */
export default function SeriesPaceSection({ seasonId, weeks, tracked }: { seasonId: number; weeks: SeriesWeekOption[]; tracked: boolean }) {
  // Weeks that have started, newest first.
  const [now] = useState(() => Date.now());
  const started = useMemo(() => weeks.filter((w) => Date.parse(w.startDate) <= now).reverse(), [weeks, now]);
  const [pickedWeek, setPickedWeek] = useState<number | null>(null);
  const weekNum = pickedWeek ?? currentRaceWeekNum(weeks) ?? started[0]?.weekNum ?? null;

  const [loaded, setLoaded] = useState<{ key: string; data: IracingPaceWeek | null }>({ key: '', data: null });
  const key = `${seasonId}/${weekNum}`;
  useEffect(() => {
    if (weekNum === null) return;
    let cancelled = false;
    iracingSeriesApi
      .getPace(seasonId, weekNum)
      .then((data) => {
        if (!cancelled) setLoaded({ key: `${seasonId}/${weekNum}`, data });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: `${seasonId}/${weekNum}`, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [seasonId, weekNum]);
  const loading = loaded.key !== key;
  const data = loading ? null : loaded.data;

  const [wet, setWet] = useState(false);
  const [pickedClass, setPickedClass] = useState<string | null>(null);
  const [pickedCar, setPickedCar] = useState<number | null>(null);
  const [irating, setIrating] = useState(DEFAULT_IRATING);

  const entries = data?.entries ?? [];
  const classes = Array.from(new Set(entries.map((e) => e.carClass))).sort();
  const carClass = pickedClass !== null && classes.includes(pickedClass) ? pickedClass : (classes[0] ?? null);
  const cars = Array.from(
    new Map(entries.filter((e) => e.carClass === carClass && e.carId !== null).map((e) => [e.carId as number, e.carName ?? ''])),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  const carId = cars.some(([id]) => id === pickedCar) ? pickedCar : null;

  const shown = entries.filter((e) => e.wet === wet && e.carClass === carClass && e.carId === carId);
  const ratings = shown.map((e) => e.irating);
  const min = ratings.length ? Math.min(...ratings) : 0;
  const max = ratings.length ? Math.max(...ratings) : 0;
  const rating = Math.min(max, Math.max(min, irating));
  const entry = shown.find((e) => e.irating === rating);
  const raceCount = data ? (wet ? data.wetRaces : data.races - data.wetRaces) : 0;

  // A series that isn't tracked only gets the section when there is something to show.
  if (weekNum === null || (!tracked && pickedWeek === null && entries.length === 0)) return null;

  return (
    <section aria-labelledby="pace-title" className="cut flex flex-col gap-4 bg-ds-panel px-5 py-5">
      <div className="flex flex-col gap-1">
        <h2 id="pace-title" className="h2">
          Pace by iRating
        </h2>
        <span className="text-[13px] text-ds-muted">
          Average clean lap of official races: incidents, pit laps and outliers are left out.
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[12px] font-semibold text-ds-muted">
          Week
          <select className="input" value={weekNum} onChange={(e) => setPickedWeek(Number(e.target.value))}>
            {started.map((w) => (
              <option key={w.weekNum} value={w.weekNum}>
                W{w.weekNum + 1} · {composedTrackName(w)}
              </option>
            ))}
          </select>
        </label>
        {cars.length > 1 && (
          <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[12px] font-semibold text-ds-muted">
            Car
            <select className="input" value={carId ?? ''} onChange={(e) => setPickedCar(e.target.value === '' ? null : Number(e.target.value))}>
              <option value="">All {carClass} cars</option>
              {cars.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {classes.length > 1 && (
          <div role="group" aria-label="Car class" className="seg seg-field">
            {classes.map((c) => (
              <button key={c} type="button" aria-pressed={c === carClass} onClick={() => setPickedClass(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
        <div role="group" aria-label="Weather" className="seg seg-field">
          <button type="button" aria-pressed={!wet} onClick={() => setWet(false)}>
            Dry
          </button>
          <button type="button" aria-pressed={wet} onClick={() => setWet(true)}>
            Wet
          </button>
        </div>
      </div>

      {loading ? (
        <p className="m-0 text-[13px] text-ds-muted">Loading...</p>
      ) : !data ? (
        <p className="m-0 text-[13px] text-ds-danger">Could not load the pace figures.</p>
      ) : shown.length === 0 ? (
        <p className="m-0 text-[13px] text-ds-muted">
          {data.races === 0
            ? 'No races read for this week yet. They are filled in bit by bit, a season takes about a day.'
            : `No ${wet ? 'wet' : 'dry'} races in this week.`}
        </p>
      ) : (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] font-semibold text-ds-muted">iRating</span>
              <span className="num text-[24px] leading-none text-ds-ink">
                {rating}–{rating + 99}
              </span>
            </span>
            <input
              type="range"
              min={min}
              max={max}
              step={100}
              value={rating}
              onChange={(e) => setIrating(Number(e.target.value))}
              className="w-full accent-[var(--color-w2w-red)]"
              aria-valuetext={`iRating ${rating} to ${rating + 99}`}
            />
          </label>
          <dl className="m-0 grid grid-cols-2 gap-2">
            <Figure label="Qualifying" figure={entry?.quali ?? null} />
            <Figure label="Race" figure={entry?.race ?? null} />
          </dl>
          <span className="text-xs text-ds-dim">
            From {raceCount.toLocaleString()} {wet ? 'wet' : 'dry'} {raceCount === 1 ? 'race' : 'races'} in this week. A result is one driver in one race.
          </span>
        </>
      )}
    </section>
  );
}

function Figure({ label, figure }: { label: string; figure: IracingPaceFigure | null }) {
  return (
    <div className="cut-sm flex min-w-0 flex-col gap-0.5 bg-ds-field px-4 py-3">
      <dt className="text-[12px] font-semibold text-ds-muted">{label}</dt>
      <dd className="num m-0 text-[30px] leading-[1.15] text-ds-ink">{formatLapTime(figure ? figure.lapMs / 1000 : null)}</dd>
      <span className="text-[12px] text-ds-muted">
        {figure ? `${figure.count.toLocaleString()} ${figure.count === 1 ? 'result' : 'results'}` : 'No results at this rating'}
      </span>
      {figure && figure.count < FEW_RESULTS && <span className="chip chip-sm chip-warn self-start">Few results</span>}
    </div>
  );
}
