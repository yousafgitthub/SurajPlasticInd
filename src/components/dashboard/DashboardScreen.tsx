"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  Factory,
  Filter,
  Package,
  Recycle,
  ShoppingBag,
  Wallet,
  Zap,
} from "lucide-react";
import {
  hallPeriods,
  loadDashboard,
  productionPeriods,
  quickActions,
  type ActivitySample,
  type DashboardMode,
  type DashboardSample,
  type StockKpi,
} from "@/data/demoDashboard";
import { formatKg, formatRs, greetingFor } from "@/lib/format";
import { cx } from "@/lib/cx";
import { Button } from "@/components/ui/Button";
import { HallChart, OutputDonut, ProductionStats } from "./charts";

const toneStyles: Record<StockKpi["tone"], { icon: string; wash: string }> = {
  emerald: { icon: "bg-[#0d9488]", wash: "from-white to-[#f0fdfa]" },
  blue: { icon: "bg-[#2563eb]", wash: "from-white to-[#eff6ff]" },
  purple: { icon: "bg-[#7c3aed]", wash: "from-white to-[#f5f3ff]" },
  orange: { icon: "bg-[#f97316]", wash: "from-white to-[#fff7ed]" },
};

export function DashboardScreen() {
  const params = useSearchParams();
  const requested = params.get("dashboard");
  const initialMode: DashboardMode = requested === "error" ? "error" : requested === "empty" ? "empty" : "ready";
  const [mode, setMode] = useState<DashboardMode>(initialMode);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [data, setData] = useState<DashboardSample | null>(null);
  const [error, setError] = useState("");
  const [productionPeriod, setProductionPeriod] = useState("today");
  const [hallPeriod, setHallPeriod] = useState("month");
  const [now] = useState(() => new Date());

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError("");
    loadDashboard(mode)
      .then((sample) => {
        if (cancelled) return;
        if (!sample) {
          setData(null);
          setStatus("empty");
          return;
        }
        setData(sample);
        setStatus("ready");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setData(null);
        setError(reason instanceof Error ? reason.message : "The dashboard could not be loaded.");
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const greeting = `${greetingFor(now)}, Admin!`;

  return (
    <div className="relative w-full">
      <HeroArt />
      <div className="relative">
        <header className="max-w-xl pt-1">
          <h1 className="page-title text-[26px] sm:text-[28px]" suppressHydrationWarning>
            {greeting}
          </h1>
          <div className="page-accent" />
          <p className="mt-3 text-sm text-brand-muted">Here is your factory overview for today</p>
          <p className="mt-1 text-xs font-medium text-[#0f766e]">Sample figures from the design reference. Not live stock or accounts.</p>
        </header>

        {status === "loading" && <DashboardSkeleton />}
        {status === "error" && (
          <div className="mt-6 rounded-card border border-[#fecaca] bg-white p-5 shadow-card" role="alert">
            <h2 className="section-title">Dashboard unavailable</h2>
            <p className="mt-2 max-w-xl text-sm text-brand-muted">{error} Sample figures are hidden until the load succeeds.</p>
            <Button className="mt-4" onClick={() => setMode("ready")}>
              Retry
            </Button>
          </div>
        )}
        {status === "empty" && <EmptyDashboard />}
        {status === "ready" && data && (
          <ReadyDashboard
            data={data}
            productionPeriod={productionPeriod}
            hallPeriod={hallPeriod}
            onProductionPeriod={setProductionPeriod}
            onHallPeriod={setHallPeriod}
          />
        )}
        {status !== "loading" && status !== "ready" && (
          <article className="mt-4 rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
            <ActionGrid />
          </article>
        )}
      </div>
    </div>
  );
}

function ReadyDashboard({
  data,
  productionPeriod,
  hallPeriod,
  onProductionPeriod,
  onHallPeriod,
}: {
  data: DashboardSample;
  productionPeriod: string;
  hallPeriod: string;
  onProductionPeriod: (value: string) => void;
  onHallPeriod: (value: string) => void;
}) {
  const production = data.productionByPeriod[productionPeriod];
  const halls = data.hallsByPeriod[hallPeriod];

  return (
    <>
      <section className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Sample stock totals">
        {data.kpis.map((kpi) => (
          <KpiCard key={kpi.id} kpi={kpi} />
        ))}
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.95fr)]">
        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="section-title inline-flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-brand-emerald" aria-hidden />
              {productionPeriod === "today" ? "Today's Production Summary" : "Production Summary"}
            </h2>
            <PeriodFilter label="Production period" value={productionPeriod} options={productionPeriods} onChange={onProductionPeriod} />
          </div>
          {production ? (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(210px,0.9fr)]">
              <OutputDonut production={production} />
              <ProductionStats production={production} />
            </div>
          ) : (
            <EmptyNote title="No sample production for this period" body="The design sheet only includes today's dana output. Yesterday and this week are empty on purpose." />
          )}
        </article>

        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="section-title inline-flex items-center gap-2">
              <Factory className="h-4 w-4 text-brand-emerald" aria-hidden />
              Hall-wise Production
            </h2>
            <PeriodFilter label="Hall period" value={hallPeriod} options={hallPeriods} onChange={onHallPeriod} />
          </div>
          {halls ? (
            <HallChart halls={halls} />
          ) : (
            <EmptyNote title="No sample hall records for this period" body="The design sheet only includes this month. Bag production and waste are separate series and are not added into dana output." />
          )}
        </article>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.15fr)_minmax(0,0.95fr)]">
        <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
          <ActionGrid />
        </article>
        <BalancesCard data={data} />
        <ActivityCard items={data.activity} />
      </section>
    </>
  );
}

