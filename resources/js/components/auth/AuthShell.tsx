import { Link } from "@inertiajs/react";
import { BarChart3, Box, Users } from "lucide-react";
import type { ReactNode } from "react";
import { brandLogoSrc, BRAND_LOGO_HEIGHT, BRAND_LOGO_WIDTH, BRAND_NAME } from "@/lib/brand";

type AuthShellProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  headerIcon?: "lock" | "shield";
};

const FEATURES = [
  { icon: Box, text: "Posted factory records only" },
  { icon: BarChart3, text: "Raw plastic · Dana · Finished bags" },
  { icon: Users, text: "People ledger and payments" },
] as const;

export function AuthShell({ title, subtitle, children, headerIcon = "lock" }: AuthShellProps) {
  return (
    <div className="auth-page">
      <div className="auth-frame">
        <aside className="auth-brand" aria-label="New Suraj Plastic Industry">
          <div className="auth-brand-factory-photo" aria-hidden />
          <div className="auth-brand-bg" aria-hidden />
          <div className="auth-brand-content">
            <header className="auth-brand-top">
              <BrandLogo />
              <p className="auth-company">New Suraj Plastic Industry</p>
              <p className="auth-packaging-line">Innovative Packaging Solutions for a Better Tomorrow</p>
            </header>

            <div className="auth-brand-copy">
              <h2 className="auth-headline">
                Factory Management
                <br />
                <span className="auth-headline-accent">Information System</span>
              </h2>
              <p className="auth-tagline">
                Internal staff access for receiving, production, stock, sales, and khata.
              </p>
              <ul className="auth-features">
                {FEATURES.map(({ icon: Icon, text }) => (
                  <li key={text}>
                    <span className="auth-feature-icon" aria-hidden>
                      <Icon className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="auth-slogan">Growing Together…</p>
          </div>
        </aside>

        <div className="auth-main">
          <div className="auth-card">
            <div className="auth-form-icon" aria-hidden>
              {headerIcon === "shield" ? <ShieldIcon /> : <LockIcon />}
            </div>
            <header className="auth-form-header">
              <h1 className="auth-form-title">{title}</h1>
              {subtitle ? <p className="auth-form-subtitle">{subtitle}</p> : null}
            </header>
            {children}
            <p className="auth-card-foot">
              <Link href="/login" className="auth-card-foot-link">
                New Suraj Plastic Industry
              </Link>
              <span className="auth-card-foot-dot" aria-hidden>
                ·
              </span>
              Authorised staff only
            </p>
            <div className="auth-card-deco" aria-hidden />
          </div>
        </div>
      </div>
    </div>
  );
}

function BrandLogo() {
  return (
    <div className="auth-logo">
      <img src={brandLogoSrc()} alt={BRAND_NAME} className="auth-logo-img" width={BRAND_LOGO_WIDTH} height={BRAND_LOGO_HEIGHT} />
    </div>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 11V8a4 4 0 1 1 8 0v3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="12" cy="15.5" r="1.25" fill="currentColor" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M12 3 5 6v6c0 5 3.2 8.5 7 9.5 3.8-1 7-4.5 7-9.5V6l-7-3z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}