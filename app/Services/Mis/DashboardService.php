<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\Expense;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Support\Mis\MisMath;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

final class DashboardService
{
    public const TIMEZONE = 'Asia/Karachi';

    /**
     * @return array{
     *     stock: array<string, float>,
     *     finance: array<string, float|int>,
     *     production: array<string, float|int>,
     *     danaToday: array<string, mixed>|null,
     *     hallsThisMonth: list<array<string, mixed>>,
     *     activity: list<array<string, mixed>>,
     *     period: array<string, string>
     * }
     */
    public function build(?Carbon $now = null): array
    {
        $now = $now?->clone()->timezone(self::TIMEZONE) ?? Carbon::now(self::TIMEZONE);
        $today = $now->toDateString();
        $monthStart = $now->copy()->startOfMonth()->toDateString();
        $monthEnd = $now->copy()->endOfMonth()->toDateString();
        $posted = DocumentStatus::Posted->value;

        return [
            'stock' => $this->stockTotals(),
            'finance' => $this->financeTotals($posted),
            'production' => $this->productionTotals($posted, $monthStart, $monthEnd),
            'today' => $this->todayTotals($posted, $today),
            'finishedByProduct' => $this->finishedByProduct(),
            'danaToday' => $this->danaProductionForDate($posted, $today),
            'hallsThisMonth' => $this->hallProduction($posted, $monthStart, $monthEnd),
            'activity' => $this->recentActivity($posted),
            'weekly' => $this->weeklyTrend($posted, $now),
            'period' => [
                'timezone' => self::TIMEZONE,
                'today' => $today,
                'monthStart' => $monthStart,
                'monthEnd' => $monthEnd,
            ],
        ];
    }

    /**
     * @return array{
     *     wastePurchasedKg: float,
     *     danaProducedKg: float,
     *     bagsProducedKg: float,
     *     salesAmount: float
     * }
     */
    private function todayTotals(string $posted, string $today): array
    {
        $wasteKg = (float) PlasticReceipt::query()
            ->where('status', $posted)
            ->whereDate('receipt_date', $today)
            ->sum('total_kg');

        $danaKg = (float) DanaProductionBatch::query()
            ->where('status', $posted)
            ->whereDate('batch_date', $today)
            ->sum('total_good_output_kg');

        $bagKg = (float) BagProductionBatch::query()
            ->where('status', $posted)
            ->whereDate('batch_date', $today)
            ->sum('finished_kg');

        $sales = (float) SalesInvoice::query()
            ->where('status', $posted)
            ->whereDate('invoice_date', $today)
            ->sum('total_amount');

        return [
            'wastePurchasedKg' => $this->float($wasteKg),
            'danaProducedKg' => $this->float($danaKg),
            'bagsProducedKg' => $this->float($bagKg),
            'salesAmount' => $this->money($sales),
        ];
    }

    /** @return list<array{label: string, kg: float}> */
    private function finishedByProduct(): array
    {
        return DB::table('mis_stock_lots as l')
            ->join('mis_bag_products as p', 'p.id', '=', 'l.product_id')
            ->where('l.stock_kind', 'finished')
            ->where('l.available_kg', '>', MisMath::KG_EPS)
            ->groupBy('p.id', 'p.name')
            ->orderBy('p.name')
            ->selectRaw('p.name as label, COALESCE(SUM(l.available_kg), 0) as kg')
            ->get()
            ->map(fn ($row) => [
                'label' => (string) $row->label,
                'kg' => $this->float($row->kg),
            ])
            ->values()
            ->all();
    }

    /** @return array<string, float> */
    private function stockTotals(): array
    {
        $rows = StockLot::query()
            ->selectRaw('stock_kind, COALESCE(SUM(available_kg), 0) as kg')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->groupBy('stock_kind')
            ->pluck('kg', 'stock_kind');

        return [
            'rawPlasticKg' => $this->float($rows->get('raw_plastic')),
            'danaKg' => $this->float($rows->get('dana')),
            'finishedKg' => $this->float($rows->get('finished')),
            'wasteKg' => $this->float($rows->get('waste')),
        ];
    }

