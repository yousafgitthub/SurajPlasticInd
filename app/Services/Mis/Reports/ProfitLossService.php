<?php

namespace App\Services\Mis\Reports;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\Expense;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Support\Mis\MisMath;
use Illuminate\Support\Carbon;

/**
 * Period P&L from posted MySQL documents.
 *
 * Revenue = posted invoice totals (not orders, receipts, or outstanding).
 * Material cost = raw plastic consumed in Dana production + purchased Dana consumed
 * in bag production. Manufactured Dana is not costed again. Purchases remaining in
 * stock are inventory. Finished-lot and bag conversion costs are not stored.
 */
final class ProfitLossService
{
    public const TIMEZONE = 'Asia/Karachi';

    /**
     * @param  array{from: string, to: string, year: int, month: int, section?: string}  $filters
     * @return array<string, mixed>
     */
    public function build(array $filters): array
    {
        $from = $filters['from'];
        $to = $filters['to'];
        $year = (int) $filters['year'];

        $period = $this->forPeriod($from, $to);
        $months = [];
        for ($month = 1; $month <= 12; $month++) {
            $start = Carbon::create($year, $month, 1, 0, 0, 0, self::TIMEZONE)->toDateString();
            $end = Carbon::create($year, $month, 1, 0, 0, 0, self::TIMEZONE)->endOfMonth()->toDateString();
            $row = $this->forPeriod($start, $end, false);
            $months[] = [
                'month' => $month,
                'label' => Carbon::create($year, $month, 1, 0, 0, 0, self::TIMEZONE)->format('M Y'),
                'from' => $start,
                'to' => $end,
                'sales' => $row['salesRevenue'],
                'productionCost' => $row['productionCost'],
                'expenses' => $row['operatingExpenses'],
                'grossProfit' => $row['grossProfit'],
                'netProfit' => $row['netProfit'],
            ];
        }

        return [
            'from' => $from,
            'to' => $to,
            'year' => $year,
            'month' => (int) $filters['month'],
            'section' => $filters['section'] ?? 'calculation',
            'summary' => [
                'salesRevenue' => $period['salesRevenue'],
                'rawMaterialConsumptionCost' => $period['rawMaterialConsumptionCost'],
                'danaProductionCost' => $period['danaProductionCost'],
                'bagProductionCost' => $period['bagProductionCost'],
                'payrollCost' => $period['payrollCost'],
                'otherExpenses' => $period['otherExpenses'],
                'productionCost' => $period['productionCost'],
                'operatingExpenses' => $period['operatingExpenses'],
                'grossProfit' => $period['grossProfit'],
                'netProfit' => $period['netProfit'],
                'soldKg' => $period['soldKg'],
                'finishedProducedKg' => $period['finishedProducedKg'],
            ],
            'missingCosts' => $this->missingCostNotes(),
            'inventory' => $this->inventorySnapshot(),
            'months' => $months,
            'details' => $period['details'],
            'calculation' => $period['calculation'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function forPeriod(string $from, string $to, bool $withDetails = true): array
    {
        $posted = DocumentStatus::Posted;

        $invoices = SalesInvoice::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->whereDate('invoice_date', '>=', $from)
            ->whereDate('invoice_date', '<=', $to)
            ->orderBy('invoice_date')
            ->orderBy('id')
            ->get(['id', 'number', 'invoice_date', 'person_id', 'total_kg', 'total_amount', 'received_amount']);

        $salesRevenue = 0.0;
        $soldKg = 0.0;
        $salesRows = [];
        foreach ($invoices as $invoice) {
            $salesRevenue += (float) $invoice->total_amount;
            $soldKg += (float) $invoice->total_kg;
            if ($withDetails) {
                $salesRows[] = [
                    'id' => $invoice->id,
                    'date' => $invoice->invoice_date->format('Y-m-d'),
                    'number' => $invoice->number,
                    'personName' => $invoice->person?->name ?? '—',
                    'kg' => (float) $invoice->total_kg,
                    'amount' => (float) $invoice->total_amount,
                    'receivedAmount' => (float) $invoice->received_amount,
                    'href' => '/sales/invoices/'.$invoice->id,
                ];
            }
        }

        $rawCost = 0.0;
        $rawKg = 0.0;
        $rawRows = [];
        $danaBatches = DanaProductionBatch::query()
            ->with(['inputs.rawLot.category'])
            ->where('status', $posted)
            ->whereDate('batch_date', '>=', $from)
            ->whereDate('batch_date', '<=', $to)
            ->orderBy('batch_date')
            ->get();
        foreach ($danaBatches as $batch) {
            foreach ($batch->inputs as $input) {
                $qty = (float) $input->qty_kg;
                $rate = (float) ($input->rawLot?->avg_rate ?? 0);
                $cost = (float) MisMath::roundMoney($qty * $rate);
                $rawCost += $cost;
                $rawKg += $qty;
                if ($withDetails) {
                    $rawRows[] = [
                        'id' => $input->id,
                        'date' => $batch->batch_date->format('Y-m-d'),
                        'number' => $batch->number,
                        'material' => $input->rawLot?->category?->name ?? 'Raw plastic',
                        'kg' => $qty,
                        'rate' => $rate,
                        'amount' => $cost,
                        'href' => '/dana/production/'.$batch->id,
                    ];
                }
            }
        }

        $purchasedDanaCost = 0.0;
        $purchasedDanaKg = 0.0;
        $manufacturedDanaKg = 0.0;
        $danaRows = [];
        $bagRows = [];
        $finishedProducedKg = 0.0;
        $danaNames = DanaCategory::query()->pluck('name', 'id');
        $bagBatches = BagProductionBatch::query()
            ->with(['inputs.danaLot', 'product:id,name'])
            ->where('status', $posted)
            ->whereDate('batch_date', '>=', $from)
            ->whereDate('batch_date', '<=', $to)
            ->orderBy('batch_date')
            ->get();
        foreach ($bagBatches as $batch) {
            $finishedProducedKg += (float) $batch->finished_kg;
            $batchPurchasedCost = 0.0;
            foreach ($batch->inputs as $input) {
                $qty = (float) $input->qty_kg;
                $lot = $input->danaLot;
                $source = (string) ($lot?->dana_source ?? '');
                $rate = (float) ($lot?->avg_rate ?? 0);
                if ($source === 'purchased') {
                    $cost = (float) MisMath::roundMoney($qty * $rate);
                    $purchasedDanaCost += $cost;
                    $purchasedDanaKg += $qty;
                    $batchPurchasedCost += $cost;
                    if ($withDetails) {
                        $danaRows[] = [
                            'id' => $input->id,
                            'date' => $batch->batch_date->format('Y-m-d'),
                            'number' => $batch->number,
                            'material' => trim(($danaNames[$lot?->category_id] ?? 'Dana').' / '.($lot?->color ?: '—')),
                            'kg' => $qty,
                            'rate' => $rate,
                            'amount' => $cost,
                            'href' => '/bags/production/'.$batch->id,
                        ];
                    }
                } else {
                    $manufacturedDanaKg += $qty;
                }
            }
            if ($withDetails) {
                $bagRows[] = [
                    'id' => $batch->id,
                    'date' => $batch->batch_date->format('Y-m-d'),
                    'number' => $batch->number,
                    'productName' => $batch->product?->name ?? '—',
                    'finishedKg' => (float) $batch->finished_kg,
                    'danaKg' => (float) $batch->total_dana_kg,
                    'amount' => $batchPurchasedCost,
                    'href' => '/bags/production/'.$batch->id,
                ];
            }
        }

        $payrollCost = 0.0;
        $payrollRows = [];
        $payrolls = PayrollDocument::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->whereDate('period_end', '>=', $from)
            ->whereDate('period_end', '<=', $to)
            ->orderBy('period_end')
            ->get();
        foreach ($payrolls as $payroll) {
            $payrollCost += (float) $payroll->net_payable;
            if ($withDetails) {
                $payrollRows[] = [
                    'id' => $payroll->id,
                    'date' => $payroll->period_end->format('Y-m-d'),
                    'number' => $payroll->number,
                    'personName' => $payroll->person?->name ?? '—',
                    'amount' => (float) $payroll->net_payable,
                    'href' => '/people/payroll/'.$payroll->id,
                ];
            }
        }

        $otherExpenses = 0.0;
        $expenseRows = [];
        $expenses = Expense::query()
            ->with('category:id,name')
            ->where('status', $posted)
            ->whereDate('expense_date', '>=', $from)
            ->whereDate('expense_date', '<=', $to)
            ->orderBy('expense_date')
            ->get();
        foreach ($expenses as $expense) {
            $otherExpenses += (float) $expense->amount;
            if ($withDetails) {
                $expenseRows[] = [
                    'id' => $expense->id,
                    'date' => $expense->expense_date->format('Y-m-d'),
                    'number' => $expense->number,
                    'categoryName' => $expense->category?->name ?? '—',
                    'amount' => (float) $expense->amount,
                    'href' => '/people/expenses',
                ];
            }
        }

        $rawCost = (float) MisMath::roundMoney($rawCost);
        $purchasedDanaCost = (float) MisMath::roundMoney($purchasedDanaCost);
        $salesRevenue = (float) MisMath::roundMoney($salesRevenue);
        $payrollCost = (float) MisMath::roundMoney($payrollCost);
        $otherExpenses = (float) MisMath::roundMoney($otherExpenses);
        $bagProductionCost = 0.0;
        $productionCost = (float) MisMath::roundMoney($rawCost + $purchasedDanaCost);
        $operatingExpenses = (float) MisMath::roundMoney($payrollCost + $otherExpenses);
        $grossProfit = (float) MisMath::roundMoney($salesRevenue - $productionCost);
        $netProfit = (float) MisMath::roundMoney($grossProfit - $operatingExpenses);

        $calculation = [
            ['label' => 'Sales revenue (posted invoices)', 'amount' => $salesRevenue, 'sign' => 'plus'],
            ['label' => 'Raw material consumed in Dana production', 'amount' => $rawCost, 'sign' => 'minus'],
            ['label' => 'Purchased Dana consumed in bag production', 'amount' => $purchasedDanaCost, 'sign' => 'minus'],
            ['label' => 'Bag conversion cost (not stored)', 'amount' => $bagProductionCost, 'sign' => 'minus'],
            ['label' => 'Gross profit', 'amount' => $grossProfit, 'sign' => 'result'],
            ['label' => 'Payroll (posted, accrued)', 'amount' => $payrollCost, 'sign' => 'minus'],
            ['label' => 'Other expenses', 'amount' => $otherExpenses, 'sign' => 'minus'],
            ['label' => 'Net profit', 'amount' => $netProfit, 'sign' => 'result'],
        ];

        return [
            'salesRevenue' => $salesRevenue,
            'rawMaterialConsumptionCost' => $rawCost,
            'danaProductionCost' => $purchasedDanaCost,
            'bagProductionCost' => $bagProductionCost,
            'payrollCost' => $payrollCost,
            'otherExpenses' => $otherExpenses,
            'productionCost' => $productionCost,
            'operatingExpenses' => $operatingExpenses,
            'grossProfit' => $grossProfit,
            'netProfit' => $netProfit,
            'soldKg' => round($soldKg, 3),
            'finishedProducedKg' => round($finishedProducedKg, 3),
            'rawKg' => round($rawKg, 3),
            'purchasedDanaKg' => round($purchasedDanaKg, 3),
            'manufacturedDanaKg' => round($manufacturedDanaKg, 3),
            'calculation' => $calculation,
            'details' => $withDetails ? [
                'sales' => $salesRows,
                'raw' => $rawRows,
                'dana' => $danaRows,
                'bags' => $bagRows,
                'payroll' => $payrollRows,
                'expenses' => $expenseRows,
            ] : [],
        ];
    }

    /**
     * @return list<string>
     */
    public function missingCostNotes(): array
    {
        return [
            'Sales revenue is posted invoice totals. Customer receipts are not extra revenue.',
            'Raw plastic purchases sitting in stock are inventory, not an expense. Only KG consumed in posted Dana production is costed, using each lot’s avg_rate.',
            'Manufactured Dana and finished bags do not store a unit cost (avg_rate stays 0). Manufactured Dana consumed in bag making is not costed again, to avoid double-counting raw material.',
            'Dana production cost on this report is purchased Dana consumed in bag making. Machine conversion cost is not stored on Dana batches.',
            'Bag conversion cost is not stored on bag batches, so bag production cost is 0. Labour appears only under payroll.',
            'Gross profit uses material consumed in production this period, not cost of goods sold. Unsold finished bags are not deducted from that material cost because finished-lot cost is not stored.',
            'Closing inventory values below are current stock, not a reconstructed month-end snapshot.',
            'Supplier payments and customer payments are cash movements. They do not change this profit figure.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function inventorySnapshot(): array
    {
        $rawLots = StockLot::query()->where('stock_kind', 'raw_plastic')->get(['available_kg', 'avg_rate']);
        $rawKg = 0.0;
        $rawValue = 0.0;
        foreach ($rawLots as $lot) {
            $kg = (float) $lot->available_kg;
            $rawKg += $kg;
            $rawValue += $kg * (float) $lot->avg_rate;
        }

        $danaLots = StockLot::query()->where('stock_kind', 'dana')->get(['available_kg', 'avg_rate', 'dana_source']);
        $purchasedDanaKg = 0.0;
        $purchasedDanaValue = 0.0;
        $manufacturedDanaKg = 0.0;
        foreach ($danaLots as $lot) {
            $kg = (float) $lot->available_kg;
            if ($lot->dana_source === 'purchased') {
                $purchasedDanaKg += $kg;
                $purchasedDanaValue += $kg * (float) $lot->avg_rate;
            } else {
                $manufacturedDanaKg += $kg;
            }
        }

        $finishedKg = (float) StockLot::query()->where('stock_kind', 'finished')->sum('available_kg');

        return [
            'rawKg' => round($rawKg, 3),
            'rawValue' => (float) MisMath::roundMoney($rawValue),
            'purchasedDanaKg' => round($purchasedDanaKg, 3),
            'purchasedDanaValue' => (float) MisMath::roundMoney($purchasedDanaValue),
            'manufacturedDanaKg' => round($manufacturedDanaKg, 3),
            'finishedKg' => round($finishedKg, 3),
            'finishedValueKnown' => false,
        ];
    }
}
