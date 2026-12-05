import { useEffect, useState } from 'react';
import { useConfirm } from '../../context/ConfirmContext';
import { ApiError } from '../../lib/api';
import { driversApi } from '../../lib/api/drivers';
import { raffleApi } from '../../lib/api/raffle';
import {
  drawPeriod,
  evenSeasonEnds,
  formatDay,
  formatEntries,
  fromEndIso,
  lineTitle,
  REASON_LABELS,
  toEndIso,
  toStartIso,
} from '../../lib/raffleFormat';
import type { DriverProfile } from '../../types/driver';
import type { RaffleDraw, RaffleEntriesRow, RaffleOverview, RaffleWinner } from '../../types/raffle';

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError || err instanceof Error ? err.message || fallback : fallback;
}

export default function RaffleAdminPage() {
  const confirm = useConfirm();
  const [cycleId, setCycleId] = useState<string | undefined>(undefined);
  const [data, setData] = useState<RaffleOverview | null>(null);
  const [entries, setEntries] = useState<RaffleEntriesRow[]>([]);
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Bumped after every change so the data is read again. */
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const overview = await raffleApi.overview(cycleId);
        const rows = overview.cycle ? await raffleApi.entries(overview.cycle.id) : [];
        if (cancelled) return;
        setData(overview);
        setEntries(rows);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, 'Failed to load the raffle'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cycleId, reloadKey]);
  useEffect(() => void driversApi.list().then(setDrivers), []);

  /** Runs a change, then reloads; shows the server's message when it is refused. */
  async function act(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(done);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err, 'That did not work'));
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <p className="m-0 text-ds-muted">{error ?? 'Loading...'}</p>;
  const cycle = data.cycle;
  const anyDrawn = data.draws.some((d) => d.status === 'DRAWN');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <span className="max-w-[560px] text-ds-muted">
          Every imported race result a driver is in, with at least one lap driven, earns entries. A result linked to an
          event counts as that event (weekly race or special event); a result without an event counts as a weekly race.
          A quarterly draw counts only the entries earned in its own season (since the previous draw); the yearly draw
          counts the whole year. Winners are picked at random, in proportion to entries.
        </span>
        <div className="flex flex-wrap items-end gap-2.5">
          {data.cycles.length > 0 && cycle && (
            <label className="flex flex-col gap-1.5">
              <span className="lbl">Raffle year</span>
              <select className="input min-w-[160px]" value={cycle.id} onChange={(e) => setCycleId(e.target.value)}>
                {data.cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!creating && (
            <button onClick={() => setCreating(true)} className="btn-primary">
              + New raffle year
            </button>
          )}
        </div>
      </div>

      {message && (
        <p role="status" className="cut-sm m-0 bg-ds-panel px-3.5 py-3 text-[13px] text-ds-ink-soft shadow-[inset_3px_0_0_var(--color-w2w-red)]">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="cut-sm m-0 bg-ds-danger/10 px-3.5 py-3 text-[13px] text-ds-danger shadow-[inset_3px_0_0_var(--color-ds-danger)]">
          {error}
        </p>
      )}

      {creating && (
        <NewCycleForm
          busy={busy}
          onCancel={() => setCreating(false)}
          onCreate={async (input) => {
            await act(async () => {
              const created = await raffleApi.createCycle(input);
              setCreating(false);
              setCycleId(created.id);
            }, 'Raffle year created with its four draws.');
          }}
        />
      )}

      {!cycle && !creating && <p className="m-0 text-ds-muted">No raffle year yet. Create one to start counting entries.</p>}

      {cycle && (
        <>
          <section className="cut flex flex-wrap items-center justify-between gap-3 bg-ds-panel px-5 py-4">
            <div className="flex flex-col">
              <span className="text-[18px] font-extrabold text-ds-ink">{cycle.name}</span>
              <span className="text-[13px] text-ds-muted">
                {formatDay(cycle.startsAt)} to {formatDay(fromEndIso(cycle.endsAt))} · {entries.length} drivers with entries
              </span>
            </div>
            <button
              disabled={busy || anyDrawn}
              title={anyDrawn ? 'A draw has already been run in this year' : undefined}
              onClick={async () => {
                if (!(await confirm(`Delete the raffle year "${cycle.name}" with its draws and adjustments?`, { confirmLabel: 'Delete' }))) return;
                await act(async () => {
                  await raffleApi.deleteCycle(cycle.id);
                  setCycleId(undefined);
                }, 'Raffle year deleted.');
              }}
              className="btn-danger btn-sm"
            >
              Delete year
            </button>
          </section>

          <section aria-labelledby="raffle-admin-draws" className="flex flex-col gap-3">
            <h2 id="raffle-admin-draws" className="h2">
              Draws
            </h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {data.draws.map((draw) => (
                // Keyed by what the server holds, so the card's edit fields restart from it after a save or a draw.
                <DrawAdminCard
                  key={`${draw.id}|${draw.status}|${draw.cutoffAt}|${draw.prizes.join('|')}|${draw.winners.length}`}
                  draw={draw}
                  busy={busy}
                  act={act}
                  confirm={confirm}
                />
              ))}
            </div>
          </section>

          <AdjustmentForm
            drivers={drivers}
            busy={busy}
            onAdd={(input) => act(() => raffleApi.addAdjustment(cycle.id, input), 'Adjustment added.')}
          />

          <section aria-labelledby="raffle-admin-entries" className="flex flex-col gap-3">
            <h2 id="raffle-admin-entries" className="h2">
              Entries per driver
            </h2>
            {entries.length === 0 ? (
              <p className="m-0 text-ds-muted">
                No one has earned entries in this year yet. Race results count once they are imported.
              </p>
            ) : (
              <ul className="cut m-0 flex list-none flex-col bg-ds-panel p-0">
                {entries.map((row) => (
                  <EntriesRow
                    key={row.driverProfileId}
                    row={row}
                    busy={busy}
                    onRemoveAdjustment={(id) => act(() => raffleApi.removeAdjustment(id), 'Adjustment removed.')}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function NewCycleForm({
  busy,
  onCancel,
  onCreate,
}: {
  busy: boolean;
  onCancel: () => void;
  onCreate: (input: { name: string; startsAt: string; endsAt: string; seasonEnds: string[] }) => Promise<void>;
}) {
  const year = new Date().getUTCFullYear() + 1;
  const [name, setName] = useState(String(year));
  const [start, setStart] = useState(`${year}-01-01`);
  const [last, setLast] = useState(`${year}-12-31`);
  const [ends, setEnds] = useState<string[]>(() => evenSeasonEnds(`${year}-01-01`, `${year}-12-31`, 4));

  // Moving the year's dates re-spreads the four seasons; they can then be adjusted by hand.
  function setDates(nextStart: string, nextLast: string) {
    setStart(nextStart);
    setLast(nextLast);
    setEnds(evenSeasonEnds(nextStart, nextLast, 4));
  }

  const valid = name.trim() !== '' && start !== '' && last >= start && ends.length === 4 && ends.every((e, i) => e >= start && e <= last && (i === 0 || e > ends[i - 1]));

  return (
    <section aria-labelledby="raffle-new" className="cut flex flex-col gap-[18px] bg-ds-panel px-6 py-[22px] shadow-[inset_0_3px_0_var(--color-w2w-red)]">
      <h2 id="raffle-new" className="h2">
        New raffle year
      </h2>
      <div className="flex flex-wrap gap-x-4 gap-y-3.5">
        <label className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
          <span className="lbl">Name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
          <span className="lbl">First day</span>
          <input className="input" type="date" value={start} onChange={(e) => setDates(e.target.value, last)} />
        </label>
        <label className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
          <span className="lbl">Last day</span>
          <input className="input" type="date" value={last} onChange={(e) => setDates(start, e.target.value)} />
        </label>
      </div>
      <div className="flex flex-col gap-2">
        <span className="lbl">Last day of each season (S1 to S3 get a quarterly draw, S4 the yearly draw)</span>
        <div className="grid gap-3 sm:grid-cols-4">
          {ends.map((end, i) => (
            <label key={i} className="flex flex-col gap-1.5">
              <span className="text-[12px] font-bold text-ds-muted">S{i + 1}</span>
              <input
                className="input"
                type="date"
                value={end}
                disabled={i === ends.length - 1}
                onChange={(e) => setEnds(ends.map((v, j) => (j === i ? e.target.value : v)))}
              />
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button
          disabled={busy || !valid}
          onClick={() => void onCreate({ name, startsAt: toStartIso(start), endsAt: toEndIso(last), seasonEnds: ends.map(toEndIso) })}
          className="btn-primary"
        >
          Create
        </button>
      </div>
    </section>
  );
}

type Act = (action: () => Promise<unknown>, done: string) => Promise<void>;
type Confirm = (message: string, options?: { title?: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean>;

function DrawAdminCard({ draw, busy, act, confirm }: { draw: RaffleDraw; busy: boolean; act: Act; confirm: Confirm }) {
  const drawn = draw.status === 'DRAWN';
  const [now] = useState(() => Date.now());
  const cutoffPassed = Date.parse(draw.cutoffAt) <= now;
  const [cutoff, setCutoff] = useState(fromEndIso(draw.cutoffAt));
  const [prizes, setPrizes] = useState(draw.prizes.join('\n'));
  const [pool, setPool] = useState<{ driverProfileId: string; displayName: string; entries: number }[] | null>(null);

  const prizeList = prizes.split('\n').map((p) => p.trim()).filter(Boolean);
  const dirty = cutoff !== fromEndIso(draw.cutoffAt) || prizeList.join('\n') !== draw.prizes.join('\n');
  const current = draw.winners.filter((w) => w.status !== 'FORFEITED');
  const forfeited = draw.winners.filter((w) => w.status === 'FORFEITED');

  return (
    <article className="cut flex flex-col gap-3 bg-ds-panel px-5 py-[18px]">
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[20px] font-extrabold uppercase text-ds-ink">
          {draw.name} <span className="text-[13px] font-bold normal-case text-ds-muted">{draw.kind === 'YEARLY' ? 'Yearly' : 'Quarterly'}</span>
        </h3>
        <span className={`chip chip-sm ${drawn ? 'chip-accent' : ''}`}>{drawn ? `Drawn ${formatDay(draw.drawnAt ?? draw.cutoffAt)}` : 'Not drawn'}</span>
      </header>
      <span className="-mt-1 text-[13px] text-ds-muted">{drawPeriod(draw)}</span>

      {!drawn && (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="lbl">Last day that counts</span>
            <input className="input" type="date" value={cutoff} onChange={(e) => setCutoff(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="lbl">Prizes, one per line (1st first). One line per place drawn.</span>
            <textarea className="input" rows={Math.max(3, prizeList.length + 1)} value={prizes} onChange={(e) => setPrizes(e.target.value)} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] text-ds-muted">
              Pool so far: {draw.poolTotal} entries{cutoffPassed ? '' : ' (the cutoff has not passed)'}
            </span>
            <div className="flex gap-2">
              <button
                disabled={busy || !dirty || prizeList.length === 0}
                onClick={() => void act(() => raffleApi.updateDraw(draw.id, { cutoffAt: toEndIso(cutoff), prizes: prizeList }), 'Draw saved.')}
                className="btn-secondary btn-sm"
              >
                Save
              </button>
              <button
                disabled={busy || dirty || draw.poolTotal === 0}
                onClick={async () => {
                  const ok = await confirm(
                    cutoffPassed
                      ? `Run the ${draw.name} draw now? ${draw.prizes.length} winner(s) will be picked from ${draw.poolTotal} entries. This cannot be undone.`
                      : `The ${draw.name} period has not ended. Run it early with the ${draw.poolTotal} entries earned in it so far? Its last day becomes today, and the next season counts from there. This cannot be undone.`,
                    { title: `Run draw ${draw.name}`, confirmLabel: 'Run the draw', danger: false },
                  );
                  if (ok) await act(() => raffleApi.runDraw(draw.id, !cutoffPassed), `Draw ${draw.name} done.`);
                }}
                className="btn-primary btn-sm"
              >
                {cutoffPassed ? 'Run draw' : 'Run early'}
              </button>
            </div>
          </div>
        </>
      )}

      {drawn && (
        <>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {current.map((w) => (
              <WinnerAdminRow key={w.id} winner={w} busy={busy} act={act} confirm={confirm} />
            ))}
          </ul>
          {forfeited.length > 0 && (
            <p className="m-0 text-[12px] text-ds-muted">
              Drawn again: {forfeited.map((w) => `${w.displayName} (${w.prize})`).join(', ')}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => void (pool ? setPool(null) : raffleApi.pool(draw.id).then(setPool))}
              className="self-start text-[13px] font-bold text-w2w-red-ink"
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
            >
              {pool ? 'Hide the pool' : `Show the pool (${draw.poolTotal} entries)`}
            </button>
            {pool && (
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-ds-ink-soft">
                {pool.map((p) => (
                  <li key={p.driverProfileId} className="flex justify-between gap-3">
                    <span>{p.displayName}</span>
                    <span className="num">{p.entries}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </article>
  );
}

function WinnerAdminRow({ winner, busy, act, confirm }: { winner: RaffleWinner; busy: boolean; act: Act; confirm: Confirm }) {
  const claimed = winner.status === 'CLAIMED';
  const [now] = useState(() => Date.now());
  const overdue = !claimed && Date.parse(winner.claimDeadline) < now;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="w-9 shrink-0 text-[14px] font-extrabold text-ds-muted">{winner.place}.</span>
      <span className="flex min-w-[160px] flex-1 flex-col">
        <span className="font-semibold text-ds-ink">{winner.displayName}</span>
        <span className="text-[12px] text-ds-muted">
          {winner.prize} ·{' '}
          {claimed ? 'claimed' : overdue ? <span className="text-ds-warn">claim deadline passed {formatDay(winner.claimDeadline)}</span> : `claim by ${formatDay(winner.claimDeadline)}`}
        </span>
      </span>
      <div className="flex gap-2">
        <button
          disabled={busy}
          onClick={() => void act(() => raffleApi.setClaimed(winner.id, !claimed), claimed ? 'Marked as not claimed.' : 'Marked as claimed.')}
          className="btn-secondary btn-sm"
        >
          {claimed ? 'Undo claimed' : 'Mark claimed'}
        </button>
        {!claimed && (
          <button
            disabled={busy}
            onClick={async () => {
              if (!(await confirm(`Draw ${winner.displayName}'s place again? They keep no claim on this prize.`, { title: 'Draw again', confirmLabel: 'Draw again' }))) return;
              await act(() => raffleApi.redraw(winner.id), 'Drawn again.');
            }}
            className="btn-danger btn-sm"
          >
            Draw again
          </button>
        )}
      </div>
    </li>
  );
}

function AdjustmentForm({
  drivers,
  busy,
  onAdd,
}: {
  drivers: DriverProfile[];
  busy: boolean;
  onAdd: (input: { driverProfileId: string; delta: number; reason: string }) => Promise<void>;
}) {
  const [driverId, setDriverId] = useState('');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const amount = Number(delta);
  const valid = driverId !== '' && Number.isInteger(amount) && amount !== 0 && reason.trim() !== '';

  return (
    <section aria-labelledby="raffle-adjust" className="flex flex-col gap-3">
      <h2 id="raffle-adjust" className="h2">
        Add or remove entries
      </h2>
      <p className="m-0 max-w-[620px] text-[13px] text-ds-muted">
        For things the results cannot show, such as a spotter or strategist who took part in a whole race, or fixing a
        mistake. It is added to the driver's list with your reason.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-[2_1_220px] flex-col gap-1.5">
          <span className="lbl">Driver</span>
          <select className="input" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
            <option value="">Choose a driver</option>
            {[...drivers]
              .sort((a, b) => (a.iracingName ?? a.displayName).localeCompare(b.iracingName ?? b.displayName))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.iracingName ?? d.displayName}
                </option>
              ))}
          </select>
        </label>
        <label className="flex w-[110px] flex-col gap-1.5">
          <span className="lbl">Entries</span>
          <input className="input" type="number" step={1} value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+3 or -1" />
        </label>
        <label className="flex min-w-0 flex-[3_1_260px] flex-col gap-1.5">
          <span className="lbl">Reason</span>
          <input className="input" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Spotted the whole 24h" />
        </label>
        <button
          disabled={busy || !valid}
          onClick={() => {
            void onAdd({ driverProfileId: driverId, delta: amount, reason }).then(() => {
              setDelta('');
              setReason('');
            });
          }}
          className="btn-primary"
        >
          Add
        </button>
      </div>
    </section>
  );
}

function EntriesRow({ row, busy, onRemoveAdjustment }: { row: RaffleEntriesRow; busy: boolean; onRemoveAdjustment: (id: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t border-ds-line first:border-t-0">
      <button
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-[46px] w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-4 text-left hover:bg-ds-raised"
      >
        <span className="min-w-0 flex-1 truncate font-semibold text-ds-ink">{row.displayName}</span>
        <span className="text-[12px] text-ds-muted">{row.lines.length} lines</span>
        <span className="num w-12 text-right text-[20px] text-ds-ink">{row.total}</span>
      </button>
      {open && (
        <ul className="m-0 flex list-none flex-col gap-1.5 bg-ds-field px-4 py-3">
          {row.lines.map((line, i) => (
            <li key={`${line.reason}-${line.eventId ?? line.adjustmentId}-${i}`} className="flex items-center gap-3 text-[13px]">
              <span className="w-[96px] shrink-0 text-ds-muted">{formatDay(line.at)}</span>
              <span className="min-w-0 flex-1 truncate text-ds-ink-soft">
                {lineTitle(line)}
                {line.reason !== 'WEEKLY_RACE' && line.reason !== 'SPECIAL_EVENT' && line.reason !== 'ADJUSTMENT' && ` · ${REASON_LABELS[line.reason]}`}
                {line.reason === 'ADJUSTMENT' && ' · adjustment'}
              </span>
              <span className={`num w-10 text-right ${line.entries < 0 ? 'text-ds-danger' : 'text-ds-ink'}`}>{formatEntries(line.entries)}</span>
              {line.adjustmentId ? (
                <button disabled={busy} onClick={() => void onRemoveAdjustment(line.adjustmentId as string)} className="btn-danger btn-sm">
                  Remove
                </button>
              ) : (
                <span className="w-[74px]" />
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