    /**
     * @return array{
     *     totalSales: float,
     *     totalPurchases: float,
     *     expenses: float,
     *     supplierPayable: float,
     *     customerReceivable: float,
     *     supplierCount: int,
     *     customerCount: int
     * }
     */
    private function financeTotals(string $posted): array
    {
        $receiptPurchases = (float) PlasticReceipt::query()->where('status', $posted)->sum('total_amount');
        $danaPurchases = (float) DanaPurchase::query()->where('status', $posted)->sum('total_amount');
        $receiptOutstanding = (float) PlasticReceipt::query()->where('status', $posted)->sum('outstanding_amount');
        $danaOutstanding = (float) DanaPurchase::query()->where('status', $posted)->sum('outstanding_amount');

        $supplierIds = PlasticReceipt::query()
            ->where('status', $posted)
            ->where('outstanding_amount', '>', 0)
            ->pluck('person_id')
            ->merge(
                DanaPurchase::query()
                    ->where('status', $posted)
                    ->where('outstanding_amount', '>', 0)
                    ->pluck('person_id'),
            )
            ->unique()
            ->filter();

        return [
            'totalSales' => $this->money(SalesInvoice::query()->where('status', $posted)->sum('total_amount')),
            'totalPurchases' => $this->money($receiptPurchases + $danaPurchases),
            'expenses' => $this->money(Expense::query()->where('status', $posted)->sum('amount')),
            'supplierPayable' => $this->money($receiptOutstanding + $danaOutstanding),
            'customerReceivable' => $this->money(
                SalesInvoice::query()->where('status', $posted)->sum('outstanding_amount'),
            ),
            'supplierCount' => $supplierIds->count(),
            'customerCount' => (int) SalesInvoice::query()
                ->where('status', $posted)
                ->where('outstanding_amount', '>', 0)
                ->distinct()
                ->count('person_id'),
        ];
    }

    /**
     * @return array{
     *     danaKgThisMonth: float,
     *     bagKgThisMonth: float,
     *     danaBatchesThisMonth: int,
     *     bagBatchesThisMonth: int
     * }
     */
    private function productionTotals(string $posted, string $monthStart, string $monthEnd): array
    {
        $dana = DanaProductionBatch::query()
            ->where('status', $posted)
            ->whereBetween('batch_date', [$monthStart, $monthEnd])
            ->selectRaw('COALESCE(SUM(total_good_output_kg), 0) as kg, COUNT(*) as batches')
            ->first();

        $bags = BagProductionBatch::query()
            ->where('status', $posted)
            ->whereBetween('batch_date', [$monthStart, $monthEnd])
            ->selectRaw('COALESCE(SUM(finished_kg), 0) as kg, COUNT(*) as batches')
            ->first();

        return [
            'danaKgThisMonth' => $this->float($dana?->kg),
            'bagKgThisMonth' => $this->float($bags?->kg),
            'danaBatchesThisMonth' => (int) ($dana?->batches ?? 0),
            'bagBatchesThisMonth' => (int) ($bags?->batches ?? 0),
        ];
    }

