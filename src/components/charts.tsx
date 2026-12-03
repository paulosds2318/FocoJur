import type { ReactNode } from 'react';

/**
 * Gráficos em SVG/CSS renderizados no servidor (sem biblioteca). Cores vêm dos tokens --color-s1..s4 (claro/escuro),
 * valores sempre impressos no gráfico, dica (title) em cada marca. Texto usa só tokens de texto.
 */
export type SeriesColor = 's1' | 's2' | 's3' | 's4';
const FILL: Record<SeriesColor, string> = { s1: 'var(--color-s1)', s2: 'var(--color-s2)', s3: 'var(--color-s3)', s4: 'var(--color-s4)' };

const INK: Record<SeriesColor, string> = { s1: 'var(--ink-1)', s2: 'var(--ink-2)', s3: 'var(--ink-3)', s4: 'var(--ink-4)' };
const compact = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toFixed(1).replace('.', ',')} bi`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(1).replace('.', ',')} mi`;
  if (a >= 1e3) return `${(v / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',')} mil`;
  return String(Math.round(v));
};
export const compactBrl = (v: number) => `R$ ${compact(v)}`;
export const fmtInt = (v: number) => v.toLocaleString('pt-BR');
const tick = (v: number) => (Math.abs(v) < 10000 ? fmtInt(v) : compact(v));
const niceMax = (m: number) => {
  if (m <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(m));
  const f = m / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
};

export function Legend({ items }: { items: { name: string; color: SeriesColor }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-bold text-soft" aria-label="Legenda">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: FILL[i.color] }} />{i.name}</li>
      ))}
    </ul>
  );
}

const TEXT = 'fill-text-muted';
const VAL = 'fill-text';

/** Colunas agrupadas com o valor no topo de cada uma. */
export function ColumnChart({ categories, series, format = fmtInt, height = 220, label, width = 720, money = false, className = "" }: {
  categories: string[]; series: { name: string; color: SeriesColor; values: number[] }[]; format?: (v: number) => string; height?: number; label: string; width?: number; money?: boolean; className?: string;
}) {
  const W = categories.length > 12 ? Math.max(width, categories.length * 44) : width, padL = money ? 62 : 40, padR = 8, padT = 22, padB = 24, H = height;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const top = Math.max(0, ...series.flatMap((s) => s.values));
  const max = top === 0 && money ? 1000 : niceMax(top);
  const ticks = [0, 0.5, 1].map((f) => max * f);
  const band = plotW / categories.length;
  const barW = Math.min(24, (band * 0.78 - 2 * (series.length - 1)) / series.length);
  const group = barW * series.length + 2 * (series.length - 1);
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const fs = categories.length > 8 && series.length > 1 ? 9.5 : 11;
  return (
    <div className={`overflow-x-auto ${className}`}><svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" style={{ minWidth: Math.round(W * 0.64) }} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" strokeWidth="1" />
          <text x={padL - 6} y={y(t) + 4} textAnchor="end" className={TEXT} fontSize="11">{money ? compactBrl(t) : tick(t)}</text>
        </g>
      ))}
      {categories.map((c, ci) => {
        const x0 = padL + band * ci + (band - group) / 2;
        return (
          <g key={c}>
            {series.map((s, si) => {
              const v = s.values[ci] ?? 0;
              const h = Math.max(0, (v / max) * plotH);
              const x = x0 + si * (barW + 2);
              return (
                <g key={s.name}>
                  <title>{`${c} · ${s.name}: ${format(v)}`}</title>
                  {h > 0 && <path d={`M${x},${padT + plotH} V${y(v) + Math.min(4, h)} Q${x},${y(v)} ${x + Math.min(4, barW / 2)},${y(v)} H${x + barW - Math.min(4, barW / 2)} Q${x + barW},${y(v)} ${x + barW},${y(v) + Math.min(4, h)} V${padT + plotH} Z`} fill={FILL[s.color]} />}
                  {v !== 0 && <text x={x + barW / 2} y={y(v) - 5} textAnchor="middle" className={VAL} fontSize={fs} fontWeight="700">{format(v)}</text>}
                </g>
              );
            })}
            <text x={padL + band * ci + band / 2} y={H - 7} textAnchor="middle" className={TEXT} fontSize="11">{c}</text>
          </g>
        );
      })}
      <line x1={padL} x2={W - padR} y1={padT + plotH} y2={padT + plotH} stroke="var(--color-input-border)" strokeWidth="1" />
    </svg></div>
  );
}

