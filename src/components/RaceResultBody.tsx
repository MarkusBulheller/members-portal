import { memo, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LapScatterChart from './LapScatterChart';
import LapTimeBoxPlot from './LapTimeBoxPlot';
import RaceStoryChart, { RaceStoryStopKey } from './RaceStoryChart';
import { formatRaceDate, positionLabel } from './RaceResultRow';
import { formatShortDate } from '../lib/formatShortDate';
import { buildLapScatter, formatLapSeconds, ordinal } from '../lib/lapScatter';
import { formatDuration, formatLapSpread, formatLapTime, guessRaceLength } from '../lib/lapTime';
import {
  averageLapMs,
  buildDriverColorMap,
  computeStints,
  lapTimeSpreadMs,
  stintDurationMs,
  type Stint,
} from '../lib/stints';
import type { RaceResult, RaceResultLap, RaceStory, StintEnd, StintReport, TelemetryFuelSource } from '../types/raceResult';

const PODIUM_BG: Record<number, string> = { 1: '#e8c34a', 2: '#c7cbd1', 3: '#cd8a4e' };
const ACCENT_LINE = 'shadow-[inset_0_-3px_0_var(--color-w2w-red)]';

/** Driver name — a link to their profile on the (login-gated) member view, or plain text on the
 * public share view where that profile page isn't reachable without logging in. */
function DriverName({
  name,
  driverProfileId,
  linkDrivers,
}: {
  name: string;
  driverProfileId: string | null;
  linkDrivers: boolean;
}) {
  if (linkDrivers && driverProfileId) {
    return (
      <Link to={`/drivers/${driverProfileId}`} className="hover:text-w2w-red-ink">
        {name}
      </Link>
    );
  }
  return <>{name}</>;
}

function raceDurationMs(result: RaceResult): number | null {
  return result.startTime && result.endTime
    ? new Date(result.endTime).getTime() - new Date(result.startTime).getTime()
    : null;
}

/** Title block of a result: finishing-position medal, series tag, track name and a summary line.
 * Used as the page header on RaceResultDetailPage ("detail", with the page's action buttons on
 * the right) and as the public share card on SharedRaceResultPage ("public", larger, with the
 * stat tiles and driver legend as children). */
export function RaceResultHero({
  result,
  variant,
  actions,
  children,
}: {
  result: RaceResult;
  variant: 'detail' | 'public';
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const isPublic = variant === 'public';
  const position = result.finishingPositionInClass ?? result.finishingPosition;
  const medal = position !== null ? PODIUM_BG[position] : undefined;
  const scope = result.finishingPositionInClass !== null ? 'in class' : 'overall';
  const subline = [
    result.teamName,
    result.carName,
    result.totalSplits && result.totalSplits > 1 ? `Split ${result.splitNumber}/${result.totalSplits}` : null,
    isPublic ? formatRaceDate(result.startTime) : `Session ${result.subsessionId}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const Wrapper = isPublic ? 'section' : 'header';
  const trackName = `${result.trackName}${result.trackConfig ? ` — ${result.trackConfig}` : ''}`;

  return (
    <Wrapper
      aria-labelledby={isPublic ? 'result-title' : undefined}
      className={`cut-lg relative flex bg-ds-panel ${
        isPublic
          ? 'flex-col gap-[30px] py-[clamp(24px,4vw,44px)] pl-[clamp(24px,4vw,44px)] pr-[clamp(24px,15vw,210px)]'
          : 'flex-wrap items-start justify-between gap-[22px] py-[26px] pl-[30px] pr-[clamp(24px,15vw,200px)]'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-[clamp(0px,12vw,170px)]"
        style={{
          background:
            'linear-gradient(110deg, transparent 0 28%, var(--color-w2w-red) 28% 40%, transparent 40% 50%, var(--color-w2w-red) 50% 100%)',
        }}
      />
      <div className={`relative flex min-w-0 flex-wrap items-center ${isPublic ? 'gap-[26px]' : 'gap-[22px]'}`}>
        <span
          className={`cut-sm flex flex-none flex-col items-center justify-center leading-none ${
            isPublic ? 'size-[120px]' : 'size-24'
          } ${medal ? '' : 'bg-ds-control text-ds-ink-soft'}`}
          style={medal ? { background: medal, color: '#111113' } : undefined}
          role="img"
          aria-label={position !== null ? `Finished P${position} ${scope}` : 'No finishing position'}
        >
          <span className={`num ${isPublic ? 'text-[54px]' : 'text-[44px]'}`}>{positionLabel(position)}</span>
          <span
            className={`font-extrabold uppercase ${isPublic ? 'mt-1.5 text-[11px]' : 'mt-1 text-[10px]'}`}
          >
            {scope === 'in class' ? 'In class' : 'Overall'}
          </span>
        </span>
        <div className={`flex min-w-0 flex-col ${isPublic ? 'gap-2.5' : 'gap-2'}`}>
          {result.seriesName && (
            <span className="chip chip-solid self-start py-[3px]">{result.seriesName}</span>
          )}
          <h1
            id="result-title"
            className={`m-0 font-extrabold ${
              isPublic ? 'text-[clamp(34px,5vw,54px)] leading-none' : 'text-[38px] leading-[1.05]'
            }`}
          >
            {trackName}
          </h1>
          <span className={`text-ds-muted ${isPublic ? 'text-[15px]' : ''}`}>{subline}</span>
        </div>
      </div>
      {actions}
      {children}
    </Wrapper>
  );
}

/** The race's headline numbers. "panel" = the six separate tiles under the detail page header;
 * "hero" = the five inset tiles inside the public share card. */
export function RaceResultStatTiles({ result, variant }: { result: RaceResult; variant: 'panel' | 'hero' }) {
  const startPos = result.startingPositionInClass ?? result.startingPosition;
  const finishPos = result.finishingPositionInClass ?? result.finishingPosition;
  const overallSub = (inClass: number | null, overall: number | null) =>
    inClass !== null && overall !== null ? `class · P${overall} overall` : '';
  const start = result.startTime ? new Date(result.startTime) : null;

  const tiles: { key: string; value: string; sub: string; accent?: boolean }[] = [
    { key: 'Start', value: positionLabel(startPos), sub: overallSub(result.startingPositionInClass, result.startingPosition) },
    {
      key: 'Finish',
      value: positionLabel(finishPos),
      sub: overallSub(result.finishingPositionInClass, result.finishingPosition),
      accent: true,
    },
    { key: 'Duration', value: guessRaceLength(raceDurationMs(result)), sub: '' },
    {
      key: 'Laps',
      value: String(result.teamLapsComplete ?? '—'),
      sub: result.totalLaps ? `of ${result.totalLaps}` : '',
    },
    { key: 'Incidents', value: result.teamIncidents !== null ? `${result.teamIncidents}x` : '—', sub: '' },
  ];
  if (variant === 'panel') {
    tiles.push({
      key: 'Date',
      value: start ? formatShortDate(result.startTime) : '—',
      sub: start
        ? `${start.getFullYear()} · ${start.toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZoneName: 'short',
          })}`
        : '',
    });
  }

  const isHero = variant === 'hero';
  return (
    <dl
      className={`relative m-0 grid gap-2.5 ${
        isHero
          ? 'grid-cols-[repeat(auto-fit,minmax(min(130px,100%),1fr))]'
          : 'grid-cols-[repeat(auto-fit,minmax(min(160px,100%),1fr))]'
      }`}
    >
      {tiles.map((tile) => (
        <div
          key={tile.key}
          className={`flex flex-col gap-0.5 ${
            isHero ? 'cut-sm bg-ds-field px-4 py-3.5' : 'cut bg-ds-panel px-[18px] py-3.5'
          } ${tile.accent ? ACCENT_LINE : ''}`}
        >
          <dt className="text-[13px] font-semibold text-ds-muted">{tile.key}</dt>
          <dd className="num m-0 text-[32px] leading-[1.1]">{tile.value}</dd>
          {!isHero && <dd className="m-0 min-h-[18px] text-xs text-ds-muted">{tile.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Driver-colour dots + names, used as a legend. */
export function RaceResultDriverLegend({ result }: { result: RaceResult }) {
  const driverColors = buildDriverColorMap(result.driverStints.map((s) => s.iracingCustId));
  return (
    <>
      {result.driverStints.map((stint) => (
        <span key={stint.id} className="flex items-center gap-2 font-bold">
          <span
            className="size-2.5 flex-none"
            style={{ background: driverColors.get(stint.iracingCustId) ?? '#7a8b99' }}
          />
          {stint.displayName}
        </span>
      ))}
    </>
  );
}

/** "How the crew drove it" — the public share page's driver table: laps, average / best lap and
 * each driver's share of the team's laps as a bar. Plain-text names (no profile links). */
export function RaceResultCrewTable({ result }: { result: RaceResult }) {
  const driverColors = buildDriverColorMap(result.driverStints.map((s) => s.iracingCustId));
  const totalLaps = result.driverStints.reduce((sum, s) => sum + (s.lapsComplete ?? 0), 0);
  const bestLapOverall = result.driverStints.reduce<number | null>(
    (best, s) => (s.bestLapTimeMs !== null && (best === null || s.bestLapTimeMs < best) ? s.bestLapTimeMs : best),
    null,
  );
  const CREW_GRID =
    'grid grid-cols-[minmax(140px,1.6fr)_70px_100px_110px_minmax(150px,1fr)] items-center gap-x-3 px-[22px]';

  return (
    <section aria-labelledby="crew-title" className="cut bg-ds-panel pb-1.5 pt-5">
      <h2 id="crew-title" className="h2 px-[22px] pb-2.5">How the crew drove it</h2>
      {result.driverStints.length === 0 ? (
        <p className="m-0 px-[22px] pb-3 text-sm text-ds-muted">No per-driver data for this result.</p>
      ) : (
        <div className="overflow-x-auto">
          <div role="table" aria-labelledby="crew-title" className="min-w-[600px] text-sm">
            <div role="rowgroup">
              <div role="row" className={`${CREW_GRID} min-h-[38px] text-[11px] font-bold uppercase text-ds-dim`}>
                <span role="columnheader">Driver</span>
                <span role="columnheader" className="text-right">Laps</span>
                <span role="columnheader" className="text-right">Avg lap</span>
                <span role="columnheader" className="text-right">Best lap</span>
                <span role="columnheader" className="text-right">Share</span>
              </div>
            </div>
            <div role="rowgroup">
              {result.driverStints.map((stint) => {
                const color = driverColors.get(stint.iracingCustId) ?? '#7a8b99';
                const pct = totalLaps > 0 ? Math.round(((stint.lapsComplete ?? 0) / totalLaps) * 100) : 0;
                const isFastest = bestLapOverall !== null && stint.bestLapTimeMs === bestLapOverall;
                return (
                  <div key={stint.id} role="row" className={`${CREW_GRID} row-hover min-h-[54px] border-t border-ds-line`}>
                    <span role="cell" className="flex min-w-0 items-center gap-2.5 font-bold">
                      <span className="size-2.5 flex-none" style={{ background: color }} />
                      <span className="min-w-0 truncate">{stint.displayName}</span>
                    </span>
                    <span role="cell" className="num text-right text-base">{stint.lapsComplete ?? '—'}</span>
                    <span role="cell" className="num text-right text-base">{formatLapTime(stint.averageLapTimeMs)}</span>
                    <span
                      role="cell"
                      className="num text-right text-base"
                      style={isFastest ? { color: '#c084fc' } : undefined}
                    >
                      {formatLapTime(stint.bestLapTimeMs)}
                    </span>
                    <span role="cell" className="flex items-center justify-end gap-2.5">
                      <span className="inline-block h-2 w-24 flex-none overflow-hidden bg-ds-control" aria-hidden="true">
                        <span
                          className="block h-full"
                          style={{ width: `${Math.min(100, pct * 2.5)}%`, background: color }}
                        />
                      </span>
                      <span className="min-w-[34px] text-right tabular-nums text-ds-ink-soft">{pct}%</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Race story: the class position chart with its legend, and the same story as a table for screen readers and
 * anyone who prefers numbers. Only for races where our overlay app sent live laps. */
const RaceStorySection = memo(function RaceStorySection({
  story,
  driverColors,
}: {
  story: RaceStory;
  driverColors: Map<number, string>;
}) {
  const drivers = Array.from(new Map(story.stints.map((s) => [s.driverCustId ?? s.driverName, s])).values());
  const colorOf = (custId: number | null) => (custId !== null ? driverColors.get(custId) : undefined) ?? FALLBACK_DRIVER_COLOR;
  const placeAt = (lap: number, direction: 1 | -1) => {
    const ordered = direction === 1 ? story.positions : [...story.positions].reverse();
    return ordered.find((p) => (direction === 1 ? p.lap >= lap : p.lap <= lap))?.classPosition ?? null;
  };
  return (
    <section aria-labelledby="story-title" className="cut flex flex-col gap-3 bg-ds-panel px-[22px] py-5">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-col gap-1">
          <h2 id="story-title" className="h2">Race story</h2>
          <span className="text-[13px] text-ds-muted">
            Place in class lap by lap, coloured by driver, from the car’s live data. Stops are marked above the chart.
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3.5 gap-y-1 pt-1 text-xs text-ds-ink-soft">
          {drivers.map((stint) => (
            <span key={stint.driverCustId ?? stint.driverName} className="flex items-center gap-1.5">
              <span className="size-2.5 flex-none" style={{ background: colorOf(stint.driverCustId) }} />
              {stint.driverName}
            </span>
          ))}
          <RaceStoryStopKey story={story} />
        </div>
      </div>
      <RaceStoryChart story={story} driverColors={driverColors} />
      <details className="text-sm">
        <summary className="cursor-pointer text-[13px] font-semibold text-ds-muted hover:text-ds-ink">Show as table</summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full border-collapse text-left">
            <thead>
              <tr className="text-[11px] font-bold uppercase text-ds-dim">
                <th className="py-1.5 pr-3 font-bold">Stint</th>
                <th className="py-1.5 pr-3 font-bold">Driver</th>
                <th className="py-1.5 pr-3 text-right font-bold">Laps</th>
                <th className="py-1.5 text-right font-bold">Place in class</th>
              </tr>
            </thead>
            <tbody>
              {story.stints.map((stint, i) => {
                const from = placeAt(stint.fromLap, 1);
                const to = placeAt(stint.toLap, -1);
                return (
                  <tr key={stint.fromLap} className="border-t border-ds-line">
                    <td className="py-1.5 pr-3 tabular-nums">{i + 1}</td>
                    <td className="py-1.5 pr-3">
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 flex-none" style={{ background: colorOf(stint.driverCustId) }} />
                        {stint.driverName}
                      </span>
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">
                      {stint.fromLap}–{stint.toLap}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {from !== null && to !== null ? `P${from} → P${to}` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
});

const FALLBACK_DRIVER_COLOR = '#7a8b99';

const secToMs = (seconds: number | null) => (seconds === null ? null : seconds * 1000);
/** "3.21 L", with "~" when it comes from estimated readings. */
const fuelText = (liters: number | null, source: TelemetryFuelSource | null) =>
  liters === null ? '—' : `${source === 'estimated' ? '~' : ''}${liters.toFixed(2)} L`;
const signed = (value: number, text: string) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${text}`;
const lapDeltaText = (seconds: number) => signed(seconds, `${Math.abs(seconds).toFixed(2)}s`);
const fuelDeltaText = (fraction: number) => signed(fraction, `${Math.abs(fraction * 100).toFixed(1)}%`);
const ENDED: Record<StintEnd, string> = { 'driver-change': 'Driver swap', refuel: 'Refuel', finish: 'Finish' };

/** One stint row on the Stints tab and in the public page's stint list: from the live data's stint report when
 * there is one (split at refuels too, with fuel and how it ended), otherwise from iRacing's laps. */
interface StintRow {
  key: string;
  number: number;
  custId: number | null;
  name: string;
  profileId: string | null;
  fromLap: number | null;
  toLap: number | null;
  lapCount: number;
  durationMs: number | null;
  avgMs: number | null;
  spreadMs: number | null;
  fuel: string | null;
  ended: string | null;
  extraPitTrips: number;
  laps: RaceResultLap[];
}

function stintRows(result: RaceResult, stints: Stint[], report: StintReport | null): StintRow[] {
  if (report && report.stints.length > 0) {
    const profileByCust = new Map(result.driverStints.map((s) => [s.iracingCustId, s.driverProfileId]));
    return report.stints.map((s) => ({
      key: `live-${s.fromLap}`,
      number: s.number,
      custId: s.driverCustId,
      name: s.driverName,
      profileId: s.driverCustId !== null ? (profileByCust.get(s.driverCustId) ?? null) : null,
      fromLap: s.fromLap,
      toLap: s.toLap,
      lapCount: s.laps,
      durationMs: secToMs(s.durationSeconds),
      avgMs: secToMs(s.avgLapTime),
      spreadMs: secToMs(s.spread),
      fuel: s.fuelPerLap !== null ? `${fuelText(s.fuelPerLap, s.fuelPerLapSource)} per lap` : null,
      ended: ENDED[s.endedWith],
      extraPitTrips: s.extraPitTrips,
      laps: result.laps.filter((lap) => lap.lapNumber >= s.fromLap && lap.lapNumber <= s.toLap),
    }));
  }
  return stints.map((s) => ({
    key: `stint-${s.stintNumber}`,
    number: s.stintNumber,
    custId: s.iracingCustId,
    name: s.displayName,
    profileId: s.driverProfileId,
    fromLap: s.laps[0]?.lapNumber ?? null,
    toLap: s.laps[s.laps.length - 1]?.lapNumber ?? null,
    lapCount: s.laps.length,
    durationMs: stintDurationMs(s),
    avgMs: averageLapMs(s.laps),
    spreadMs: lapTimeSpreadMs(s.laps),
    fuel: null,
    ended: null,
    extraPitTrips: 0,
    laps: s.laps,
  }));
}

/** Everything the sections below share, worked out once per result: one colour per driver (so every chart
 * agrees), the stints and the lap scatter. Memoised on the result's arrays so a parent re-render with the same
 * data (copied-link flag, exporting flag) doesn't recompute or re-render the charts. */
function useRaceAnalytics(result: RaceResult, stintReport: StintReport | null) {
  const { driverStints, laps } = result;
  const driverColors = useMemo(() => buildDriverColorMap(driverStints.map((s) => s.iracingCustId)), [driverStints]);
  const stints = useMemo(() => computeStints(laps), [laps]);
  const scatter = useMemo(() => buildLapScatter(laps, stints), [laps, stints]);
  const rows = useMemo(() => stintRows(result, stints, stintReport), [result, stints, stintReport]);
  return { driverColors, scatter, rows };
}

const TH = 'py-1.5 pr-3 text-right font-bold whitespace-nowrap';
const TD = 'py-2.5 pr-3 text-right tabular-nums whitespace-nowrap';

/** One table per driver, merging the iRacing result (laps, best lap, incidents) with the live data's stint report
 * (clean-lap average and consistency, fuel, each against the team) when the overlay sent laps for this race. */
const DriversTable = memo(function DriversTable({
  result,
  report,
  driverColors,
  linkDrivers,
}: {
  result: RaceResult;
  report: StintReport | null;
  driverColors: Map<number, string>;
  linkDrivers: boolean;
}) {
  const { driverStints, laps } = result;
  const live = useMemo(() => {
    const map = new Map<number, StintReport['drivers'][number]>();
    for (const d of report?.drivers ?? []) if (d.driverCustId !== null) map.set(d.driverCustId, d);
    return map;
  }, [report]);
  // iRacing's own spread per driver, for drivers the live data doesn't cover.
  const spreadByCust = useMemo(() => {
    const byDriver = new Map<number, RaceResultLap[]>();
    for (const lap of laps) {
      const list = byDriver.get(lap.iracingCustId);
      if (list) list.push(lap);
      else byDriver.set(lap.iracingCustId, [lap]);
    }
    return new Map(driverStints.map((s) => [s.iracingCustId, lapTimeSpreadMs(byDriver.get(s.iracingCustId) ?? [])]));
  }, [laps, driverStints]);

  const totalLaps = driverStints.reduce((sum, s) => sum + (s.lapsComplete ?? 0), 0);
  // iRacing's best lap, or the live data's when iRacing sent no laps.
  const bestLapOf = (s: RaceResult['driverStints'][number]) =>
    s.bestLapTimeMs ?? secToMs(live.get(s.iracingCustId)?.bestLapTime ?? null);
  const bestLapOverall = driverStints.reduce<number | null>((best, s) => {
    const ms = bestLapOf(s);
    return ms !== null && (best === null || ms < best) ? ms : best;
  }, null);
  const liveDrivers = [...live.values()];
  const several = liveDrivers.length > 1;
  const paced = liveDrivers.filter((d) => d.avgLapTime !== null);
  const fuelled = liveDrivers.filter((d) => d.fuelPerLap !== null && d.fuelDelta !== null);
  const bestPace = several && paced.length > 1 ? paced.reduce((a, b) => ((b.avgLapTime as number) < (a.avgLapTime as number) ? b : a)) : null;
  const leastFuel =
    several && fuelled.length > 1 ? fuelled.reduce((a, b) => ((b.fuelPerLap as number) < (a.fuelPerLap as number) ? b : a)) : null;
  const showFuel = liveDrivers.some((d) => d.fuelPerLap !== null);
  const estimated = liveDrivers.some((d) => d.fuelPerLapSource === 'estimated');

  return (
    <section aria-labelledby="dr-title" className="cut flex flex-col gap-3 bg-ds-panel px-[22px] py-5">
      <div className="flex flex-col gap-1">
        <h2 id="dr-title" className="h2">
          Drivers
        </h2>
        {report && (
          <span className="text-[13px] text-ds-muted">
            Average and consistency count clean laps from the live data: no pit laps, not the first lap, nothing slower
            than 107% of the stint's median.
            {report.team.avgLapTime !== null && (
              <>
                {' '}
                Team average <span className="num text-ds-ink">{formatLapTime(secToMs(report.team.avgLapTime))}</span>
                {report.team.fuelPerLap !== null && (
                  <>
                    {' '}
                    and <span className="num text-ds-ink">{fuelText(report.team.fuelPerLap, report.team.fuelPerLapSource)}</span>{' '}
                    per lap
                  </>
                )}
                .
              </>
            )}
            {estimated ? ' Fuel marked ~ comes from estimated readings.' : ''}
          </span>
        )}
      </div>

      {driverStints.length === 0 ? (
        <p className="m-0 text-sm text-ds-muted">No per-driver data for this result.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full border-collapse text-sm ${showFuel ? 'min-w-[660px]' : 'min-w-[580px]'}`}>
            <caption className="sr-only">Drivers</caption>
            <thead>
              <tr className="text-left text-[11px] uppercase text-ds-dim">
                <th className="py-1.5 pr-3 font-bold">Driver</th>
                <th className={TH}>Laps</th>
                <th className={TH}>Avg lap</th>
                <th className={TH}>Best lap</th>
                <th className={TH} title="How evenly paced the driver's laps were (lower spread is steadier)">
                  Consistency
                </th>
                {showFuel && <th className={TH}>Fuel / lap</th>}
                <th className="py-1.5 text-right font-bold">Inc</th>
              </tr>
            </thead>
            <tbody>
              {driverStints.map((stint) => {
                const d = live.get(stint.iracingCustId) ?? null;
                const color = driverColors.get(stint.iracingCustId) ?? FALLBACK_DRIVER_COLOR;
                const pct = totalLaps > 0 ? Math.round(((stint.lapsComplete ?? 0) / totalLaps) * 100) : 0;
                const avgMs = d?.avgLapTime != null ? secToMs(d.avgLapTime) : stint.averageLapTimeMs;
                const spreadMs = d?.spread != null ? secToMs(d.spread) : (spreadByCust.get(stint.iracingCustId) ?? null);
                const bestMs = bestLapOf(stint);
                const isFastestLap = bestLapOverall !== null && bestMs === bestLapOverall;
                return (
                  <tr key={stint.id} className="row-hover border-t border-ds-line text-ds-ink-soft">
                    <td className="py-2.5 pr-3">
                      <span className="flex min-w-0 items-center gap-2.5 font-bold text-ds-ink">
                        <span aria-hidden="true" className="size-2.5 flex-none" style={{ background: color }} />
                        <span className="min-w-0 truncate">
                          <DriverName name={stint.displayName} driverProfileId={stint.driverProfileId} linkDrivers={linkDrivers} />
                        </span>
                      </span>
                      {d && (bestPace === d || leastFuel === d) && (
                        <span className="mt-1 flex gap-1.5 pl-5">
                          {bestPace === d && <span className="chip chip-sm chip-accent">Best pace</span>}
                          {leastFuel === d && <span className="chip chip-sm chip-accent">Least fuel</span>}
                        </span>
                      )}
                    </td>
                    <td className={TD}>
                      <span className="flex items-center justify-end gap-2">
                        <span className="num text-base text-ds-ink">{stint.lapsComplete ?? '—'}</span>
                        <span aria-hidden="true" className="hidden h-1.5 w-12 flex-none sm:inline-block overflow-hidden bg-ds-control">
                          <span className="block h-full" style={{ width: `${pct}%`, background: color }} />
                        </span>
                        <span className="hidden w-9 text-xs text-ds-muted sm:inline">{pct}%</span>
                      </span>
                    </td>
                    <td className={TD}>
                      <span className="num block text-base text-ds-ink">{formatLapTime(avgMs)}</span>
                      {several && d?.lapDelta != null && (
                        <span className="block text-xs text-ds-muted">{lapDeltaText(d.lapDelta)} vs team</span>
                      )}
                    </td>
                    <td className={`${TD} num text-base`} style={isFastestLap ? { color: '#c084fc' } : undefined}>
                      {formatLapTime(bestMs)}
                    </td>
                    <td className={`${TD} text-ds-muted`}>{formatLapSpread(spreadMs)}</td>
                    {showFuel && (
                      <td className={TD}>
                        <span className="block text-ds-ink">{fuelText(d?.fuelPerLap ?? null, d?.fuelPerLapSource ?? null)}</span>
                        {several && d?.fuelDelta != null && (
                          <span className="block text-xs text-ds-muted">{fuelDeltaText(d.fuelDelta)} vs team</span>
                        )}
                      </td>
                    )}
                    <td className="py-2.5 text-right tabular-nums text-ds-muted">
                      {stint.incidents !== null ? `${stint.incidents}x` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});

/** The stints as one coloured bar, each part as long as the stint took. */
function StintTimeline({ rows, driverColors }: { rows: StintRow[]; driverColors: Map<number, string> }) {
  const total = rows.reduce((sum, r) => sum + (r.durationMs ?? 0), 0) || 1;
  return (
    <div className="cut-xs flex h-10 w-full overflow-hidden">
      {rows.map((row) => {
        const share = ((row.durationMs ?? 0) / total) * 100;
        return (
          <div
            key={row.key}
            style={{
              width: `${share}%`,
              backgroundColor: (row.custId !== null ? driverColors.get(row.custId) : undefined) ?? FALLBACK_DRIVER_COLOR,
            }}
            title={`Stint ${row.number} — ${row.name} — ${row.lapCount} laps, ${formatDuration(row.durationMs)}`}
            className="flex items-center justify-center truncate border-r-2 border-ds-panel text-[10px] font-bold text-on-accent last:border-r-0"
          >
            {share > 5 ? `S${row.number}` : ''}
          </div>
        );
      })}
    </div>
  );
}

/** The stint-by-stint list. Owns the expand/collapse state so toggling a stint re-renders only this list, never
 * the charts around it. */
const StintList = memo(function StintList({
  rows,
  driverColors,
  linkDrivers,
}: {
  rows: StintRow[];
  driverColors: Map<number, string>;
  linkDrivers: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      {rows.map((row) => {
        const isExpanded = expanded === row.key;
        const summary = [
          row.fromLap !== null && row.toLap !== null ? `L${row.fromLap}–${row.toLap}` : null,
          `${row.lapCount} lap${row.lapCount === 1 ? '' : 's'}`,
          formatDuration(row.durationMs),
          `avg ${formatLapTime(row.avgMs)}`,
          row.spreadMs !== null ? `spread ${formatLapSpread(row.spreadMs)}` : null,
          row.fuel,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <div
            key={row.key}
            className="cut-sm bg-ds-field py-3 pl-[18px] pr-3.5"
            style={{
              boxShadow: `inset 4px 0 0 ${(row.custId !== null ? driverColors.get(row.custId) : undefined) ?? FALLBACK_DRIVER_COLOR}`,
            }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="min-w-0 truncate text-sm font-bold text-ds-ink">
                Stint {row.number} — <DriverName name={row.name} driverProfileId={row.profileId} linkDrivers={linkDrivers} />
              </span>
              {row.ended && (
                <span className="text-xs text-ds-muted">
                  Ended: {row.ended}
                  {row.extraPitTrips > 0 && ` · +${row.extraPitTrips} pit ${row.extraPitTrips === 1 ? 'trip' : 'trips'}`}
                </span>
              )}
            </div>
            {/* A real <a> (from DriverName) can't sit inside this toggle button — nesting interactive elements is
                invalid HTML — so the name lives above and this button only covers the stint's summary text. */}
            {row.laps.length > 0 ? (
              <button
                type="button"
                onClick={() => setExpanded(isExpanded ? null : row.key)}
                aria-expanded={isExpanded}
                className="mt-1 flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-left text-xs text-ds-muted transition-colors hover:text-w2w-red-ink"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="square"
                  aria-hidden="true"
                  className={`flex-none transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
                <span className="tabular-nums">{summary}</span>
              </button>
            ) : (
              <span className="mt-1 block text-xs tabular-nums text-ds-muted">{summary}</span>
            )}
            {isExpanded && (
              <div className="mt-2 flex max-h-48 flex-col gap-0.5 overflow-y-auto">
                {row.laps.map((lap) => (
                  <div key={lap.id} className="flex items-center justify-between px-1 py-0.5 text-xs text-ds-muted">
                    <span>Lap {lap.lapNumber}</span>
                    <span className="num flex items-center gap-1.5 text-ds-ink-soft">
                      {lap.incident && <span className="text-w2w-red-ink">!</span>}
                      {formatLapTime(lap.lapTimeMs)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});

function DriverKey({ result, driverColors }: { result: RaceResult; driverColors: Map<number, string> }) {
  if (result.driverStints.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-1 pt-1 text-xs text-ds-ink-soft">
      {result.driverStints.map((stint) => (
        <span key={stint.id} className="flex items-center gap-1.5">
          <span className="size-2.5 flex-none" style={{ background: driverColors.get(stint.iracingCustId) ?? FALLBACK_DRIVER_COLOR }} />
          {stint.displayName}
        </span>
      ))}
    </div>
  );
}

function BoxPlotSection({ result, driverColors }: { result: RaceResult; driverColors: Map<number, string> }) {
  return (
    <section aria-labelledby="bp-title" className="cut flex flex-col gap-3 bg-ds-panel px-[22px] py-5">
      <div className="flex flex-col gap-1">
        <h2 id="bp-title" className="h2">
          Lap times
        </h2>
        <span className="text-[13px] text-ds-muted">
          Box is the middle half of each driver’s laps, the white line is the median, whiskers reach the furthest normal
          lap. Pit and incident laps are counted on the right. Fastest median first.
        </span>
      </div>
      <LapTimeBoxPlot laps={result.laps} driverColors={driverColors} />
    </section>
  );
}

/** The lap scatter; on the public page (stacked) it also carries the stint bar and list below the chart. */
function LapsByLapSection({
  result,
  analytics,
  linkDrivers,
  withStints,
}: {
  result: RaceResult;
  analytics: ReturnType<typeof useRaceAnalytics>;
  linkDrivers: boolean;
  withStints: boolean;
}) {
  const { scatter, driverColors, rows } = analytics;
  return (
    <section aria-labelledby="lt-title" className="cut flex flex-col gap-3 bg-ds-panel px-[22px] py-5">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-col gap-1">
          <h2 id="lt-title" className="h2">
            {withStints ? 'Stints, lap by lap' : 'Lap by lap'}
          </h2>
          {scatter && (
            <span className="text-[13px] text-ds-muted">
              {scatter.step === 1 ? 'Every lap shown' : `Every ${ordinal(scatter.step)} lap shown`} · pit laps and laps over{' '}
              {formatLapSeconds(scatter.thresholdMs)} hidden
            </span>
          )}
        </div>
        <DriverKey result={result} driverColors={driverColors} />
      </div>

      {result.laps.length === 0 ? (
        <p className="m-0 text-sm text-ds-muted">No lap-by-lap data for this result.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {scatter && <LapScatterChart model={scatter} driverColors={driverColors} />}
          {withStints && (
            <>
              <StintTimeline rows={rows} driverColors={driverColors} />
              <StintList rows={rows} driverColors={driverColors} linkDrivers={linkDrivers} />
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** The public share page's body, one section under the other: race story, lap-time box plot, and the lap scatter
 * with the stint bar and list. The share hero and RaceResultCrewTable cover the tiles and the drivers; names are
 * plain text there (profiles aren't reachable without logging in). */
export default function RaceResultBody({
  result,
  linkDrivers,
  story = null,
}: {
  result: RaceResult;
  linkDrivers: boolean;
  /** The class position chart data from the live laps of that race; the section is left out without it. */
  story?: RaceStory | null;
}) {
  const analytics = useRaceAnalytics(result, null);
  return (
    <div className="flex flex-col gap-5">
      {story && <RaceStorySection story={story} driverColors={analytics.driverColors} />}
      {result.laps.length > 0 && <BoxPlotSection result={result} driverColors={analytics.driverColors} />}
      <LapsByLapSection result={result} analytics={analytics} linkDrivers={linkDrivers} withStints />
    </div>
  );
}

type TabKey = 'overview' | 'stints' | 'laps' | 'report';
const TAB_LABELS: Record<TabKey, string> = { overview: 'Overview', stints: 'Stints', laps: 'Laps', report: 'Report' };

/** The member result page's body in tabs: Overview (tiles, race story, the merged drivers table), Stints (the stint
 * bar and list, from the live data when there is any), Laps (box plot and lap scatter) and Report (the race report
 * draft). The open tab lives in the URL (?tab=stints) so a link or the back button lands on it. Tabs without data
 * are left out. The report stays mounted once opened, so its edits survive switching tabs. */
export function RaceResultTabs({
  result,
  linkDrivers,
  story = null,
  stintReport = null,
  report,
}: {
  result: RaceResult;
  linkDrivers: boolean;
  story?: RaceStory | null;
  /** Pace, consistency and fuel per driver and stint from the live laps (members only). */
  stintReport?: StintReport | null;
  /** The Report tab's content; the tab is left out without it. */
  report?: ReactNode;
}) {
  const analytics = useRaceAnalytics(result, stintReport);
  const { driverColors, rows } = analytics;
  const [params, setParams] = useSearchParams();

  const tabs: TabKey[] = ['overview'];
  if (rows.length > 0) tabs.push('stints');
  if (result.laps.length > 0) tabs.push('laps');
  if (report) tabs.push('report');
  const requested = params.get('tab') as TabKey | null;
  const active: TabKey = requested && tabs.includes(requested) ? requested : 'overview';

  const [reportOpened, setReportOpened] = useState(active === 'report');
  if (active === 'report' && !reportOpened) setReportOpened(true);

  function select(tab: TabKey) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (tab === 'overview') next.delete('tab');
        else next.set('tab', tab);
        return next;
      },
      { replace: true },
    );
  }

  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const index = tabs.indexOf(active);
    let next = -1;
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    select(tabs[next]);
    document.getElementById(`rr-tab-${tabs[next]}`)?.focus();
  }

  const panel = (tab: TabKey) => ({
    role: 'tabpanel',
    id: `rr-panel-${tab}`,
    'aria-labelledby': `rr-tab-${tab}`,
    className: 'flex flex-col gap-5',
  });

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Result sections" className="flex gap-0.5 overflow-x-auto border-b border-ds-line sm:gap-1">
        {tabs.map((tab) => (
          <button
            key={tab}
            id={`rr-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={active === tab}
            aria-controls={`rr-panel-${tab}`}
            tabIndex={active === tab ? 0 : -1}
            onClick={() => select(tab)}
            onKeyDown={onTabKeyDown}
            className={`flex min-h-[46px] flex-none cursor-pointer items-center border-0 bg-transparent px-2.5 sm:px-3.5 text-sm font-extrabold uppercase transition-colors ${
              active === tab ? 'text-ds-ink shadow-[inset_0_-3px_0_var(--color-w2w-red)]' : 'text-ds-muted hover:text-ds-ink'
            }`}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      {active === 'overview' && (
        <div {...panel('overview')}>
          <RaceResultStatTiles result={result} variant="panel" />
          {story && <RaceStorySection story={story} driverColors={driverColors} />}
          <DriversTable result={result} report={stintReport} driverColors={driverColors} linkDrivers={linkDrivers} />
        </div>
      )}

      {active === 'stints' && (
        <div {...panel('stints')}>
          <section aria-labelledby="st-title" className="cut flex flex-col gap-4 bg-ds-panel px-[22px] py-5">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex flex-col gap-1">
                <h2 id="st-title" className="h2">
                  Stints
                </h2>
                <span className="text-[13px] text-ds-muted">
                  {stintReport && stintReport.stints.length > 0
                    ? 'From the live data of W2W Overlays: split at every driver change and refuel. Open a stint for its laps.'
                    : 'From the iRacing result: split at every driver change. Open a stint for its laps.'}
                </span>
              </div>
              <DriverKey result={result} driverColors={driverColors} />
            </div>
            <StintTimeline rows={rows} driverColors={driverColors} />
            <StintList rows={rows} driverColors={driverColors} linkDrivers={linkDrivers} />
            {stintReport && stintReport.stints.length > 0 && (
              <p className="m-0 text-xs text-ds-dim">
                Average and spread count clean laps only.
                {stintReport.stints.some((s) => s.fuelPerLapSource === 'estimated')
                  ? ' Fuel marked ~ comes from estimated readings.'
                  : ''}{' '}
                Conditions can differ between stints (wet, night, traffic), so compare drivers with care.
              </p>
            )}
          </section>
        </div>
      )}

      {active === 'laps' && (
        <div {...panel('laps')}>
          <BoxPlotSection result={result} driverColors={driverColors} />
          <LapsByLapSection result={result} analytics={analytics} linkDrivers={linkDrivers} withStints={false} />
        </div>
      )}

      {report && reportOpened && (
        <div {...panel('report')} hidden={active !== 'report'} className={active === 'report' ? 'flex flex-col gap-5' : undefined}>
          {report}
        </div>
      )}
    </div>
  );
}
