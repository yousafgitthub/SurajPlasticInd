import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlaceholderPage } from "@/components/shell/PlaceholderPage";
import { SettingsPage } from "@/components/shell/SettingsPage";
import { allNavItems, findNavItem } from "@/lib/navigation";

type PageProps = {
  params: { slug: string[] };
};

const dedicatedRoutes = new Set([
  "/raw-material/receiving",
  "/raw-material/sorting",
  "/raw-material/stock",
  "/dana/production",
  "/dana/inventory",
  "/dana/purchases",
  "/bags/production",
  "/bags/finished",
  "/sales/orders",
  "/sales/invoices",
  "/purchases",
  "/people/khata",
  "/people/operators",
  "/people/operators/theka",
  "/people/payroll",
  "/people/expenses",
  "/reports",
  "/reports/stock",
  "/reports/production",
  "/reports/financial",
  "/reports/raw-plastic",
  "/reports/suppliers",
  "/reports/dana-production",
  "/reports/dana-stock",
  "/reports/waste",
  "/reports/bag-production",
  "/reports/finished-stock",
  "/reports/khata",
  "/reports/payroll",
  "/reports/expenses",
  "/reports/overview",
]);

export function generateStaticParams() {
  return allNavItems
    .filter((item) => item.href !== "/" && !dedicatedRoutes.has(item.href))
    .map((item) => ({ slug: item.href.split("/").filter(Boolean) }));
}

export function generateMetadata({ params }: PageProps): Metadata {
  const item = findNavItem(`/${params.slug.join("/")}`);
  return { title: item?.label ?? "Not found" };
}

export default function ModulePage({ params }: PageProps) {
  const href = `/${params.slug.join("/")}`;
  const item = findNavItem(href);
  if (!item) notFound();
  if (dedicatedRoutes.has(item.href)) notFound();
  if (item.href === "/settings") return <SettingsPage />;
  return <PlaceholderPage label={item.label} group={item.group} href={item.href} />;
}