function KpiCard({ kpi }: { kpi: StockKpi }) {
  const tone = toneStyles[kpi.tone];
  const up = kpi.sampleDeltaKg >= 0;
  return (
    <article className={cx("relative overflow-hidden rounded-card border border-brand-border bg-gradient-to-br p-4 shadow-card", tone.wash)}>
      <div className="flex items-center gap-3">
        <KpiIcon id={kpi.id} className={tone.icon} />
        <div className="min-w-0">
          <p className="truncate text-sm text-brand-muted">{kpi.label}</p>
          <p className="text-[22px] font-bold leading-tight tracking-tight text-brand-text">
            {formatKg(kpi.kg)} <span className="text-base font-semibold">KG</span>
          </p>
        </div>
      </div>
      <p className={cx("mt-3 inline-flex items-center gap-1 text-xs font-semibold", up ? "text-[#16a34a]" : "text-[#dc2626]")}>
        {up ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />}
        {up ? "+" : ""}
        {formatKg(kpi.sampleDeltaKg)} kg vs yesterday
        <span className="sr-only"> Sample note, not a calculated change.</span>
      </p>
    </article>
  );
}

function KpiIcon({ id, className }: { id: string; className: string }) {
  return (
    <span className={cx("grid h-12 w-12 shrink-0 place-items-center rounded-full text-white", className)} aria-hidden>
      {id === "raw" && <Package className="h-5 w-5" />}
      {id === "dana" && <PelletIcon />}
      {id === "bags" && <ShoppingBag className="h-5 w-5" />}
      {id === "waste" && <Recycle className="h-5 w-5" />}
    </span>
  );
}

function PelletIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <circle cx="8" cy="9" r="3" />
      <circle cx="15.5" cy="8" r="2.4" />
      <circle cx="12" cy="15" r="3.1" />
    </svg>
  );
}

function ActionGrid() {
  const icons = {
    receive: Package,
    sort: Filter,
    dana: Factory,
    bags: ShoppingBag,
    waste: Recycle,
    expense: Wallet,
  };
  return (
    <>
      <h2 className="section-title mb-3 inline-flex items-center gap-2">
        <Zap className="h-4 w-4 text-brand-emerald" aria-hidden />
        Quick Actions
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {quickActions.map((action) => {
          const Icon = icons[action.icon];
          return (
            <Link
              key={action.href}
              href={action.href}
              className="flex flex-col items-center gap-2 rounded-xl border border-brand-border bg-[#f8fafc] px-2 py-3 text-center text-sm font-medium text-brand-text hover:border-[#99f6e4] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-brand-emerald shadow-sm">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {action.label}
            </Link>
          );
        })}
      </div>
    </>
  );
}

