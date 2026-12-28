import { Link } from "@inertiajs/react";
import { formatKgQty } from "@/lib/format";
import { t } from "@/lib/labels";

export type LowStockItem = {
  label: string;
  kg: number;
  href: string;
};

export function LowStockAlert({ items }: { items: LowStockItem[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="low-stock-alert" role="status">
      <p className="low-stock-alert-title">{t("stockIsEmpty")}</p>
      <p className="low-stock-alert-copy">{t("stockIsEmptyHelp")}</p>
      <ul className="low-stock-alert-list">
        {items.map((item) => (
          <li key={item.label}>
            <Link href={item.href} className="low-stock-alert-link">
              <span>{item.label}</span>
              <span className="tabular-nums">{formatKgQty(item.kg)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
