import { useState } from 'react';
import { formatLapTime, formatLiters } from '../lib/telemetryView';
import type { TelemetryHistory } from '../types/telemetry';

/** Pace from earlier races and practice with the same car on the same track (stored live laps), offered as
 * the figures for this plan. Applying sets the team's dry lap time and fuel use, and each driver's own
 * where they have enough clean laps; nothing else. */
export default function PaceHistoryCard({
  history,
  canApply,
  onApply,
}: {
  history: TelemetryHistory;
  canApply: boolean;
  onApply: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { team } = history;
  if (team.lapTime === null && team.fuelPerLap === null) return null;
  const known = history.drivers.filter((d) => d.lapTime !== null).slice(0, 8);

  return (
    <section aria-labelledby="pace-history-title" className="cut flex flex-col gap-2.5 bg-ds-panel px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="pace-history-title" className="h2">
          Pace from earlier races
        </h2>
        <span className="text-[12px] text-ds-muted">
          Same car and track · {history.sessions} {history.sessions === 1 ? 'session' : 'sessions'} · {team.cleanLaps} clean laps
          {history.lastAt ? ` · latest ${new Date(history.lastAt).toLocaleDateString()}` : ''}
        </span>
      </div>
      <p className="m-0 text-[14px] text-ds-ink">
        Team: <strong className="num">{formatLapTime(team.lapTime)}</strong> a lap,{' '}
        <strong className="num">{formatLiters(team.fuelPerLap, 2)}</strong> a lap
        {team.fuelPerLapSource === 'estimated' ? ' (estimated fuel)' : ''}
      </p>
      {known.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[13px] text-ds-ink-soft">
          {known.map((d) => (
            <li key={d.custId}>
              {d.name}: <span className="num">{formatLapTime(d.lapTime)}</span>
              {d.fuelPerLap !== null && <span className="text-ds-muted"> · {formatLiters(d.fuelPerLap, 2)}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-[12px] text-ds-muted">Wet and dry laps are not told apart, so check them against the forecast.</p>
      {canApply && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={busy || done}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onApply();
                setDone(true);
              } catch (err) {
                setError(err instanceof Error && err.message ? err.message : 'Could not apply the figures');
              } finally {
                setBusy(false);
              }
            }}
          >
            {done ? 'Applied' : busy ? 'Applying...' : 'Use these figures for this plan'}
          </button>
          {error && <span className="text-[13px] text-ds-danger">{error}</span>}
        </div>
      )}
    </section>
  );
}
