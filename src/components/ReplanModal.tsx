import { useState } from 'react';
import Modal from './Modal';
import { formatLapTime, formatLiters } from '../lib/telemetryView';

export interface ReplanPreviewRow {
  index: number;
  stintId: string;
  driverLabel: string;
  oldMinutes: number;
  newMinutes: number;
  oldLaps: number | null;
  newLaps: number | null;
  status: 'finished' | 'current' | 'changed' | 'unchanged' | 'no-pace';
}

export interface ReplanPreview {
  rows: ReplanPreviewRow[];
  team: { oldLapTime: number | null; newLapTime: number | null; oldFuel: number | null; newFuel: number | null; fuelEstimated: boolean };
  drivers: { name: string; lapTime: number | null; fuelPerLap: number | null }[];
  /** Pit stops in the plan before and after. */
  oldStops: number;
  newStops: number;
  /** The new plan is shorter than the race: the planner adds stints without a driver at the end. */
  needsMoreStints: boolean;
  /** Stints past the new end that still have a driver: the planner shows them as left over. */
  leftOverStints: number;
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

const STATUS_LABELS: Record<ReplanPreviewRow['status'], string> = {
  finished: 'Done',
  current: 'Now',
  changed: '',
  unchanged: '',
  'no-pace': 'No pace',
};

/** Preview of "Re-plan from actuals": nothing changes until it is confirmed. */
export default function ReplanModal({
  preview,
  onConfirm,
  onClose,
}: {
  preview: ReplanPreview;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = preview.rows.filter((r) => r.status === 'current' || r.status === 'changed').length;

  return (
    <Modal title="Re-plan from actuals" onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[13px] leading-relaxed text-ds-ink-soft">
          The stints still to come are sized again with the lap times and fuel use measured so far. Finished stints and the
          drivers stay as they are. Nothing changes until you confirm.
        </p>

        <dl className="m-0 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 100%), 1fr))' }}>
          <div className="cut-sm flex flex-col bg-ds-field px-3.5 py-2.5">
            <dt className="text-[12px] font-semibold text-ds-muted">Lap time (team)</dt>
            <dd className="num m-0 text-[20px] text-ds-ink">{formatLapTime(preview.team.newLapTime)}</dd>
            <span className="text-[12px] text-ds-muted">was {formatLapTime(preview.team.oldLapTime)}</span>
          </div>
          <div className="cut-sm flex flex-col bg-ds-field px-3.5 py-2.5">
            <dt className="text-[12px] font-semibold text-ds-muted">
              Fuel per lap (team){preview.team.fuelEstimated ? ' · estimated' : ''}
            </dt>
            <dd className="num m-0 text-[20px] text-ds-ink">{formatLiters(preview.team.newFuel, 2)}</dd>
            <span className="text-[12px] text-ds-muted">was {formatLiters(preview.team.oldFuel, 2)}</span>
          </div>
          <div className="cut-sm flex flex-col bg-ds-field px-3.5 py-2.5">
            <dt className="text-[12px] font-semibold text-ds-muted">Pit stops</dt>
            <dd className="num m-0 text-[20px] text-ds-ink">{preview.newStops}</dd>
            <span className="text-[12px] text-ds-muted">was {preview.oldStops}</span>
          </div>
        </dl>

        {preview.drivers.length > 0 && (
          <p className="m-0 text-[13px] text-ds-ink-soft">
            Own figures for {preview.drivers.map((d) => `${d.name} (${formatLapTime(d.lapTime)}, ${formatLiters(d.fuelPerLap, 2)}/lap)`).join(', ')}.
          </p>
        )}

        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {preview.rows.map((row) => {
            const moved = row.status === 'current' || row.status === 'changed';
            return (
              <li
                key={row.stintId}
                className={`cut-sm flex flex-wrap items-center gap-x-4 gap-y-1 px-3.5 py-2 ${moved ? 'bg-ds-raised' : 'bg-ds-field opacity-70'}`}
              >
                <span className="min-w-[150px] flex-1 font-semibold text-ds-ink">
                  Stint {row.index + 1} · {row.driverLabel}
                  {STATUS_LABELS[row.status] && <span className="ml-2 text-[12px] font-bold text-ds-muted">{STATUS_LABELS[row.status]}</span>}
                </span>
                <span className="num min-w-[120px] text-[14px] text-ds-ink">
                  {formatMinutes(row.oldMinutes)}
                  {moved && <> → {formatMinutes(row.newMinutes)}</>}
                </span>
                <span className="min-w-[110px] text-[13px] text-ds-muted">
                  {row.oldLaps ?? '–'}
                  {moved && <> → {row.newLaps ?? '–'}</>} laps
                </span>
              </li>
            );
          })}
        </ul>

        {(preview.needsMoreStints || preview.leftOverStints > 0) && (
          <p className="cut-sm m-0 bg-ds-warn/10 px-4 py-3 text-[13px] text-ds-warn shadow-[inset_3px_0_0_var(--color-ds-warn)]">
            {preview.needsMoreStints
              ? 'With these figures the stints no longer cover the whole race: the planner adds stints without a driver at the end. Assign drivers to them afterwards.'
              : `${preview.leftOverStints} ${preview.leftOverStints === 1 ? 'stint is' : 'stints are'} no longer needed and will show as left over.`}
          </p>
        )}

        {error && (
          <p role="alert" className="cut-sm m-0 bg-ds-danger/10 px-3.5 py-3 text-[13px] text-ds-danger shadow-[inset_3px_0_0_var(--color-ds-danger)]">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary" disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || changed === 0}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onConfirm();
                onClose();
              } catch (err) {
                setError(err instanceof Error && err.message ? err.message : 'The re-plan could not be saved');
                setBusy(false);
              }
            }}
          >
            {busy ? 'Saving...' : `Re-plan ${changed} ${changed === 1 ? 'stint' : 'stints'}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
