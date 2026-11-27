<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class SalesOrderService
{
    public function __construct(private readonly DocumentNumberService $numbers) {}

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
            ->through(fn (SalesCustomerOrder $order) => [
                'id' => $order->id,
                'number' => $order->number,
                'order_date' => $order->order_date->format('Y-m-d'),
                'total_kg' => (float) $order->total_kg,
                'total_amount' => (float) $order->total_amount,
                'fulfilment_status' => $order->fulfilment_status,
                'payment_status' => $order->payment_status,
                'status' => $order->status->value,
                'person' => $order->person ? ['id' => $order->person->id, 'name' => $order->person->name] : null,
            ]);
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
                'person_id' => $payload['person_id'],
                'notes' => trim((string) ($payload['notes'] ?? '')),
                'subtotal' => MisMath::roundMoney($subtotal),
                'discount' => MisMath::roundMoney($discount),
                'total_amount' => MisMath::roundMoney($total),
                'total_kg' => MisMath::roundKg($kg),
                'fulfilment_status' => $order->fulfilment_status ?: 'open',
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
            $order->fulfilment_status = 'cancelled';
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
        $order->loadMissing(['lines.product', 'person']);

        return [
            'id' => $order->id,
            'number' => $order->number,
            'date' => $order->order_date->format('Y-m-d'),
            'personId' => $order->person_id,
            'personName' => $order->person?->name,
            'notes' => $order->notes,
            'subtotal' => (float) $order->subtotal,
            'discount' => (float) $order->discount,
            'totalAmount' => (float) $order->total_amount,
            'totalKg' => (float) $order->total_kg,
            'fulfilmentStatus' => $order->fulfilment_status,
            'paymentStatus' => $order->payment_status,
            'status' => $order->status->value,
            'postedAt' => $order->posted_at?->toIso8601String(),
            'lines' => $order->lines->map(fn ($line) => [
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
