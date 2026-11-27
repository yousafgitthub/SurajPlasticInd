import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardScreen } from "@/components/dashboard/DashboardScreen";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-card bg-white" aria-label="Loading dashboard" />}>
      <DashboardScreen />
    </Suspense>
  );
}
