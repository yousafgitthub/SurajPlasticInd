import { Link, router } from "@inertiajs/react";
import type { ReactNode } from "react";
import {
  DataTable,
  FilterSelect,
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { ReportSection, ReportShell } from "./ReportShell";

type Line = {
  id: number;
  date: string;
  number: string;
  href: string;
  amount: number;
  personName?: string;
  kg?: number;
  material?: string;
  rate?: number;
  productName?: string;
  finishedKg?: number;
  danaKg?: number;
  categoryName?: string;
  receivedAmount?: number;
};

type MonthRow = {
  month: number;
  label: string;
  from: string;
  to: string;
  sales: number;
  productionCost: number;
  expenses: number;
  grossProfit: number;
  netProfit: number;
};

type Report = {
  from: string;
  to: string;
  year: number;
  month: number;
  section: string;
  summary: {
    salesRevenue: number;
    rawMaterialConsumptionCost: number;
    danaProductionCost: number;
    bagProductionCost: number;
    payrollCost: number;
    otherExpenses: number;
    productionCost: number;
    operatingExpenses: number;
    grossProfit: number;
    netProfit: number;
    soldKg: number;
    finishedProducedKg: number;
  };
  missingCosts: string[];
  inventory: {
    rawKg: number;
    rawValue: number;
    purchasedDanaKg: number;
    purchasedDanaValue: number;
    manufacturedDanaKg: number;
    finishedKg: number;
    finishedValueKnown: boolean;
  };
  months: MonthRow[];
  details: {
    sales: Line[];
    raw: Line[];
    dana: Line[];
    bags: Line[];
    payroll: Line[];
    expenses: Line[];
  };
  calculation: { label: string; amount: number; sign: string }[];
};

type Filters = { from: string; to: string; year: number; month: number; section: string };

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function monthBounds(year: number, month: number) {
  const last = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, "0");
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${String(last).padStart(2, "0")}`,
  };
}

function moneyTone(amount: number, kind: "profit" | "expense" | "revenue" | "neutral" = "neutral") {
  if (kind === "revenue") return "text-brand-blue";
  if (kind === "expense") return "text-brand-danger";
  if (kind === "profit") {
    return amount < 0 ? "text-brand-danger" : "text-brand-emerald";
  }
  return "text-brand-navy";
}

/** Table/list amounts — keep local weight; summary cards inherit shared value typography. */
function moneyClass(amount: number, kind: "profit" | "expense" | "revenue" | "neutral" = "neutral") {
  return `font-semibold tabular-nums ${moneyTone(amount, kind)}`;
}

export function ProfitLossReportPanel({ report, filters }: { report: Report; filters: Filters }) {
  const visit = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    router.get(
      "/reports/profit-loss",
      {
        year: String(next.year),
        month: String(next.month),
        from: next.from,
        to: next.to,
        section: next.section,
      },
      { preserveState: true, replace: true },
    );
  };

  const setMonthYear = (year: number, month: number) => {
    const bounds = monthBounds(year, month);
    visit({ year, month, from: bounds.from, to: bounds.to });
  };

  const exportPayload = {
    fileName: `profit-loss-${filters.from}-to-${filters.to}`,
    title: "Profit & Loss Report",
    headers: ["Line", "Amount (PKR)"],
    rows: report.calculation.map((row) => [row.label, formatRs(row.amount)]),
    totalRow: ["Net profit", formatRs(report.summary.netProfit)],
  };

  const monthExport = {
    fileName: `profit-loss-months-${filters.year}`,
    title: `Profit & Loss by month ${filters.year}`,
    headers: ["Month", "Sales", "Production cost", "Expenses", "Gross profit", "Net profit"],
    rows: report.months.map((row) => [
      row.label,
      formatRs(row.sales),
      formatRs(row.productionCost),
      formatRs(row.expenses),
      formatRs(row.grossProfit),
      formatRs(row.netProfit),
    ]),
  };

  const s = report.summary;
  const years = Array.from(
    new Set([filters.year, ...Array.from({ length: 6 }, (_, index) => new Date().getFullYear() - index)]),
  ).sort((a, b) => b - a);

  return (
    <ReportShell
      title="Profit & Loss Report"
      description="Posted sales, materials consumed in production, payroll, and factory expenses for the selected period."
      range={{ from: filters.from, to: filters.to }}
      onRangeChange={(range) => visit({ from: range.from, to: range.to })}
      dataReady
      sourceNote="Figures come from posted documents. Materials are costed when consumed in production, not when purchased or paid."
      exportPayload={exportPayload}
      extraExports={[{ label: "Months", payload: monthExport }]}
      limitedNote="Bag conversion cost and finished-lot cost are not stored. Gross profit uses materials consumed this period, not cost of goods sold."
      filters={
        <>
          <FilterSelect label="Month" value={String(filters.month)} onChange={(event) => setMonthYear(filters.year, Number(event.target.value))}>
            {MONTHS.map((label, index) => (
              <option key={label} value={index + 1}>
                {label}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label="Year" value={String(filters.year)} onChange={(event) => setMonthYear(Number(event.target.value), filters.month)}>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </FilterSelect>
        </>
      }
      summaries={
        <>
          <SummaryButton active={filters.section === "sales"} onClick={() => visit({ section: "sales" })}>
            <SummaryCard label="Total sales revenue" value={<span className={moneyTone(s.salesRevenue, "revenue")}>{formatRs(s.salesRevenue)}</span>} hint="Posted invoices" tone="blue" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "raw"} onClick={() => visit({ section: "raw" })}>
            <SummaryCard label="Raw material consumption" value={<span className={moneyTone(s.rawMaterialConsumptionCost, "expense")}>{formatRs(s.rawMaterialConsumptionCost)}</span>} hint="Consumed in Dana production" tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "dana"} onClick={() => visit({ section: "dana" })}>
            <SummaryCard label="Dana production cost" value={<span className={moneyTone(s.danaProductionCost, "expense")}>{formatRs(s.danaProductionCost)}</span>} hint="Purchased Dana used in bags" tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "bags"} onClick={() => visit({ section: "bags" })}>
            <SummaryCard label="Bag production cost" value={<span className={moneyTone(s.bagProductionCost, "expense")}>{formatRs(s.bagProductionCost)}</span>} hint="Conversion cost is not stored" tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "payroll"} onClick={() => visit({ section: "payroll" })}>
            <SummaryCard label="Labour / payroll" value={<span className={moneyTone(s.payrollCost, "expense")}>{formatRs(s.payrollCost)}</span>} hint="Posted net payable" tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "expenses"} onClick={() => visit({ section: "expenses" })}>
            <SummaryCard label="Other expenses" value={<span className={moneyTone(s.otherExpenses, "expense")}>{formatRs(s.otherExpenses)}</span>} hint="Posted factory expenses" tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "calculation"} onClick={() => visit({ section: "calculation" })}>
            <SummaryCard
              label="Gross profit"
              value={<span className={moneyTone(s.grossProfit, "profit")}>{formatRs(s.grossProfit)}</span>}
              hint="Sales − material consumed"
              tone={s.grossProfit < 0 ? "danger" : "emerald"}
              className="h-full"
            />
          </SummaryButton>
          <SummaryButton active={filters.section === "calculation"} onClick={() => visit({ section: "calculation" })}>
            <SummaryCard
              label="Net profit"
              value={<span className={moneyTone(s.netProfit, "profit")}>{formatRs(s.netProfit)}</span>}
              hint="Gross − payroll − expenses"
              tone={s.netProfit < 0 ? "danger" : "emerald"}
              className="h-full"
            />
          </SummaryButton>
        </>
      }
    >
      <ReportSection title="How this report is calculated">
        <ul className="list-disc space-y-1 pl-5 text-sm text-brand-muted">
          {report.missingCosts.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </ReportSection>

      <ReportSection title={`Monthly comparison (${filters.year})`}>
        <DataTable
          columns={monthColumns(filters, visit)}
          rows={report.months}
          rowKey={(row) => String(row.month)}
          emptyTitle="No months"
          onRowClick={(row) => visit({ year: filters.year, month: row.month, from: row.from, to: row.to })}
        />
      </ReportSection>

      <ReportSection title="Current inventory (not a month-end snapshot)">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <p className="text-sm">
            Raw plastic <span className="block font-semibold tabular-nums">{formatKg(report.inventory.rawKg)} KG · {formatRs(report.inventory.rawValue)}</span>
          </p>
          <p className="text-sm">
            Purchased Dana <span className="block font-semibold tabular-nums">{formatKg(report.inventory.purchasedDanaKg)} KG · {formatRs(report.inventory.purchasedDanaValue)}</span>
          </p>
          <p className="text-sm">
            Manufactured Dana <span className="block font-semibold tabular-nums">{formatKg(report.inventory.manufacturedDanaKg)} KG · cost not stored</span>
          </p>
          <p className="text-sm">
            Finished bags <span className="block font-semibold tabular-nums">{formatKg(report.inventory.finishedKg)} KG · cost not stored</span>
          </p>
        </div>
        <p className="mt-2 text-sm text-brand-muted">
          Period sold {formatKg(s.soldKg)} KG · bags produced {formatKg(s.finishedProducedKg)} KG. Unsold finished goods are not removed from production cost because finished-lot cost is not stored.
        </p>
      </ReportSection>

      <DetailSection report={report} section={filters.section} />
    </ReportShell>
  );
}

function SummaryButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`w-full cursor-pointer rounded-xl text-left transition ${active ? "ring-2 ring-brand-emerald" : "hover:ring-1 hover:ring-brand-emerald/40"}`}
    >
      {children}
    </button>
  );
}

function monthColumns(filters: Filters, visit: (patch: Partial<Filters>) => void): Column<MonthRow>[] {
  return [
    {
      id: "month",
      header: "Month",
      cell: (row) => (
        <button type="button" className="font-semibold text-brand-emerald hover:underline" onClick={() => visit({ year: filters.year, month: row.month, from: row.from, to: row.to })}>
          {row.label}
        </button>
      ),
    },
    { id: "sales", header: "Sales", align: "right", cell: (row) => <span className={moneyClass(row.sales, "revenue")}>{formatRs(row.sales)}</span> },
    { id: "prod", header: "Production cost", align: "right", cell: (row) => <span className={moneyClass(row.productionCost, "expense")}>{formatRs(row.productionCost)}</span> },
    { id: "exp", header: "Expenses", align: "right", cell: (row) => <span className={moneyClass(row.expenses, "expense")}>{formatRs(row.expenses)}</span> },
    { id: "gross", header: "Gross profit", align: "right", cell: (row) => <span className={moneyClass(row.grossProfit, "profit")}>{formatRs(row.grossProfit)}</span> },
    { id: "net", header: "Net profit", align: "right", cell: (row) => <span className={moneyClass(row.netProfit, "profit")}>{formatRs(row.netProfit)}</span> },
  ];
}

function DetailSection({ report, section }: { report: Report; section: string }) {
  if (section === "sales") {
    return (
      <ReportSection title="Sales invoices">
        <p className="mb-3 text-sm text-brand-muted">Posted invoice totals. Cash received is shown for reference and is not added to revenue.</p>
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Invoice", cell: (row) => <Href row={row} /> },
            { id: "person", header: "Customer", cell: (row) => row.personName ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.kg ?? 0) },
            { id: "amount", header: "Invoice amount", align: "right", cell: (row) => <span className={moneyClass(row.amount, "revenue")}>{formatRs(row.amount)}</span> },
            { id: "recv", header: "Received", align: "right", cell: (row) => formatRs(row.receivedAmount ?? 0) },
          ]}
          rows={report.details.sales}
          rowKey={(row) => String(row.id)}
          emptyTitle="No posted invoices in this period"
        />
      </ReportSection>
    );
  }
  if (section === "raw") {
    return (
      <ReportSection title="Raw material consumed">
        <p className="mb-3 text-sm text-brand-muted">Raw plastic used in posted Dana production. Cost is KG × the lot avg_rate from purchases. Unconsumed stock is not an expense.</p>
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Batch", cell: (row) => <Href row={row} /> },
            { id: "mat", header: "Material", cell: (row) => row.material ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.kg ?? 0) },
            { id: "rate", header: "Rate", align: "right", cell: (row) => formatRs(row.rate ?? 0) },
            { id: "amount", header: "Cost", align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.raw}
          rowKey={(row) => String(row.id)}
          emptyTitle="No raw material consumption in this period"
        />
      </ReportSection>
    );
  }
  if (section === "dana") {
    return (
      <ReportSection title="Purchased Dana consumed">
        <p className="mb-3 text-sm text-brand-muted">Purchased Dana used in bag production. Manufactured Dana is omitted here so raw material is not counted twice. Conversion cost is not stored on Dana batches.</p>
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Batch", cell: (row) => <Href row={row} /> },
            { id: "mat", header: "Dana", cell: (row) => row.material ?? "—" },
            { id: "kg", header: "KG", align: "right", cell: (row) => formatKg(row.kg ?? 0) },
            { id: "rate", header: "Rate", align: "right", cell: (row) => formatRs(row.rate ?? 0) },
            { id: "amount", header: "Cost", align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.dana}
          rowKey={(row) => String(row.id)}
          emptyTitle="No purchased Dana consumption in this period"
        />
      </ReportSection>
    );
  }
  if (section === "bags") {
    return (
      <ReportSection title="Bag production">
        <p className="mb-3 text-sm text-brand-muted">Bag conversion cost is not stored. Amounts below are only purchased Dana used on that batch. Labour is under payroll.</p>
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Batch", cell: (row) => <Href row={row} /> },
            { id: "product", header: "Product", cell: (row) => row.productName ?? "—" },
            { id: "fg", header: "Finished KG", align: "right", cell: (row) => formatKg(row.finishedKg ?? 0) },
            { id: "dana", header: "Dana KG", align: "right", cell: (row) => formatKg(row.danaKg ?? 0) },
            { id: "amount", header: "Purchased Dana cost", align: "right", cell: (row) => formatRs(row.amount) },
          ]}
          rows={report.details.bags}
          rowKey={(row) => String(row.id)}
          emptyTitle="No bag production in this period"
        />
      </ReportSection>
    );
  }
  if (section === "payroll") {
    return (
      <ReportSection title="Payroll">
        <p className="mb-3 text-sm text-brand-muted">Posted payroll net payable for the period, whether paid or still outstanding.</p>
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Payroll", cell: (row) => <Href row={row} /> },
            { id: "person", header: "Worker", cell: (row) => row.personName ?? "—" },
            { id: "amount", header: "Amount", align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.payroll}
          rowKey={(row) => String(row.id)}
          emptyTitle="No payroll in this period"
        />
      </ReportSection>
    );
  }
  if (section === "expenses") {
    return (
      <ReportSection title="Other expenses">
        <p className="mb-3 text-sm text-brand-muted">Posted factory expenses. Supplier payments are not included.</p>
        <DataTable
          columns={[
            { id: "date", header: "Date", cell: (row) => row.date },
            { id: "number", header: "Expense", cell: (row) => row.number },
            { id: "cat", header: "Category", cell: (row) => row.categoryName ?? "—" },
            { id: "amount", header: "Amount", align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.expenses}
          rowKey={(row) => String(row.id)}
          emptyTitle="No expenses in this period"
        />
      </ReportSection>
    );
  }

  return (
    <ReportSection title="Net profit calculation">
      <table className="data-table">
        <thead>
          <tr>
            <th>Step</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {report.calculation.map((row) => (
            <tr key={row.label} className={row.sign === "result" ? "font-semibold" : undefined}>
              <td>{row.label}</td>
              <td className="text-right">
                <span className={moneyClass(row.amount, row.sign === "plus" ? "revenue" : row.sign === "minus" ? "expense" : "profit")}>
                  {row.sign === "minus" ? "− " : row.sign === "plus" ? "+ " : ""}
                  {formatRs(row.amount)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ReportSection>
  );
}

function Href({ row }: { row: Line }) {
  return (
    <Link href={row.href} className="font-semibold text-brand-emerald hover:underline">
      {row.number}
    </Link>
  );
}
