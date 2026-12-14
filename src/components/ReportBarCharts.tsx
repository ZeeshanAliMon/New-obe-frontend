/**
 * Static SVG bar charts for the printable QA reports. Plain SVG (no hover-only
 * information, fixed fonts) so they render identically on screen, in the
 * report PDF and in the chart-only PDF / PNG downloads.
 */

export const RC = {
  good: '#0ca30c',
  warning: '#e0a000',
  bad: '#d03b3b',
  series: '#2a78d6',
  grid: '#e1e0d9',
  axis: '#898781',
  ink: '#0b0b0b',
  ink2: '#52514e',
};

// Ordered light → dark so later academic years read as "more recent".
const SERIES = ['#9ec5f4', '#5b9ae6', '#2a78d6', '#1c5aa6', '#123d73', '#0a2547'];

export interface BarItem { label: string; value: number | null; color?: string; title?: string }
export interface LegendEntry { color: string; label: string }

function niceTicks(max: number, percent: boolean): number[] {
  if (percent) return [0, 25, 50, 75, 100];
  const top = Math.max(1, max);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find(s => top / s <= 6) || Math.ceil(top / 6);
  const ticks: number[] = [];
  for (let v = 0; v <= top + step - 1; v += step) ticks.push(v);
  return ticks;
}

function Legend({ items, x, y }: { items: LegendEntry[]; x: number; y: number }) {
  let off = 0;
  return (
    <g transform={`translate(${x}, ${y})`}>
      {items.map(it => {
        const g = (
          <g key={it.label} transform={`translate(${off}, 0)`}>
            <rect width={10} height={10} y={-9} rx={2} fill={it.color} />
            <text x={14} fontSize={11} fill={RC.ink2}>{it.label}</text>
          </g>
        );
        off += 24 + it.label.length * 6.2;
        return g;
      })}
    </g>
  );
}

const legendWidth = (items: LegendEntry[]) => items.reduce((a, it) => a + 24 + it.label.length * 6.2, 0);

/** One bar per item. `percent` fixes the axis at 0–100 and draws the threshold line. */
export function ReportBarChart({ items, percent = true, threshold, thresholdLabel, legend, yLabel, rotateLabels }: {
  items: BarItem[]; percent?: boolean; threshold?: number; thresholdLabel?: string; legend?: LegendEntry[]; yLabel?: string; rotateLabels?: boolean;
}) {
  const W = 900;
  const rotate = rotateLabels ?? items.length > 10;
  const padL = 50, padR = 16, padT = 20, padB = rotate ? 86 : 46;
  const H = 300 + (rotate ? 40 : 0);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const ticks = niceTicks(Math.max(0, ...items.map(i => i.value ?? 0)), percent);
  const top = ticks[ticks.length - 1] || 1;
  const y = (v: number) => padT + plotH - (Math.max(0, Math.min(top, v)) / top) * plotH;
  const groupW = plotW / Math.max(1, items.length);
  const barW = Math.max(8, Math.min(46, groupW * 0.6));
  const fmt = (v: number) => (percent ? v.toFixed(1) : String(Math.round(v * 10) / 10));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ display: 'block', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      {ticks.map(t => (
        <g key={t}>
          <line x1={padL} x2={padL + plotW} y1={y(t)} y2={y(t)} stroke={RC.grid} />
          <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={RC.ink2}>{percent ? `${t}%` : t}</text>
        </g>
      ))}
      <line x1={padL} x2={padL + plotW} y1={padT + plotH} y2={padT + plotH} stroke={RC.axis} />
      {yLabel && <text x={14} y={padT + plotH / 2} fontSize={11} fill={RC.ink2} textAnchor="middle" transform={`rotate(-90 14 ${padT + plotH / 2})`}>{yLabel}</text>}

      {items.map((it, i) => {
        const cx = padL + i * groupW + groupW / 2;
        const v = it.value ?? 0;
        return (
          <g key={`${it.label}-${i}`}>
            {it.value != null && (
              <>
                <rect x={cx - barW / 2} y={y(v)} width={barW} height={padT + plotH - y(v)} rx={2} fill={it.color || RC.series}>
                  <title>{it.title || `${it.label}: ${fmt(v)}`}</title>
                </rect>
                <text x={cx} y={y(v) - 4} textAnchor="middle" fontSize={10} fontWeight={700} fill={RC.ink}>{fmt(v)}</text>
              </>
            )}
            {rotate ? (
              <text x={cx} y={padT + plotH + 12} fontSize={10} fontWeight={700} fill={RC.ink} textAnchor="end" transform={`rotate(-40 ${cx} ${padT + plotH + 12})`}>{it.label}</text>
            ) : (
              <text x={cx} y={padT + plotH + 16} textAnchor="middle" fontSize={11} fontWeight={700} fill={RC.ink}>{it.label}</text>
            )}
          </g>
        );
      })}

      {percent && threshold != null && (
        <>
          <line x1={padL} x2={padL + plotW} y1={y(threshold)} y2={y(threshold)} stroke={RC.ink} strokeDasharray="5 4" strokeWidth={1.2} />
          <text x={padL + plotW - 4} y={y(threshold) - 5} textAnchor="end" fontSize={10} fill={RC.ink}>{thresholdLabel || `KPI ${threshold}%`}</text>
        </>
      )}
      {legend && legend.length > 0 && <Legend items={legend} x={padL + plotW / 2 - legendWidth(legend) / 2} y={H - 10} />}
    </svg>
  );
}

/**
 * Grouped columns: one group per category, one bar per series (e.g. GA × academic year).
 * Percentages by default; `max` and `suffix` give another scale, such as a 1–5 rating.
 */
