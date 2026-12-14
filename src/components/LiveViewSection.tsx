import { formatLapTime, formatLiters } from '../lib/telemetryView';
import { MIN_CLEAN_LAPS_LIVE } from '../lib/replan';

export interface LiveViewRow {
  stintId: string;
  number: number;
  driverLabel: string;
  planStartMs: number | null;
  planEndMs: number | null;
  planLaps: number | null;
  liveStartMs: number | null;
  liveEndMs: number | null;
  liveLaps: number | null;
  state: 'done' | 'now' | 'ahead';
}

/** How a plan ends: minutes of the race left without a stint, or stints past the flag. */
export interface PlanCover {
  shortMinutes: number;
  unneeded: number;
}

const clock = (ms: number | null) => (ms === null ? '–' : new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));

/** Times on one line, laps (and how much later it ends) under it, so both plans fit side by side on a phone. */
function Span({ from, to, laps, shift = '' }: { from: number | null; to: number | null; laps: number | null; shift?: string }) {
  if (from === null || to === null) return <>–</>;
  return (
    <>
      <span className="num block whitespace-nowrap">
        {clock(from)}–{clock(to)}
      </span>
      <span className="flex flex-wrap gap-x-2 text-[12px] text-ds-muted">
        {laps !== null && <span className="whitespace-nowrap">{laps} laps</span>}
        {shift !== '' && <span className="whitespace-nowrap">{shift}</span>}
      </span>
    </>
  );
}

/** "+3 min" / "−2 min": how much later (or earlier) the stint ends than planned. */
function endShift(row: LiveViewRow): string {
  if (row.planEndMs === null || row.liveEndMs === null) return '';
  const minutes = Math.round((row.liveEndMs - row.planEndMs) / 60_000);
  return minutes === 0 ? '' : `${minutes > 0 ? '+' : '−'}${Math.abs(minutes)} min`;
}

const coverText = ({ shortMinutes, unneeded }: PlanCover) =>
  shortMinutes >= 1
    ? `${Math.round(shortMinutes)} min short`
    : unneeded > 0
      ? `${unneeded} ${unneeded === 1 ? 'stint' : 'stints'} not needed`
      : 'Covered';

/** The plan next to the same stints calculated with what the car is doing now. Read-only: neither the plan nor
 * the number of stints changes by itself. */
export default function LiveViewSection({
  rows,
  drivers,
  planCover,
  liveCover,
}: {
  rows: LiveViewRow[];
  /** Each driver's measured pace per conditions that the live times use. */
  drivers: { name: string; wet: boolean; lapTime: number; fuelPerLap: number | null }[];
  planCover: PlanCover;
  liveCover: PlanCover;
}) {
  return (
    <section aria-labelledby="liveview-title" className="cut flex flex-col gap-3 bg-ds-panel px-5 py-4">
      <div className="flex flex-col gap-1">
        <h2 id="liveview-title" className="h2">
          Live view
        </h2>
        <p className="m-0 text-[13px] text-ds-muted">
          {drivers.length > 0
            ? `Calculated with what was measured so far: ${drivers
                .map((d) => `${d.name} (${d.wet ? 'wet' : 'dry'}) ${formatLapTime(d.lapTime)}${d.fuelPerLap !== null ? `, ${formatLiters(d.fuelPerLap, 2)} per lap` : ''}`)
                .join('; ')}. Everyone else keeps the plan's figures.`
            : `A driver's stints use their own measured figures after ${MIN_CLEAN_LAPS_LIVE} clean laps in the same conditions (dry or wet).`}{' '}
          The plan itself stays as it is. The follow page and stream overlay show these live times.
        </p>
      </div>

      <table className="w-full border-collapse text-[13px]">
        <caption className="sr-only">Planned against live stint times</caption>
        <thead>
          <tr className="text-left text-[11px] uppercase text-ds-dim">
            <th className="py-1.5 pr-2 font-bold">Stint</th>
            <th className="py-1.5 pr-2 font-bold">Plan</th>
            <th className="py-1.5 font-bold">Live</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.stintId} className={`border-t border-ds-line align-top ${row.state === 'done' ? 'text-ds-muted' : 'text-ds-ink-soft'}`}>
              <td className="py-2 pr-2">
                <span className="font-bold text-ds-ink">
                  {row.number} · {row.driverLabel}
                </span>
                {row.state === 'now' && <span className="ml-2 text-[12px] font-bold text-w2w-red-ink">Now</span>}
              </td>
              <td className="py-2 pr-2">
                <Span from={row.planStartMs} to={row.planEndMs} laps={row.planLaps} />
              </td>
              <td className="py-2 text-ds-ink">
                <Span from={row.liveStartMs} to={row.liveEndMs} laps={row.liveLaps} shift={endShift(row)} />
              </td>
            </tr>
          ))}
          <tr className="border-t border-ds-line align-top">
            <th scope="row" className="py-2 pr-2 text-left font-bold text-ds-ink">
              End of race
            </th>
            <td className="py-2 pr-2 text-ds-ink-soft">{coverText(planCover)}</td>
            <td className={`py-2 font-bold ${liveCover.shortMinutes >= 1 ? 'text-ds-warn' : 'text-ds-ink'}`}>{coverText(liveCover)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
