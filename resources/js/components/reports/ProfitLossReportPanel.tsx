import { Link, router } from "@inertiajs/react";
import type { ReactNode } from "react";
import {
  DataTable,
  FilterSelect,
  SummaryCard,
  type Column,
} from "@/components/ui";
import { formatDisplayDate, formatKg, formatRs } from "@/lib/format";
import { finalProfitLabel, profitLossDisplayLabel, t } from "@/lib/labels";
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

const MONTH_KEYS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

function monthName(month: number): string {
  return t(MONTH_KEYS[month - 1] ?? "january");
}

function monthBounds(year: number, month: number) {
  const last = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, "0");
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${String(last).padStart(2, "0")}`,
  };
}

function moneyTone(amount: number, kind: "profit" | "expense" | "revenue" | "neutral" = "neutral") {
  if (kind === "revenue") return "text-brand-success";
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
    title: t("reportProfitLoss"),
    headers: [t("line"), t("amount")],
    rows: report.calculation.map((row) => [profitLossDisplayLabel(row.label, row.amount), formatRs(row.amount)]),
    totalRow: [finalProfitLabel(report.summary.netProfit), formatRs(report.summary.netProfit)],
  };

  const monthExport = {
    fileName: `profit-loss-months-${filters.year}`,
    title: `${t("reportProfitLoss")} ${filters.year}`,
    headers: [t("month"), t("sales"), t("production"), t("expenses"), t("profitBeforeOtherExpenses"), t("finalProfit")],
    rows: report.months.map((row) => [
      `${monthName(row.month)} ${filters.year}`,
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
      title={t("reportProfitLoss")}
      description={t("reportProfitLossHelp")}
      range={{ from: filters.from, to: filters.to }}
      onRangeChange={(range) => visit({ from: range.from, to: range.to })}
      dataReady
      sourceNote={t("figuresFromConfirmed")}
      exportPayload={exportPayload}
      extraExports={[{ label: t("months"), payload: monthExport }]}
      limitedNote={t("profitLimitedNote")}
      filters={
        <>
          <FilterSelect label={t("month")} value={String(filters.month)} onChange={(event) => setMonthYear(filters.year, Number(event.target.value))}>
            {MONTH_KEYS.map((key, index) => (
              <option key={key} value={index + 1}>
                {t(key)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect label={t("year")} value={String(filters.year)} onChange={(event) => setMonthYear(Number(event.target.value), filters.month)}>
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
            <SummaryCard label={t("totalSales")} value={<span className={moneyTone(s.salesRevenue, "revenue")}>{formatRs(s.salesRevenue)}</span>} hint={t("confirmedInvoices")} tone="blue" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "raw"} onClick={() => visit({ section: "raw" })}>
            <SummaryCard label={t("rawMaterialConsumption")} value={<span className={moneyTone(s.rawMaterialConsumptionCost, "expense")}>{formatRs(s.rawMaterialConsumptionCost)}</span>} hint={t("consumedInDanaProduction")} tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "dana"} onClick={() => visit({ section: "dana" })}>
            <SummaryCard label={t("danaProductionCost")} value={<span className={moneyTone(s.danaProductionCost, "expense")}>{formatRs(s.danaProductionCost)}</span>} hint={t("purchasedDanaUsedInBags")} tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "bags"} onClick={() => visit({ section: "bags" })}>
            <SummaryCard label={t("bagProductionCost")} value={<span className={moneyTone(s.bagProductionCost, "expense")}>{formatRs(s.bagProductionCost)}</span>} hint={t("conversionCostNotStored")} tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "payroll"} onClick={() => visit({ section: "payroll" })}>
            <SummaryCard label={t("payroll")} value={<span className={moneyTone(s.payrollCost, "expense")}>{formatRs(s.payrollCost)}</span>} hint={t("confirmedNetPayable")} tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "expenses"} onClick={() => visit({ section: "expenses" })}>
            <SummaryCard label={t("expenses")} value={<span className={moneyTone(s.otherExpenses, "expense")}>{formatRs(s.otherExpenses)}</span>} hint={t("confirmedExpenses")} tone="danger" className="h-full" />
          </SummaryButton>
          <SummaryButton active={filters.section === "calculation"} onClick={() => visit({ section: "calculation" })}>
            <SummaryCard
              label={t("profitBeforeOtherExpenses")}
              value={<span className={moneyTone(s.grossProfit, "profit")}>{formatRs(s.grossProfit)}</span>}
              hint={t("salesMinusMaterial")}
              tone={s.grossProfit < 0 ? "danger" : "emerald"}
              className="h-full"
            />
          </SummaryButton>
          <SummaryButton active={filters.section === "calculation"} onClick={() => visit({ section: "calculation" })}>
            <SummaryCard
              label={finalProfitLabel(s.netProfit)}
              value={<span className={moneyTone(s.netProfit, "profit")}>{formatRs(s.netProfit)}</span>}
              hint={t("profitMinusPayrollExpenses")}
              tone={s.netProfit < 0 ? "danger" : "emerald"}
              className="h-full"
            />
          </SummaryButton>
        </>
      }
    >
      <ReportSection title={t("howReportCalculated")}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-brand-muted">
          {report.missingCosts.map((note) => (
            <li key={note}>{plainProfitNote(note)}</li>
          ))}
        </ul>
      </ReportSection>

      <ReportSection title={`${t("monthlyComparison")} (${filters.year})`}>
        <DataTable
          columns={monthColumns(filters, visit)}
          rows={report.months}
          rowKey={(row) => String(row.month)}
          emptyTitle={t("noMonths")}
          onRowClick={(row) => visit({ year: filters.year, month: row.month, from: row.from, to: row.to })}
        />
      </ReportSection>

      <ReportSection title={t("currentInventoryNote")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <p className="text-sm">
            {t("rawMaterial")} <span className="block font-semibold tabular-nums">{formatKg(report.inventory.rawKg)} {t("kg")} · {formatRs(report.inventory.rawValue)}</span>
          </p>
          <p className="text-sm">
            {t("purchasedDana")} <span className="block font-semibold tabular-nums">{formatKg(report.inventory.purchasedDanaKg)} {t("kg")} · {formatRs(report.inventory.purchasedDanaValue)}</span>
          </p>
          <p className="text-sm">
            {t("manufacturedDana")} <span className="block font-semibold tabular-nums">{formatKg(report.inventory.manufacturedDanaKg)} {t("kg")} · {t("costNotStored")}</span>
          </p>
          <p className="text-sm">
            {t("finishedBags")} <span className="block font-semibold tabular-nums">{formatKg(report.inventory.finishedKg)} {t("kg")} · {t("costNotStored")}</span>
          </p>
        </div>
        <p className="mt-2 text-sm text-brand-muted">
          {t("periodSoldBags").replace("{sold}", formatKg(s.soldKg)).replace("{produced}", formatKg(s.finishedProducedKg)).replace(/\{kg\}/g, t("kg"))}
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
      header: t("month"),
      cell: (row) => (
        <button type="button" className="font-semibold text-brand-emerald hover:underline" onClick={() => visit({ year: filters.year, month: row.month, from: row.from, to: row.to })}>
          {`${monthName(row.month)} ${filters.year}`}
        </button>
      ),
    },
    { id: "sales", header: t("sales"), align: "right", cell: (row) => <span className={moneyClass(row.sales, "revenue")}>{formatRs(row.sales)}</span> },
    { id: "prod", header: t("production"), align: "right", cell: (row) => <span className={moneyClass(row.productionCost, "expense")}>{formatRs(row.productionCost)}</span> },
    { id: "exp", header: t("expenses"), align: "right", cell: (row) => <span className={moneyClass(row.expenses, "expense")}>{formatRs(row.expenses)}</span> },
    { id: "gross", header: t("profitBeforeOtherExpenses"), align: "right", cell: (row) => <span className={moneyClass(row.grossProfit, "profit")}>{formatRs(row.grossProfit)}</span> },
    { id: "net", header: t("finalProfit"), align: "right", cell: (row) => <span className={moneyClass(row.netProfit, "profit")}>{formatRs(row.netProfit)}</span> },
  ];
}

function DetailSection({ report, section }: { report: Report; section: string }) {
  if (section === "sales") {
    return (
      <ReportSection title={t("salesInvoices")}>
        <p className="mb-3 text-sm text-brand-muted">{t("confirmedInvoiceTotalsHelp")}</p>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("invoice"), cell: (row) => <Href row={row} /> },
            { id: "person", header: t("customer"), cell: (row) => row.personName ?? "—" },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.kg ?? 0) },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => <span className={moneyClass(row.amount, "revenue")}>{formatRs(row.amount)}</span> },
            { id: "recv", header: t("received"), align: "right", cell: (row) => formatRs(row.receivedAmount ?? 0) },
          ]}
          rows={report.details.sales}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noConfirmedInvoicesPeriod")}
        />
      </ReportSection>
    );
  }
  if (section === "raw") {
    return (
      <ReportSection title={t("rawMaterialConsumed")}>
        <p className="mb-3 text-sm text-brand-muted">{t("rawMaterialConsumedHelp")}</p>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("batch"), cell: (row) => <Href row={row} /> },
            { id: "mat", header: t("material"), cell: (row) => row.material ?? "—" },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.kg ?? 0) },
            { id: "rate", header: t("rate"), align: "right", cell: (row) => formatRs(row.rate ?? 0) },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.raw}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noRawConsumptionPeriod")}
        />
      </ReportSection>
    );
  }
  if (section === "dana") {
    return (
      <ReportSection title={t("purchasedDanaConsumed")}>
        <p className="mb-3 text-sm text-brand-muted">{t("purchasedDanaConsumedHelp")}</p>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("batch"), cell: (row) => <Href row={row} /> },
            { id: "mat", header: t("danaType"), cell: (row) => row.material ?? "—" },
            { id: "kg", header: t("kg"), align: "right", cell: (row) => formatKg(row.kg ?? 0) },
            { id: "rate", header: t("rate"), align: "right", cell: (row) => formatRs(row.rate ?? 0) },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.dana}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noPurchasedDanaConsumptionPeriod")}
        />
      </ReportSection>
    );
  }
  if (section === "bags") {
    return (
      <ReportSection title={t("bagProduction")}>
        <p className="mb-3 text-sm text-brand-muted">{t("bagConversionHelp")}</p>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("batch"), cell: (row) => <Href row={row} /> },
            { id: "product", header: t("product"), cell: (row) => row.productName ?? "—" },
            { id: "fg", header: t("finishedKg"), align: "right", cell: (row) => formatKg(row.finishedKg ?? 0) },
            { id: "dana", header: t("danaKg"), align: "right", cell: (row) => formatKg(row.danaKg ?? 0) },
            { id: "amount", header: t("purchasedDanaCost"), align: "right", cell: (row) => formatRs(row.amount) },
          ]}
          rows={report.details.bags}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noBagProduction")}
        />
      </ReportSection>
    );
  }
  if (section === "payroll") {
    return (
      <ReportSection title={t("payroll")}>
        <p className="mb-3 text-sm text-brand-muted">{t("payrollPeriodHelp")}</p>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("payroll"), cell: (row) => <Href row={row} /> },
            { id: "person", header: t("worker"), cell: (row) => row.personName ?? "—" },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.payroll}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noPayroll")}
        />
      </ReportSection>
    );
  }
  if (section === "expenses") {
    return (
      <ReportSection title={t("expenses")}>
        <p className="mb-3 text-sm text-brand-muted">{t("expensesPeriodHelp")}</p>
        <DataTable
          columns={[
            { id: "date", header: t("date"), cell: (row) => formatDisplayDate(row.date) },
            { id: "number", header: t("expense"), cell: (row) => row.number },
            { id: "cat", header: t("category"), cell: (row) => row.categoryName ?? "—" },
            { id: "amount", header: t("amount"), align: "right", cell: (row) => <span className={moneyClass(row.amount, "expense")}>{formatRs(row.amount)}</span> },
          ]}
          rows={report.details.expenses}
          rowKey={(row) => String(row.id)}
          emptyTitle={t("noExpenses")}
        />
      </ReportSection>
    );
  }

  return (
    <ReportSection title={t("finalProfitCalculation")}>
      <table className="data-table">
        <thead>
          <tr>
            <th>{t("step")}</th>
            <th className="text-right">{t("amount")}</th>
          </tr>
        </thead>
        <tbody>
          {report.calculation.map((row) => (
            <tr key={row.label} className={row.sign === "result" ? "font-semibold" : undefined}>
              <td>{profitLossDisplayLabel(row.label, row.amount)}</td>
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

function plainProfitNote(note: string): string {
  if (note.includes("avg_rate") && note.includes("posted Dana production")) {
    return t("profitNoteRaw");
  }
  if (note.includes("avg_rate stays 0")) {
    return t("profitNoteDana");
  }
  if (note.startsWith("Gross profit uses")) {
    return t("profitNoteGross");
  }
  if (note.startsWith("Sales revenue is posted")) {
    return t("profitNoteSales");
  }
  if (note.startsWith("Dana production cost")) {
    return t("profitNoteDanaCost");
  }
  if (note.startsWith("Bag conversion cost")) {
    return t("profitNoteBag");
  }
  if (note.startsWith("Closing inventory")) {
    return t("profitNoteInventory");
  }
  if (note.startsWith("Supplier payments")) {
    return t("profitNotePayments");
  }
  return note.replace(/posted/gi, "confirmed").replace(/avg_rate/g, "average purchase rate");
}

function Href({ row }: { row: Line }) {
  return (
    <Link href={row.href} className="font-semibold text-brand-emerald hover:underline">
      {row.number}
    </Link>
  );
}