    /** @return array<string, mixed>|null */
    private function danaProductionForDate(string $posted, string $date): ?array
    {
        $summary = DanaProductionBatch::query()
            ->where('status', $posted)
            ->whereDate('batch_date', $date)
            ->selectRaw('
                COUNT(*) as batch_count,
                COALESCE(SUM(total_input_kg), 0) as input_kg,
                COALESCE(SUM(total_good_output_kg), 0) as good_kg,
                COALESCE(SUM(total_waste_kg), 0) as waste_kg,
                COALESCE(SUM(unaccounted_kg), 0) as unaccounted_kg
            ')
            ->first();

        $batchCount = (int) ($summary?->batch_count ?? 0);
        if ($batchCount === 0) {
            return null;
        }

        $lines = DB::table('mis_dana_production_outputs as o')
            ->join('mis_dana_production_batches as b', 'b.id', '=', 'o.batch_id')
            ->join('mis_dana_categories as c', 'c.id', '=', 'o.category_id')
            ->where('b.status', $posted)
            ->whereDate('b.batch_date', $date)
            ->groupBy('c.id', 'c.name')
            ->orderBy('c.name')
            ->selectRaw('c.id, c.name as label, COALESCE(SUM(o.qty_kg), 0) as kg')
            ->get()
            ->map(fn ($row) => [
                'id' => 'cat-'.$row->id,
                'label' => (string) $row->label,
                'kg' => $this->float($row->kg),
            ])
            ->all();

        return [
            'inputKg' => $this->float($summary?->input_kg),
            'goodOutputKg' => $this->float($summary?->good_kg),
            'wasteKg' => $this->float($summary?->waste_kg),
            'unaccountedKg' => $this->float($summary?->unaccounted_kg),
            'batchCount' => $batchCount,
            'lines' => $lines,
        ];
    }

    /** @return list<array{hall: string, bagKg: float, wasteKg: float}> */
    private function hallProduction(string $posted, string $monthStart, string $monthEnd): array
    {
        return DB::table('mis_bag_production_batches as b')
            ->join('mis_halls as h', 'h.id', '=', 'b.hall_id')
            ->where('b.status', $posted)
            ->whereBetween('b.batch_date', [$monthStart, $monthEnd])
            ->groupBy('h.id', 'h.name')
            ->orderBy('h.name')
            ->selectRaw('h.name as hall, COALESCE(SUM(b.finished_kg), 0) as bag_kg, COALESCE(SUM(b.waste_kg), 0) as waste_kg')
            ->get()
            ->filter(fn ($row) => $this->float($row->bag_kg) > 0 || $this->float($row->waste_kg) > 0)
            ->map(fn ($row) => [
                'hall' => (string) $row->hall,
                'bagKg' => $this->float($row->bag_kg),
                'wasteKg' => $this->float($row->waste_kg),
            ])
            ->values()
            ->all();
    }

    /** @return list<array<string, mixed>> */
    private function recentActivity(string $posted): array
    {
        $items = collect()
            ->concat($this->receiptActivity($posted))
            ->concat($this->danaActivity($posted))
            ->concat($this->danaPurchaseActivity($posted))
            ->concat($this->bagActivity($posted))
            ->concat($this->invoiceActivity($posted))
            ->concat($this->expenseActivity($posted))
            ->sortByDesc('occurredAt')
            ->take(8)
            ->values();

        return $items->all();
    }

    /** @return Collection<int, array<string, mixed>> */
    private function receiptActivity(string $posted): Collection
    {
        return PlasticReceipt::query()
            ->where('status', $posted)
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get(['id', 'number', 'total_kg', 'posted_at', 'receipt_date'])
            ->map(fn (PlasticReceipt $row) => [
                'id' => 'receipt-'.$row->id,
                'type' => 'receipt',
                'title' => 'Plastic received · '.$row->number,
                'detail' => $this->kgLabel((float) $row->total_kg),
                'occurredAt' => $this->occurredAt($row->posted_at, $row->receipt_date),
                'href' => '/raw-material/receiving/'.$row->id,
            ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function danaActivity(string $posted): Collection
    {
        return DanaProductionBatch::query()
            ->where('status', $posted)
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get(['id', 'number', 'total_good_output_kg', 'posted_at', 'batch_date'])
            ->map(fn (DanaProductionBatch $row) => [
                'id' => 'dana-'.$row->id,
                'type' => 'dana',
                'title' => 'Dana production · '.$row->number,
                'detail' => $this->kgLabel((float) $row->total_good_output_kg),
                'occurredAt' => $this->occurredAt($row->posted_at, $row->batch_date),
                'href' => '/dana/production/'.$row->id,
            ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function danaPurchaseActivity(string $posted): Collection
    {
        return DanaPurchase::query()
            ->where('status', $posted)
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get(['id', 'number', 'total_amount', 'posted_at', 'purchase_date'])
            ->map(fn (DanaPurchase $row) => [
                'id' => 'dana-purchase-'.$row->id,
                'type' => 'purchase',
                'title' => 'Dana purchase · '.$row->number,
                'detail' => $this->moneyLabel((float) $row->total_amount),
                'occurredAt' => $this->occurredAt($row->posted_at, $row->purchase_date),
                'href' => '/dana/purchases/'.$row->id,
            ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function bagActivity(string $posted): Collection
    {
        return BagProductionBatch::query()
            ->where('status', $posted)
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get(['id', 'number', 'finished_kg', 'posted_at', 'batch_date'])
            ->map(fn (BagProductionBatch $row) => [
                'id' => 'bags-'.$row->id,
                'type' => 'bags',
                'title' => 'Bag production · '.$row->number,
                'detail' => $this->kgLabel((float) $row->finished_kg),
                'occurredAt' => $this->occurredAt($row->posted_at, $row->batch_date),
                'href' => '/bags/production/'.$row->id,
            ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function invoiceActivity(string $posted): Collection
    {
        return SalesInvoice::query()
            ->where('status', $posted)
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get(['id', 'number', 'total_amount', 'posted_at', 'invoice_date'])
            ->map(fn (SalesInvoice $row) => [
                'id' => 'invoice-'.$row->id,
                'type' => 'sales',
                'title' => 'Sales invoice · '.$row->number,
                'detail' => $this->moneyLabel((float) $row->total_amount),
                'occurredAt' => $this->occurredAt($row->posted_at, $row->invoice_date),
                'href' => '/sales/invoices/'.$row->id,
            ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function expenseActivity(string $posted): Collection
    {
        return Expense::query()
            ->where('status', $posted)
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get(['id', 'number', 'amount', 'description', 'posted_at', 'expense_date'])
            ->map(fn (Expense $row) => [
                'id' => 'expense-'.$row->id,
                'type' => 'expense',
                'title' => ($row->description !== '' ? $row->description : 'Expense').' · '.$row->number,
                'detail' => $this->moneyLabel((float) $row->amount),
                'occurredAt' => $this->occurredAt($row->posted_at, $row->expense_date),
                'href' => '/people/expenses',
            ]);
    }

    private function occurredAt(mixed $postedAt, mixed $documentDate): string
    {
        if ($postedAt instanceof Carbon) {
            return $postedAt->timezone(self::TIMEZONE)->toIso8601String();
        }

        $date = $documentDate instanceof Carbon
            ? $documentDate->copy()->timezone(self::TIMEZONE)->startOfDay()
            : Carbon::parse((string) $documentDate, self::TIMEZONE)->startOfDay();

        return $date->toIso8601String();
    }

    private function kgLabel(float $kg): string
    {
        return number_format($kg, 3, '.', ',').' KG';
    }

    private function moneyLabel(float $amount): string
    {
        return 'PKR '.number_format($amount, 2, '.', ',');
    }

    /**
     * Posted sales vs purchases for the last 7 factory days (Karachi).
     *
     * @return list<array{date: string, label: string, sales: float, purchases: float}>
     */
    private function weeklyTrend(string $posted, Carbon $now): array
    {
        $start = $now->copy()->startOfWeek(Carbon::MONDAY)->startOfDay();
        $from = $start->toDateString();
        $to = $start->copy()->addDays(6)->toDateString();
        $days = [];

        for ($offset = 0; $offset < 7; $offset++) {
            $date = $start->copy()->addDays($offset);
            $key = $date->toDateString();
            $days[$key] = [
                'date' => $key,
                'label' => $date->format('D'),
                'sales' => 0.0,
                'purchases' => 0.0,
            ];
        }

        $apply = function (iterable $rows, string $field) use (&$days): void {
            foreach ($rows as $row) {
                $key = Carbon::parse((string) $row->d, self::TIMEZONE)->toDateString();
                if (! isset($days[$key])) {
                    continue;
                }
                $days[$key][$field] = $this->money($days[$key][$field] + (float) $row->amount);
            }
        };

        $apply(
            SalesInvoice::query()
                ->where('status', $posted)
                ->whereBetween('invoice_date', [$from, $to])
                ->groupBy('invoice_date')
                ->selectRaw('invoice_date as d, COALESCE(SUM(total_amount), 0) as amount')
                ->get(),
            'sales',
        );

        $apply(
            PlasticReceipt::query()
                ->where('status', $posted)
                ->whereBetween('receipt_date', [$from, $to])
                ->groupBy('receipt_date')
                ->selectRaw('receipt_date as d, COALESCE(SUM(total_amount), 0) as amount')
                ->get(),
            'purchases',
        );

        $apply(
            DanaPurchase::query()
                ->where('status', $posted)
                ->whereBetween('purchase_date', [$from, $to])
                ->groupBy('purchase_date')
                ->selectRaw('purchase_date as d, COALESCE(SUM(total_amount), 0) as amount')
                ->get(),
            'purchases',
        );

        return array_values($days);
    }

    private function float(mixed $value): float
    {
        return round((float) ($value ?? 0), 3);
    }

    private function money(mixed $value): float
    {
        return round((float) ($value ?? 0), 2);
    }
}
