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
import type { DanaBatchDetail, DanaMovementRow } from "./danaProductionTypes";

export function ProductionDetailMysql({ batch, movements }: { batch: DanaBatchDetail; movements: DanaMovementRow[] }) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const formError = undefined;

  const cancel = () => {
    router.post(
      `/dana/production/${batch.id}/cancel`,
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
        description={t("danaBatchDetailHelp")}
        breadcrumbs={[
          { label: t("home"), href: "/" },
          { label: t("danaProduction"), href: "/dana/production" },
          { label: batch.number },
        ]}
        meta={<StatusBadge status={batch.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {batch.status === "draft" ? <PrimaryButton href={`/dana/production/${batch.id}/edit`}>{t("editDraft")}</PrimaryButton> : null}
            {batch.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/dana/production/${batch.id}/post`, {}, { onError: (errors) => toast.push({ tone: "danger", title: typeof errors.batch === "string" ? uiErrorMessage(errors.batch, t("couldNotSaveBatch")) : t("couldNotSaveBatch") }) })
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
            <OutlineButton href="/dana/inventory">{t("danaInventory")}</OutlineButton>
          </>
        }
      >
        {formError ? <p className="mb-3 text-sm text-brand-danger">{formError}</p> : null}
        <div className="space-y-4">
          <DetailPanel title={t("basicDetails")}>
            <DetailGrid
              items={[
                { label: t("date"), value: formatDisplayDate(batch.date) },
                { label: t("hall"), value: batch.hallName ?? "—" },
                { label: t("operator"), value: batch.operator || "—" },
                { label: t("shift"), value: batch.shift || "—" },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("totals")}>
            <DetailGrid
              items={[
                { label: t("input"), value: `${formatKg(batch.totalInputKg)} ${t("kg")}` },
                { label: t("goodOutput"), value: `${formatKg(batch.totalGoodOutputKg)} ${t("kg")}` },
                { label: t("scrap"), value: `${formatKg(batch.totalWasteKg)} ${t("kg")}` },
                { label: t("differenceInKg"), value: `${formatKg(batch.unaccountedKg)} ${t("kg")}` },
              ]}
            />
          </DetailPanel>
          <DetailPanel title={t("rawPlasticInputs")}>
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
          <DetailPanel title={t("goodDanaOutputs")}>
            <Table>
              <thead>
                <tr>
                  <th>{t("type")}</th>
                  <th>{t("color")}</th>
                  <th className="text-right">{t("kg")}</th>
                </tr>
              </thead>
              <tbody>
                {batch.outputs.map((line) => (
                  <tr key={line.id}>
                    <td>{line.categoryName}</td>
                    <td>{line.color}</td>
                    <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
          <DetailPanel title={t("scrap")}>
            {batch.wastes.length === 0 ? (
              <p className="text-sm text-brand-muted">{t("noScrapOnBatch")}</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>{t("type")}</th>
                    <th className="text-right">{t("kg")}</th>
                  </tr>
                </thead>
                <tbody>
                  {batch.wastes.map((line) => (
                    <tr key={line.id}>
                      <td>{line.categoryName}</td>
                      <td className="text-right tabular-nums">{formatKg(line.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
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
        title={t("cancelDanaBatchQuestion")}
        description={t("cancelDanaBatchHelp")}
        confirmLabel={t("cancelBatch")}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancel}
      />
    </>
  );
}
