<?php

namespace App\Services\Mis\People;

use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Support\Mis\MisMath;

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

    public const CustomerSalesSql = "COALESCE(SUM(CASE WHEN entry_type = 'receivable' THEN amount ELSE 0 END), 0)";

    public const CustomerReceivedSql = "COALESCE(SUM(CASE WHEN entry_type = 'receipt' THEN amount ELSE 0 END), 0)";

    public const SupplierPurchasesSql = "COALESCE(SUM(CASE WHEN entry_type = 'payable' THEN amount ELSE 0 END), 0)";

    public const SupplierPaidSql = "COALESCE(SUM(CASE WHEN entry_type = 'payment' THEN amount ELSE 0 END), 0)";

    /**
     * @return array{
     *   total: float,
     *   paid: float,
     *   remaining: float,
     *   receivableRemaining: float,
     *   payableRemaining: float,
     *   customerAccount: array{totalSales: float, totalReceived: float, receivable: float},
     *   supplierAccount: array{totalPurchases: float, totalPaid: float, payable: float}
     * }
     */
    public function totals(int $personId): array
    {
        $row = KhataEntry::query()
            ->where('person_id', $personId)
            ->selectRaw(self::TotalSql.' as total')
            ->selectRaw(self::PaidSql.' as paid')
            ->selectRaw(self::ReceivableRemainingSql.' as receivable_remaining')
            ->selectRaw(self::PayableRemainingSql.' as payable_remaining')
            ->selectRaw(self::CustomerSalesSql.' as customer_sales')
            ->selectRaw(self::CustomerReceivedSql.' as customer_received')
            ->selectRaw(self::SupplierPurchasesSql.' as supplier_purchases')
            ->selectRaw(self::SupplierPaidSql.' as supplier_paid')
            ->first();

        $receivable = round((float) ($row?->receivable_remaining ?? 0), 2);
        $payable = round((float) ($row?->payable_remaining ?? 0), 2);
        $customerSales = round((float) ($row?->customer_sales ?? 0), 2);
        $customerReceived = round((float) ($row?->customer_received ?? 0), 2);
        $supplierPurchases = round((float) ($row?->supplier_purchases ?? 0), 2);
        $supplierPaid = round((float) ($row?->supplier_paid ?? 0), 2);

        return [
            'total' => round((float) ($row?->total ?? 0), 2),
            'paid' => round((float) ($row?->paid ?? 0), 2),
            'receivableRemaining' => $receivable,
            'payableRemaining' => $payable,
            'remaining' => round(max($receivable, 0) + max($payable, 0), 2),
            'customerAccount' => [
                'totalSales' => $customerSales,
                'totalReceived' => $customerReceived,
                'receivable' => $receivable,
            ],
            'supplierAccount' => [
                'totalPurchases' => $supplierPurchases,
                'totalPaid' => $supplierPaid,
                'payable' => $payable,
            ],
        ];
    }

    /**
     * Posted money movements only, newest first.
     *
     * @return list<array{date: string, description: string, amount: float, href: string|null}>
     */
    public function payments(int $personId): array
    {
        return array_values(array_map(
            static fn (array $row) => [
                'date' => $row['date'],
                'description' => $row['typeLabel'],
                'amount' => $row['amount'],
                'href' => $row['href'],
            ],
            array_filter(
                $this->transactions($personId, 'payments'),
                static fn (array $row) => in_array($row['entryType'], ['payment', 'receipt'], true),
            ),
        ));
    }

    /**
     * Full person ledger with source-based labels. Filter only affects returned rows;
     * running balances and summaries always use the complete history.
     *
     * @param  'all'|'purchases'|'sales'|'payments'  $filter
     * @return list<array<string, mixed>>
     */
    public function transactions(int $personId, string $filter = 'all'): array
    {
        $filter = $this->normalizeFilter($filter);

        $entries = KhataEntry::query()
            ->where('person_id', $personId)
            ->orderBy('entry_date')
            ->orderBy('id')
            ->get([
                'id',
                'entry_date',
                'entry_type',
                'amount',
                'reference_type',
                'reference_id',
                'note',
            ]);

        if ($entries->isEmpty()) {
            return [];
        }

        $docs = $this->loadDocuments($entries);
        $customerRunning = 0.0;
        $supplierRunning = 0.0;
        $rows = [];

        foreach ($entries as $entry) {
            $classified = $this->classify($entry, $docs);
            $amount = (float) $entry->amount;
            $debit = in_array($entry->entry_type, ['receivable', 'payment'], true) ? $amount : 0.0;
            $credit = in_array($entry->entry_type, ['payable', 'receipt'], true) ? $amount : 0.0;

            if ($classified['account'] === 'customer') {
                $customerRunning = (float) MisMath::roundMoney($customerRunning + $debit - $credit);
                $runningBalance = $customerRunning;
            } else {
                // Supplier payable outstanding: purchases credit, payments debit.
                $supplierRunning = (float) MisMath::roundMoney($supplierRunning + $credit - $debit);
                $runningBalance = $supplierRunning;
            }

            $rows[] = [
                'id' => $entry->id,
                'date' => $entry->entry_date->format('Y-m-d'),
                'entryType' => $entry->entry_type,
                'referenceType' => (string) $entry->reference_type,
                'referenceId' => (string) $entry->reference_id,
                'voucherNumber' => $classified['voucherNumber'],
                'transactionType' => $classified['transactionType'],
                'typeLabel' => $classified['typeLabel'],
                'filterGroup' => $classified['filterGroup'],
                'account' => $classified['account'],
                'accountLabel' => $classified['account'] === 'customer' ? 'Customer' : 'Supplier',
                'description' => $classified['description'],
                'amount' => $amount,
                'debit' => $debit,
                'credit' => $credit,
                'runningBalance' => $runningBalance,
                'paymentStatus' => $classified['paymentStatus'],
                'href' => $this->hrefFor((string) $entry->reference_type, (string) $entry->reference_id),
            ];
        }

        $filtered = array_values(array_filter(
            $rows,
            fn (array $row) => $this->matchesFilter($row, $filter),
        ));

        // Newest first for the detail history.
        return array_reverse($filtered);
    }

    /**
     * Printable statement: full history (oldest first) with optional side + date filters.
     * Running balances always use the complete chronological ledger; side filter only
     * changes displayed rows and filtered totals. Customer and supplier stay separate.
     *
     * @param  array{side?: string, from?: string|null, to?: string|null}  $filters
     * @return array{
     *   transactions: list<array<string, mixed>>,
     *   opening: array{customerReceivable: float, supplierPayable: float},
     *   closing: array{customerReceivable: float, supplierPayable: float},
     *   periodTotals: array{debit: float, credit: float, count: int},
     *   filteredTotals: array{debit: float, credit: float, count: int},
     *   filters: array{side: string, from: string|null, to: string|null, sideLabel: string}
     * }
     */
    public function statement(int $personId, array $filters = []): array
    {
        $side = $this->normalizeSide((string) ($filters['side'] ?? 'all'));
        $from = $this->normalizeDate($filters['from'] ?? null);
        $to = $this->normalizeDate($filters['to'] ?? null);
        if ($from !== null && $to !== null && $from > $to) {
            [$from, $to] = [$to, $from];
        }

        $entries = KhataEntry::query()
            ->where('person_id', $personId)
            ->orderBy('entry_date')
            ->orderBy('id')
            ->get([
                'id',
                'entry_date',
                'entry_type',
                'amount',
                'reference_type',
                'reference_id',
                'note',
            ]);

        $docs = $entries->isEmpty() ? [] : $this->loadDocuments($entries);
        $customerRunning = 0.0;
        $supplierRunning = 0.0;
        $openingCustomer = 0.0;
        $openingSupplier = 0.0;
        $closingCustomer = 0.0;
        $closingSupplier = 0.0;
        $openingCaptured = $from === null;
        $periodRows = [];

        foreach ($entries as $entry) {
            $date = $entry->entry_date->format('Y-m-d');

            if (! $openingCaptured && $from !== null && $date >= $from) {
                $openingCustomer = $customerRunning;
                $openingSupplier = $supplierRunning;
                $openingCaptured = true;
            }

            $classified = $this->classify($entry, $docs);
            $amount = (float) $entry->amount;
            $debit = in_array($entry->entry_type, ['receivable', 'payment'], true) ? $amount : 0.0;
            $credit = in_array($entry->entry_type, ['payable', 'receipt'], true) ? $amount : 0.0;

            if ($classified['account'] === 'customer') {
                $customerRunning = (float) MisMath::roundMoney($customerRunning + $debit - $credit);
                $runningBalance = $customerRunning;
            } else {
                $supplierRunning = (float) MisMath::roundMoney($supplierRunning + $credit - $debit);
                $runningBalance = $supplierRunning;
            }

            $row = [
                'id' => $entry->id,
                'date' => $date,
                'entryType' => $entry->entry_type,
                'referenceType' => (string) $entry->reference_type,
                'referenceId' => (string) $entry->reference_id,
                'voucherNumber' => $classified['voucherNumber'],
                'transactionType' => $classified['transactionType'],
                'typeLabel' => $classified['typeLabel'],
                'filterGroup' => $classified['filterGroup'],
                'account' => $classified['account'],
                'accountLabel' => $classified['account'] === 'customer' ? 'Customer' : 'Supplier',
                'description' => $classified['description'],
                'amount' => $amount,
                'debit' => $debit,
                'credit' => $credit,
                'runningBalance' => $runningBalance,
                'paymentStatus' => $classified['paymentStatus'],
                'href' => $this->hrefFor((string) $entry->reference_type, (string) $entry->reference_id),
            ];

            $inRange = ($from === null || $date >= $from) && ($to === null || $date <= $to);
            if ($inRange) {
                $periodRows[] = $row;
            }

            if ($to === null || $date <= $to) {
                $closingCustomer = $customerRunning;
                $closingSupplier = $supplierRunning;
            }
        }

        if (! $openingCaptured) {
            // Every entry is before `from`, or there were no entries.
            $openingCustomer = $customerRunning;
            $openingSupplier = $supplierRunning;
            $closingCustomer = $customerRunning;
            $closingSupplier = $supplierRunning;
        }

        $periodDebit = 0.0;
        $periodCredit = 0.0;
        foreach ($periodRows as $row) {
            $periodDebit += (float) $row['debit'];
            $periodCredit += (float) $row['credit'];
        }

        $displayed = array_values(array_filter(
            $periodRows,
            fn (array $row) => $this->matchesSide($row, $side),
        ));

        $filteredDebit = 0.0;
        $filteredCredit = 0.0;
        foreach ($displayed as $row) {
            $filteredDebit += (float) $row['debit'];
            $filteredCredit += (float) $row['credit'];
        }

        return [
            'transactions' => $displayed,
            'opening' => [
                'customerReceivable' => round($openingCustomer, 2),
                'supplierPayable' => round($openingSupplier, 2),
            ],
            'closing' => [
                'customerReceivable' => round($closingCustomer, 2),
                'supplierPayable' => round($closingSupplier, 2),
            ],
            'periodTotals' => [
                'debit' => round($periodDebit, 2),
                'credit' => round($periodCredit, 2),
                'count' => count($periodRows),
            ],
            'filteredTotals' => [
                'debit' => round($filteredDebit, 2),
                'credit' => round($filteredCredit, 2),
                'count' => count($displayed),
            ],
            'filters' => [
                'side' => $side,
                'from' => $from,
                'to' => $to,
                'sideLabel' => match ($side) {
                    'debit' => 'Debit',
                    'credit' => 'Credit',
                    default => 'All Transactions',
                },
            ],
        ];
    }

    /**
     * @param  \Illuminate\Support\Collection<int, KhataEntry>  $entries
     * @return array<string, array<string, array{number: string, paymentStatus: string|null}>>
     */
    private function loadDocuments($entries): array
    {
        $idsByType = [];
        foreach ($entries as $entry) {
            $type = (string) $entry->reference_type;
            $id = (string) $entry->reference_id;
            if ($type === '' || $id === '') {
                continue;
            }
            $idsByType[$type][$id] = $id;
        }

        $docs = [];

        if (! empty($idsByType['dana_purchase'])) {
            DanaPurchase::query()
                ->whereIn('id', array_values($idsByType['dana_purchase']))
                ->get(['id', 'number', 'total_amount', 'paid_amount', 'outstanding_amount'])
                ->each(function (DanaPurchase $doc) use (&$docs) {
                    $docs['dana_purchase'][(string) $doc->id] = [
                        'number' => (string) $doc->number,
                        'paymentStatus' => $this->statusFromAmounts((float) $doc->total_amount, (float) $doc->paid_amount),
                    ];
                });
        }

        if (! empty($idsByType['plastic_receipt'])) {
            PlasticReceipt::query()
                ->whereIn('id', array_values($idsByType['plastic_receipt']))
                ->get(['id', 'number', 'total_amount', 'paid_amount', 'outstanding_amount'])
                ->each(function (PlasticReceipt $doc) use (&$docs) {
                    $docs['plastic_receipt'][(string) $doc->id] = [
                        'number' => (string) $doc->number,
                        'paymentStatus' => $this->statusFromAmounts((float) $doc->total_amount, (float) $doc->paid_amount),
                    ];
                });
        }

        if (! empty($idsByType['sales_invoice'])) {
            SalesInvoice::query()
                ->whereIn('id', array_values($idsByType['sales_invoice']))
                ->with(['lines:id,invoice_id,line_type'])
                ->get(['id', 'number', 'payment_status', 'total_amount', 'received_amount'])
                ->each(function (SalesInvoice $doc) use (&$docs) {
                    $types = $doc->lines
                        ->map(fn ($line) => ($line->line_type ?? 'bag') === 'dana' ? 'dana' : 'bag')
                        ->unique()
                        ->values()
                        ->all();
                    $saleKind = 'bag';
                    if (in_array('bag', $types, true) && in_array('dana', $types, true)) {
                        $saleKind = 'mixed';
                    } elseif (in_array('dana', $types, true)) {
                        $saleKind = 'dana';
                    }

                    $docs['sales_invoice'][(string) $doc->id] = [
                        'number' => (string) $doc->number,
                        'paymentStatus' => $doc->payment_status
                            ?: $this->statusFromAmounts((float) $doc->total_amount, (float) $doc->received_amount),
                        'saleKind' => $saleKind,
                    ];
                });
        }

        if (! empty($idsByType['payment_doc'])) {
            PaymentDocument::query()
                ->whereIn('id', array_values($idsByType['payment_doc']))
                ->get(['id', 'number', 'direction'])
                ->each(function (PaymentDocument $doc) use (&$docs) {
                    $docs['payment_doc'][(string) $doc->id] = [
                        'number' => (string) $doc->number,
                        'paymentStatus' => 'paid',
                        'direction' => (string) $doc->direction,
                    ];
                });
        }

        if (! empty($idsByType['payroll'])) {
            PayrollDocument::query()
                ->whereIn('id', array_values($idsByType['payroll']))
                ->get(['id', 'number', 'net_payable', 'paid_amount'])
                ->each(function (PayrollDocument $doc) use (&$docs) {
                    $docs['payroll'][(string) $doc->id] = [
                        'number' => (string) $doc->number,
                        'paymentStatus' => $this->statusFromAmounts((float) $doc->net_payable, (float) $doc->paid_amount),
                    ];
                });
        }

        return $docs;
    }

    /**
     * @param  array<string, array<string, array{number: string, paymentStatus: string|null, direction?: string}>>  $docs
     * @return array{
     *   account: 'customer'|'supplier',
     *   transactionType: string,
     *   typeLabel: string,
     *   filterGroup: 'purchases'|'sales'|'payments'|'other',
     *   voucherNumber: string|null,
     *   description: string,
     *   paymentStatus: string|null
     * }
     */
    private function classify(KhataEntry $entry, array $docs): array
    {
        $refType = (string) $entry->reference_type;
        $refId = (string) $entry->reference_id;
        $meta = $docs[$refType][$refId] ?? null;
        $voucher = $meta['number'] ?? null;
        $note = trim((string) $entry->note);

        return match (true) {
            $refType === 'dana_purchase' && $entry->entry_type === 'payable' => [
                'account' => 'supplier',
                'transactionType' => 'dana_purchase',
                'typeLabel' => 'Dana Purchase',
                'filterGroup' => 'purchases',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Dana purchase'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => $meta['paymentStatus'] ?? null,
            ],
            $refType === 'dana_purchase' && $entry->entry_type === 'payment' => [
                'account' => 'supplier',
                'transactionType' => 'supplier_payment',
                'typeLabel' => 'Supplier Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Payment on Dana purchase'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => 'paid',
            ],
            $refType === 'plastic_receipt' && $entry->entry_type === 'payable' => [
                'account' => 'supplier',
                'transactionType' => 'waste_purchase',
                'typeLabel' => 'Waste Purchase',
                'filterGroup' => 'purchases',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Waste / plastic purchase'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => $meta['paymentStatus'] ?? null,
            ],
            $refType === 'plastic_receipt' && $entry->entry_type === 'payment' => [
                'account' => 'supplier',
                'transactionType' => 'supplier_payment',
                'typeLabel' => 'Supplier Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Payment on waste purchase'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => 'paid',
            ],
            $refType === 'sales_invoice' && $entry->entry_type === 'receivable' => [
                'account' => 'customer',
                'transactionType' => match ($meta['saleKind'] ?? 'bag') {
                    'dana' => 'dana_sale',
                    'mixed' => 'sale',
                    default => 'bag_sale',
                },
                'typeLabel' => match ($meta['saleKind'] ?? 'bag') {
                    'dana' => 'Dana Sale',
                    'mixed' => 'Sale (Bags + Dana)',
                    default => 'Bag Sale',
                },
                'filterGroup' => 'sales',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : (
                    match ($meta['saleKind'] ?? 'bag') {
                        'dana' => 'Dana sale invoice',
                        'mixed' => 'Sale invoice (bags + Dana)',
                        default => 'Bag sale invoice',
                    }
                ).($voucher ? " {$voucher}" : ''),
                'paymentStatus' => $meta['paymentStatus'] ?? null,
            ],
            $refType === 'sales_invoice' && $entry->entry_type === 'receipt' => [
                'account' => 'customer',
                'transactionType' => 'customer_payment',
                'typeLabel' => 'Customer Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Receipt on sale'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => 'paid',
            ],
            $refType === 'payment_doc' && $entry->entry_type === 'receipt' => [
                'account' => 'customer',
                'transactionType' => 'customer_payment',
                'typeLabel' => 'Customer Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Customer payment'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => 'paid',
            ],
            $refType === 'payment_doc' && $entry->entry_type === 'payment' => [
                'account' => 'supplier',
                'transactionType' => 'supplier_payment',
                'typeLabel' => 'Supplier Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Supplier payment'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => 'paid',
            ],
            $refType === 'payroll' && $entry->entry_type === 'payable' => [
                'account' => 'supplier',
                'transactionType' => 'payroll',
                'typeLabel' => 'Payroll',
                'filterGroup' => 'other',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Payroll'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => $meta['paymentStatus'] ?? null,
            ],
            $refType === 'payroll' && $entry->entry_type === 'payment' => [
                'account' => 'supplier',
                'transactionType' => 'payroll_payment',
                'typeLabel' => 'Payroll Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Payroll payment'.($voucher ? " {$voucher}" : ''),
                'paymentStatus' => 'paid',
            ],
            $entry->entry_type === 'receivable' => [
                'account' => 'customer',
                'transactionType' => 'sale',
                'typeLabel' => 'Sale',
                'filterGroup' => 'sales',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Receivable',
                'paymentStatus' => $meta['paymentStatus'] ?? null,
            ],
            $entry->entry_type === 'receipt' => [
                'account' => 'customer',
                'transactionType' => 'customer_payment',
                'typeLabel' => 'Customer Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Customer payment',
                'paymentStatus' => 'paid',
            ],
            $entry->entry_type === 'payable' => [
                'account' => 'supplier',
                'transactionType' => 'purchase',
                'typeLabel' => 'Purchase',
                'filterGroup' => 'purchases',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Payable',
                'paymentStatus' => $meta['paymentStatus'] ?? null,
            ],
            default => [
                'account' => 'supplier',
                'transactionType' => 'supplier_payment',
                'typeLabel' => 'Supplier Payment',
                'filterGroup' => 'payments',
                'voucherNumber' => $voucher,
                'description' => $note !== '' ? $note : 'Payment',
                'paymentStatus' => 'paid',
            ],
        };
    }

    private function statusFromAmounts(float $total, float $paid): string
    {
        if ($total <= 0.01) {
            return 'paid';
        }
        if ($paid <= 0.01) {
            return 'unpaid';
        }
        if ($paid + 0.01 >= $total) {
            return 'paid';
        }

        return 'partial';
    }

    private function normalizeFilter(string $filter): string
    {
        $filter = strtolower(trim($filter));

        return in_array($filter, ['all', 'purchases', 'sales', 'payments'], true) ? $filter : 'all';
    }

    private function normalizeSide(string $side): string
    {
        $side = strtolower(trim($side));

        return in_array($side, ['all', 'debit', 'credit'], true) ? $side : 'all';
    }

    private function normalizeDate(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        $raw = trim((string) $value);
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $raw)) {
            return null;
        }

        return $raw;
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function matchesFilter(array $row, string $filter): bool
    {
        if ($filter === 'all') {
            return true;
        }

        return ($row['filterGroup'] ?? '') === $filter;
    }

    /**
     * Debit = receivable | payment. Credit = payable | receipt.
     *
     * @param  array<string, mixed>  $row
     */
    private function matchesSide(array $row, string $side): bool
    {
        if ($side === 'all') {
            return true;
        }

        if ($side === 'debit') {
            return (float) ($row['debit'] ?? 0) > 0.00001;
        }

        return (float) ($row['credit'] ?? 0) > 0.00001;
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
