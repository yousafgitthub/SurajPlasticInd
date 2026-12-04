import { cx } from "@/lib/cx";

type WrapProps = {
  children: React.ReactNode;
  minWidth?: string;
  className?: string;
};

/** Scrollable table shell for editable form line items (desktop row / mobile stacked). */
export function ErpLineTableWrap({ children, minWidth = "52rem", className }: WrapProps) {
  return (
    <div className={cx("erp-line-table-wrap", className)}>
      <table className="erp-line-table" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export function ErpLineThead({ children }: { children: React.ReactNode }) {
  return <thead className="erp-line-table-head">{children}</thead>;
}

export function ErpLineTh({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
}) {
  return (
    <th
      scope="col"
      className={cx(
        align === "right" && "text-right",
        align === "center" && "text-center",
      )}
    >
      {children}
    </th>
  );
}

export function ErpLineTbody({ children }: { children: React.ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function ErpLineTr({ children, className }: { children: React.ReactNode; className?: string }) {
  return <tr className={cx("erp-line-table-row", className)}>{children}</tr>;
}

export function ErpLineTd({
  children,
  label,
  align = "left",
}: {
  children: React.ReactNode;
  label?: string;
  align?: "left" | "right" | "center";
}) {
  return (
    <td
      className={cx(
        "erp-line-table-cell",
        align === "right" && "md:text-right",
        align === "center" && "md:text-center md:align-middle",
      )}
    >
      {label ? <span className="erp-line-mobile-label">{label}</span> : null}
      {children}
    </td>
  );
}