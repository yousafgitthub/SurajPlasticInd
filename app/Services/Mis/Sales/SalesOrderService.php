<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use App\Support\Mis\OrderFulfilment;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class SalesOrderService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly OrderInvoiceProgress $progress,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = SalesCustomerOrder::query()
            ->select([
                'id', 'number', 'order_date', 'person_id', 'total_kg', 'total_amount',
                'fulfilment_status', 'payment_status', 'status',
            ])
            ->withSum('lines as invoiced_kg', 'invoiced_kg')
            ->with(['person:id,name']);

        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('order_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('order_date', '<=', $filters['to']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhereHas('person', fn ($p) => $p->where('name', 'like', $needle));
            });
        }

        return $query
            ->orderByDesc('order_date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(function (SalesCustomerOrder $order) {
                $ordered = (float) $order->total_kg;
                $invoiced = (float) ($order->getAttribute('invoiced_kg') ?? 0);

                return [
                    'id' => $order->id,
                    'number' => $order->number,
                    'order_date' => $order->order_date->format('Y-m-d'),
                    'total_kg' => $ordered,
                    'invoiced_kg' => $invoiced,
                    'remaining_kg' => round(max($ordered - $invoiced, 0), 3),
                    'total_amount' => (float) $order->total_amount,
                    'fulfilment_status' => $order->fulfilment_status,
                    'fulfilment_label' => OrderFulfilment::label((string) $order->fulfilment_status),
                    'payment_status' => $order->payment_status,
                    'status' => $order->status->value,
                    'person' => $order->person ? ['id' => $order->person->id, 'name' => $order->person->name] : null,
                ];
            });
    }

    /**
     * @return array{postedCount: int, postedKg: float, postedAmount: float}
     */
    public function postedSummaries(): array
    {
        $row = SalesCustomerOrder::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('
                COUNT(*) as posted_count,
                COALESCE(SUM(total_kg), 0) as posted_kg,
                COALESCE(SUM(total_amount), 0) as posted_amount
            ')
            ->first();

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedKg' => round((float) ($row?->posted_kg ?? 0), 3),
            'postedAmount' => round((float) ($row?->posted_amount ?? 0), 2),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?SalesCustomerOrder $existing, array $payload, int $userId): SalesCustomerOrder
    {
        $lines = $this->normalizeLines($payload['lines'] ?? []);
        $person = Person::query()->with('roles')->find((int) ($payload['person_id'] ?? 0));
        $errors = SalesInvoiceValidation::validateOrder($payload, $lines, $person);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        return DB::transaction(function () use ($existing, $payload, $lines, $userId) {
            if ($existing) {
                $locked = SalesCustomerOrder::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft orders can be edited.');
                }
            }

            $order = $existing ?? new SalesCustomerOrder;
            if (! $order->exists) {
                $year = (int) date('Y', strtotime((string) $payload['order_date']));
                $order->number = $this->numbers->next('customer_order', 'CO', $year);
                $order->created_by = $userId;
            }

            $kg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $lines)));
            $subtotal = (float) MisMath::roundMoney(array_sum(array_map(fn ($line) => (float) $line['amount'], $lines)));
            $discount = (float) MisMath::roundMoney(max((float) ($payload['discount'] ?? 0), 0));
            $total = (float) MisMath::roundMoney(max($subtotal - $discount, 0));

            $order->fill([
                'order_date' => $payload['order_date'],
                'expected_delivery_date' => $payload['expected_delivery_date'] ?? null,
                'person_id' => $payload['person_id'],
                'subtotal' => MisMath::roundMoney($subtotal),
                'discount' => MisMath::roundMoney($discount),
                'total_amount' => MisMath::roundMoney($total),
                'total_kg' => MisMath::roundKg($kg),
                'fulfilment_status' => $order->fulfilment_status ?: OrderFulfilment::Pending,
                'payment_status' => $order->payment_status ?: 'unpaid',
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $order->save();

            $order->lines()->delete();
            foreach ($lines as $index => $line) {
                $order->lines()->create([...$line, 'line_order' => $index]);
            }

            return $order->fresh(['lines.product', 'person']);
        });
    }

    public function post(int $orderId): SalesCustomerOrder
    {
        return DB::transaction(function () use ($orderId) {
            $order = SalesCustomerOrder::query()->lockForUpdate()->findOrFail($orderId);
            if ($order->status !== DocumentStatus::Draft) {
                throw new \RuntimeException('Only draft orders can be posted.');
            }
            $order->status = DocumentStatus::Posted;
            $order->fulfilment_status = $order->fulfilment_status ?: OrderFulfilment::Pending;
            $order->posted_at = now();
            $order->save();

            return $order;
        });
    }

    public function cancel(int $orderId): SalesCustomerOrder
    {
        return DB::transaction(function () use ($orderId) {
            $order = SalesCustomerOrder::query()->lockForUpdate()->findOrFail($orderId);
            if ($order->status === DocumentStatus::Cancelled) {
                throw new \RuntimeException('Already cancelled.');
            }
            $linked = $order->invoices()->where('status', '!=', DocumentStatus::Cancelled->value)->exists();
            if ($linked) {
                throw new \RuntimeException('Cancel related sales invoices before cancelling this order.');
            }
            $order->status = DocumentStatus::Cancelled;
            $order->fulfilment_status = OrderFulfilment::Cancelled;
            $order->posted_at = null;
            $order->save();

            return $order;
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function transform(SalesCustomerOrder $order): array
    {
        $order->loadMissing(['lines.product', 'lines.danaCategory', 'person', 'invoices' => fn ($q) => $q->orderByDesc('invoice_date')->orderByDesc('id')]);
        $posted = $this->progress->postedKgByOrderLine($order);
        $orderedKg = (float) $order->total_kg;
        $invoicedKg = array_sum($posted);
        $remainingKg = max($orderedKg - $invoicedKg, 0);

        return [
            'id' => $order->id,
            'number' => $order->number,
            'date' => $order->order_date->format('Y-m-d'),
            'expectedDeliveryDate' => $order->expected_delivery_date?->format('Y-m-d'),
            'personId' => $order->person_id,
            'personName' => $order->person?->name,
            'notes' => $order->notes,
            'subtotal' => (float) $order->subtotal,
            'discount' => (float) $order->discount,
            'totalAmount' => (float) $order->total_amount,
            'totalKg' => $orderedKg,
            'invoicedKg' => round($invoicedKg, 3),
            'remainingKg' => round($remainingKg, 3),
            'fulfilmentStatus' => $order->fulfilment_status,
            'fulfilmentLabel' => OrderFulfilment::label((string) $order->fulfilment_status),
            'paymentStatus' => $order->payment_status,
            'status' => $order->status->value,
            'postedAt' => $order->posted_at?->toIso8601String(),
            'canInvoice' => $order->status === DocumentStatus::Posted && $remainingKg > MisMath::KG_EPS,
            'invoices' => $order->invoices
                ->map(fn ($invoice) => [
                    'id' => $invoice->id,
                    'number' => $invoice->number,
                    'date' => $invoice->invoice_date->format('Y-m-d'),
                    'qtyKg' => (float) $invoice->total_kg,
                    'amount' => (float) $invoice->total_amount,
                    'paymentStatus' => $invoice->payment_status,
                    'paymentLabel' => OrderFulfilment::paymentLabel((string) $invoice->payment_status),
                    'status' => $invoice->status->value,
                ])
                ->values()
                ->all(),
            'lines' => $order->lines->map(function ($line) use ($posted) {
                $invoiced = (float) ($posted[(int) $line->id] ?? 0);
                $ordered = (float) $line->qty_kg;
                $type = $line->line_type ?? 'bag';

                $kgPerBag = $type === 'dana'
                    ? $line->danaCategory?->bagModeKgPerBag()
                    : $line->product?->bagModeKgPerBag();

                return [
                    'id' => $line->id,
                    'lineType' => $type,
                    'productTypeLabel' => $type === 'dana' ? 'Dana' : 'Finished Bags',
                    'productId' => $line->product_id,
                    'productName' => $line->displayName(),
                    'danaCategoryId' => $line->dana_category_id,
                    'color' => $line->color,
                    'qtyKg' => $ordered,
                    'invoicedKg' => round($invoiced, 3),
                    'remainingKg' => round(max($ordered - $invoiced, 0), 3),
                    'ratePerKg' => (float) $line->rate_per_kg,
                    'amount' => (float) $line->amount,
                    'kgPerBag' => $kgPerBag,
                ];
            })->values()->all(),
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
                'qty_kg' => MisMath::roundKg($qty),
                'rate_per_kg' => MisMath::roundMoney($rate),
                'amount' => MisMath::lineAmount($qty, $rate),
            ];
        }

        return $out;
    }
}
