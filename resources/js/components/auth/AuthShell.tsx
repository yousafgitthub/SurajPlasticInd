import { Link } from "@inertiajs/react";
import type { ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="auth-split">
      <aside className="auth-brand" aria-label="Company identity">
        <div className="auth-brand-inner">
          <p className="auth-kicker">Factory Management Information System</p>
          <div className="auth-mark" aria-hidden>
            <FactoryMark />
          </div>
          <p className="auth-company">New Suraj Plastic Industry</p>
          <p className="auth-tagline">Internal staff access for receiving, production, stock, sales, and khata.</p>
          <ul className="auth-points">
            <li>Posted factory records only</li>
            <li>Raw plastic · Dana · Finished bags</li>
            <li>People ledger and payments</li>
          </ul>
        </div>
        <p className="auth-brand-foot">Suraj Plastic Industry · Factory MIS</p>
      </aside>
      <div className="auth-main">
        <div className="auth-card">
          <header className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-brand-text">{title}</h1>
            {subtitle ? <p className="mt-2 text-sm leading-6 text-brand-muted">{subtitle}</p> : null}
          </header>
          {children}
        </div>
        <p className="auth-legal">
          <Link href="/login" className="hover:text-brand-emerald">
            New Suraj Plastic Industry
          </Link>
          <span className="mx-2" aria-hidden>
            ·
          </span>
          Authorised staff only
        </p>
      </div>
    </div>
  );
}

function FactoryMark() {
  return (
    <svg viewBox="0 0 72 72" className="h-12 w-12" fill="none">
      <rect x="4" y="4" width="64" height="64" rx="8" fill="#0d9488" />
      <path d="M16 48V28h8v-8h10v8h6l8-8v28H16Z" fill="#fff" />
      <path d="M20 52h32v4H20z" fill="#99f6e4" />
      <circle cx="24" cy="40" r="2.2" fill="#0f766e" />
      <circle cx="32" cy="40" r="2.2" fill="#0f766e" />
      <circle cx="40" cy="40" r="2.2" fill="#0f766e" />
    </svg>
  );
}
