import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ownedContentApi } from '../lib/api/ownedContent';
import type { ContentOwner, OwnStatus } from '../types/ownedContent';

const GROUPS: { status: OwnStatus; label: string }[] = [
  { status: 'OWNED', label: 'Own it' },
  { status: 'NOT_OWNED', label: "Don't own it" },
  { status: 'UNKNOWN', label: 'Not known' },
];

/** Which members own one of our iRacing cars or tracks. For admins and team leads only (the server checks).
 * Shows nothing for a car or track that isn't on iRacing. */
export default function ContentOwnersPanel({ kind, id }: { kind: 'car' | 'track'; id: string }) {
  const [owners, setOwners] = useState<ContentOwner[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (kind === 'car' ? ownedContentApi.carOwners(id) : ownedContentApi.trackOwners(id))
      .then((result) => {
        if (cancelled) return;
        if (result.iracing) setOwners(result.owners);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, id]);

  if (failed) return null;
  const owned = owners?.filter((o) => o.status === 'OWNED').length ?? 0;

  return (
    <section aria-labelledby="own-title" className="cut flex flex-col gap-3 bg-ds-panel px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="own-title" className="h2">
          Who owns it
        </h2>
        {owners && (
          <span className="text-[13px] text-ds-muted">
            <span className="num font-bold text-ds-ink">{owned}</span> of {owners.length} members
          </span>
        )}
      </div>
      {!owners ? (
        <p className="m-0 text-sm text-ds-muted">Loading...</p>
      ) : (
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          {GROUPS.map(({ status, label }) => {
            const list = owners.filter((o) => o.status === status);
            if (list.length === 0) return null;
            return (
              <div key={status} className="flex min-w-[180px] flex-1 flex-col">
                <span className="lbl pb-1">
                  {label} <span className="num">({list.length})</span>
                </span>
                <ul className="m-0 flex list-none flex-col p-0">
                  {list.map((o) => (
                    <li key={o.driverProfileId} className="border-t border-ds-line py-1.5 text-[13px]">
                      <Link to={`/drivers/${o.driverProfileId}`} className="text-ds-ink no-underline hover:underline">
                        {o.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
      <p className="m-0 text-xs text-ds-dim">
        From members' iRacing accounts, or ticked on their profile. Only admins and team leads see this.
      </p>
    </section>
  );
}
