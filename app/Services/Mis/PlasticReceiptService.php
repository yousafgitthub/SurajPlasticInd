<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Support\Mis\MasterDataCatalog;
use App\Support\Mis\MaterialLineRules;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\PlasticReceiptLine;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class PlasticReceiptService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly PlasticReceiptPostingService $posting,
    ) {}

    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = PlasticReceipt::query()
            ->select([
                'id', 'number', 'receipt_date', 'person_id', 'vehicle_ref',
                'total_kg', 'total_amount', 'paid_amount', 'outstanding_amount', 'status',
            ])
            ->with(['person:id,name', 'lines:id,receipt_id,category_id']);

        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('receipt_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('receipt_date', '<=', $filters['to']);
        }
        if (! empty($filters['category_id'])) {
            $query->whereHas('lines', fn ($q) => $q->where('category_id', $filters['category_id']));
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhere('vehicle_ref', 'like', $needle)
                    ->orWhereHas('person', fn ($p) => $p->where('name', 'like', $needle));
            });
        }

        $sort = $filters['sort'] ?? 'receipt_date';
        $dir = ($filters['dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        $allowed = ['receipt_date', 'number', 'total_kg', 'total_amount', 'status'];
        if (! in_array($sort, $allowed, true)) {
            $sort = 'receipt_date';
        }

        return $query
            ->orderBy($sort, $dir)
            ->paginate(15)
            ->withQueryString()
            ->through(function (PlasticReceipt $receipt) {
                return [
                    'id' => $receipt->id,
                    'number' => $receipt->number,
                    'receipt_date' => $receipt->receipt_date->format('Y-m-d'),
                    'person_id' => $receipt->person_id,
                    'total_kg' => (float) $receipt->total_kg,
                    'total_amount' => (float) $receipt->total_amount,
                    'paid_amount' => (float) $receipt->paid_amount,
                    'outstanding_amount' => (float) $receipt->outstanding_amount,
                    'status' => $receipt->status->value,
                    'person' => $receipt->person
                        ? ['id' => $receipt->person->id, 'name' => $receipt->person->name]
                        : null,
                ];
            });
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?PlasticReceipt $existing, array $payload, int $userId): PlasticReceipt
    {
        $lines = $this->normalizeLines($payload['lines'] ?? []);
        $errors = ReceiptValidation::validate([
            'receipt_date' => $payload['receipt_date'] ?? null,
            'person_id' => $payload['person_id'] ?? null,
            'paid_amount' => $payload['paid_amount'] ?? 0,
        ], $lines);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        return DB::transaction(function () use ($existing, $payload, $lines, $userId) {
            if ($existing) {
                $locked = PlasticReceipt::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft receipts can be edited.');
                }
            }

            $totals = ReceiptValidation::sumLines($lines);
            $paid = (float) ($payload['paid_amount'] ?? 0);

            $receipt = $existing ?? new PlasticReceipt;
            if (! $receipt->exists) {
                $year = (int) date('Y', strtotime((string) $payload['receipt_date']));
                $receipt->number = $this->numbers->next('receipt', 'RP', $year);
                $receipt->created_by = $userId;
            }

            $receipt->fill([
                'receipt_date' => $payload['receipt_date'],
                'person_id' => $payload['person_id'],
                'vehicle_ref' => trim((string) ($payload['vehicle_ref'] ?? '')),
                'notes' => trim((string) ($payload['notes'] ?? '')),
                'total_kg' => $totals['total_kg'],
                'total_amount' => $totals['total_amount'],
                'paid_amount' => $paid,
                'outstanding_amount' => (float) \App\Support\Mis\MisMath::outstanding($totals['total_amount'], $paid),
                'status' => DocumentStatus::Draft,
            ]);
            $receipt->save();

            $receipt->lines()->delete();
            foreach ($lines as $index => $line) {
                $receipt->lines()->create([
                    ...$line,
                    'line_order' => $index,
                ]);
            }

            return $receipt->fresh(['lines.category', 'person']);
        });
    }

    public function post(int $receiptId): PlasticReceipt
    {
        $receipt = PlasticReceipt::query()->with('lines.category')->findOrFail($receiptId);

        return $this->posting->post($receipt);
    }

    public function cancel(int $receiptId): PlasticReceipt
    {
        $receipt = PlasticReceipt::query()->findOrFail($receiptId);

        return $this->posting->cancel($receipt);
    }

    /**
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<int, array<string, mixed>>
     */
    private function normalizeLines(array $lines): array
    {
        MasterDataCatalog::assertReceiptLines($lines);

        $categoryIds = collect($lines)->pluck('category_id')->filter()->unique();
        $colorIds = collect($lines)->pluck('color_id')->filter()->unique();
        $categories = MaterialCategory::query()->whereIn('id', $categoryIds)->get()->keyBy('id');
        $colors = MaterialColor::query()->whereIn('id', $colorIds)->get()->keyBy('id');
        $normalized = [];

        foreach ($lines as $line) {
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category) {
                throw new \InvalidArgumentException('Please select a valid category.');
            }
            $colorId = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);
            $resolved = MaterialLineRules::resolveReceiptLineColor($category, $colorId);
            $sortedState = $category->is_unsorted_bucket ? 'unsorted' : 'sorted';
            $qty = (float) ($line['qty_kg'] ?? 0);
            $rate = (float) ($line['rate_per_kg'] ?? 0);

            $normalized[] = [
                'category_id' => (int) $line['category_id'],
                'color_id' => $resolved['color_id'],
                'color' => $resolved['color'],
                'qty_kg' => $qty,
                'rate_per_kg' => $rate,
                'amount' => (float) \App\Support\Mis\MisMath::lineAmount($qty, $rate),
                'sorted_state' => $sortedState,
            ];
        }

        return $normalized;
    }
}