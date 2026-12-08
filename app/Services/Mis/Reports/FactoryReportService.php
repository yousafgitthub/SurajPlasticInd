<?php

namespace App\Services\Mis\Reports;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\Expense;
use App\Models\Mis\Hall;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\SortingBatch;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Support\Mis\MisMath;
use App\Support\Mis\ReportFilters;

final class FactoryReportService
{

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function rawPlastic(array $filters = []): array
    {
        $posted = DocumentStatus::Posted->value;

        $receiptQuery = PlasticReceipt::query()
            ->with(['person:id,name', 'lines.category:id,name'])
            ->where('status', $posted);
        ReportFilters::constrainDate($receiptQuery, 'receipt_date', $filters);
        if (! empty($filters['person_id'])) {
            $receiptQuery->where('person_id', $filters['person_id']);
        }
        $receipts = $receiptQuery
            ->orderByDesc('receipt_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (PlasticReceipt $receipt) {
                return [
                    'id' => $receipt->id,
                    'date' => $receipt->receipt_date?->format('Y-m-d'),
                    'number' => $receipt->number,
                    'personName' => $receipt->person?->name ?? '—',
                    'totalKg' => (float) $receipt->total_kg,
                    'totalAmount' => (float) $receipt->total_amount,
                    'paidAmount' => (float) $receipt->paid_amount,
                    'outstandingAmount' => (float) $receipt->outstanding_amount,
                    'lines' => $receipt->lines->map(fn ($line) => [
                        'key' => $line->id,
                        'material' => $line->category?->name ?? '—',
                        'color' => $line->color ?: '—',
                        'kg' => (float) $line->qty_kg,
                        'amount' => (float) $line->amount,
                    ])->all(),
                ];
            })
            ->all();

