"use client";

import { usePage } from "@inertiajs/react";
import { useAppPathname as usePathname } from "@/lib/inertia-navigation";
import { Leaf } from "lucide-react";
import { useEffect } from "react";
import { ToastProvider } from "@/components/ui/Toast";
import { migrateFactoryStoreIfNeeded } from "@/lib/migrateFactoryStore";
import { ShellProvider, useShell } from "./shell-context";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const role = usePage<{ auth?: { user?: { role?: string } } }>().props.auth?.user?.role;

  useEffect(() => {
    if (role === "admin") {
      migrateFactoryStoreIfNeeded();
    }
  }, [role]);

  return (
    <ShellProvider>
      <ToastProvider>
        <ShellFrame>{children}</ShellFrame>
      </ToastProvider>
    </ShellProvider>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const { mobileOpen, closeMobile } = useShell();
  const pathname = usePathname();

  return (
    <div className="flex h-[100dvh] min-h-[100dvh] overflow-hidden bg-brand-workspace text-brand-text">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-[#102A43]/55 lg:hidden"
          aria-label="Close menu"
          onClick={closeMobile}
        />
      )}
      <Sidebar />
      <div className="app-shell-main">
        <Topbar />
        <div className="app-shell-scroll">
          <main id="main" key={pathname} className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8">
            {children}
          </main>
          <footer className="mx-auto flex w-full max-w-[1400px] flex-col gap-2 px-4 pb-5 text-xs text-brand-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>New Suraj Plastic Industry • Factory Management System</p>
            <p className="inline-flex items-center gap-1.5 font-medium text-brand-emerald">
              <Leaf className="h-3.5 w-3.5" aria-hidden />
              Recycle • Produce • Grow
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