export function ReportGroupedBarChart({ categories, series, value, threshold, max = 100, suffix = '%', thresholdLabel, showValues, decimals: fixed }: {
  categories: string[]; series: string[]; value: (cat: string, s: string) => number | null; threshold?: number;
  max?: number; suffix?: string; thresholdLabel?: string; showValues?: boolean; decimals?: number;
}) {
  const W = 900, H = 320;
  const padL = 50, padR = 16, padT = 20, padB = 50;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const ticks = max === 100 && suffix === '%' ? [0, 25, 50, 75, 100] : niceTicks(max, false);
  const top = ticks[ticks.length - 1];
  const y = (v: number) => padT + plotH - (Math.max(0, Math.min(top, v)) / top) * plotH;
  const decimals = fixed ?? (suffix === '%' ? 1 : Number.isInteger(max) && max > 5 ? 0 : 2);
  const groupW = plotW / Math.max(1, categories.length);
  const barW = Math.max(5, Math.min(30, (groupW * 0.8) / Math.max(1, series.length)));
  const colors = series.map((_, i) => SERIES[series.length === 1 ? 2 : Math.round((i / Math.max(1, series.length - 1)) * (SERIES.length - 1))]);
  const legend = series.map((s, i) => ({ color: colors[i], label: s }));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ display: 'block', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      {ticks.map(t => (
        <g key={t}>
          <line x1={padL} x2={padL + plotW} y1={y(t)} y2={y(t)} stroke={RC.grid} />
          <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill={RC.ink2}>{t}{suffix}</text>
        </g>
      ))}
      <line x1={padL} x2={padL + plotW} y1={padT + plotH} y2={padT + plotH} stroke={RC.axis} />
      {categories.map((cat, ci) => {
        const start = padL + ci * groupW + (groupW - barW * series.length) / 2;
        return (
          <g key={cat}>
            {series.map((s, si) => {
              const v = value(cat, s);
              if (v == null) return null;
              const x = start + si * barW;
              return (
                <g key={s}>
                  <rect x={x} y={y(v)} width={barW - 1} height={padT + plotH - y(v)} rx={1.5} fill={colors[si]}>
                    <title>{`${cat} — ${s}: ${v.toFixed(decimals)}${suffix}`}</title>
                  </rect>
                  {showValues && <text x={x + (barW - 1) / 2} y={y(v) - 4} textAnchor="middle" fontSize={series.length > 2 ? 8 : 10} fontWeight={700} fill={RC.ink}>{v.toFixed(decimals)}</text>}
                </g>
              );
            })}
            <text x={padL + ci * groupW + groupW / 2} y={padT + plotH + 16} textAnchor="middle" fontSize={11} fontWeight={700} fill={RC.ink}>{cat}</text>
          </g>
        );
      })}
      {threshold != null && (
        <>
          <line x1={padL} x2={padL + plotW} y1={y(threshold)} y2={y(threshold)} stroke={RC.ink} strokeDasharray="5 4" strokeWidth={1.2} />
          <text x={padL + plotW - 4} y={y(threshold) - 5} textAnchor="end" fontSize={10} fill={RC.ink}>{thresholdLabel || `KPI ${threshold}${suffix}`}</text>
        </>
      )}
      <Legend items={legend} x={padL + plotW / 2 - legendWidth(legend) / 2} y={H - 10} />
    </svg>
  );
}

// Categorical slots for parts of a whole, in fixed order; the last is for "not responded".
const PIE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#6250d6'];
const PIE_REST = '#c3c2b7';

/**
 * Parts of a whole, each slice labelled with its name, share and count (so it never
 * relies on colour). `rest` marks the item drawn in neutral grey, e.g. "Not responded".
 */
export function ReportPieChart({ items, rest }: { items: { label: string; value: number }[]; rest?: string }) {
  const W = 900, H = 340, cx = 450, cy = 170, r = 125;
  const shown = items.filter(it => it.value > 0);
  const total = shown.reduce((a, it) => a + it.value, 0);
  let colorIndex = 0;
  const colors = shown.map(it => (it.label === rest ? PIE_REST : PIE[colorIndex++ % PIE.length]));
  let angle = -Math.PI / 2;
  const point = (a: number, radius: number) => [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ display: 'block', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      {total === 0 && <text x={cx} y={cy} textAnchor="middle" fontSize={12} fill={RC.ink2}>No data</text>}
      {shown.map((it, i) => {
        const sweep = (it.value / total) * Math.PI * 2;
        const start = angle, end = angle + sweep, mid = start + sweep / 2;
        angle = end;
        const [x1, y1] = point(start, r), [x2, y2] = point(end, r);
        const path = shown.length === 1
          ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`;
        const [ix, iy] = point(mid, r * 0.62);
        const [ox, oy] = point(mid, r + 16);
        const share = `${((it.value / total) * 100).toFixed(0)}%`;
        return (
          <g key={it.label}>
            <path d={path} fill={colors[i]} stroke="#ffffff" strokeWidth={2}>
              <title>{`${it.label}: ${it.value} (${share})`}</title>
            </path>
            <text x={ix} y={iy - 2} textAnchor="middle" fontSize={11} fontWeight={700} fill={RC.ink}>{share}</text>
            <text x={ix} y={iy + 12} textAnchor="middle" fontSize={10} fill={RC.ink}>({it.value})</text>
            <text x={ox} y={oy + 4} textAnchor={Math.cos(mid) >= 0 ? 'start' : 'end'} fontSize={11} fill={RC.ink2}>{it.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
