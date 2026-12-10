import { memo } from 'react';
import { Link } from 'react-router-dom';
import { formatDuration, formatLapSpread, formatLapTime } from '../lib/lapTime';
import type { StintEnd, StintReport, TelemetryFuelSource } from '../types/raceResult';

const FALLBACK_COLOR = '#7a8b99';

const lap = (seconds: number | null) => formatLapTime(seconds === null ? null : seconds * 1000);
const spread = (seconds: number | null) => formatLapSpread(seconds === null ? null : seconds * 1000);
const duration = (seconds: number | null) => formatDuration(seconds === null ? null : seconds * 1000);
/** "3.21 L", with "~" when it comes from estimated readings. */
const fuel = (liters: number | null, source: TelemetryFuelSource | null) =>
  liters === null ? '—' : `${source === 'estimated' ? '~' : ''}${liters.toFixed(2)} L`;
const lapDelta = (s: number | null) => (s === null ? '—' : `${s > 0 ? '+' : s < 0 ? '−' : '±'}${Math.abs(s).toFixed(2)}s`);
const fuelDelta = (f: number | null) => (f === null ? '—' : `${f > 0 ? '+' : f < 0 ? '−' : '±'}${Math.abs(f * 100).toFixed(1)}%`);

const ENDED: Record<StintEnd, string> = { 'driver-change': 'Driver swap', refuel: 'Refuel', finish: 'Finish' };

const th = 'py-1.5 pr-3 text-right font-bold whitespace-nowrap';
const td = 'py-2 pr-3 text-right tabular-nums whitespace-nowrap';

/** Stint report: each driver against the team, and each stint, from the live laps W2W Overlays sent. Members
 * only (it has lap times and fuel). Clean laps follow the live view's rule. */
