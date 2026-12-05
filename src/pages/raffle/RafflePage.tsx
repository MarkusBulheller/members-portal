import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { raffleApi } from '../../lib/api/raffle';
import { daysUntil, drawPeriod, formatDay, formatEntries, fromEndIso, lineTitle, REASON_LABELS } from '../../lib/raffleFormat';
import type { RaffleDraw, RaffleOverview, RaffleWinner } from '../../types/raffle';

const RULES: { value: string; title: string; note: string; accent: boolean }[] = [
  { value: '1', title: 'Weekly endurance race', note: 'per race', accent: true },
  { value: '5', title: 'Special event', note: 'per event', accent: true },
  { value: '+2', title: 'First race with W2W', note: 'one-time bonus', accent: false },
  { value: '+1', title: '5 weekly races in a row', note: 'streak bonus', accent: false },
];

const FINE_PRINT = [
  'Free to enter, earned by racing only',
  'Each quarterly draw counts that season only; the yearly draw counts the whole year',
  'One prize per person per draw',
  'Claim within 14 days or it is drawn again',
];

const PLACE_LABELS = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH', '9TH', '10TH'];

function errorMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Failed to load the raffle.';
}

export default function RafflePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [cycleId, setCycleId] = useState<string | undefined>(undefined);
  const [data, setData] = useState<RaffleOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    raffleApi
      .overview(cycleId)
      .then((overview) => {
        if (cancelled) return;
        setData(overview);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [cycleId]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1100px]">
        <p role="alert" className="cut-sm m-0 bg-ds-danger/10 px-3.5 py-3 text-[13px] text-ds-danger shadow-[inset_3px_0_0_var(--color-ds-danger)]">
          {error}
        </p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-[1100px] text-ds-muted" role="status">
        Loading the raffle...
      </div>
    );
  }

  const { cycle, me, draws, leaderboard } = data;
  const nextDraw = draws.find((d) => d.status === 'PENDING') ?? null;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-[34px] font-extrabold leading-[1.1] text-ds-ink">
            Season <span className="text-w2w-red-ink">raffle</span>
          </h1>
          <span className="text-ds-muted">Race with us. Earn entries. Win prizes.</span>
        </div>
        {data.cycles.length > 1 && cycle && (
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
      </header>

      {!cycle ? (
        <section className="cut flex flex-col gap-2 bg-ds-panel px-6 py-[22px]">
          <h2 className="h2">No raffle is running yet</h2>
          <p className="m-0 text-ds-muted">
            Once the next raffle year starts, your entries will show up here after every race.
            {isAdmin && (
              <>
                {' '}
                <Link to="/admin/settings/raffle" className="font-bold text-w2w-red-ink">
                  Set up a raffle year
                </Link>
                .
              </>
            )}
          </p>
        </section>
      ) : (
        <>
          <section
            aria-label="Your entries"
            className="cut-lg flex flex-wrap items-stretch gap-x-10 gap-y-6 bg-ds-panel px-7 py-6 shadow-[inset_0_3px_0_var(--color-w2w-red)]"
          >
            <div className="flex flex-col gap-1">
              <span className="lbl">Your entries this year · {cycle.name}</span>
              <span className="num text-[88px] leading-none text-w2w-red-ink" data-testid="my-total">
                {me.total}
              </span>
              <span className="text-[13px] text-ds-muted">
                {me.rank !== null ? `#${me.rank} of ${leaderboard.length} drivers` : 'No entries yet'}
              </span>
            </div>

            <div className="flex min-w-[240px] flex-1 flex-col justify-center gap-5">
              <StreakMeter current={me.streak.current} target={me.streak.target} longest={me.streak.longest} />
              {nextDraw && <NextDrawLine draw={nextDraw} />}
              {!me.hasProfile && (
                <p className="m-0 text-[13px] text-ds-warn">
                  Your account has no driver profile yet, so races cannot be counted for you. Link your iRacing account on
                  your profile.
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="raffle-how" className="flex flex-col gap-3">
            <h2 id="raffle-how" className="h2">
              Earn entries
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {RULES.map((rule) => (
                <div key={rule.title} className="cut-sm flex flex-col gap-1 bg-ds-panel px-[18px] py-4">
                  <span className={`num text-[48px] leading-none ${rule.accent ? 'text-w2w-red-ink' : 'text-ds-ink'}`}>{rule.value}</span>
                  <span className="font-bold leading-tight text-ds-ink">{rule.title}</span>
                  <span className="text-[13px] text-ds-muted">{rule.note}</span>
                </div>
              ))}
            </div>
            <p className="m-0 text-[13px] text-ds-muted">
              Counts for every race result you drove at least one lap in. Your entries appear once the race result has been imported.
            </p>
          </section>

          <section aria-labelledby="raffle-draws" className="flex flex-col gap-3">
            <h2 id="raffle-draws" className="h2">
              The draws
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {draws.map((draw) => (
                <DrawCard key={draw.id} draw={draw} />
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="raffle-mine" className="flex flex-col gap-3">
              <h2 id="raffle-mine" className="h2">
                How you earned them
              </h2>
              {me.lines.length === 0 ? (
                <p className="cut-sm m-0 bg-ds-panel px-4 py-5 text-ds-muted">
                  Nothing yet. Drive a stint in a weekly race or a special event and it will show up here.
                </p>
              ) : (
                <ul className="cut m-0 flex list-none flex-col bg-ds-panel p-0">
                  {me.lines.map((line, i) => (
                    <li key={`${line.reason}-${line.eventId ?? line.adjustmentId}-${i}`} className="flex items-center gap-3 border-t border-ds-line px-4 py-3 first:border-t-0">
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold text-ds-ink">{lineTitle(line)}</span>
                        <span className="text-[12px] text-ds-muted">
                          {line.reason === 'WEEKLY_RACE' || line.reason === 'SPECIAL_EVENT' ? '' : `${REASON_LABELS[line.reason]} · `}
                          {formatDay(line.at)}
                        </span>
                      </div>
                      <span className={`num text-[22px] ${line.entries < 0 ? 'text-ds-danger' : 'text-w2w-red-ink'}`}>{formatEntries(line.entries)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="raffle-board" className="flex flex-col gap-3">
              <h2 id="raffle-board" className="h2">
                Standings
              </h2>
              {leaderboard.length === 0 ? (
                <p className="cut-sm m-0 bg-ds-panel px-4 py-5 text-ds-muted">No entries have been earned in this raffle year yet.</p>
              ) : (
                <ol className="cut m-0 flex list-none flex-col bg-ds-panel p-0">
                  {leaderboard.map((row, i) => (
                    <li
                      key={row.driverProfileId}
                      aria-current={row.isMe ? 'true' : undefined}
                      className={`flex items-center gap-3 border-t border-ds-line px-4 py-2.5 first:border-t-0 ${row.isMe ? 'bg-ds-raised shadow-[inset_3px_0_0_var(--color-w2w-red)]' : ''}`}
                    >
                      <span className="num w-8 text-[18px] text-ds-dim">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold text-ds-ink">
                        {row.displayName}
                        {row.isMe && <span className="ml-2 text-[12px] font-bold text-w2w-red-ink">You</span>}
                      </span>
                      <span className="num text-[20px] text-ds-ink">{row.entries}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {FINE_PRINT.map((text) => (
              <li key={text} className="flex items-start gap-2.5 text-[14px] font-semibold leading-snug text-ds-ink-soft">
                <span aria-hidden="true" className="mt-[7px] h-2.5 w-2.5 shrink-0 -skew-x-[20deg] bg-w2w-red" />
                {text}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function StreakMeter({ current, target, longest }: { current: number; target: number; longest: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-bold text-ds-ink">Weekly streak</span>
        <span className="text-[13px] text-ds-muted">
          {current} of {target} · +1 entry at {target} in a row{longest > current ? ` · best run ${longest}` : ''}
        </span>
      </div>
      <div className="flex gap-1.5" role="img" aria-label={`${current} of ${target} weekly races in a row`}>
        {Array.from({ length: target }, (_, i) => (
          <span key={i} className={`h-2.5 flex-1 -skew-x-[20deg] ${i < current ? 'bg-w2w-red' : 'bg-ds-control'}`} />
        ))}
      </div>
    </div>
  );
}

function NextDrawLine({ draw }: { draw: RaffleDraw }) {
  const days = daysUntil(draw.cutoffAt);
  const timing = days > 1 ? `The period ends in ${days} days.` : days === 1 ? 'The period ends today.' : 'The period has ended, the draw is coming up.';
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-bold text-ds-ink">
        Next draw: {draw.name} {draw.kind === 'YEARLY' ? '(yearly)' : ''}
      </span>
      <span className="text-[13px] text-ds-muted">
        {drawPeriod(draw)}. {timing}
        {draw.myChancePercent !== null && ` You hold ${draw.myEntries} of ${draw.poolTotal} entries in it (${draw.myChancePercent}%).`}
      </span>
    </div>
  );
}

function DrawCard({ draw }: { draw: RaffleDraw }) {
  const yearly = draw.kind === 'YEARLY';
  const current = draw.winners.filter((w) => w.status !== 'FORFEITED');
  const iWon = current.some((w) => w.isMe);
  return (
    <article
      className={`cut flex flex-col gap-3 px-[22px] py-5 ${yearly ? 'bg-ds-panel shadow-[inset_0_0_0_2px_var(--color-w2w-red)]' : 'bg-ds-panel'}`}
    >
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 flex items-baseline gap-2.5 text-[22px] font-extrabold uppercase text-ds-ink">
          {draw.name}
          <span className="text-[13px] font-bold normal-case text-ds-muted">{yearly ? 'Yearly draw' : 'Quarterly draw'}</span>
        </h3>
        <span className={`chip chip-sm ${draw.status === 'DRAWN' ? 'chip-accent' : ''}`}>
          {draw.status === 'DRAWN' ? 'Drawn' : `Entries to ${formatDay(fromEndIso(draw.cutoffAt))}`}
        </span>
      </header>
      <span className="-mt-1 text-[13px] text-ds-muted">{drawPeriod(draw)}</span>

      {iWon && (
        <p role="status" className="cut-sm m-0 bg-ds-raised px-3 py-2 text-[14px] font-bold text-w2w-red-ink shadow-[inset_3px_0_0_var(--color-w2w-red)]">
          You won in this draw. Contact an admin to claim your prize.
        </p>
      )}

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {draw.prizes.map((prize, i) => {
          const winners = current.filter((w) => w.place === i + 1);
          return (
            <li key={`${i}-${prize}`} className="flex items-baseline gap-3">
              <span className={`w-10 shrink-0 text-[15px] font-extrabold ${i === 0 ? 'text-w2w-red-ink' : 'text-ds-muted'}`}>{PLACE_LABELS[i] ?? `${i + 1}.`}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold text-ds-ink">{prize}</span>
                {winners.map((w) => (
                  <WinnerLine key={w.id} winner={w} />
                ))}
              </span>
            </li>
          );
        })}
      </ul>

      {draw.status === 'PENDING' && draw.poolTotal > 0 && (
        <span className="text-[13px] text-ds-muted">
          {draw.poolTotal} entries in the pool so far
          {draw.myChancePercent !== null ? ` · yours: ${draw.myEntries} (${draw.myChancePercent}%)` : ''}
        </span>
      )}
    </article>
  );
}

function WinnerLine({ winner }: { winner: RaffleWinner }) {
  const status =
    winner.status === 'CLAIMED'
      ? 'claimed'
      : `claim by ${formatDay(winner.claimDeadline)}`;
  return (
    <span className={`text-[13px] ${winner.isMe ? 'font-bold text-w2w-red-ink' : 'text-ds-muted'}`}>
      {winner.displayName}
      {winner.isMe ? ' (you)' : ''} · {status}
    </span>
  );
}
