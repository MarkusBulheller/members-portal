import { useEffect, useState } from 'react';
import CopyField from './CopyField';
import Modal from './Modal';
import Switch from './Switch';
import { useConfirm } from '../context/ConfirmContext';
import { ApiError } from '../lib/api';
import { telemetryApi, telemetryIngestUrl } from '../lib/api/telemetry';
import type { TelemetryLink } from '../types/telemetry';

/** Admin / team lead dialog on the plan page: the team's live telemetry token for the W2W Overlays desktop
 * app. Switching it off or regenerating stops the old token at once. */
export default function TelemetryLinkModal({ eventId, teamId, onClose }: { eventId: string; teamId: string; onClose: () => void }) {
  const confirm = useConfirm();
  const [link, setLink] = useState<TelemetryLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    telemetryApi
      .getLink(eventId, teamId)
      .then((value) => {
        if (!cancelled) setLink(value);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load the telemetry link');
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, teamId]);

  async function update(input: { enabled?: boolean; regenerate?: boolean }) {
    setBusy(true);
    setError(null);
    try {
      setLink(await telemetryApi.updateLink(eventId, teamId, input));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That did not work');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Live telemetry link" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[13px] leading-relaxed text-ds-ink-soft">
          Lets the <strong>W2W Overlays</strong> app send this car's laps, fuel and status to the plan page while the race
          runs. Anyone in the team can run the app; the driver's own app sends real fuel, a teammate's app an estimate.
        </p>

        {error && (
          <p role="alert" className="cut-sm m-0 bg-ds-danger/10 px-3.5 py-3 text-[13px] text-ds-danger shadow-[inset_3px_0_0_var(--color-ds-danger)]">
            {error}
          </p>
        )}

        {link === null && !error ? (
          <p className="m-0 text-ds-muted">Loading...</p>
        ) : (
          link && (
            <>
              <div className="flex items-center gap-3">
                <Switch label="Receive live data" checked={link.enabled} disabled={busy} onChange={(next) => void update({ enabled: next })} />
                <span className="font-semibold text-ds-ink">Receive live data</span>
              </div>
              {link.enabled && link.token && (
                <>
                  <CopyField id="telemetry-url" label="Address" value={telemetryIngestUrl()} />
                  <CopyField id="telemetry-token" label="Token" value={link.token} />
                  <p className="m-0 text-[13px] text-ds-muted">
                    In W2W Overlays: <strong>App → Team live data</strong>, paste the address and the token, switch it on,
                    then <strong>Send test</strong>. Treat the token like a password: it lets anyone send data for this car.
                  </p>
                  <div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const ok = await confirm('Make a new token? The current one stops working at once, so every app has to get the new one.', {
                          title: 'New token',
                          confirmLabel: 'Make a new token',
                        });
                        if (ok) await update({ regenerate: true });
                      }}
                      className="btn-secondary btn-sm"
                    >
                      Make a new token
                    </button>
                  </div>
                </>
              )}
            </>
          )
        )}
      </div>
    </Modal>
  );
}