/** Linha com área suave e o valor em cada ponto (uma série só). `projectedFrom`: índice a partir do qual é projeção. */
export function LineChart({ categories, values, color = 's3', format = fmtInt, height = 200, label, projectedFrom, width = 720 }: {
  categories: string[]; values: number[]; color?: SeriesColor; format?: (v: number) => string; height?: number; label: string; projectedFrom?: number; width?: number;
}) {
  const W = width, padL = 40, padR = 16, padT = 24, padB = 24, H = height;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const hi = Math.max(...values, 0), lo = Math.min(...values, 0);
  const max = niceMax(hi);
  const min = lo < 0 ? -niceMax(-lo) : 0;
  const x = (i: number) => padL + (categories.length === 1 ? plotW / 2 : (plotW / (categories.length - 1)) * i);
  const y = (v: number) => padT + plotH - ((v - min) / (max - min || 1)) * plotH;
  const pts = values.map((v, i) => `${x(i)},${y(v)}`);
  const real = projectedFrom === undefined ? values.length : projectedFrom;
  const solid = pts.slice(0, real).join(' ');
  const dash = projectedFrom !== undefined && projectedFrom < values.length ? pts.slice(Math.max(0, projectedFrom - 1)).join(' ') : '';
  const ticks = [min, (min + max) / 2, max];
  return (
    <div className="overflow-x-auto"><svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" style={{ minWidth: Math.round(W * 0.64) }} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--color-grid)" strokeWidth="1" />
          <text x={padL - 6} y={y(t) + 4} textAnchor="end" className={TEXT} fontSize="11">{tick(t)}</text>
        </g>
      ))}
      {real > 1 && <polygon points={`${x(0)},${y(0)} ${solid} ${x(real - 1)},${y(0)}`} fill={FILL[color]} opacity="0.1" />}
      {real > 1 && <polyline points={solid} fill="none" stroke={FILL[color]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
      {dash && <polyline points={dash} fill="none" stroke={FILL[color]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" opacity="0.45" />}
      {values.map((v, i) => (
        <g key={categories[i]}>
          <title>{`${categories[i]}: ${format(v)}${projectedFrom !== undefined && i >= projectedFrom ? ' (projetado)' : ''}`}</title>
          <circle cx={x(i)} cy={y(v)} r="4" fill={FILL[color]} stroke="var(--color-surface)" strokeWidth="2" opacity={projectedFrom !== undefined && i >= projectedFrom ? 0.45 : 1} />
          {(v !== 0 || i === values.length - 1) && <text x={x(i)} y={y(v) - 10} textAnchor="middle" className={VAL} fontSize="11" fontWeight="700">{format(v)}</text>}
          <text x={x(i)} y={H - 7} textAnchor="middle" className={TEXT} fontSize="11">{categories[i]}</text>
        </g>
      ))}
    </svg></div>
  );
}

/** Barras horizontais ordenadas, valor na ponta. Uma cor só (ranking). */
export function BarList({ rows, format = fmtInt, color = 's1', limit = 12, empty = 'Sem dados.' }: {
  rows: { label: string; value: number; note?: string }[]; format?: (v: number) => string; color?: SeriesColor; limit?: number; empty?: string;
}) {
  const data = rows.slice(0, limit);
  if (!data.length) return <p className="text-sm text-text-muted">{empty}</p>;
  const max = Math.max(1, ...data.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5" role="list">
      {data.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(90px,200px)_1fr] items-center gap-3 sm:grid-cols-[minmax(120px,240px)_1fr]" title={`${r.label}: ${format(r.value)}`}>
          <span className="truncate text-[13px] font-bold text-text" title={r.label}>{r.label}</span>
          <span className="flex items-center gap-2">
            <span className="h-4 rounded-r-[4px]" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, maxWidth: 'calc(100% - 78px)', background: FILL[color] }} />
            <span className="whitespace-nowrap text-[13px] font-extrabold tabular-nums text-text">{format(r.value)}</span>
            {r.note && <span className="whitespace-nowrap text-xs text-text-muted">{r.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Barra segmentada alta: um todo dividido em partes, com a parte impressa quando cabe; legenda com os nomes. */
export function SegmentedBar({ parts, format = fmtInt, label }: { parts: { name: string; value: number; color: SeriesColor; dark?: boolean }[]; format?: (v: number) => string; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const live = parts.filter((p) => p.value > 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-7 gap-0.5" role="img" aria-label={`${label}: ${live.map((p) => `${p.name} ${format(p.value)}`).join(', ') || 'sem dados'}`}>
        {total === 0 && <div className="h-full w-full rounded bg-surface-3" />}
        {live.map((p) => {
          const share = (p.value / total) * 100;
          return (
            <div key={p.name} className="flex h-full items-center overflow-visible rounded-[4px] px-2 text-xs font-extrabold" style={{ width: `${share}%`, background: FILL[p.color], color: INK[p.color] }} title={`${p.name}: ${format(p.value)} (${share.toFixed(0)}%)`}>
              {share >= 14 && <span className="whitespace-nowrap">{format(p.value)}</span>}
            </div>
          );
        })}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-bold text-soft">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: FILL[p.color] }} />{p.name}{total > 0 && <span className="font-semibold text-text-muted tabular-nums"> · {format(p.value)} ({((p.value / total) * 100).toFixed(0)}%)</span>}</li>
        ))}
      </ul>
    </div>
  );
}

/** Indicador de destaque: rótulo, valor grande, apoio opcional. */
export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'ok' | 'danger' }) {
  return (
    <div className={`card flex min-w-0 flex-col gap-1 p-4 ${tone === 'ok' ? 'border-l-4 !border-l-ok' : tone === 'danger' ? 'border-l-4 !border-l-danger' : ''}`}>
      <div className="text-xs font-extrabold uppercase tracking-wide text-text-muted">{label}</div>
      <div className={`text-[22px] font-extrabold leading-tight sm:text-[28px] ${tone === 'ok' ? 'text-ok' : tone === 'danger' ? 'text-danger' : 'text-text'}`}>{value}</div>
      {sub && <div className="text-xs text-text-muted">{sub}</div>}
    </div>
  );
}

/** Fichas de variação (ano contra ano) para pôr abaixo de um gráfico comparativo. */
export function DeltaChips({ items }: { items: { label: string; node: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Variações">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2 rounded-full bg-surface-3 px-3 py-1 text-xs font-bold text-soft">{i.label}<span className="text-[13px]">{i.node}</span></li>
      ))}
    </ul>
  );
}
