import { useEffect, useId, useRef, useState } from "react";
import { asDay } from "./format.js";

const HEIGHT = 240;
const PAD = { top: 12, right: 4, bottom: 26, left: 56 };

/** A round number at or above the largest value, split in even steps that are whole when counting things. */
function scale(max, whole) {
  if (max <= 0) return { top: whole ? 4 : 1, steps: 0 };
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const nice = [1, 2, 2.5, 5, 10].find((n) => n * power >= rough) * power;
  const step = whole ? Math.max(1, Math.ceil(nice)) : nice;
  return { step, steps: Math.ceil(max / step), top: step * Math.ceil(max / step) };
}

/** Rounded at the value, flat on the baseline. */
function column(x, y, width, height) {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

/**
 * One value per day. Point at a day, or focus the chart and use the arrow keys, to read it.
 * Each point: { date: "2026-01-31", [metric]: number }. The same numbers are available as a table.
 */
export default function TrendChart({ points, metric, format, axisFormat = format, whole = false, label, detail }) {
  const box = useRef(null);
  const id = useId();
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setActive(null), [points]);

  const inner = { width: width - PAD.left - PAD.right, height: HEIGHT - PAD.top - PAD.bottom };
  const max = Math.max(0, ...points.map((p) => p[metric]));
  const { step, steps, top } = scale(max, whole);
  const slot = inner.width / points.length;
  const bar = Math.min(36, Math.max(1.5, slot - (slot > 6 ? 2 : 0.75)));
  const y = (value) => PAD.top + inner.height * (1 - value / top);
  const every = Math.ceil(points.length / Math.max(2, Math.floor(inner.width / 72)));
  const point = active === null ? null : points[active];

  function onKeyDown(event) {
    const last = points.length - 1;
    const next = { ArrowRight: Math.min(last, (active ?? -1) + 1), ArrowLeft: Math.max(0, (active ?? last + 1) - 1), Home: 0, End: last, Escape: null }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  }
  function onPointer(event) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    setActive(Math.min(points.length - 1, Math.max(0, Math.floor(x / slot))));
  }

  return (
    <div className="trend">
      <div ref={box} className="trend-plot">
        <svg width={width} height={HEIGHT} role="group" tabIndex={0} aria-label={`${label}. Use the arrow keys to read each day.`} aria-describedby={`${id}-now`}
          onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setActive(null)} onKeyDown={onKeyDown} onBlur={() => setActive(null)}>
          {Array.from({ length: (steps || 0) + 1 }, (_, i) => i * (step || 0)).map((value) => (
            <g key={value} aria-hidden="true">
              <line className={value ? "trend-grid" : "trend-base"} x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} />
              <text className="trend-tick" x={PAD.left - 8} y={y(value)} dy="0.32em" textAnchor="end">{axisFormat(value)}</text>
            </g>
          ))}
          {point && <rect className="trend-band" x={PAD.left + active * slot} y={PAD.top} width={slot} height={inner.height} />}
          {points.map((p, i) => p[metric] > 0 && (
            <path key={p.date} className="trend-bar" data-dim={point ? i !== active || undefined : undefined}
              d={column(PAD.left + i * slot + (slot - bar) / 2, y(p[metric]), bar, PAD.top + inner.height - y(p[metric]))} />
          ))}
          {points.map((p, i) => (points.length - 1 - i) % every === 0 && (
            <text key={p.date} aria-hidden="true" className="trend-tick" y={HEIGHT - 7} textAnchor={i === points.length - 1 && slot < 40 ? "end" : "middle"}
              x={i === points.length - 1 && slot < 40 ? width - PAD.right : PAD.left + (i + 0.5) * slot}>{asDay(p.date)}</text>
          ))}
        </svg>
        {!max && <p className="trend-none">Nothing in these days yet</p>}
        {point && (
          <div className="trend-tip" aria-hidden="true" style={{ left: Math.min(width - 90, Math.max(90, PAD.left + (active + 0.5) * slot)) }}>
            <strong>{format(point[metric])}</strong><span>{asDay(point.date)}{detail && ` · ${detail(point)}`}</span>
          </div>
        )}
        <p id={`${id}-now`} className="sr-only" aria-live="polite">{point ? `${asDay(point.date)}: ${format(point[metric])}${detail ? `, ${detail(point)}` : ""}` : ""}</p>
      </div>
      <details className="trend-table">
        <summary>Show as table</summary>
        <div><table>
          <caption className="sr-only">{label}</caption>
          <thead><tr><th scope="col">Day</th><th scope="col">{label}</th></tr></thead>
          <tbody>{[...points].reverse().map((p) => <tr key={p.date}><th scope="row">{asDay(p.date)}</th><td>{format(p[metric])}</td></tr>)}</tbody>
        </table></div>
      </details>
    </div>
  );
}

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
/** Paise as a short rupee amount for the axis: ₹1.2L. */
export const shortMoney = (value) => `₹${compact.format(value / 100)}`;
