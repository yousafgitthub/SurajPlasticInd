import { formatKg } from "@/lib/format";

export type ProductionLine = {
  id: string;
  label: string;
  kg: number;
};

export type DanaToday = {
  inputKg: number;
  goodOutputKg: number;
  wasteKg: number;
  unaccountedKg: number;
  batchCount: number;
  lines: ProductionLine[];
};

export type HallRow = {
  hall: string;
  bagKg: number;
  wasteKg: number;
};

export function ProductionStats({ production }: { production: DanaToday }) {
  const rows = [
    { label: "Dana input", value: `${formatKg(production.inputKg)} KG` },
    { label: "Good output", value: `${formatKg(production.goodOutputKg)} KG` },
    { label: "Waste", value: `${formatKg(production.wasteKg)} KG` },
    { label: "Unaccounted", value: `${formatKg(production.unaccountedKg)} KG` },
  ];

  return (
    <div className="flex flex-col gap-3">
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 border-b border-brand-border py-2 last:border-0">
            <span className="text-sm text-brand-muted">{row.label}</span>
            <span className="text-sm font-semibold tabular-nums text-brand-text">{row.value}</span>
          </li>
        ))}
      </ul>
      {production.lines.length > 0 ? (
        <ul className="space-y-1.5 text-sm">
          {production.lines.map((line) => (
            <li key={line.id} className="flex items-center justify-between gap-3">
              <span className="text-brand-text">{line.label}</span>
              <span className="font-semibold tabular-nums">{formatKg(line.kg)} KG</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-xs text-brand-muted">{production.batchCount} posted batch{production.batchCount === 1 ? "" : "es"} today. Unaccounted KG is not classified as waste.</p>
    </div>
  );
}

export function HallChart({ halls }: { halls: HallRow[] }) {
  const width = 420;
  const height = 220;
  const padLeft = 40;
  const padBottom = 28;
  const padTop = 16;
  const plotH = height - padTop - padBottom;
  const maxValue = Math.max(...halls.map((hall) => Math.max(hall.bagKg, hall.wasteKg)), 1);
  const niceMax = Math.ceil(maxValue / 50) * 50 || 50;
  const group = (width - padLeft - 12) / halls.length;
  const ticks = [0, niceMax / 2, niceMax];

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-end gap-4 text-xs text-brand-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0d9488]" /> Finished bags
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#cbd5e1]" /> Waste
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Bag production and waste by hall this month">
        {ticks.map((tick) => {
          const y = padTop + plotH - (tick / niceMax) * plotH;
          return (
            <g key={tick}>
              <line x1={padLeft} x2={width - 8} y1={y} y2={y} stroke="#e2e8f0" strokeWidth="1" />
              <text x={padLeft - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
                {tick === 0 ? "0" : formatKg(tick)}
              </text>
            </g>
          );
        })}
        {halls.map((hall, index) => {
          const x = padLeft + index * group + group * 0.22;
          const bagH = (hall.bagKg / niceMax) * plotH;
          const wasteH = (hall.wasteKg / niceMax) * plotH;
          const base = padTop + plotH;
          return (
            <g key={hall.hall}>
              <rect x={x} y={base - bagH} width="16" height={Math.max(bagH, 0)} rx="2" fill="#0d9488" />
              <rect x={x + 20} y={base - wasteH} width="12" height={Math.max(wasteH, 0)} rx="2" fill="#cbd5e1" />
              <text x={x + 16} y={height - 8} textAnchor="middle" fontSize="11" fill="#64748b">
                {hall.hall}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">Hall production in kilograms this month</caption>
        <thead>
          <tr className="text-left text-xs text-brand-muted">
            <th className="py-1 font-medium">Hall</th>
            <th className="py-1 text-right font-medium">Bags</th>
            <th className="py-1 text-right font-medium">Waste</th>
          </tr>
        </thead>
        <tbody>
          {halls.map((hall) => (
            <tr key={hall.hall} className="border-t border-brand-border">
              <td className="py-1.5">{hall.hall}</td>
              <td className="py-1.5 text-right tabular-nums">{formatKg(hall.bagKg)} KG</td>
              <td className="py-1.5 text-right tabular-nums">{formatKg(hall.wasteKg)} KG</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
