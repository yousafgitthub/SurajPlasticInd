import { useState } from "react";
import { router } from "@inertiajs/react";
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
import { formatDisplayDate, formatKg, formatPkr } from "@/lib/format";
import { t } from "@/lib/labels";
import { khataEntryTypeLabel, stockMoveTypeLabel, translateKhataDescription, translateStockNote, uiErrorMessage } from "@/lib/systemMessages";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";

type PurchaseDetail = {
  id: number;
  number: string;
  date: string;
  personName?: string;
  totalKg: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
  lines: { id: number; categoryName?: string; color: string; qtyBags?: number; qtyKg: number; ratePerKg: number; amount: number }[];
};

export function PurchaseDetailMysql({
  purchase,
  movements,
  khata,
}: {
  purchase: PurchaseDetail;
  movements: { id: number; type: string; qtyKg: number; note: string }[];
  khata: { entry_type: string; amount: number; note: string }[];
}) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <>
      <DetailPage
        title={purchase.number}
        description={t("purchaseDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("danaPurchases"), href: "/dana/purchases" },
          { label: purchase.number },
        ]}
        meta={<StatusBadge status={purchase.status} />}
        actions={
          <>
            {purchase.status === "draft" ? <PrimaryButton href={`/dana/purchases/${purchase.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {purchase.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/dana/purchases/${purchase.id}/post`, {}, {
                    onError: (errors) => toast.push({ tone: "danger", title: typeof errors.purchase === "string" ? uiErrorMessage(errors.purchase, t("couldNotSavePurchase")) : t("couldNotSavePurchase") }),
                  })
                }
              >
                {t("confirmPurchase")}
              </PrimaryButton>
            ) : null}
            {purchase.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelPurchase")}
              </OutlineButton>
            ) : null}
            <OutlineButton href="/dana/inventory">{t("danaInventory")}</OutlineButton>
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title={t("basicDetails")}>
            <DetailGrid
              items={[
                { label: t("date"), value: formatDisplayDate(purchase.date) },
                { label: t("supplier"), value: purchase.personName ?? "—" },
                { label: t("totalKg"), value: `${formatKg(purchase.totalKg)} ${t("kg")}` },
                { label: t("totalValue"), value: formatPkr(purchase.totalAmount) },
                { label: t("paid"), value: formatPkr(purchase.paidAmount) },
                { label: t("stillToPay"), value: formatPkr(purchase.outstandingAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("items")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("type")}</th>
                  <th>{t("color")}</th>
                  <th className="text-right">{t("bags")}</th>
                  <th className="text-right">{t("kg")}</th>
                  <th className="text-right">{t("rate")}</th>
                  <th className="text-right">{t("amount")}</th>
                </tr>
              </thead>
              <tbody>
                {purchase.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.categoryName}</td>
                    <td>{line.color}</td>
                    <td className="text-right tabular-nums">{line.qtyBags ?? 0}</td>
                    <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.ratePerKg)}</td>
                    <td className="text-right tabular-nums">{formatPkr(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title={t("stockMovements")}>
            {movements.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noMovementsUntilPosted")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th>{t("note")}</th>
                    <th className="text-right">{t("kg")}</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((move) => (
                    <tr key={move.id}>
                      <td>{stockMoveTypeLabel(move.type)}</td>
                      <td>{translateStockNote(move.note)}</td>
                      <td className="text-right tabular-nums">{formatKg(move.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
          <DetailPanel title={t("khata")}>
            {khata.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noKhataUntilPosted")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th>{t("note")}</th>
                    <th className="text-right">{t("amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry, index) => (
                    <tr key={`${entry.entry_type}-${index}`}>
                      <td>{khataEntryTypeLabel(entry.entry_type)}</td>
                      <td>{translateKhataDescription(entry.note)}</td>
                      <td className="text-right tabular-nums">{formatPkr(Number(entry.amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title={t("cancelPurchaseQuestion")}
        description={t("cancelPurchaseHelp")}
        confirmLabel={t("cancelPurchase")}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/dana/purchases/${purchase.id}/cancel`, {}, {
            onError: (errors) => toast.push({ tone: "danger", title: typeof errors.purchase === "string" ? uiErrorMessage(errors.purchase, t("couldNotCancel")) : t("couldNotCancel") }),
          });
        }}
      />
    </>
  );
}
