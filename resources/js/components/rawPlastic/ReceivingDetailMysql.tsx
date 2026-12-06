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
import { formatKg, formatRs } from "@/lib/format";
import { useMutationBusy } from "@/lib/preventDuplicateSubmissions";
import type { ServerReceiptDetail } from "./receivingServerTypes";

type Props = {
  receipt: ServerReceiptDetail;
  lots: { id: number; category?: string; color: string; sorted_state: string; available_kg: number }[];
  khata: { entry_type: string; amount: string | number; note: string; entry_date: string }[];
};

export function ReceivingDetailMysql({ receipt, lots, khata }: Props) {
  const toast = useToast();
  const busy = useMutationBusy();
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <>
      <DetailPage
        title={receipt.number}
        description="Receipt, stock lots, and Khata entries from MySQL."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Plastic Receiving", href: "/raw-material/receiving" },
          { label: receipt.number },
        ]}
        meta={<StatusBadge status={receipt.status as "draft" | "posted" | "cancelled"} />}
        actions={
          <>
            {receipt.status === "draft" ? (
              <PrimaryButton href={`/raw-material/receiving/${receipt.id}/edit`}>Edit draft</PrimaryButton>
            ) : null}
            {receipt.status === "draft" ? (
              <OutlineButton
                type="button"
                processing={busy}
                onClick={() =>
                  router.post(`/raw-material/receiving/${receipt.id}/post`, {}, { onSuccess: () => toast.push({ tone: "success", title: "Posted" }) })
                }
              >
                Post receipt
              </OutlineButton>
            ) : null}
            {receipt.status !== "cancelled" ? (
              <OutlineButton type="button" onClick={() => setConfirmCancel(true)}>
                Cancel receipt
              </OutlineButton>
            ) : null}
          </>
        }
      >
        <p className="text-xs font-medium text-[#0f766e]">MySQL record #{receipt.id}</p>
        <DetailPanel title="Summary">
          <DetailGrid
            items={[
              { label: "Date", value: receipt.date },
              {
                label: "Supplier",
                value: (
                  <Link href={`/people/khata?person=${receipt.personId}`} className="text-brand-emerald hover:underline">
                    {receipt.personName ?? "—"}
                  </Link>
                ),
              },
              { label: "Vehicle / reference", value: receipt.vehicleRef || "—" },
              { label: "Total KG", value: `${formatKg(receipt.totalKg)} KG` },
              { label: "Total value", value: formatRs(receipt.totalAmount) },
              { label: "Paid", value: formatRs(receipt.paidAmount) },
              { label: "Outstanding", value: formatRs(receipt.outstandingAmount) },
            ]}
          />
        </DetailPanel>

        <DetailPanel title="Material lines">
          <Table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Color</th>
                <th>State</th>
                <th className="text-right">KG</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {receipt.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.categoryName}</td>
                  <td>{line.color}</td>
                  <td className="capitalize">{line.sortedState}</td>
                  <td className="text-right">{formatKg(line.qtyKg)}</td>
                  <td className="text-right">{formatRs(line.ratePerKg)}</td>
                  <td className="text-right">{formatRs(line.amount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </DetailPanel>

        {lots.length > 0 && (
          <DetailPanel title="Stock lots">
            <Table>
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Color</th>
                  <th>State</th>
                  <th className="text-right">Available KG</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => (
                  <tr key={lot.id}>
                    <td>{lot.category}</td>
                    <td>{lot.color}</td>
                    <td className="capitalize">{lot.sorted_state}</td>
                    <td className="text-right">{formatKg(lot.available_kg)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
        )}

        {khata.length > 0 && (
          <DetailPanel title="Khata entries">
            <Table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th className="text-right">Amount</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {khata.map((entry, i) => (
                  <tr key={i}>
                    <td className="capitalize">{entry.entry_type}</td>
                    <td className="text-right">{formatRs(Number(entry.amount))}</td>
                    <td>{entry.note}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </DetailPanel>
        )}
      </DetailPage>

      <ConfirmationDialog
        open={confirmCancel}
        title="Cancel receipt?"
        description="Posted receipts reverse stock and remove linked Khata rows. History is preserved."
        confirmLabel="Cancel receipt"
        tone="danger"
        busy={busy}
        onConfirm={() => router.post(`/raw-material/receiving/${receipt.id}/cancel`)}
        onCancel={() => setConfirmCancel(false)}
      />
    </>
  );
}