function BalancesCard({ data }: { data: DashboardSample }) {
  return (
    <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="section-title">Pending Balances</h2>
        <Link href="/people/khata" className="text-xs font-semibold text-brand-emerald hover:underline">
          View All →
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.balances.map((balance) => {
          const payable = balance.tone === "payable";
          return (
            <div key={balance.id} className={cx("rounded-xl p-4", payable ? "bg-[#fdecec]" : "bg-[#e8f8ef]")}>
              <p className={cx("text-sm font-semibold", payable ? "text-[#9f1239]" : "text-[#166534]")}>{balance.label}</p>
              <p className={cx("mt-1 text-xl font-bold tracking-tight", payable ? "text-[#b91c1c]" : "text-[#047857]")}>
                {formatRs(balance.amountPkr)}
              </p>
              <p className={cx("mt-1 text-xs", payable ? "text-[#9f1239]" : "text-[#166534]")}>{balance.countLabel}</p>
              <Link href={balance.href} className={cx("mt-3 inline-flex text-xs font-semibold hover:underline", payable ? "text-[#b91c1c]" : "text-[#047857]")}>
                View Details →
              </Link>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function ActivityCard({ items }: { items: ActivitySample[] }) {
  const tones = {
    blue: "bg-[#dbeafe] text-[#1d4ed8]",
    green: "bg-[#dcfce7] text-[#15803d]",
    purple: "bg-[#ede9fe] text-[#6d28d9]",
    orange: "bg-[#ffedd5] text-[#c2410c]",
  };
  const icons = {
    blue: Package,
    green: Factory,
    purple: ShoppingBag,
    orange: Wallet,
  };
  return (
    <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="section-title">Recent Activity</h2>
        <Link href="/reports/production" className="text-xs font-semibold text-brand-emerald hover:underline">
          View All →
        </Link>
      </div>
      <ul>
        {items.map((item) => {
          const Icon = icons[item.tone];
          return (
            <li key={item.id}>
              <Link href={item.href} className="flex items-start gap-3 rounded-lg px-1 py-2.5 hover:bg-[#f8fafc]">
                <span className={cx("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full", tones[item.tone])}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-brand-text">{item.title}</span>
                  <span className="block text-xs text-brand-muted">
                    {item.detail} · {item.when}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function EmptyDashboard() {
  return (
    <div className="mt-5 grid gap-4">
      <EmptyNote
        title="No factory records yet"
        body="Stock, production, balances, and activity are empty. Zeros are not shown, because nothing has been posted."
      />
      <article className="rounded-card border border-brand-border bg-white p-4 shadow-card sm:p-5">
        <h2 className="section-title">Recent Activity</h2>
        <p className="mt-2 text-sm text-brand-muted">No posted transactions.</p>
      </article>
    </div>
  );
}

function EmptyNote({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-brand-border bg-[#f8fafc] px-4 py-8 text-center">
      <p className="text-sm font-semibold text-brand-text">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-brand-muted">{body}</p>
    </div>
  );
}

function PeriodFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { id: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((option) => option.id === value);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="header-chip border border-brand-border bg-white text-xs font-semibold text-brand-text"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((currentOpen) => !currentOpen)}
      >
        {current?.label}
        <ChevronDown className="h-3.5 w-3.5 text-brand-muted" aria-hidden />
      </button>
      {open && (
        <div id={listId} role="listbox" className="popover right-0 w-36 p-1">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              role="option"
              aria-selected={option.id === value}
              className={cx("menu-item", option.id === value && "font-semibold text-brand-emerald")}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mt-5 space-y-4" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-card bg-white" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-card bg-white" />
        <div className="h-72 animate-pulse rounded-card bg-white" />
      </div>
    </div>
  );
}

function HeroArt() {
  return (
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden sm:h-48" aria-hidden>
      <svg className="absolute -left-6 top-6 h-28 w-32 text-[#d1fae5]" viewBox="0 0 160 140" fill="currentColor">
        <path d="M30 110c20-40 18-70 8-90 28 8 48 36 42 72-16 6-34 12-50 18z" opacity="0.9" />
        <path d="M78 100c8-36 28-58 52-66-6 30-8 52-24 72-12-2-20-4-28-6z" opacity="0.55" />
      </svg>
      <svg className="absolute right-0 top-0 h-full w-[min(58%,640px)]" viewBox="0 0 640 220" preserveAspectRatio="xMaxYMid slice">
        <defs>
          <linearGradient id="hall" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#e8eef6" />
            <stop offset="1" stopColor="#f5f7fa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="640" height="220" fill="url(#hall)" />
        <g fill="#d7e2ee">
          <rect x="250" y="28" width="120" height="78" rx="4" />
          <rect x="386" y="28" width="120" height="78" rx="4" />
          <rect x="522" y="36" width="90" height="64" rx="4" />
        </g>
        <g fill="#c5d4e4">
          <rect x="262" y="40" width="44" height="28" />
          <rect x="314" y="40" width="44" height="28" />
          <rect x="398" y="40" width="44" height="28" />
          <rect x="450" y="40" width="44" height="28" />
        </g>
        <ellipse cx="360" cy="168" rx="78" ry="28" fill="#f8fafc" />
        <ellipse cx="470" cy="156" rx="86" ry="34" fill="#60a5fa" />
        <ellipse cx="560" cy="172" rx="64" ry="24" fill="#6ee7b7" />
        <g fill="#ffffff">
          <circle cx="330" cy="156" r="7" />
          <circle cx="352" cy="148" r="6" />
          <circle cx="374" cy="158" r="7" />
          <circle cx="392" cy="150" r="5" />
        </g>
        <g fill="#2563eb">
          <circle cx="440" cy="146" r="7" />
          <circle cx="462" cy="138" r="6" />
          <circle cx="486" cy="148" r="8" />
          <circle cx="508" cy="140" r="5" />
        </g>
        <g fill="#34d399">
          <circle cx="540" cy="162" r="6" />
          <circle cx="560" cy="156" r="7" />
          <circle cx="582" cy="164" r="5" />
        </g>
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-brand-workspace" />
    </div>
  );
}
