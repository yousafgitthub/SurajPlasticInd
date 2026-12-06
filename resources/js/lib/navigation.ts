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
  Globe,
  LayoutDashboard,
  LineChart,
  Package,
  PackageCheck,
  PieChart,
  Receipt,
  Recycle,
  ScrollText,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  group: string;
  /** True when the screen is only a shell placeholder. The route is real; the workflow is not. */
  pending: boolean;
  /** Open in a new browser tab (public website, external links). */
  openInNewTab?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

function item(
  group: string,
  label: string,
  href: string,
  icon: LucideIcon,
  pending = true,
  openInNewTab = false,
): NavItem {
  return { group, label, href, icon, pending, openInNewTab };
}

export const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      item("Overview", "Dashboard", "/", LayoutDashboard, false),
      item("Overview", "Frontend Website", "/website", Globe, false, true),
    ],
  },
  {
    label: "Raw Material",
    items: [
      item("Raw Material", "Plastic Receiving", "/raw-material/receiving", Package, false),
      item("Raw Material", "Plastic Sorting", "/raw-material/sorting", Filter, false),
      item("Raw Material", "Raw Plastic Stock", "/raw-material/stock", Boxes, false),
    ],
  },
  {
    label: "Dana Operations",
    items: [
      item("Dana Operations", "Dana Production", "/dana/production", Factory, false),
      item("Dana Operations", "Dana Inventory", "/dana/inventory", Warehouse, false),
      item("Dana Operations", "Dana Purchases", "/dana/purchases", ShoppingCart, false),
    ],
  },
  {
    label: "Waste Management",
    items: [
      item("Waste Management", "Waste Register", "/waste/register", ScrollText),
      item("Waste Management", "Waste Stock", "/waste/stock", Recycle),
    ],
  },
  {
    label: "Bag Production",
    items: [
      item("Bag Production", "Bag Production", "/bags/production", ShoppingBag, false),
      item("Bag Production", "Finished Stock", "/bags/finished", PackageCheck, false),
    ],
  },
  {
    label: "Sales & Purchases",
    items: [
      item("Sales & Purchases", "Customer Orders", "/sales/orders", ClipboardList, false),
      item("Sales & Purchases", "Sales Invoices", "/sales/invoices", FileText, false),
      item("Sales & Purchases", "Purchases", "/purchases", Receipt, false),
    ],
  },
  {
    label: "People & Finance",
    items: [
      item("People & Finance", "Khata", "/people/khata", Users, false),
      item("People & Finance", "Workers", "/people/operators", HardHat, false),
      item("People & Finance", "Payroll", "/people/payroll", Banknote, false),
      item("People & Finance", "Expenses", "/people/expenses", Wallet, false),
      item("People & Finance", "Daily Closing", "/people/daily-closing", CalendarCheck, false),
    ],
  },
  {
    label: "Reports",
    items: [
      item("Reports", "All Reports", "/reports", BarChart3, false),
      item("Reports", "Stock Reports", "/reports/stock", Boxes, false),
      item("Reports", "Production Reports", "/reports/production", LineChart, false),
      item("Reports", "Financial Reports", "/reports/financial", PieChart, false),
    ],
  },
];

export const settingsItem: NavItem = item("Settings", "Settings", "/settings", Settings, false);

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
    return (
      entry.label.toLowerCase().includes(needle) ||
      entry.group.toLowerCase().includes(needle)
    );
  });
}
