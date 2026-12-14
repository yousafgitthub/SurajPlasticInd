<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Services\Mis\Bags\BagProductionService;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use App\Support\Mis\OrderFulfilment;
use App\Support\Mis\SalesMoney;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class SalesInvoiceService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly SalesInvoicePostingService $posting,
        private readonly OrderInvoiceProgress $progress,
        private readonly BagProductionService $bags,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = SalesInvoice::query()
            ->select([
                'id', 'number', 'invoice_date', 'person_id', 'subtotal', 'total_kg', 'total_amount',
                'received_amount', 'outstanding_amount', 'payment_status', 'status',
            ])
            ->with([
                'person:id,name',
                'lines' => fn ($q) => $q->with(['product:id,name,kg_per_bag,is_active', 'danaCategory:id,name,kg_per_bag,is_active']),
            ]);

        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('invoice_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('invoice_date', '<=', $filters['to']);
        }
        if (! empty($filters['product_type']) && in_array($filters['product_type'], ['bag', 'dana'], true)) {
            $query->whereHas('lines', fn ($q) => $q->where('line_type', $filters['product_type']));
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhereHas('person', fn ($p) => $p->where('name', 'like', $needle));
            });
        }

        return $query
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (SalesInvoice $invoice) => $this->transformListRow($invoice));
    }

    /**
     * @return array{
     *   postedCount: int,
     *   postedKg: float,
     *   postedAmount: float,
     *   postedOutstanding: float,
     *   bagKg: float,
     *   danaKg: float,
     *   bagAmount: float,
     *   danaAmount: float
     * }
     */
    public function postedSummaries(): array
    {
        $row = SalesInvoice::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('
                COUNT(*) as posted_count,
                COALESCE(SUM(total_kg), 0) as posted_kg,
                COALESCE(SUM(total_amount), 0) as posted_amount,
                COALESCE(SUM(outstanding_amount), 0) as posted_outstanding
            ')
            ->first();

        $lineTotals = DB::table('mis_sales_invoice_lines as lines')
            ->join('mis_sales_invoices as invoices', 'invoices.id', '=', 'lines.invoice_id')
            ->where('invoices.status', DocumentStatus::Posted->value)
            ->selectRaw("
                COALESCE(SUM(CASE WHEN COALESCE(lines.line_type, 'bag') = 'bag' THEN lines.qty_kg ELSE 0 END), 0) as bag_kg,
                COALESCE(SUM(CASE WHEN lines.line_type = 'dana' THEN lines.qty_kg ELSE 0 END), 0) as dana_kg,
                COALESCE(SUM(CASE WHEN COALESCE(lines.line_type, 'bag') = 'bag' THEN lines.amount ELSE 0 END), 0) as bag_amount,
                COALESCE(SUM(CASE WHEN lines.line_type = 'dana' THEN lines.amount ELSE 0 END), 0) as dana_amount
            ")
            ->first();

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedKg' => round((float) ($row?->posted_kg ?? 0), 3),
            'postedAmount' => round((float) ($row?->posted_amount ?? 0), 2),
            'postedOutstanding' => round((float) ($row?->posted_outstanding ?? 0), 2),
            'bagKg' => round((float) ($lineTotals?->bag_kg ?? 0), 3),
            'danaKg' => round((float) ($lineTotals?->dana_kg ?? 0), 3),
            'bagAmount' => round((float) ($lineTotals?->bag_amount ?? 0), 2),
            'danaAmount' => round((float) ($lineTotals?->dana_amount ?? 0), 2),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?SalesInvoice $existing, array $payload, int $userId): SalesInvoice
    {
        $lines = $this->normalizeLines($payload['lines'] ?? []);
        $person = Person::query()->with('roles')->find((int) ($payload['person_id'] ?? 0));
        $errors = SalesInvoiceValidation::validate(
            $payload,
            $lines,
            $this->availableByProduct(),
            $person,
            $this->availableDanaByKey(),
        );
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        return DB::transaction(function () use ($existing, $payload, $lines, $userId) {
            $normalized = $lines;
            if (! empty($payload['order_id'])) {
                $order = SalesCustomerOrder::query()->lockForUpdate()->with('lines')->find((int) $payload['order_id']);
                if (! $order || $order->status !== DocumentStatus::Posted) {
                    throw new \InvalidArgumentException('Invoices can only be created from a posted order.');
                }
                if ((int) $order->person_id !== (int) $payload['person_id']) {
                    throw new \InvalidArgumentException('Invoice customer must match the linked order.');
                }
                $normalized = $this->attachOrderLineIds($order, $normalized);
                $this->progress->assertWithinRemaining($order, $normalized, $existing?->id);
            }

            if ($existing) {
                $locked = SalesInvoice::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft invoices can be edited.');
                }
            }

            $invoice = $existing ?? new SalesInvoice;
            if (! $invoice->exists) {
                $year = (int) date('Y', strtotime((string) $payload['invoice_date']));
                $invoice->number = $this->numbers->next('sales_invoice', 'SI', $year);
                $invoice->created_by = $userId;
            }

            $totals = $this->totals($normalized, (float) ($payload['discount'] ?? 0), (float) ($payload['received_amount'] ?? 0));
            $invoice->fill([
                'invoice_date' => $payload['invoice_date'],
                'person_id' => $payload['person_id'],
                'order_id' => ! empty($payload['order_id']) ? $payload['order_id'] : null,
                'subtotal' => $totals['subtotal'],
                'discount' => $totals['discount'],
                'total_amount' => $totals['total_amount'],
                'total_kg' => $totals['total_kg'],
                'received_amount' => $totals['received_amount'],
                'outstanding_amount' => $totals['outstanding_amount'],
                'payment_status' => SalesMoney::paymentStatus((float) $totals['total_amount'], (float) $totals['received_amount']),
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $invoice->save();

            $invoice->lines()->delete();
            foreach ($normalized as $index => $line) {
                $invoice->lines()->create([...$line, 'line_order' => $index]);
            }

            return $invoice->fresh(['lines.product', 'lines.danaCategory', 'person']);
        });
    }

    public function post(int $invoiceId): SalesInvoice
    {
        $invoice = SalesInvoice::query()->with(['lines.product', 'lines.danaCategory'])->findOrFail($invoiceId);

        return $this->posting->post($invoice);
    }

    public function cancel(int $invoiceId): SalesInvoice
    {
        $invoice = SalesInvoice::query()->findOrFail($invoiceId);

        return $this->posting->cancel($invoice);
    }

    /**
     * @return array<string, mixed>
     */
    public function transform(SalesInvoice $invoice): array
    {
        $invoice->loadMissing(['lines.product', 'lines.danaCategory', 'person', 'order:id,number']);

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'date' => $invoice->invoice_date->format('Y-m-d'),
            'personId' => $invoice->person_id,
            'personName' => $invoice->person?->name,
            'orderId' => $invoice->order_id,
            'orderNumber' => $invoice->order?->number,
            'notes' => $invoice->notes,
            'subtotal' => (float) $invoice->subtotal,
            'discount' => (float) $invoice->discount,
            'totalAmount' => (float) $invoice->total_amount,
            'totalKg' => (float) $invoice->total_kg,
            'receivedAmount' => (float) $invoice->received_amount,
            'outstandingAmount' => (float) $invoice->outstanding_amount,
            'paymentStatus' => $invoice->payment_status,
            'paymentLabel' => OrderFulfilment::paymentLabel((string) $invoice->payment_status),
            'status' => $invoice->status->value,
            'postedAt' => $invoice->posted_at?->toIso8601String(),
            'lines' => $invoice->lines->map(fn ($line) => $this->transformLine($line))->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    public function transformOrderForInvoice(?SalesCustomerOrder $order, ?int $exceptInvoiceId = null): ?array
    {
        if (! $order) {
            return null;
        }
        $order->loadMissing(['lines.product', 'lines.danaCategory']);
        $posted = $this->progress->postedKgByOrderLine($order, $exceptInvoiceId);

        return [
            'id' => $order->id,
            'number' => $order->number,
            'date' => $order->order_date->format('Y-m-d'),
            'personId' => $order->person_id,
            'notes' => $order->notes,
            'discount' => (float) $order->discount,
            'lines' => $order->lines->map(function ($line) use ($posted) {
                $ordered = (float) $line->qty_kg;
                $invoiced = (float) ($posted[(int) $line->id] ?? 0);
                $remaining = max($ordered - $invoiced, 0);

                return [
                    ...$this->transformLine($line),
                    'orderLineId' => $line->id,
                    'orderedKg' => $ordered,
                    'invoicedKg' => round($invoiced, 3),
                    'remainingKg' => round($remaining, 3),
                    'qtyKg' => round($remaining, 3),
                ];
            })->filter(fn ($line) => $line['remainingKg'] > MisMath::KG_EPS)->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function transformForReceipt(SalesInvoice $invoice): array
    {
        $invoice->loadMissing(['lines.product', 'lines.danaCategory', 'person']);

        return [
            'invoiceNumber' => $invoice->number,
            'invoiceDate' => $invoice->invoice_date->format('Y-m-d'),
            'customerName' => $invoice->person?->name ?? '—',
            'subtotal' => (float) $invoice->subtotal,
            'discount' => (float) $invoice->discount,
            'totalAmount' => (float) $invoice->total_amount,
            'paidAmount' => (float) $invoice->received_amount,
            'remainingBalance' => (float) $invoice->outstanding_amount,
            'lines' => $invoice->lines->map(fn ($line) => [
                'lineType' => $line->line_type ?? 'bag',
                'productTypeLabel' => ($line->line_type ?? 'bag') === 'dana' ? 'Dana' : 'Finished Bags',
                'productName' => $line->displayName(),
                'color' => $line->color,
                'qtyKg' => (float) $line->qty_kg,
                'ratePerKg' => (float) $line->rate_per_kg,
                'lineTotal' => (float) $line->amount,
            ])->values()->all(),
        ];
    }

    /**
     * @return array<int, float>
     */
    public function availableByProduct(): array
    {
        return StockLot::query()
            ->where('stock_kind', 'finished')
            ->get(['product_id', 'available_kg'])
            ->mapWithKeys(fn (StockLot $lot) => [(int) $lot->product_id => (float) $lot->available_kg])
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function danaOptions(): array
    {
        return $this->bags->danaLotOptions();
    }

    /**
     * @return array<string, float>
     */
    public function availableDanaByKey(): array
    {
        $map = [];
        foreach ($this->danaOptions() as $option) {
            $key = SalesInvoiceValidation::danaKey((int) $option['categoryId'], (string) $option['color']);
            $map[$key] = (float) $option['availableKg'];
        }

        return $map;
    }

    /**
     * @return array<string, mixed>
     */
    private function transformListRow(SalesInvoice $invoice): array
    {
        $types = $invoice->lines
            ->map(fn ($line) => ($line->line_type ?? 'bag') === 'dana' ? 'dana' : 'bag')
            ->unique()
            ->values()
            ->all();

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'invoice_date' => $invoice->invoice_date->format('Y-m-d'),
            'total_kg' => (float) $invoice->total_kg,
            'total_amount' => (float) $invoice->total_amount,
            'received_amount' => (float) $invoice->received_amount,
            'outstanding_amount' => (float) $invoice->outstanding_amount,
            'payment_status' => $invoice->payment_status,
            'payment_label' => OrderFulfilment::paymentLabel((string) $invoice->payment_status),
            'status' => $invoice->status->value,
            'productTypes' => $types,
            'person' => $invoice->person ? ['id' => $invoice->person->id, 'name' => $invoice->person->name] : null,
            'receipt' => $this->transformForReceipt($invoice),
        ];
    }

    /**
     * @param  object  $line
     * @return array<string, mixed>
     */
    private function transformLine(object $line): array
    {
        $type = $line->line_type ?? 'bag';

        $kgPerBag = $type === 'dana'
            ? $line->danaCategory?->bagModeKgPerBag()
            : $line->product?->bagModeKgPerBag();

        return [
            'id' => $line->id ?? null,
            'orderLineId' => $line->order_line_id ?? null,
            'lineType' => $type,
            'productTypeLabel' => $type === 'dana' ? 'Dana' : 'Finished Bags',
            'productId' => $line->product_id,
            'productName' => method_exists($line, 'displayName') ? $line->displayName() : ($line->product?->name ?? null),
            'danaCategoryId' => $line->dana_category_id,
            'color' => $line->color,
            'qtyKg' => (float) $line->qty_kg,
            'ratePerKg' => (float) $line->rate_per_kg,
            'amount' => (float) $line->amount,
            'kgPerBag' => $kgPerBag,
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     * @return array<string, string>
     */
    private function totals(array $lines, float $discount, float $received): array
    {
        $kg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $lines)));
        $subtotal = (float) MisMath::roundMoney(array_sum(array_map(fn ($line) => (float) $line['amount'], $lines)));
        $disc = (float) MisMath::roundMoney(max($discount, 0));
        $total = (float) MisMath::roundMoney(max($subtotal - $disc, 0));
        $recv = (float) MisMath::roundMoney(max($received, 0));

        return [
            'total_kg' => MisMath::roundKg($kg),
            'subtotal' => MisMath::roundMoney($subtotal),
            'discount' => MisMath::roundMoney($disc),
            'total_amount' => MisMath::roundMoney($total),
            'received_amount' => MisMath::roundMoney($recv),
            'outstanding_amount' => MisMath::outstanding($total, $recv),
        ];
    }

    /**
     * @param  mixed  $lines
     * @return list<array<string, mixed>>
     */
    private function normalizeLines(mixed $lines): array
    {
        $out = [];
        foreach (is_array($lines) ? $lines : [] as $line) {
            $type = (string) ($line['line_type'] ?? 'bag');
            $qty = (float) ($line['qty_kg'] ?? 0);
            $hasIdentity = $type === 'dana'
                ? ! empty($line['dana_category_id'])
                : ! empty($line['product_id']);
            if ($qty <= 0 && ! $hasIdentity) {
                continue;
            }
            $rate = (float) ($line['rate_per_kg'] ?? 0);
            $out[] = [
                'line_type' => $type === 'dana' ? 'dana' : 'bag',
                'product_id' => $type === 'bag' && ! empty($line['product_id']) ? (int) $line['product_id'] : null,
                'dana_category_id' => $type === 'dana' && ! empty($line['dana_category_id']) ? (int) $line['dana_category_id'] : null,
                'color' => $type === 'dana' ? trim((string) ($line['color'] ?? '')) : null,
                'order_line_id' => ! empty($line['order_line_id']) ? (int) $line['order_line_id'] : null,
                'qty_kg' => MisMath::roundKg($qty),
                'rate_per_kg' => MisMath::roundMoney($rate),
                'amount' => MisMath::lineAmount($qty, $rate),
            ];
        }

        return $out;
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     * @return list<array<string, mixed>>
     */
    private function attachOrderLineIds(SalesCustomerOrder $order, array $lines): array
    {
        $used = [];
        foreach ($lines as $index => $line) {
            $orderLineId = (int) ($line['order_line_id'] ?? 0);
            if ($orderLineId > 0) {
                $used[$orderLineId] = true;

                continue;
            }
            $match = $order->lines->first(function ($orderLine) use ($line, $used) {
                if (! empty($used[(int) $orderLine->id])) {
                    return false;
                }
                $type = (string) ($line['line_type'] ?? 'bag');
                $orderType = (string) ($orderLine->line_type ?? 'bag');
                if ($type !== $orderType) {
                    return false;
                }
                if ($type === 'dana') {
                    return (int) $orderLine->dana_category_id === (int) ($line['dana_category_id'] ?? 0)
                        && mb_strtolower(trim((string) $orderLine->color)) === mb_strtolower(trim((string) ($line['color'] ?? '')));
                }

                return (int) $orderLine->product_id === (int) ($line['product_id'] ?? 0);
            });
            if ($match) {
                $lines[$index]['order_line_id'] = (int) $match->id;
                $used[(int) $match->id] = true;
            }
        }

        return $lines;
    }
}