        $sortingQuery = SortingBatch::query()
            ->with('outputs')
            ->where('status', $posted);
        ReportFilters::constrainDate($sortingQuery, 'batch_date', $filters);
        $sortings = $sortingQuery
            ->orderByDesc('batch_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (SortingBatch $batch) {
                $sortedKg = (float) $batch->outputs->sum('qty_kg');

                return [
                    'id' => $batch->id,
                    'date' => $batch->batch_date?->format('Y-m-d'),
                    'number' => $batch->number,
                    'inputKg' => (float) $batch->input_kg,
                    'sortedKg' => $sortedKg,
                    'remainderKg' => (float) $batch->unsorted_remainder_kg,
                    'yieldPct' => (float) $batch->input_kg > 0
                        ? (int) round(($sortedKg / (float) $batch->input_kg) * 100)
                        : 0,
                ];
            })
            ->all();

        $stock = StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->selectRaw('sorted_state, COALESCE(SUM(available_kg), 0) as kg')
            ->groupBy('sorted_state')
            ->pluck('kg', 'sorted_state');

        return [
            'receipts' => $receipts,
            'sortings' => $sortings,
            'sortedStockKg' => (float) ($stock['sorted'] ?? 0),
            'unsortedStockKg' => (float) ($stock['unsorted'] ?? 0),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function danaStock(array $filters = []): array
    {
        $lotQuery = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('available_kg', '>', MisMath::KG_EPS);
        if (! empty($filters['color'])) {
            $lotQuery->where('color', $filters['color']);
        }
        $lots = $lotQuery->get(['id', 'category_id', 'color', 'dana_source', 'available_kg']);

        $categories = DanaCategory::query()->pluck('name', 'id');
        $typeRows = [];
        foreach ($lots as $lot) {
            $type = $categories->get($lot->category_id, 'Dana');
            $color = $lot->color ?: '—';
            $key = $lot->category_id.'|'.$color;
            if (! isset($typeRows[$key])) {
                $typeRows[$key] = [
                    'key' => $key,
                    'type' => $type,
                    'color' => $color,
                    'manufacturedKg' => 0.0,
                    'purchasedKg' => 0.0,
                    'availableKg' => 0.0,
                ];
            }
            $kg = (float) $lot->available_kg;
            $typeRows[$key]['availableKg'] += $kg;
            if ($lot->dana_source === 'purchased') {
                $typeRows[$key]['purchasedKg'] += $kg;
            } else {
                $typeRows[$key]['manufacturedKg'] += $kg;
            }
        }

        $movementQuery = StockMovement::query()
            ->whereHas('lot', function ($q) use ($filters) {
                $q->where('stock_kind', 'dana');
                if (! empty($filters['color'])) {
                    $q->where('color', $filters['color']);
                }
            });
        ReportFilters::constrainDate($movementQuery, 'occurred_at', $filters);
        $movements = $movementQuery
            ->orderByDesc('occurred_at')
            ->limit(200)
            ->get(['id', 'movement_type', 'qty_kg', 'occurred_at', 'note'])
            ->map(fn (StockMovement $row) => [
                'id' => $row->id,
                'at' => optional($row->occurred_at)?->toIso8601String() ?? '',
                'type' => $row->movement_type,
                'qtyKg' => (float) $row->qty_kg,
                'note' => $row->note,
            ])
            ->all();

        $bagConsumptionKg = (float) StockMovement::query()
            ->where('movement_type', 'bag_out')
            ->whereHas('lot', fn ($q) => $q->where('stock_kind', 'dana'))
            ->selectRaw('COALESCE(SUM(ABS(qty_kg)), 0) as kg')
            ->value('kg');

        return [
            'typeRows' => array_values($typeRows),
            'movements' => $movements,
            'bagConsumptionKg' => $bagConsumptionKg,
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function waste(array $filters = []): array
    {
        $posted = DocumentStatus::Posted->value;
        $rows = [];

        $danaQuery = DanaProductionBatch::query()
            ->with(['wastes.category:id,name', 'hall:id,name', 'machine:id,name'])
            ->where('status', $posted);
        ReportFilters::constrainDate($danaQuery, 'batch_date', $filters);
        $danaBatches = $danaQuery
            ->orderByDesc('batch_date')
            ->get();

        foreach ($danaBatches as $batch) {
            foreach ($batch->wastes as $waste) {
                $rows[] = [
                    'id' => 'dana-'.$waste->id,
                    'date' => $batch->batch_date?->format('Y-m-d'),
                    'source' => 'Dana '.$batch->number,
                    'category' => $waste->category?->name ?? 'Scrap',
                    'hall' => $batch->hall?->name ?? '—',
                    'machine' => $batch->machine?->name ?? '—',
                    'kg' => (float) $waste->qty_kg,
                ];
            }
        }

        $bagQuery = BagProductionBatch::query()
            ->with(['hall:id,name', 'machine:id,name'])
            ->where('status', $posted)
            ->where('waste_kg', '>', MisMath::KG_EPS);
        ReportFilters::constrainDate($bagQuery, 'batch_date', $filters);
        $bagBatches = $bagQuery
            ->orderByDesc('batch_date')
            ->get();

        foreach ($bagBatches as $batch) {
            $rows[] = [
                'id' => 'bag-'.$batch->id,
                'date' => $batch->batch_date?->format('Y-m-d'),
                'source' => 'Bag '.$batch->number,
                'category' => 'Bag production waste',
                'hall' => $batch->hall?->name ?? '—',
                'machine' => $batch->machine?->name ?? '—',
                'kg' => (float) $batch->waste_kg,
            ];
        }

        return [
            'rows' => $rows,
            'note' => 'Shows scrap recorded on posted production batches only. A separate reused / sold / disposed waste stock register is not built.',
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function finishedStock(array $filters = []): array
    {
        $lotQuery = StockLot::query()
            ->with('product:id,name')
            ->where('stock_kind', 'finished');
        if (! empty($filters['product_id'])) {
            $lotQuery->where('product_id', $filters['product_id']);
        }
        $lots = $lotQuery
            ->orderByDesc('available_kg')
            ->get();

        $rows = $lots->map(fn (StockLot $lot) => [
            'id' => $lot->id,
            'product' => $lot->product?->name ?? 'Finished bags',
            'availableKg' => (float) $lot->available_kg,
            'producedKg' => (float) ($lot->produced_kg ?? 0),
            'soldKg' => (float) ($lot->sold_kg ?? 0),
            'adjustedKg' => (float) ($lot->adjusted_kg ?? 0),
            'closingKg' => (float) $lot->available_kg,
        ])->all();

        return ['rows' => $rows];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function khata(array $filters = []): array
    {
        $peopleQuery = Person::query()
            ->with('roles')
            ->whereHas('khataEntries')
            ->orderBy('name');
        if (! empty($filters['person_id'])) {
            $peopleQuery->where('id', $filters['person_id']);
        }
        $people = $peopleQuery->get();

        $entriesByPerson = KhataEntry::query()
            ->orderBy('entry_date')
            ->orderBy('id')
            ->get(['id', 'person_id', 'entry_date', 'entry_type', 'amount'])
            ->groupBy('person_id');

        $rows = $people->map(function (Person $person) use ($entriesByPerson) {
            $entries = ($entriesByPerson->get($person->id) ?? collect())
                ->map(fn (KhataEntry $entry) => [
                    'date' => $entry->entry_date?->format('Y-m-d'),
                    'type' => $entry->entry_type,
                    'amount' => (float) $entry->amount,
                ])
                ->all();

            $payable = 0.0;
            $receivable = 0.0;
            foreach ($entries as $entry) {
                if ($entry['type'] === 'payable') {
                    $payable += $entry['amount'];
                } elseif ($entry['type'] === 'payment') {
                    $payable -= $entry['amount'];
                } elseif ($entry['type'] === 'receivable') {
                    $receivable += $entry['amount'];
                } elseif ($entry['type'] === 'receipt') {
                    $receivable -= $entry['amount'];
                }
            }

            return [
                'id' => $person->id,
                'name' => $person->name,
                'roles' => $person->roles->pluck('role')->implode(', '),
                'payable' => (float) MisMath::roundMoney($payable),
                'receivable' => (float) MisMath::roundMoney($receivable),
                'balance' => (float) MisMath::roundMoney($payable + $receivable),
                'entries' => $entries,
            ];
        })->all();

        return ['people' => $rows];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function payroll(array $filters = []): array
    {
        $payrollQuery = PayrollDocument::query()
            ->with('person:id,name')
            ->where('status', '!=', DocumentStatus::Cancelled);
        ReportFilters::constrainDate($payrollQuery, 'period_end', $filters);
        if (! empty($filters['person_id'])) {
            $payrollQuery->where('person_id', $filters['person_id']);
        }
        $payrolls = $payrollQuery
            ->orderByDesc('period_end')
            ->orderByDesc('id')
            ->get()
            ->map(fn (PayrollDocument $doc) => [
                'id' => $doc->id,
                'date' => $doc->period_end?->format('Y-m-d'),
                'number' => $doc->number,
                'personName' => $doc->person?->name ?? '—',
                'amount' => (float) $doc->net_payable,
                'paidAmount' => (float) $doc->paid_amount,
                'outstandingAmount' => (float) $doc->outstanding_amount,
                'status' => $doc->status->value,
            ])
            ->all();

        return ['payrolls' => $payrolls];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function expenses(array $filters = []): array
    {
        $hallNames = Hall::query()->get(['id', 'name', 'legacy_id']);
        $map = ['general' => 'General', 'hall_general' => 'General'];
        foreach ($hallNames as $hall) {
            $map[(string) $hall->id] = $hall->name;
            if ($hall->legacy_id) {
                $map[(string) $hall->legacy_id] = $hall->name;
            }
        }

        $expenseQuery = Expense::query()
            ->with(['category:id,name', 'person:id,name'])
            ->where('status', DocumentStatus::Posted);
        ReportFilters::constrainDate($expenseQuery, 'expense_date', $filters);
        if (! empty($filters['category_id'])) {
            $expenseQuery->where('category_id', $filters['category_id']);
        }
        if (! empty($filters['person_id'])) {
            $expenseQuery->where('person_id', $filters['person_id']);
        }
        $expenses = $expenseQuery
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (Expense $expense) use ($map) {
                $hallRef = (string) $expense->hall_ref;
                $amount = (float) $expense->amount;
                $paid = (float) $expense->paid_amount;

                return [
                    'id' => $expense->id,
                    'date' => $expense->expense_date?->format('Y-m-d'),
                    'number' => $expense->number,
                    'categoryName' => $expense->category?->name ?? '—',
                    'personName' => $expense->person?->name,
                    'hallName' => $map[$hallRef] ?? ($hallRef === '' ? 'General' : $hallRef),
                    'amount' => $amount,
                    'paidAmount' => $paid,
                    'remainingAmount' => (float) MisMath::outstanding($amount, $paid),
                    'paymentStatus' => $expense->payment_status,
                    'paymentMethod' => $expense->payment_method,
                    'description' => $expense->description,
                ];
            })
            ->all();

        return ['expenses' => $expenses];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function danaPurchases(array $filters = []): array
    {
        $purchaseQuery = DanaPurchase::query()
            ->with('person:id,name')
            ->where('status', DocumentStatus::Posted);
        ReportFilters::constrainDate($purchaseQuery, 'purchase_date', $filters);
        if (! empty($filters['person_id'])) {
            $purchaseQuery->where('person_id', $filters['person_id']);
        }
        $purchases = $purchaseQuery
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (DanaPurchase $purchase) => [
                'id' => $purchase->id,
                'date' => $purchase->purchase_date?->format('Y-m-d'),
                'number' => $purchase->number,
                'personName' => $purchase->person?->name ?? '—',
                'totalKg' => (float) $purchase->total_kg,
                'totalAmount' => (float) $purchase->total_amount,
                'paidAmount' => (float) $purchase->paid_amount,
                'outstandingAmount' => (float) $purchase->outstanding_amount,
            ])
            ->all();

        return ['purchases' => $purchases];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function sales(array $filters = []): array
    {
        $invoiceQuery = SalesInvoice::query()
            ->with('person:id,name')
            ->where('status', DocumentStatus::Posted);
        ReportFilters::constrainDate($invoiceQuery, 'invoice_date', $filters);
        if (! empty($filters['person_id'])) {
            $invoiceQuery->where('person_id', $filters['person_id']);
        }
        $invoices = $invoiceQuery
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (SalesInvoice $invoice) => [
                'id' => $invoice->id,
                'date' => $invoice->invoice_date?->format('Y-m-d'),
                'number' => $invoice->number,
                'personName' => $invoice->person?->name ?? '—',
                'totalKg' => (float) $invoice->total_kg,
                'totalAmount' => (float) $invoice->total_amount,
                'receivedAmount' => (float) $invoice->received_amount,
                'outstandingAmount' => (float) $invoice->outstanding_amount,
                'paymentStatus' => $invoice->payment_status,
            ])
            ->all();

        return ['invoices' => $invoices];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function payments(array $filters = []): array
    {
        $paymentQuery = PaymentDocument::query()
            ->where('status', DocumentStatus::Posted);
        ReportFilters::constrainDate($paymentQuery, 'payment_date', $filters);
        if (! empty($filters['person_id'])) {
            $paymentQuery->where('person_id', $filters['person_id']);
        }
        $payments = $paymentQuery
            ->orderByDesc('payment_date')
            ->get(['id', 'payment_date', 'amount'])
            ->map(fn (PaymentDocument $payment) => [
                'id' => $payment->id,
                'date' => $payment->payment_date?->format('Y-m-d'),
                'amount' => (float) $payment->amount,
            ])
            ->all();

        return ['payments' => $payments];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function financialOverview(array $filters = []): array
    {
        return [
            ...$this->rawPlastic($filters),
            ...$this->danaPurchases($filters),
            ...$this->sales($filters),
            ...$this->expenses($filters),
            ...$this->payroll($filters),
            ...$this->payments($filters),
            ...$this->khata($filters),
            'note' => 'Totals are operational money from posted MySQL documents. This is not a profit report — full costing is not defined.',
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function stock(array $filters = []): array
    {
        return [
            'dana' => $this->danaStock($filters),
            'finished' => $this->finishedStock($filters),
        ];
    }
}