const StintReportSection = memo(function StintReportSection({
  report,
  driverColors,
  linkDrivers,
}: {
  report: StintReport;
  driverColors: Map<number, string>;
  linkDrivers: boolean;
}) {
  const colorOf = (custId: number | null) => (custId !== null ? driverColors.get(custId) : undefined) ?? FALLBACK_COLOR;
  const several = report.drivers.length > 1;
  const withPace = report.drivers.filter((d) => d.avgLapTime !== null);
  const withFuel = report.drivers.filter((d) => d.fuelDelta !== null && d.fuelPerLap !== null);
  const fastest = several && withPace.length > 1 ? withPace.reduce((a, b) => ((b.avgLapTime as number) < (a.avgLapTime as number) ? b : a)) : null;
  const thriftiest = several && withFuel.length > 1 ? withFuel.reduce((a, b) => ((b.fuelPerLap as number) < (a.fuelPerLap as number) ? b : a)) : null;
  const estimated = report.stints.some((s) => s.fuelPerLapSource === 'estimated');

  return (
    <section aria-labelledby="sr-title" className="cut flex flex-col gap-4 bg-ds-panel px-[22px] py-5">
      <div className="flex flex-col gap-1">
        <h2 id="sr-title" className="h2">
          Stint report
        </h2>
        <span className="text-[13px] text-ds-muted">
          From the live data of W2W Overlays. Stints split at every driver change and refuel. Pace counts clean laps
          only: no pit laps, not the first lap, nothing slower than 107% of the stint's median.
          {report.team.avgLapTime !== null && (
            <>
              {' '}
              Team average <span className="num text-ds-ink">{lap(report.team.avgLapTime)}</span>
              {report.team.fuelPerLap !== null && (
                <>
                  {' '}
                  and <span className="num text-ds-ink">{fuel(report.team.fuelPerLap, report.team.fuelPerLapSource)}</span> per lap
                </>
              )}
              .
            </>
          )}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-[13px]">
          <caption className="sr-only">Each driver against the team</caption>
          <thead>
            <tr className="text-left text-[11px] uppercase text-ds-dim">
              <th className="py-1.5 pr-3 font-bold">Driver</th>
              <th className={th}>Laps</th>
              <th className={th}>Driven</th>
              <th className={th}>Avg lap</th>
              <th className={th}>Consistency</th>
              <th className="py-1.5 text-right font-bold whitespace-nowrap">Fuel / lap</th>
            </tr>
          </thead>
          <tbody>
            {report.drivers.map((d) => {
              const key = d.driverCustId ?? d.driverName;
              return (
                <tr key={key} className="border-t border-ds-line text-ds-ink-soft">
                  <td className="py-2 pr-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span aria-hidden="true" className="size-2.5 flex-none" style={{ background: colorOf(d.driverCustId) }} />
                      {linkDrivers && d.driverProfileId ? (
                        <Link to={`/drivers/${d.driverProfileId}`} className="truncate font-bold text-ds-ink">
                          {d.driverName}
                        </Link>
                      ) : (
                        <span className="truncate font-bold text-ds-ink">{d.driverName}</span>
                      )}
                    </span>
                    {(fastest === d || thriftiest === d) && (
                      <span className="mt-1 flex gap-1.5 pl-[18px]">
                        {fastest === d && <span className="chip chip-sm chip-accent">Fastest</span>}
                        {thriftiest === d && <span className="chip chip-sm chip-accent">Least fuel</span>}
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    {d.laps}
                    {d.stints > 1 && <span className="text-ds-dim"> · {d.stints} stints</span>}
                  </td>
                  <td className={td}>{duration(d.drivenSeconds)}</td>
                  <td className={td}>
                    <span className="block text-ds-ink">{lap(d.avgLapTime)}</span>
                    {several && d.lapDelta !== null && (
                      <span className="block text-xs text-ds-muted">{lapDelta(d.lapDelta)} vs team</span>
                    )}
                  </td>
                  <td className={td}>{spread(d.spread)}</td>
                  <td className="py-2 text-right tabular-nums whitespace-nowrap">
                    <span className="block text-ds-ink">{fuel(d.fuelPerLap, d.fuelPerLapSource)}</span>
                    {several && d.fuelDelta !== null && (
                      <span className="block text-xs text-ds-muted">{fuelDelta(d.fuelDelta)} vs team</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details>
        <summary className="cursor-pointer text-[13px] font-semibold text-ds-muted">
          Every stint ({report.stints.length})
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-[13px]">
            <caption className="sr-only">Every stint</caption>
            <thead>
              <tr className="text-left text-[11px] uppercase text-ds-dim">
                <th className="py-1.5 pr-3 font-bold">Stint</th>
                <th className="py-1.5 pr-3 font-bold">Driver</th>
                <th className={th}>Laps</th>
                <th className={th}>Time</th>
                <th className={th}>Avg lap</th>
                <th className={th}>Consistency</th>
                <th className={th}>Fuel / lap</th>
                <th className="py-1.5 text-right font-bold whitespace-nowrap">Ended</th>
              </tr>
            </thead>
            <tbody>
              {report.stints.map((s) => (
                <tr key={s.fromLap} className="border-t border-ds-line text-ds-ink-soft">
                  <td className="py-2 pr-3 tabular-nums">{s.number}</td>
                  <td className="py-2 pr-3">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className="size-2.5 flex-none" style={{ background: colorOf(s.driverCustId) }} />
                      <span className="truncate text-ds-ink">{s.driverName}</span>
                    </span>
                  </td>
                  <td className={td}>
                    <span className="block">
                      {s.fromLap}–{s.toLap}
                    </span>
                    <span className="block text-xs text-ds-muted">{s.laps} laps</span>
                  </td>
                  <td className={td}>{duration(s.durationSeconds)}</td>
                  <td className={`${td} text-ds-ink`}>{lap(s.avgLapTime)}</td>
                  <td className={td}>{spread(s.spread)}</td>
                  <td className={`${td} text-ds-ink`}>{fuel(s.fuelPerLap, s.fuelPerLapSource)}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <span className="block">{ENDED[s.endedWith]}</span>
                    {s.extraPitTrips > 0 && (
                      <span className="block text-xs text-ds-muted">
                        +{s.extraPitTrips} pit {s.extraPitTrips === 1 ? 'trip' : 'trips'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <p className="m-0 text-xs text-ds-dim">
        Consistency is the spread of the clean laps (lower is steadier).
        {estimated ? ' Fuel marked ~ comes from estimated readings.' : ''} Conditions can differ between stints (wet,
        night, traffic), so compare drivers with care.
      </p>
    </section>
  );
});

export default StintReportSection;
