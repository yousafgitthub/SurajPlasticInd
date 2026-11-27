import { lineKg, listedGoodKg, type HallSample, type ProductionSample } from "@/data/demoDashboard";
import { formatKg } from "@/lib/format";

export function OutputDonut({ production }: { production: ProductionSample }) {
  const total = production.lines.reduce((sum, line) => sum + line.kg, 0);
  const good = listedGoodKg(production);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:items-start">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label={`Good output ${formatKg(production.printedGoodOutputKg)} kilograms on the sample sheet`}>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#eef2f6" strokeWidth="16" />
        {production.lines.map((line) => {
          const length = (line.kg / total) * circumference;
          const dash = `${Math.max(length - 1.5, 0)} ${circumference}`;
          const circle = (
            <circle
              key={line.id}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={line.color}
              strokeWidth="16"
              strokeDasharray={dash}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += length;
          return circle;
        })}
        <text x="70" y="66" textAnchor="middle" className="fill-brand-text" fontSize="18" fontWeight="700">
          {formatKg(production.printedGoodOutputKg)} KG
        </text>
        <text x="70" y="84" textAnchor="middle" className="fill-brand-muted" fontSize="9">
          Good Output
        </text>
      </svg>
      <ul className="w-full space-y-2 text-sm">
        {production.lines.map((line) => (
          <li key={line.id} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 text-brand-text">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: line.color }} />
              <span>{line.label}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{formatKg(line.kg)} kg</span>
          </li>
        ))}
        <li className="sr-only">Listed good dana is {formatKg(good)} kilograms. The printed good-output figure is {formatKg(production.printedGoodOutputKg)} kilograms.</li>
      </ul>
    </div>
  );
}

export function ProductionStats({ production }: { production: ProductionSample }) {
  const scrap = lineKg(production, "scrap");
  const unaccounted = lineKg(production, "unaccounted");
  const listedGood = listedGoodKg(production);
  const sampleRatio = Math.round((production.printedGoodOutputKg / production.inputKg) * 100);

  const rows = [
    { label: "Dana Input", value: `${formatKg(production.inputKg)} KG`, icon: "in" },
    { label: "Good Output", value: `${formatKg(production.printedGoodOutputKg)} KG`, icon: "good" },
    { label: "Waste / Loss", value: `${formatKg(scrap)} KG`, icon: "waste" },
  ];

  return (
    <div className="flex flex-col gap-3">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-brand-border bg-[#f8fafc] px-3 py-2.5">
          <span className="flex items-center gap-2 text-sm text-brand-text">
            <StatIcon name={row.icon} />
            {row.label}
          </span>
          <span className="text-sm font-bold tabular-nums">{row.value}</span>
        </div>
      ))}
      <p className="px-1 text-xs leading-5 text-brand-muted">
        Unaccounted {formatKg(unaccounted)} KG. Listed dana is {formatKg(listedGood)} KG and is not added to waste.
      </p>
      <div
        className="flex items-center justify-between gap-3 rounded-xl bg-[#ecfdf5] px-3 py-2.5"
        title="Sample illustration only: 820 divided by 1,000 kilograms of dana input. This is not a defined factory efficiency rule."
      >
        <span className="inline-flex items-center gap-2 text-sm font-medium text-[#047857]">
          <span className="h-4 w-4 rounded-sm bg-[#bbf7d0]" aria-hidden />
          Efficiency
        </span>
        <span className="text-sm font-bold text-[#047857]">{sampleRatio}%</span>
      </div>
    </div>
  );
}

function StatIcon({ name }: { name: string }) {
  const common = "h-4 w-4";
  if (name === "good") {
    return (
      <svg viewBox="0 0 16 16" className={`${common} text-[#16a34a]`} aria-hidden>
        <circle cx="8" cy="8" r="7" fill="#dcfce7" />
        <path d="M4.5 8.2 7 10.5 11.5 5.5" fill="none" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "waste") {
    return (
      <svg viewBox="0 0 16 16" className={`${common} text-[#f97316]`} aria-hidden>
        <circle cx="8" cy="8" r="7" fill="#ffedd5" />
        <path d="M5 6.5h6M6.2 6.5l.4 5.2h2.8l.4-5.2" fill="none" stroke="#f97316" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={`${common} text-brand-emerald`} aria-hidden>
      <circle cx="8" cy="8" r="7" fill="#ccfbf1" />
      <path d="M8 4.5v5M6 8.2h4" fill="none" stroke="#0d9488" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function HallChart({ halls }: { halls: HallSample[] }) {
  const width = 420;
  const height = 230;
  const padLeft = 36;
  const padBottom = 28;
  const padTop = 16;
  const plotH = height - padTop - padBottom;
  const max = 1500;
  const group = (width - padLeft - 12) / halls.length;
  const ticks = [0, 500, 1000, 1500];

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-end gap-4 text-xs text-brand-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#22c55e]" /> Bag Production
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#cbd5e1]" /> Waste
        </span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Sample bag production and waste by hall">
        {ticks.map((tick) => {
          const y = padTop + plotH - (tick / max) * plotH;
          return (
            <g key={tick}>
              <line x1={padLeft} x2={width - 8} y1={y} y2={y} stroke="#e2e8f0" strokeWidth="1" />
              <text x={padLeft - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
                {tick === 0 ? "0" : tick.toLocaleString("en-US")}
              </text>
            </g>
          );
        })}
        {halls.map((hall, index) => {
          const x = padLeft + index * group + group * 0.22;
          const bagH = (hall.bagKg / max) * plotH;
          const wasteH = (hall.wasteKg / max) * plotH;
          const base = padTop + plotH;
          return (
            <g key={hall.hall}>
              <rect x={x} y={base - bagH} width="16" height={bagH} rx="3" fill="#22c55e" />
              <rect x={x + 20} y={base - wasteH} width="12" height={wasteH} rx="2" fill="#cbd5e1" />
              <text x={x + 8} y={base - bagH - 4} textAnchor="middle" fontSize="9" fill="#334155" fontWeight="600">
                {hall.bagKg.toLocaleString("en-US")}
              </text>
              <text x={x + 26} y={base - wasteH - 4} textAnchor="middle" fontSize="9" fill="#64748b">
                {hall.wasteKg}
              </text>
              <text x={x + 16} y={height - 8} textAnchor="middle" fontSize="11" fill="#64748b">
                {hall.hall}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>Sample hall production in kilograms</caption>
        <thead>
          <tr>
            <th>Hall</th>
            <th>Bag production</th>
            <th>Waste</th>
          </tr>
        </thead>
        <tbody>
          {halls.map((hall) => (
            <tr key={hall.hall}>
              <td>{hall.hall}</td>
              <td>{hall.bagKg} KG</td>
              <td>{hall.wasteKg} KG</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
