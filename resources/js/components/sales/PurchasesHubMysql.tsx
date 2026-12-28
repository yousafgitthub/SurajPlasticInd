import { Link } from "@inertiajs/react";
import { ListingPage } from "@/components/patterns/ListingPage";
import { EmptyState, OutlineButton, PrimaryButton, SummaryCard, Table } from "@/components/ui";
import { formatKg, formatRs } from "@/lib/format";
import { t } from "@/lib/labels";

type PurchaseRow = {
  id: number;
  number: string;
  personName: string;
  totalKg: number;
  outstandingAmount: number;
};

type Props = {
  receipts: PurchaseRow[];
  danaPurchases: PurchaseRow[];
  summaries: {
    receiptCount: number;
    danaCount: number;
    plasticOutstanding: number;
    danaOutstanding: number;
  };
};

export function PurchasesHubMysql({ receipts, danaPurchases, summaries }: Props) {
  return (
    <ListingPage
      title={t("purchases")}
      description={t("purchasesHelp")}
      breadcrumbs={[
        { label: t("home"), href: "/" },
        { label: t("salesAndPurchases") },
        { label: t("purchases") },
      ]}
      exportPayload={{
        fileName: "purchases",
        title: t("purchases"),
        headers: [t("type"), t("document"), t("supplier"), t("kg"), t("stillToPay")],
        rows: [
          ...receipts.map((row) => [t("wastePurchase"), row.number, row.personName, row.totalKg, row.outstandingAmount]),
          ...danaPurchases.map((row) => [t("danaPurchaseAction"), row.number, row.personName, row.totalKg, row.outstandingAmount]),
        ],
      }}
      actions={
        <>
          <OutlineButton href="/raw-material/receiving/new">{t("newWastePurchase")}</OutlineButton>
          <OutlineButton href="/dana/purchases/new">{t("newDanaPurchase")}</OutlineButton>
        </>
      }
      summaries={
        <>
          <SummaryCard label={t("plasticReceipts")} value={String(summaries.receiptCount)} />
          <SummaryCard label={t("danaPurchases")} value={String(summaries.danaCount)} tone="blue" />
          <SummaryCard label={t("openPlasticPayable")} value={formatRs(summaries.plasticOutstanding)} tone="danger" />
          <SummaryCard label={t("openDanaPayable")} value={formatRs(summaries.danaOutstanding)} tone="warning" />
        </>
      }
    >
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{t("recentPlasticReceiving")}</h2>
            <Link href="/raw-material/receiving" className="text-sm text-brand-emerald hover:underline">
              {t("openModule")}
            </Link>
          </div>
          <Table>
            <thead>
              <tr>
                <th>{t("receipt")}</th>
                <th>{t("supplier")}</th>
                <th className="text-right">{t("kg")}</th>
                <th className="text-right">{t("stillToPay")}</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((receipt) => (
                <tr key={receipt.id}>
                  <td>
                    <Link href={`/raw-material/receiving/${receipt.id}`} className="text-brand-emerald hover:underline">
                      {receipt.number}
                    </Link>
                  </td>
                  <td>{receipt.personName}</td>
                  <td className="text-right">{formatKg(receipt.totalKg)}</td>
                  <td className="text-right">{formatRs(receipt.outstandingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!receipts.length ? (
            <EmptyState
              compact
              title={t("noPostedPlasticReceipts")}
              description={t("noPostedPlasticReceiptsHelp")}
              action={<PrimaryButton href="/raw-material/receiving/new" size="sm">{t("newWastePurchase")}</PrimaryButton>}
            />
          ) : null}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{t("recentDanaPurchases")}</h2>
            <Link href="/dana/purchases" className="text-sm text-brand-emerald hover:underline">
              {t("openModule")}
            </Link>
          </div>
          <Table>
            <thead>
              <tr>
                <th>{t("purchase")}</th>
                <th>{t("supplier")}</th>
                <th className="text-right">{t("kg")}</th>
                <th className="text-right">{t("stillToPay")}</th>
              </tr>
            </thead>
            <tbody>
              {danaPurchases.map((purchase) => (
                <tr key={purchase.id}>
                  <td>
                    <Link href={`/dana/purchases/${purchase.id}`} className="text-brand-emerald hover:underline">
                      {purchase.number}
                    </Link>
                  </td>
                  <td>{purchase.personName}</td>
                  <td className="text-right">{formatKg(purchase.totalKg)}</td>
                  <td className="text-right">{formatRs(purchase.outstandingAmount)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          {!danaPurchases.length ? (
            <EmptyState
              compact
              title={t("noPostedDanaPurchases")}
              description={t("noPostedDanaPurchasesHelp")}
              action={<PrimaryButton href="/dana/purchases/new" size="sm">{t("newDanaPurchase")}</PrimaryButton>}
            />
          ) : null}
        </section>
      </div>
    </ListingPage>
  );
}
