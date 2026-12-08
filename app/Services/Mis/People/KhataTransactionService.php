<?php

namespace App\Services\Mis\People;

use App\Models\Mis\KhataEntry;

final class KhataTransactionService
{
    public const RemainingSql = "COALESCE(SUM(CASE
        WHEN entry_type IN ('payable','receivable') THEN amount
        WHEN entry_type IN ('payment','receipt') THEN -amount
        ELSE 0 END), 0)";

    public const ReceivableRemainingSql = "COALESCE(SUM(CASE
        WHEN entry_type = 'receivable' THEN amount
        WHEN entry_type = 'receipt' THEN -amount
        ELSE 0 END), 0)";

    public const PayableRemainingSql = "COALESCE(SUM(CASE
        WHEN entry_type = 'payable' THEN amount
        WHEN entry_type = 'payment' THEN -amount
        ELSE 0 END), 0)";

    public const TotalSql = "COALESCE(SUM(CASE WHEN entry_type IN ('payable','receivable') THEN amount ELSE 0 END), 0)";

    public const PaidSql = "COALESCE(SUM(CASE WHEN entry_type IN ('payment','receipt') THEN amount ELSE 0 END), 0)";

    /**
     * @return array{total: float, paid: float, remaining: float, receivableRemaining: float, payableRemaining: float}
     */
    public function totals(int $personId): array
    {
        $row = KhataEntry::query()
            ->where('person_id', $personId)
            ->selectRaw(self::TotalSql.' as total')
            ->selectRaw(self::PaidSql.' as paid')
            ->selectRaw(self::ReceivableRemainingSql.' as receivable_remaining')
            ->selectRaw(self::PayableRemainingSql.' as payable_remaining')
            ->first();

        $receivable = round((float) ($row?->receivable_remaining ?? 0), 2);
        $payable = round((float) ($row?->payable_remaining ?? 0), 2);

        return [
            'total' => round((float) ($row?->total ?? 0), 2),
            'paid' => round((float) ($row?->paid ?? 0), 2),
            'receivableRemaining' => $receivable,
            'payableRemaining' => $payable,
            'remaining' => round(max($receivable, 0) + max($payable, 0), 2),
        ];
    }

    /**
     * Posted money movements only, newest first.
     *
     * @return list<array{date: string, description: string, amount: float, href: string|null}>
     */
    public function payments(int $personId): array
    {
        return KhataEntry::query()
            ->where('person_id', $personId)
            ->whereIn('entry_type', ['payment', 'receipt'])
            ->orderByDesc('entry_date')
            ->orderByDesc('id')
            ->get(['id', 'entry_date', 'entry_type', 'amount', 'reference_type', 'reference_id'])
            ->map(fn (KhataEntry $entry) => [
                'date' => $entry->entry_date->format('Y-m-d'),
                'description' => $entry->entry_type === 'receipt' ? 'Payment received' : 'Payment',
                'amount' => (float) $entry->amount,
                'href' => $this->hrefFor((string) $entry->reference_type, (string) $entry->reference_id),
            ])
            ->all();
    }

    private function hrefFor(string $type, string $id): ?string
    {
        if ($id === '') {
            return null;
        }

        return match ($type) {
            'payment_doc' => '/sales/payments/'.$id,
            'sales_invoice' => '/sales/invoices/'.$id,
            'plastic_receipt' => '/raw-material/receiving/'.$id,
            'dana_purchase' => '/dana/purchases/'.$id,
            'payroll' => '/people/payroll/'.$id,
            default => null,
        };
    }
}
