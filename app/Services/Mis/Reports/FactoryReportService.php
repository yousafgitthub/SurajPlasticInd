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

final class FactoryReportService
{

    /**
     * @return array<string, mixed>
     */
    public function rawPlastic(): array
    {
        $posted = DocumentStatus::Posted->value;

        $receipts = PlasticReceipt::query()
            ->with(['person:id,name', 'lines.category:id,name'])
            ->where('status', $posted)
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

        $sortings = SortingBatch::query()
            ->with('outputs')
            ->where('status', $posted)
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
     * @return array<string, mixed>
     */
    public function danaStock(): array
    {
        $lots = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->get(['id', 'category_id', 'color', 'dana_source', 'available_kg']);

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

        $movements = StockMovement::query()
            ->whereHas('lot', fn ($q) => $q->where('stock_kind', 'dana'))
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
     * @return array<string, mixed>
     */
    public function waste(): array
    {
        $posted = DocumentStatus::Posted->value;
        $rows = [];

        $danaBatches = DanaProductionBatch::query()
            ->with(['wastes.category:id,name', 'hall:id,name', 'machine:id,name'])
            ->where('status', $posted)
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

        $bagBatches = BagProductionBatch::query()
            ->with(['hall:id,name', 'machine:id,name'])
            ->where('status', $posted)
            ->where('waste_kg', '>', MisMath::KG_EPS)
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
     * @return array<string, mixed>
     */
    public function finishedStock(): array
    {
        $lots = StockLot::query()
            ->with('product:id,name')
            ->where('stock_kind', 'finished')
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
     * @return array<string, mixed>
     */
    public function khata(): array
    {
        $people = Person::query()
            ->with('roles')
            ->whereHas('khataEntries')
            ->orderBy('name')
            ->get();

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
     * @return array<string, mixed>
     */
    public function payroll(): array
    {
        $payrolls = PayrollDocument::query()
            ->with('person:id,name')
            ->where('status', '!=', DocumentStatus::Cancelled)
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
     * @return array<string, mixed>
     */
    public function expenses(): array
    {
        $hallNames = Hall::query()->get(['id', 'name', 'legacy_id']);
        $map = ['general' => 'General', 'hall_general' => 'General'];
        foreach ($hallNames as $hall) {
            $map[(string) $hall->id] = $hall->name;
            if ($hall->legacy_id) {
                $map[(string) $hall->legacy_id] = $hall->name;
            }
        }

        $expenses = Expense::query()
            ->with('category:id,name')
            ->where('status', DocumentStatus::Posted)
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (Expense $expense) use ($map) {
                $hallRef = (string) $expense->hall_ref;

                return [
                    'id' => $expense->id,
                    'date' => $expense->expense_date?->format('Y-m-d'),
                    'number' => $expense->number,
                    'categoryName' => $expense->category?->name ?? '—',
                    'hallName' => $map[$hallRef] ?? ($hallRef === '' ? 'General' : $hallRef),
                    'amount' => (float) $expense->amount,
                    'paymentMethod' => $expense->payment_method,
                    'description' => $expense->description,
                ];
            })
            ->all();

        return ['expenses' => $expenses];
    }

    /**
     * @return array<string, mixed>
     */
    public function danaPurchases(): array
    {
        $purchases = DanaPurchase::query()
            ->with('person:id,name')
            ->where('status', DocumentStatus::Posted)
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
     * @return array<string, mixed>
     */
    public function sales(): array
    {
        $invoices = SalesInvoice::query()
            ->with('person:id,name')
            ->where('status', DocumentStatus::Posted)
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
     * @return array<string, mixed>
     */
    public function payments(): array
    {
        $payments = PaymentDocument::query()
            ->where('status', DocumentStatus::Posted)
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
     * @return array<string, mixed>
     */
    public function financialOverview(): array
    {
        return [
            ...$this->rawPlastic(),
            ...$this->danaPurchases(),
            ...$this->sales(),
            ...$this->expenses(),
            ...$this->payroll(),
            ...$this->payments(),
            ...$this->khata(),
            'note' => 'Totals are operational money from posted MySQL documents. This is not a profit report — full costing is not defined.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function stock(): array
    {
        return [
            'dana' => $this->danaStock(),
            'finished' => $this->finishedStock(),
        ];
    }
}
