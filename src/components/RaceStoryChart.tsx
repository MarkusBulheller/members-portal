import { memo, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { RaceStory, RaceStoryStopKind } from '../types/raceResult';

const X0 = 46;
/** Right padding of the plot. */
const PAD_RIGHT = 14;
const Y_TOP = 30;
const Y_BOTTOM = 206;
const STRIP_Y = 218;
const STRIP_H = 12;
const MARK_Y = 14;
const FALLBACK_COLOR = '#7a8b99';

const STOP_LABEL: Record<RaceStoryStopKind, string> = {
  'driver-change': 'Driver change',
  refuel: 'Refuel, same driver',
  pit: 'Pit trip, no refuel',
};

/** The stop symbol: a diamond for a driver change, a dot for a refuel, a ring for a trip through the pits. */
function StopMark({ kind, x, y }: { kind: RaceStoryStopKind; x: number; y: number }) {
  const ink = 'var(--color-ds-ink-soft)';
  if (kind === 'driver-change') {
    return <rect x={x - 5} y={y - 5} width={10} height={10} fill={ink} transform={`rotate(45 ${x} ${y})`} />;
  }
  if (kind === 'refuel') return <circle cx={x} cy={y} r={5} fill={ink} />;
  return <circle cx={x} cy={y} r={4} fill="none" stroke={ink} strokeWidth={2} />;
}

function tickStep(span: number): number {
  for (const step of [1, 2, 5, 10, 20]) if (span / step <= 6) return step;
  return 50;
}

/** The team car's place in its class over the race: one line, coloured by who drove, with every stop marked
 * above the plot and the stints as a strip below. Hover (or touch) shows the lap. Hand-rolled SVG like the other
 * result charts; driver colours are the page's shared ones. */
function RaceStoryChart({ story, driverColors }: { story: RaceStory; driverColors: Map<number, string> }) {
  const { positions, stints, stops, firstLap, lastLap } = story;
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [hoverLap, setHoverLap] = useState<number | null>(null);
  // Drawn at its real width so the text stays readable on a phone instead of shrinking with the picture.
  const [W, setWidth] = useState(1000);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(320, Math.round(entry.contentRect.width))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const X1 = W - PAD_RIGHT;

  const scale = useMemo(() => {
    const places = positions.map((p) => p.classPosition);
    const lo = Math.max(1, Math.min(...places));
    const hi = Math.max(lo + 1, Math.max(...places));
    const step = tickStep(hi - lo);
    const ticks: number[] = [];
    for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) if (p >= lo) ticks.push(p);
    if (ticks[0] !== lo) ticks.unshift(lo);
    const lapSpan = Math.max(1, lastLap - firstLap);
    return {
      ticks,
      x: (lap: number) => Math.min(X1, Math.max(X0, X0 + ((lap - firstLap) / lapSpan) * (X1 - X0))),
      y: (place: number) => Y_TOP + ((place - lo) / (hi - lo)) * (Y_BOTTOM - Y_TOP),
    };
  }, [positions, firstLap, lastLap, X1]);
  const { x, y, ticks } = scale;

  const byLap = useMemo(() => new Map(positions.map((p) => [p.lap, p.classPosition])), [positions]);
  const colorOf = (custId: number | null) => (custId !== null ? driverColors.get(custId) : undefined) ?? FALLBACK_COLOR;
  const round = (n: number) => Math.round(n * 10) / 10;

  // One path per stint, starting at the last placed lap before it so the line has no gaps at the stops.
  const segments = useMemo(
    () =>
      stints.map((stint) => {
        const points = positions.filter((p) => p.lap >= stint.fromLap && p.lap <= stint.toLap);
        const lead = [...positions].reverse().find((p) => p.lap < stint.fromLap);
        const all = lead ? [lead, ...points] : points;
        return { stint, d: all.map((p, i) => `${i === 0 ? 'M' : 'L'}${round(x(p.lap))},${round(y(p.classPosition))}`).join(' ') };
      }),
    [stints, positions, x, y],
  );

  const stintAt = (lap: number) => stints.find((s) => lap >= s.fromLap && lap <= s.toLap) ?? null;
  const stopAt = (lap: number) => stops.find((s) => s.lap === lap) ?? null;

  function onMove(event: PointerEvent<SVGRectElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const svgX = ((event.clientX - rect.left) / rect.width) * W;
    const lap = Math.round(firstLap + ((svgX - X0) / (X1 - X0)) * (lastLap - firstLap));
    const clamped = Math.min(lastLap, Math.max(firstLap, lap));
    // The nearest lap with a known place.
    let best: number | null = null;
    for (const p of positions) if (best === null || Math.abs(p.lap - clamped) < Math.abs(best - clamped)) best = p.lap;
    setHoverLap(best);
  }

  const start = positions[0];
  const finish = positions[positions.length - 1];
  const hoverPlace = hoverLap !== null ? byLap.get(hoverLap) : undefined;
  const hoverStint = hoverLap !== null ? stintAt(hoverLap) : null;
  const hoverStop = hoverLap !== null ? stopAt(hoverLap) : null;
  const axisText = { fill: 'var(--color-chart-axis)', fontSize: 12, fontWeight: 600 } as const;
  const valueText = { fill: 'var(--color-ds-ink)', fontSize: 13, fontWeight: 700 } as const;
  const midLap = Math.round((firstLap + lastLap) / 2);

  return (
    <div ref={boxRef} className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} 262`}
        role="img"
        aria-label={`Class position from lap ${firstLap} to ${lastLap}: started P${start.classPosition}, finished P${finish.classPosition}, ${stops.length} stops`}
        className="block h-auto w-full touch-none select-none"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={X0} x2={X1} y1={y(t)} y2={y(t)} stroke="var(--color-chart-grid)" />
            <text x={X0 - 8} y={y(t) + 4} textAnchor="end" {...axisText}>
              P{t}
            </text>
          </g>
        ))}

        {stops.map((stop) => (
          <g key={`${stop.kind}-${stop.lap}`}>
            <line
              x1={round(x(stop.lap - 0.5))}
              x2={round(x(stop.lap - 0.5))}
              y1={MARK_Y + 8}
              y2={Y_BOTTOM}
              stroke="var(--color-chart-axis-line)"
              strokeDasharray="3 3"
            />
            <StopMark kind={stop.kind} x={round(x(stop.lap - 0.5))} y={MARK_Y} />
          </g>
        ))}

        {segments.map(({ stint, d }) => (
          <path
            key={stint.fromLap}
            d={d}
            fill="none"
            stroke={colorOf(stint.driverCustId)}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}

        {stints.map((stint) => {
          const from = x(stint.fromLap - 0.5);
          const to = x(stint.toLap + 0.5);
          return (
            <rect
              key={stint.fromLap}
              x={round(from + 1)}
              y={STRIP_Y}
              width={Math.max(1, round(to - from - 2))}
              height={STRIP_H}
              rx={2}
              fill={colorOf(stint.driverCustId)}
            />
          );
        })}

        <text x={round(x(start.lap)) + 6} y={y(start.classPosition) - 8} {...valueText}>
          P{start.classPosition}
        </text>
        <text x={round(x(finish.lap))} y={y(finish.classPosition) - 8} textAnchor="end" {...valueText}>
          P{finish.classPosition}
        </text>

        <text x={X0} y={252} {...axisText}>
          Lap {firstLap}
        </text>
        {lastLap - firstLap > 4 && W >= 480 && (
          <text x={x(midLap)} y={252} textAnchor="middle" {...axisText}>
            Lap {midLap}
          </text>
        )}
        <text x={X1} y={252} textAnchor="end" {...axisText}>
          Lap {lastLap}
        </text>

        {hoverLap !== null && hoverPlace !== undefined && (
          <g pointerEvents="none">
            <line x1={x(hoverLap)} x2={x(hoverLap)} y1={Y_TOP - 6} y2={Y_BOTTOM} stroke="var(--color-chart-axis)" />
            <circle
              cx={x(hoverLap)}
              cy={y(hoverPlace)}
              r={5}
              fill={colorOf(hoverStint?.driverCustId ?? null)}
              stroke="var(--color-ds-panel)"
              strokeWidth={2}
            />
          </g>
        )}

        <rect
          x={X0 - 10}
          y={0}
          width={X1 - X0 + 20}
          height={STRIP_Y + STRIP_H}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHoverLap(null)}
        />
      </svg>

      {hoverLap !== null && hoverPlace !== undefined && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 min-w-[150px] -translate-x-1/2 border border-ds-line bg-ds-raised px-3 py-2 text-xs shadow-lg"
          style={{ left: `${Math.min(88, Math.max(12, (x(hoverLap) / W) * 100))}%` }}
        >
          <div className="font-bold text-ds-ink">
            Lap {hoverLap} · P{hoverPlace} in class
          </div>
          {hoverStint && (
            <div className="mt-1 flex items-center gap-1.5 text-ds-ink-soft">
              <span className="size-2.5 flex-none" style={{ background: colorOf(hoverStint.driverCustId) }} />
              {hoverStint.driverName}
            </div>
          )}
          {hoverStop && <div className="mt-1 text-ds-muted">{STOP_LABEL[hoverStop.kind]} before this lap</div>}
        </div>
      )}
    </div>
  );
}

/** The key for the stop symbols, for the section header. */
export function RaceStoryStopKey({ story }: { story: RaceStory }) {
  const kinds = (['driver-change', 'refuel', 'pit'] as const).filter((k) => story.stops.some((s) => s.kind === k));
  if (kinds.length === 0) return null;
  return (
    <>
      {kinds.map((kind) => (
        <span key={kind} className="flex items-center gap-1.5">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <StopMark kind={kind} x={7} y={7} />
          </svg>
          {STOP_LABEL[kind]}
        </span>
      ))}
    </>
  );
}

export default memo(RaceStoryChart);
