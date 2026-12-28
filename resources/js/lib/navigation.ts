import {
  Banknote,
  BarChart3,
  Boxes,
  CalendarCheck,
  ClipboardList,
  Factory,
  FileText,
  Filter,
  HardHat,
  LayoutDashboard,
  LineChart,
  Mail,
  PackageCheck,
  PieChart,
  Receipt,
  Recycle,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { t, tBoth, type LabelKey } from "@/lib/labels";

export type NavItem = {
  label: string;
  labelKey: LabelKey;
  href: string;
  icon: LucideIcon;
  group: string;
  groupKey: LabelKey;
  /** True when the screen is only a shell placeholder. The route is real; the workflow is not. */
  pending: boolean;
  /** Open in a new browser tab (public website, external links). */
  openInNewTab?: boolean;
};

export type NavGroup = {
  label: string;
  labelKey: LabelKey;
  icon: LucideIcon;
  items: NavItem[];
};

function item(
  group: string,
  groupKey: LabelKey,
  label: string,
  labelKey: LabelKey,
  href: string,
  icon: LucideIcon,
  pending = true,
  openInNewTab = false,
): NavItem {
  return { group, groupKey, label, labelKey, href, icon, pending, openInNewTab };
}

export const navGroups: NavGroup[] = [
  {
    label: "Overview",
    labelKey: "overview",
    icon: LayoutDashboard,
    items: [
      item("Overview", "overview", "Dashboard", "dashboard", "/", LayoutDashboard, false),
      item("Overview", "overview", "Website Enquiries", "websiteEnquiries", "/enquiries", Mail, false),
    ],
  },
  {
    label: "Raw Material",
    labelKey: "rawMaterial",
    icon: Recycle,
    items: [
      item("Raw Material", "rawMaterial", "Waste Purchase", "wastePurchase", "/raw-material/receiving", Recycle, false),
      item("Raw Material", "rawMaterial", "Plastic Sorting", "plasticSorting", "/raw-material/sorting", Filter, false),
      item("Raw Material", "rawMaterial", "Raw Plastic Stock", "rawPlasticStock", "/raw-material/stock", Boxes, false),
    ],
  },
  {
    label: "Dana Operations",
    labelKey: "danaOperations",
    icon: Factory,
    items: [
      item("Dana Operations", "danaOperations", "Dana Production", "danaProduction", "/dana/production", Factory, false),
      item("Dana Operations", "danaOperations", "Dana Inventory", "danaInventory", "/dana/inventory", Warehouse, false),
      item("Dana Operations", "danaOperations", "Dana Purchases", "danaPurchases", "/dana/purchases", ShoppingCart, false),
    ],
  },
  {
    label: "Bag Production",
    labelKey: "bagProduction",
    icon: ShoppingBag,
    items: [
      item("Bag Production", "bagProduction", "Bag Production", "bagProduction", "/bags/production", ShoppingBag, false),
      item("Bag Production", "bagProduction", "Finished Stock", "finishedStock", "/bags/finished", PackageCheck, false),
    ],
  },
  {
    label: "Sales & Purchases",
    labelKey: "salesAndPurchases",
    icon: ShoppingCart,
    items: [
      item("Sales & Purchases", "salesAndPurchases", "Customer Orders", "customerOrders", "/sales/orders", ClipboardList, false),
      item("Sales & Purchases", "salesAndPurchases", "Sales Invoices", "salesInvoices", "/sales/invoices", FileText, false),
      item("Sales & Purchases", "salesAndPurchases", "Payments", "payments", "/sales/payments", Banknote, false),
      item("Sales & Purchases", "salesAndPurchases", "Purchases", "purchases", "/purchases", Receipt, false),
    ],
  },
  {
    label: "People & Finance",
    labelKey: "peopleAndFinance",
    icon: Users,
    items: [
      item("People & Finance", "peopleAndFinance", "Khata", "khata", "/people/khata", Users, false),
      item("People & Finance", "peopleAndFinance", "Workers", "workers", "/people/operators", HardHat, false),
      item("People & Finance", "peopleAndFinance", "Payroll", "payroll", "/people/payroll", Banknote, false),
      item("People & Finance", "peopleAndFinance", "Expenses", "expenses", "/people/expenses", Wallet, false),
      item("People & Finance", "peopleAndFinance", "Daily Closing", "dailyClosing", "/people/daily-closing", CalendarCheck, false),
    ],
  },
  {
    label: "Reports",
    labelKey: "reports",
    icon: BarChart3,
    items: [
      item("Reports", "reports", "All Reports", "allReports", "/reports", BarChart3, false),
      item("Reports", "reports", "Stock Reports", "stockReports", "/reports/stock", Boxes, false),
      item("Reports", "reports", "Production Reports", "productionReports", "/reports/production", LineChart, false),
      item("Reports", "reports", "Financial Reports", "financialReports", "/reports/financial", PieChart, false),
    ],
  },
];

export const settingsItem: NavItem = item("Settings", "settings", "Settings", "settings", "/settings", Settings, false);

export function navItemLabel(entry: NavItem): string {
  return t(entry.labelKey);
}

export function navGroupLabel(group: NavGroup): string {
  return t(group.labelKey);
}

export const allNavItems: NavItem[] = [
  ...navGroups.flatMap((group) => group.items),
  settingsItem,
];

export function findNavItem(href: string): NavItem | undefined {
  return allNavItems.find((entry) => entry.href === href);
}

export function searchNav(query: string): NavItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return allNavItems.filter((entry) => {
    const labels = [...tBoth(entry.labelKey), ...tBoth(entry.groupKey), entry.label, entry.group, entry.href];
    return labels.some((value) => value.toLowerCase().includes(needle));
  });
}
