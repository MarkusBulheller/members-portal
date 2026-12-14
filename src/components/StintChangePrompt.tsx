/** "Start stint N?": asked after the driver changed or the car was refuelled. Nothing happens until someone
 * answers. */
export default function StintChangePrompt({
  reason,
  at,
  driverName,
  stintNumber,
  plannedDriver,
  busy,
  onStart,
  onDismiss,
}: {
  reason: 'driver-change' | 'refuel';
  at: string;
  driverName: string | null;
  stintNumber: number;
  /** Set when the stint is planned for someone other than the driver in the car. */
  plannedDriver: string | null;
  busy: boolean;
  onStart: () => void;
  onDismiss: () => void;
}) {
  const time = new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return (
    <section
      role="alert"
      className="cut flex flex-wrap items-center justify-between gap-3 bg-ds-panel px-5 py-4 shadow-[inset_4px_0_0_var(--color-w2w-red)]"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[15px] font-bold text-ds-ink">
          {reason === 'refuel' ? `Refuelled at ${time}` : `${driverName ?? 'A new driver'} got in at ${time}`}. Start stint {stintNumber}?
        </span>
        <span className="text-[13px] text-ds-muted">
          It starts from {time}.
          {plannedDriver && ` It is planned for ${plannedDriver}; starting it puts ${driverName ?? 'the driver in the car'} on it.`}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onStart} disabled={busy} className="btn-primary btn-sm">
          Start stint {stintNumber}
        </button>
        <button type="button" onClick={onDismiss} disabled={busy} className="btn-secondary btn-sm">
          Not a new stint
        </button>
      </div>
    </section>
  );
}
