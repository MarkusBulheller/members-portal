import { Link } from 'react-router-dom';
import type { EventOwnership } from '../types/ownedContent';

/** On the member's own signup: whether they own the event's track and their chosen car on iRacing. A note
 * only, it never stops a signup. Shows nothing when all is owned or nothing is known. */
export default function OwnedContentNotice({
  ownership,
  userId,
  carId,
}: {
  ownership: EventOwnership | null;
  userId: string | undefined;
  /** The car they picked (or are picking) as their favourite, if any. */
  carId: string | null;
}) {
  if (!ownership?.applies || !userId) return null;
  const me = ownership.members.find((m) => m.userId === userId);
  if (!me) return null;
  const lines: string[] = [];
  if (ownership.track && me.track === 'NOT_OWNED') lines.push(`You don't own ${ownership.track.name} on iRacing.`);
  const car = carId ? ownership.cars.find((c) => c.id === carId) : undefined;
  if (car && me.cars[car.id] === 'NOT_OWNED') lines.push(`You don't own the ${car.name}.`);
  else if (!car && ownership.cars.length > 0) {
    const owned = ownership.cars.filter((c) => me.cars[c.id] === 'OWNED').length;
    const known = ownership.cars.some((c) => me.cars[c.id] !== 'UNKNOWN');
    if (known && owned === 0) lines.push("You don't own any of this event's cars yet.");
  }
  const unknown = me.track === 'UNKNOWN' && Object.values(me.cars).every((s) => s === 'UNKNOWN');
  if (lines.length === 0 && !unknown) return null;
  return (
    <p role="note" className={`cut-sm m-0 px-4 py-3 text-[13px] ${lines.length ? 'bg-[color-mix(in_oklab,var(--color-ds-warn)_12%,transparent)] text-ds-ink' : 'bg-ds-raised text-ds-muted'}`}>
      {lines.length ? (
        <>
          <strong className="text-ds-warn">Heads up: </strong>
          {lines.join(' ')} You can still sign up; buy it before the race or tell the team.{' '}
        </>
      ) : (
        'Not known yet whether you own the track and cars. '
      )}
      <Link to="/drivers/me/edit#owned">Update what you own</Link>
    </p>
  );
}
