<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use App\Support\Mis\SalesMoney;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class SalesInvoiceService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly SalesInvoicePostingService $posting,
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
                'lines' => fn ($q) => $q->with('product:id,name'),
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
     * @return array{postedCount: int, postedKg: float, postedAmount: float, postedOutstanding: float}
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

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedKg' => round((float) ($row?->posted_kg ?? 0), 3),
            'postedAmount' => round((float) ($row?->posted_amount ?? 0), 2),
            'postedOutstanding' => round((float) ($row?->posted_outstanding ?? 0), 2),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?SalesInvoice $existing, array $payload, int $userId): SalesInvoice
    {
        $lines = $this->normalizeLines($payload['lines'] ?? []);
        $person = Person::query()->with('roles')->find((int) ($payload['person_id'] ?? 0));
        $errors = SalesInvoiceValidation::validate($payload, $lines, $this->availableByProduct(), $person);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        if (! empty($payload['order_id'])) {
            $order = SalesCustomerOrder::query()->find((int) $payload['order_id']);
            if (! $order || $order->status === DocumentStatus::Cancelled) {
                throw new \InvalidArgumentException('Linked order is not available.');
            }
            if ((int) $order->person_id !== (int) $payload['person_id']) {
                throw new \InvalidArgumentException('Invoice customer must match the linked order.');
            }
        }

        return DB::transaction(function () use ($existing, $payload, $lines, $userId) {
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

            $totals = $this->totals($lines, (float) ($payload['discount'] ?? 0), (float) ($payload['received_amount'] ?? 0));
            $invoice->fill([
                'invoice_date' => $payload['invoice_date'],
                'person_id' => $payload['person_id'],
                'order_id' => ! empty($payload['order_id']) ? $payload['order_id'] : null,
                'notes' => trim((string) ($payload['notes'] ?? '')),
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
            foreach ($lines as $index => $line) {
                $invoice->lines()->create([...$line, 'line_order' => $index]);
            }

            return $invoice->fresh(['lines.product', 'person']);
        });
    }

    public function post(int $invoiceId): SalesInvoice
    {
        $invoice = SalesInvoice::query()->with('lines.product')->findOrFail($invoiceId);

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
        $invoice->loadMissing(['lines.product', 'person', 'order:id,number']);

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
            'status' => $invoice->status->value,
            'postedAt' => $invoice->posted_at?->toIso8601String(),
            'lines' => $invoice->lines->map(fn ($line) => [
                'id' => $line->id,
                'productId' => $line->product_id,
                'productName' => $line->product?->name,
                'qtyKg' => (float) $line->qty_kg,
                'ratePerKg' => (float) $line->rate_per_kg,
                'amount' => (float) $line->amount,
            ])->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    public function transformOrderForInvoice(?SalesCustomerOrder $order): ?array
    {
        if (! $order) {
            return null;
        }
        $order->loadMissing('lines');

        return [
            'id' => $order->id,
            'number' => $order->number,
            'date' => $order->order_date->format('Y-m-d'),
            'personId' => $order->person_id,
            'notes' => $order->notes,
            'discount' => (float) $order->discount,
            'lines' => $order->lines->map(fn ($line) => [
                'productId' => $line->product_id,
                'qtyKg' => (float) $line->qty_kg,
                'ratePerKg' => (float) $line->rate_per_kg,
            ])->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function transformForReceipt(SalesInvoice $invoice): array
    {
        $invoice->loadMissing(['lines.product', 'person']);

        return [
            'invoiceNumber' => $invoice->number,
            'invoiceDate' => $invoice->invoice_date->format('Y-m-d'),
            'customerName' => $invoice->person?->name ?? '—',
            'subtotal' => (float) $invoice->subtotal,
            'paidAmount' => (float) $invoice->received_amount,
            'remainingBalance' => (float) $invoice->outstanding_amount,
            'lines' => $invoice->lines->map(fn ($line) => [
                'productName' => $line->product?->name ?? '—',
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
     * @return array<string, mixed>
     */
    private function transformListRow(SalesInvoice $invoice): array
    {
        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'invoice_date' => $invoice->invoice_date->format('Y-m-d'),
            'total_kg' => (float) $invoice->total_kg,
            'total_amount' => (float) $invoice->total_amount,
            'received_amount' => (float) $invoice->received_amount,
            'outstanding_amount' => (float) $invoice->outstanding_amount,
            'payment_status' => $invoice->payment_status,
            'status' => $invoice->status->value,
            'person' => $invoice->person ? ['id' => $invoice->person->id, 'name' => $invoice->person->name] : null,
            'receipt' => $this->transformForReceipt($invoice),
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
            $qty = (float) ($line['qty_kg'] ?? 0);
            if ($qty <= 0 && empty($line['product_id'])) {
                continue;
            }
            $rate = (float) ($line['rate_per_kg'] ?? 0);
            $out[] = [
                'product_id' => (int) ($line['product_id'] ?? 0),
                'qty_kg' => MisMath::roundKg($qty),
                'rate_per_kg' => MisMath::roundMoney($rate),
                'amount' => MisMath::lineAmount($qty, $rate),
            ];
        }

        return $out;
    }
}
