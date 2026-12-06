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
import { formatKg, formatPkr } from "@/lib/format";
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
        description="Purchased Dana lots and supplier khata for this document."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Dana Purchases", href: "/dana/purchases" },
          { label: purchase.number },
        ]}
        meta={<StatusBadge status={purchase.status} />}
        actions={
          <>
            {purchase.status === "draft" ? <PrimaryButton href={`/dana/purchases/${purchase.id}/edit`}>Edit draft</PrimaryButton> : null}
            {purchase.status === "draft" ? (
              <PrimaryButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/dana/purchases/${purchase.id}/post`, {}, {
                    onError: (errors) => toast.push({ tone: "danger", title: typeof errors.purchase === "string" ? errors.purchase : "Post failed." }),
                  })
                }
              >
                Post
              </PrimaryButton>
            ) : null}
            {purchase.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel purchase
              </OutlineButton>
            ) : null}
            <OutlineButton href="/dana/inventory">Dana inventory</OutlineButton>
          </>
        }
      >
        <div className="space-y-4">
          <DetailPanel title="Header">
            <DetailGrid
              items={[
                { label: "Date", value: purchase.date },
                { label: "Supplier", value: purchase.personName ?? "—" },
                { label: "Total KG", value: `${formatKg(purchase.totalKg)} KG` },
                { label: "Total value", value: formatPkr(purchase.totalAmount) },
                { label: "Paid", value: formatPkr(purchase.paidAmount) },
                { label: "Outstanding", value: formatPkr(purchase.outstandingAmount) },
              ]}
            />
          </DetailPanel>
          <DetailPanel title="Lines">
            <Table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Color</th>
                  <th className="text-right">Bags</th>
                  <th className="text-right">KG</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Amount</th>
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
          <DetailPanel title="Stock movements">
            {movements.length === 0 ? (
              <p className="text-sm text-brand-muted">No stock movements until the purchase is posted.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">KG</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((move) => (
                    <tr key={move.id}>
                      <td>{move.type}</td>
                      <td>{move.note}</td>
                      <td className="text-right tabular-nums">{formatKg(move.qtyKg)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </DetailPanel>
          <DetailPanel title="Khata">
            {khata.length === 0 ? (
              <p className="text-sm text-brand-muted">No khata rows until a non-zero purchase is posted.</p>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {khata.map((entry, index) => (
                    <tr key={`${entry.entry_type}-${index}`}>
                      <td>{entry.entry_type}</td>
                      <td>{entry.note}</td>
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
        title="Cancel this Dana purchase?"
        description="Posted stock and khata rows will be reversed if the purchased Dana has not been consumed."
        confirmLabel="Cancel purchase"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          router.post(`/dana/purchases/${purchase.id}/cancel`, {}, {
            onError: (errors) => toast.push({ tone: "danger", title: typeof errors.purchase === "string" ? errors.purchase : "Cancel failed." }),
          });
        }}
      />
    </>
  );
}
