import { useEffect, useState } from 'react';
import {
  compareStints,
  formatAge,
  formatLapTime,
  formatLiters,
  fuelShortfall,
  isFuelEstimated,
  lapsOfFuel,
  plannedLapsLeft,
  type PlannedStintSummary,
  sessionTimeToMs,
  STALE_AFTER_SECONDS,
  type StintComparison,
} from '../lib/telemetryView';
import { MIN_CLEAN_LAPS_LIVE } from '../lib/replan';
import type { TeamTelemetry } from '../types/telemetry';

function formatClock(ms: number | null): string {
  if (ms === null) return '–';
  return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function EstimatedBadge({ title }: { title: string }) {
  return (
    <span className="chip chip-sm chip-warn" title={title}>
      Estimated
    </span>
  );
}

/** Live data from the team car (W2W Overlays) next to the plan: who is driving, lap, position, fuel, and
 * every stint driven so far against its planned stint. Team only: never on the public follow page. */
export default function LiveTelemetryPanel({
  telemetry,
  planned,
  onReplan,
  replanBlockedReason = null,
  liveNumbers,
  raceMode = true,
}: {
  telemetry: TeamTelemetry;
  planned: PlannedStintSummary[];
  /** Opens the re-plan preview; absent for viewers who can't change the plan. */
  onReplan?: () => void;
  /** Why re-planning isn't possible yet, if it isn't. */
  replanBlockedReason?: string | null;
  /** The switch that lets the plan use the lap time and fuel use measured so far (saves nothing). */
  liveNumbers?: {
    enabled: boolean;
    active: boolean;
    /** Each driver's measured pace per conditions that the plan uses for their own stints. */
    drivers: { name: string; wet: boolean; lapTime: number; fuelPerLap: number | null }[];
    onToggle: (on: boolean) => void;
  };
  /** Race mode of the team: only then do stints start by themselves at a driver change or a stop. */
  raceMode?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const state = telemetry.state;
  if (!state) return null;
  const { status, car, session } = state.snapshot;
  const age = Math.max(0, (now - Date.parse(state.receivedAt)) / 1000);
  const stale = age > STALE_AFTER_SECONDS;
  const estimated = isFuelEstimated(telemetry);
  const comparisons = compareStints(planned, telemetry.stints);
  const current = comparisons[telemetry.stints.length - 1];
  const fuelLaps = lapsOfFuel(telemetry);
  const short = session.isRace ? fuelShortfall(fuelLaps, plannedLapsLeft(current)) : null;

  const tiles: { label: string; value: string; sub?: string }[] = [
    { label: 'Driving', value: status.driver.name || '–', sub: status.onPitRoad ? 'On pit road' : undefined },
    { label: 'Lap', value: String(status.lap), sub: `${Math.round(status.lapPct * 100)}% round` },
    {
      label: 'Position',
      value: status.classPosition > 0 ? `P${status.classPosition}` : '–',
      sub: status.position > 0 ? `P${status.position} overall · ${car.className}` : car.className,
    },
    {
      label: 'Stint',
      value: telemetry.stints.length > 0 ? String(telemetry.stints.length) : '–',
      sub: current?.actual ? `${current.actual.laps} ${current.actual.laps === 1 ? 'lap' : 'laps'}` : undefined,
    },
    {
      label: 'Fuel',
      value: formatLiters(status.fuel.level),
      sub: fuelLaps !== null ? `${fuelLaps.toFixed(1)} laps at ${formatLiters(status.fuel.avgPerLap, 2)}/lap` : undefined,
    },
    { label: 'Last lap', value: formatLapTime(status.lastLapTime), sub: `best ${formatLapTime(status.bestLapTime)}` },
  ];

  return (
    <section aria-labelledby="live-title" className="cut flex flex-col gap-3 bg-ds-panel px-5 py-4 shadow-[inset_0_3px_0_var(--color-w2w-red)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-title" className="h2">
          Live from the car
        </h2>
        <div className="flex flex-wrap items-center gap-3">
        <span className={`flex items-center gap-2 text-[13px] ${stale ? 'text-ds-muted' : 'text-ds-ink-soft'}`}>
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${stale ? 'bg-ds-dim' : 'bg-[#4ade80]'}`} />
          {stale ? 'No data for ' : 'Updated '}
          {formatAge(age)}
          {' · '}#{car.number} {car.carName}
          {!session.isRace && ` · ${session.type}`}
        </span>
        {onReplan && (
          <button
            type="button"
            onClick={onReplan}
            disabled={replanBlockedReason !== null}
            title={replanBlockedReason ?? 'Size the stints still to come with the lap times and fuel use measured so far'}
            className="btn-secondary btn-sm"
          >
            Re-plan from actuals
          </button>
        )}
        </div>
      </div>

      {liveNumbers && (
        <label className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
          <input
            type="checkbox"
            checked={liveNumbers.enabled}
            onChange={(e) => liveNumbers.onToggle(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-w2w-red)]"
          />
          <span className="font-semibold text-ds-ink">Plan uses live numbers</span>
          <span className="text-ds-muted">
            {!liveNumbers.enabled
              ? 'Off: the plan uses the saved lap time and fuel use.'
              : !session.isRace
                ? `Waiting for a race session: the car is in "${session.type}" right now.`
                : liveNumbers.active
                ? `Each driver's stints still to come use their own numbers measured so far, only in the same conditions: ${liveNumbers.drivers
                    .map((d) => `${d.name} (${d.wet ? 'wet' : 'dry'}) ${formatLapTime(d.lapTime)}${d.fuelPerLap !== null ? `, ${formatLiters(d.fuelPerLap, 2)} per lap` : ''}`)
                    .join('; ')}. Everyone else keeps the saved numbers. Nothing is saved.`
                : `On: a driver's stints use their own measured numbers once they have ${MIN_CLEAN_LAPS_LIVE} clean laps in the same conditions (dry or wet).`}
          </span>
        </label>
      )}

      {session.isRace && !raceMode && (
        <p className="m-0 text-[13px] text-ds-muted">
          Race mode is off, so the next stint is not started by itself when the driver changes or the car comes out of a stop. Switch Race mode on at the top of the page.
        </p>
      )}

      <dl className="m-0 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(130px, 100%), 1fr))' }}>
        {tiles.map((tile) => (
          <div key={tile.label} className="cut-sm flex min-w-0 flex-col gap-0.5 bg-ds-field px-3.5 py-2.5">
            <dt className="flex items-center gap-1.5 text-[12px] font-semibold text-ds-muted">
              {tile.label}
              {tile.label === 'Fuel' && estimated && <EstimatedBadge title="From a team member watching, not from the driver's sim: can be a few litres off after a stop" />}
            </dt>
            <dd className={`m-0 truncate ${tile.label === 'Driving' ? 'text-[16px] font-bold' : 'num text-[22px] leading-tight'} text-ds-ink`}>{tile.value}</dd>
            {tile.sub && <span className="truncate text-[12px] text-ds-muted">{tile.sub}</span>}
          </div>
        ))}
      </dl>

      {short !== null && (
        <p role="alert" className="cut-sm m-0 flex items-center gap-2.5 bg-ds-warn/10 px-4 py-3 text-[13px] text-ds-warn shadow-[inset_3px_0_0_var(--color-ds-warn)]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" className="shrink-0" aria-hidden="true">
            <path d="M12 3l9.5 17h-19zM12 10v4M12 17v.5" />
          </svg>
          The fuel won't reach the planned end of this stint: about {short} {short === 1 ? 'lap' : 'laps'} short
          {estimated ? ' (estimated fuel)' : ''}.
        </p>
      )}

      {comparisons.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-ds-muted">Stints: actual against plan</span>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {comparisons.map((row) => (
              <ComparisonRow key={row.index} row={row} telemetry={telemetry} isCurrent={row.index === telemetry.stints.length - 1} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ComparisonRow({ row, telemetry, isCurrent }: { row: StintComparison; telemetry: TeamTelemetry; isCurrent: boolean }) {
  const { planned, actual } = row;
  const actualStart = actual ? sessionTimeToMs(telemetry, actual.startSessionTime) : null;
  const metrics: { label: string; actual: string; plan: string; estimated?: boolean }[] = [
    { label: 'Laps', actual: actual ? String(actual.laps) : '–', plan: planned?.estLaps != null ? String(planned.estLaps) : '–' },
    { label: 'Avg lap', actual: formatLapTime(actual?.avgLapTime), plan: formatLapTime(planned?.lapTimeSeconds) },
    {
      label: 'Fuel / lap',
      actual: formatLiters(actual?.fuelPerLap, 2),
      plan: formatLiters(planned?.fuelUsagePerLap, 2),
      estimated: actual?.fuelPerLapSource === 'estimated',
    },
    { label: 'Start', actual: actual ? `≈ ${formatClock(actualStart)}` : '–', plan: formatClock(planned?.startMs ?? null) },
  ];
  return (
    <li className={`cut-sm flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2.5 ${isCurrent ? 'bg-ds-raised shadow-[inset_3px_0_0_var(--color-w2w-red)]' : 'bg-ds-field'}`}>
      <div className="flex min-w-[170px] flex-1 flex-col">
        <span className="font-bold text-ds-ink">
          Stint {row.index + 1}
          {isCurrent && <span className="ml-2 text-[12px] font-bold text-w2w-red-ink">Now</span>}
          {!actual && <span className="ml-2 text-[12px] font-semibold text-ds-muted">Next</span>}
        </span>
        <span className="text-[12px] text-ds-muted">
          {actual ? actual.driverName : (planned?.driverLabel ?? '–')}
          {actual && planned && ` · planned ${planned.driverLabel}`}
        </span>
        {row.driverMismatch && <span className="text-[12px] font-semibold text-ds-warn">Not the planned driver</span>}
      </div>
      {metrics.map((m) => (
        <div key={m.label} className="flex min-w-[92px] flex-col">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-ds-dim">
            {m.label}
            {m.estimated && <EstimatedBadge title="Worked out from estimated fuel readings" />}
          </span>
          <span className="num text-[15px] text-ds-ink">{m.actual}</span>
          <span className="text-[11px] text-ds-muted">plan {m.plan}</span>
        </div>
      ))}
    </li>
  );
}
