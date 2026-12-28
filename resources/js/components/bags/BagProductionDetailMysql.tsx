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
import { formatDisplayDate, formatKg } from "@/lib/format";
import { t } from "@/lib/labels";
import { stockMoveTypeLabel, translateStockNote, uiErrorMessage } from "@/lib/systemMessages";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { BagBatchDetail, BagMovementRow } from "./bagProductionTypes";

export function BagProductionDetailMysql({
  batch,
  movements,
}: {
  batch: BagBatchDetail;
  movements: BagMovementRow[];
}) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const cancel = () => {
    router.post(
      `/bags/production/${batch.id}/cancel`,
      {},
      {
        onError: (errors) => {
          const message = typeof errors.batch === "string" ? uiErrorMessage(errors.batch, t("couldNotCancel")) : t("couldNotCancel");
          toast.push({ tone: "danger", title: t("couldNotCancel"), description: message });
        },
      },
    );
  };

  return (
    <>
      <DetailPage
        title={batch.number}
        description={t("bagBatchDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("bagProduction"), href: "/bags/production" },
          { label: batch.number },
        ]}
        meta={<StatusBadge status={batch.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {batch.status === "draft" ? <PrimaryButton href={`/bags/production/${batch.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {batch.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/bags/production/${batch.id}/post`, {}, {
                    onError: (errors) =>
                      toast.push({
                        tone: "danger",
                        title: typeof errors.batch === "string" ? uiErrorMessage(errors.batch, t("couldNotSaveBatch")) : t("couldNotSaveBatch"),
                      }),
                  })
                }
              >
                {t("confirmBatch")}
              </PrimaryButton>
            ) : null}
            {batch.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                {t("cancelBatch")}
              </OutlineButton>
            ) : null}
            <OutlineButton href="/bags/finished">{t("finishedStock")}</OutlineButton>
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title={t("basicDetails")}>
            <DetailGrid
              items={[
                { label: t("date"), value: formatDisplayDate(batch.date) },
                { label: t("product"), value: batch.productName ?? "—" },
                { label: t("hall"), value: batch.hallName ?? "—" },
                { label: t("machine"), value: batch.machineName ?? "—" },
                { label: t("operator"), value: batch.operator || "—" },
                { label: t("shift"), value: batch.shift || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("totals")}>
            <DetailGrid
              items={[
                { label: t("kgUsed"), value: `${formatKg(batch.totalDanaKg)} ${t("kg")}` },
                { label: t("finishedBags"), value: `${formatKg(batch.finishedKg)} ${t("kg")}` },
                { label: t("productionDifferenceKg"), value: `${formatKg(batch.differenceKg ?? batch.finishedKg - batch.totalDanaKg)} ${t("kg")}` },
                { label: t("productionWasteKg"), value: `${formatKg(batch.wasteKg)} ${t("kg")}` },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("danaInputs")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("lot")}</th>
                  <th className="text-right">{t("kg")}</th>
                </tr>
              </thead>
              <tbody>
                {batch.inputs.map((line) => (
                  <tr key={line.id}>
                    <td>{line.lotLabel}</td>
                    <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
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
        </div>
      </DetailPage>
      <ConfirmationDialog
        open={confirmCancel}
        title={t("cancelBagBatchQuestion")}
        description={t("cancelBagBatchHelp")}
        confirmLabel={t("cancelBatch")}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancel}
      />
    </>
  );
}
