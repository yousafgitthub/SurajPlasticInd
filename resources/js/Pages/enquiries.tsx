import { Head, router } from "@inertiajs/react";
import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/labels";
import { PageHeader } from "@/components/shell/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { OutlineButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListExcelButton } from "@/components/ui/ListExcelButton";
import { Table } from "@/components/ui/Table";

type EnquiryRow = {
  id: number;
  type: string;
  customerName: string;
  companyName: string | null;
  phone: string;
  email: string | null;
  productType: string | null;
  productRequirement: string | null;
  quantity: string | null;
  message: string | null;
  createdAt: string | null;
};

export default function EnquiriesPage({ enquiries }: { enquiries: EnquiryRow[] }) {
  const [pendingDelete, setPendingDelete] = useState<EnquiryRow | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div>
      <Head title={t("websiteEnquiries")} />
      <PageHeader
        title={t("websiteEnquiries")}
        description={t("websiteEnquiriesHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("websiteEnquiries") },
        ]}
        actions={
          <ListExcelButton
            payload={{
              fileName: "website-enquiries",
              title: t("websiteEnquiries"),
              headers: [t("received"), t("type"), t("customer"), t("company"), t("phone"), t("email"), t("product"), t("quantity"), t("message")],
              rows: enquiries.map((row) => [
                row.createdAt ? formatDateTime(row.createdAt) : "—",
                row.type === "quote" ? t("quote") : t("contact"),
                row.customerName,
                row.companyName ?? "—",
                row.phone,
                row.email ?? "—",
                row.productType ?? "—",
                row.quantity ?? "—",
                row.message ?? "—",
              ]),
            }}
          />
        }
      />
      {enquiries.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title={t("noEnquiries")}
            description={t("enquiriesEmptyHelp")}
          />
        </div>
      ) : (
        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th>{t("received")}</th>
                <th>{t("type")}</th>
                <th>{t("customer")}</th>
                <th>{t("contact")}</th>
                <th>{t("requirement")}</th>
                <th>{t("message")}</th>
                <th>{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((enquiry) => (
                <tr key={enquiry.id}>
                  <td className="whitespace-nowrap text-sm">{enquiry.createdAt ? formatDateTime(enquiry.createdAt) : "—"}</td>
                  <td>
                    <StatusBadge
                      status={enquiry.type === "quote" ? "posted" : "pending"}
                      label={enquiry.type === "quote" ? t("quote") : t("contact")}
                    />
                  </td>
                  <td>
                    <div className="font-medium">{enquiry.customerName}</div>
                    {enquiry.companyName ? <div className="text-sm text-brand-muted">{enquiry.companyName}</div> : null}
                  </td>
                  <td className="text-sm">
                    <div>{enquiry.phone}</div>
                    {enquiry.email ? <div className="text-brand-muted">{enquiry.email}</div> : null}
                  </td>
                  <td className="max-w-xs text-sm">
                    {enquiry.productType ? <div>{enquiry.productType}</div> : null}
                    {enquiry.quantity ? <div className="text-brand-muted">{enquiry.quantity}</div> : null}
                    {enquiry.productRequirement ? (
                      <EnquiryText text={enquiry.productRequirement} />
                    ) : null}
                    {!enquiry.productType && !enquiry.quantity && !enquiry.productRequirement ? "—" : null}
                  </td>
                  <td className="max-w-sm text-sm">
                    {enquiry.message ? <EnquiryText text={enquiry.message} /> : "—"}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <OutlineButton
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setBusy(true);
                          router.post(`/enquiries/${enquiry.id}/spam`, {}, { onFinish: () => setBusy(false) });
                        }}
                      >
                        {t("markAsSpam")}
                      </OutlineButton>
                      <OutlineButton type="button" size="sm" disabled={busy} onClick={() => setPendingDelete(enquiry)}>
                        {t("delete")}
                      </OutlineButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      <ConfirmationDialog
        open={pendingDelete !== null}
        title={t("deleteEnquiry")}
        description={
          pendingDelete
            ? `${pendingDelete.customerName}${pendingDelete.phone ? ` · ${pendingDelete.phone}` : ""}. ${t("deleteEnquiryHelp")}`
            : t("deleteEnquiryHelp")
        }
        cancelLabel={t("keepEnquiry")}
        confirmLabel={t("deleteEnquiryConfirm")}
        tone="danger"
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          setBusy(true);
          router.post(`/enquiries/${pendingDelete.id}/delete`, {}, {
            onFinish: () => {
              setBusy(false);
              setPendingDelete(null);
            },
          });
        }}
      />
    </div>
  );
}

function EnquiryText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 140 || text.split("\n").length > 2;

  return (
    <div>
      <p className={expanded ? "whitespace-pre-wrap" : "enquiry-clamp"}>{text}</p>
      {long ? (
        <button type="button" className="enquiry-show-more" onClick={() => setExpanded((open) => !open)}>
          {expanded ? t("showLess") : t("showMore")}
        </button>
      ) : null}
    </div>
  );
}
