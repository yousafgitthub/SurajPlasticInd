import { useState } from "react";
import { Link, router } from "@inertiajs/react";
import { DetailPage } from "@/components/patterns/DetailPage";
import {
  ConfirmationDialog,
  DetailGrid,
  DetailPanel,
  OutlineButton,
  PrimaryButton,
  StatusBadge,
  Table,
  useToast,
} from "@/components/ui";
import { formatDisplayDate, formatKg, formatRs } from "@/lib/format"; 
import { t } from "@/lib/labels";
import { khataEntryTypeLabel, translateKhataDescription } from "@/lib/systemMessages";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { ServerReceiptDetail } from "./receivingServerTypes";

type Props = {
  receipt: ServerReceiptDetail;
  lots: { id: number; category?: string; color: string; sorted_state: string; available_kg: number }[];
  khata: { entry_type: string; amount: string | number; note: string; entry_date: string }[];
};

function sortedStateLabel(state: string) {
  if (state === "sorted") return t("sorted");
  if (state === "unsorted") return t("unsorted");
  return state;
}

export function ReceivingDetailMysql({ receipt, lots, khata }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <>
      <DetailPage
        title={receipt.number}
        description={t("receiptDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("wastePurchase"), href: "/raw-material/receiving" },
          { label: receipt.number },
        ]}
        meta={<StatusBadge status={receipt.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {receipt.status === "draft" ? (
              <PrimaryButton href={`/raw-material/receiving/${receipt.id}/edit`}>{t("editDraft")}</PrimaryButton>
            ) : null}
            {receipt.status === "draft" ? (
              <OutlineButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/raw-material/receiving/${receipt.id}/post`, {}, { onSuccess: () => toast.push({ tone: "success", title: t("confirmed") }) })
                }
              >
                {t("confirmReceipt")}
              </OutlineButton>
            ) : null}
            {receipt.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelReceipt")}
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">{t("mysqlRecord").replace("{id}", String(receipt.id))}</p>
        <DetailPanel title={t("summary")}>
          <DetailGrid
            items={[
              { label: t("date"), value: formatDisplayDate(receipt.date) },
              {
                label: t("supplier"),
                value: (
                  <Link href={`/people/khata?person=${receipt.personId}`} className="text-brand-emerald hover:underline">
                    {receipt.personName ?? "—"}
                  </Link>
                ),
              },
              { label: t("vehicleRef"), value: receipt.vehicleRef || "—" },
              { label: t("totalKg"), value: `${formatKg(receipt.totalKg)} ${t("kg")}` },
              { label: t("totalValue"), value: formatRs(receipt.totalAmount) },
              { label: t("paid"), value: formatRs(receipt.paidAmount) },
              { label: t("stillToPay"), value: formatRs(receipt.outstandingAmount) },
            ]}
          />
        </DetailPanel>

        <DetailPanel title={t("materialLines")}>
          <Table>
            <thead>
              <tr>
                <th>{t("material")}</th>
                <th>{t("color")}</th>
                <th>{t("state")}</th>
                <th className="text-right">{t("kg")}</th>
                <th className="text-right">{t("rate")}</th>
                <th className="text-right">{t("amount")}</th>
              </tr>
            </thead>
            <tbody>
              {receipt.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.categoryName}</td>
                  <td>{line.color}</td>
                  <td className="capitalize">{sortedStateLabel(line.sortedState)}</td>
                  <td className="text-right">{formatKg(line.qtyKg)}</td>
                  <td className="text-right">{formatRs(line.ratePerKg)}</td>
                  <td className="text-right">{formatRs(line.amount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </DetailPanel>

        {lots.length > 0 && (
          <DetailPanel title={t("stockLots")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("material")}</th>
                  <th>{t("color")}</th>
                  <th>{t("state")}</th>
                  <th className="text-right">{t("availableKgShort")}</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => (
                  <tr key={lot.id}>
                    <td>{lot.category}</td>
                    <td>{lot.color}</td>
                    <td className="capitalize">{sortedStateLabel(lot.sorted_state)}</td>
                    <td className="text-right">{formatKg(lot.available_kg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
        )}

        {khata.length > 0 && (
          <DetailPanel title={t("khataEntries")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("type")}</th>
                  <th className="text-right">{t("amount")}</th>
                  <th>{t("note")}</th>
                </tr>
              </thead>
              <tbody>
                {khata.map((entry, i) => (
                  <tr key={i}>
                    <td>{khataEntryTypeLabel(entry.entry_type)}</td>
                    <td className="text-right">{formatRs(Number(entry.amount))}</td>
                    <td>{translateKhataDescription(entry.note)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
        )}
      </DetailPage>

      <ConfirmationDialog
        open={confirmCancel}
        title={t("cancelReceiptQuestion")}
        description={t("cancelReceiptHelp")}
        confirmLabel={t("cancelReceipt")}
        tone="danger"
        busy={busy}
        onConfirm={() => router.post(`/raw-material/receiving/${receipt.id}/cancel`)}
        onCancel={() => setConfirmCancel(false)}
      />
    </>
  );
}
