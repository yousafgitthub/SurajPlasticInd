<?php

namespace App\Services\Mis\Dana;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaPurchase;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class DanaPurchaseService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly DanaPurchasePostingService $posting,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = DanaPurchase::query()
            ->select([
                'id', 'number', 'purchase_date', 'person_id', 'total_kg', 'total_amount',
                'paid_amount', 'outstanding_amount', 'status',
            ])
            ->with('person:id,name');

        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('purchase_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('purchase_date', '<=', $filters['to']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhereHas('person', fn ($p) => $p->where('name', 'like', $needle));
            });
        }

        return $query
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (DanaPurchase $purchase) => [
                'id' => $purchase->id,
                'number' => $purchase->number,
                'purchase_date' => $purchase->purchase_date->format('Y-m-d'),
                'person_id' => $purchase->person_id,
                'total_kg' => (float) $purchase->total_kg,
                'total_amount' => (float) $purchase->total_amount,
                'paid_amount' => (float) $purchase->paid_amount,
                'outstanding_amount' => (float) $purchase->outstanding_amount,
                'status' => $purchase->status->value,
                'person' => $purchase->person
                    ? ['id' => $purchase->person->id, 'name' => $purchase->person->name]
                    : null,
            ]);
    }

    /**
     * @return array{postedCount: int, postedKg: float, postedAmount: float, outstanding: float}
     */
    public function postedSummaries(): array
    {
        $row = DanaPurchase::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('
                COUNT(*) as posted_count,
                COALESCE(SUM(total_kg), 0) as posted_kg,
                COALESCE(SUM(total_amount), 0) as posted_amount,
                COALESCE(SUM(outstanding_amount), 0) as outstanding
            ')
            ->first();

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedKg' => round((float) ($row?->posted_kg ?? 0), 3),
            'postedAmount' => round((float) ($row?->posted_amount ?? 0), 2),
            'outstanding' => round((float) ($row?->outstanding ?? 0), 2),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?DanaPurchase $existing, array $payload, int $userId): DanaPurchase
    {
        $lines = $this->normalizeLines($payload['lines'] ?? []);
        $categories = DanaCategory::query()->get()->keyBy('id');
        $errors = $this->validate($payload, $lines, $categories);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        $totalKg = (float) MisMath::roundKg(array_sum(array_map(fn ($line) => (float) $line['qty_kg'], $lines)));
        $totalAmount = (float) MisMath::roundMoney(array_sum(array_map(fn ($line) => (float) $line['amount'], $lines)));
        $paid = (float) MisMath::roundMoney((float) ($payload['paid_amount'] ?? 0));

        return DB::transaction(function () use ($existing, $payload, $lines, $totalKg, $totalAmount, $paid, $userId) {
            if ($existing) {
                $locked = DanaPurchase::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft purchases can be edited.');
                }
            }

            $purchase = $existing ?? new DanaPurchase;
            if (! $purchase->exists) {
                $year = (int) date('Y', strtotime((string) $payload['purchase_date']));
                $purchase->number = $this->numbers->next('dana_purchase', 'DX', $year);
                $purchase->created_by = $userId;
            }

            $purchase->fill([
                'purchase_date' => $payload['purchase_date'],
                'person_id' => $payload['person_id'],
                'total_kg' => MisMath::roundKg($totalKg),
                'total_amount' => MisMath::roundMoney($totalAmount),
                'paid_amount' => MisMath::roundMoney($paid),
                'outstanding_amount' => MisMath::outstanding($totalAmount, $paid),
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $purchase->save();
            $purchase->lines()->delete();
            foreach ($lines as $index => $line) {
                $purchase->lines()->create([...$line, 'line_order' => $index]);
            }

            return $purchase->fresh(['lines.category', 'person']);
        });
    }

    public function post(int $purchaseId): DanaPurchase
    {
        return $this->posting->post(DanaPurchase::query()->with('lines.category')->findOrFail($purchaseId));
    }

    public function cancel(int $purchaseId): DanaPurchase
    {
        return $this->posting->cancel(DanaPurchase::query()->findOrFail($purchaseId));
    }

    /**
     * @return array<string, mixed>
     */
    public function transform(DanaPurchase $purchase): array
    {
        $purchase->loadMissing(['lines.category', 'person']);

        return [
            'id' => $purchase->id,
            'number' => $purchase->number,
            'date' => $purchase->purchase_date->format('Y-m-d'),
            'personId' => $purchase->person_id,
            'personName' => $purchase->person?->name,
            'notes' => $purchase->notes,
            'totalKg' => (float) $purchase->total_kg,
            'totalAmount' => (float) $purchase->total_amount,
            'paidAmount' => (float) $purchase->paid_amount,
            'outstandingAmount' => (float) $purchase->outstanding_amount,
            'status' => $purchase->status->value,
            'postedAt' => $purchase->posted_at?->toIso8601String(),
            'lines' => $purchase->lines->map(fn ($line) => [
                'id' => $line->id,
                'categoryId' => $line->category_id,
                'categoryName' => $line->category?->name,
                'color' => $line->color,
                'qtyBags' => (int) $line->qty_bags,
                'qtyKg' => (float) $line->qty_kg,
                'ratePerKg' => (float) $line->rate_per_kg,
                'amount' => (float) $line->amount,
            ])->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  list<array<string, mixed>>  $lines
     * @param  \Illuminate\Support\Collection<int, DanaCategory>  $categories
     * @return list<string>
     */
    private function validate(array $payload, array $lines, $categories): array
    {
        $errors = [];
        if (empty($payload['purchase_date'])) {
            $errors[] = 'Purchase date is required.';
        }
        if (empty($payload['person_id'])) {
            $errors[] = 'Select a Dana supplier / person.';
        }
        $paid = (float) ($payload['paid_amount'] ?? 0);
        if ($paid < 0) {
            $errors[] = 'Paid amount cannot be negative.';
        }
        if ($lines === []) {
            $errors[] = 'Add at least one Dana line.';
        }
        $totalAmount = array_sum(array_map(fn ($line) => (float) $line['amount'], $lines));
        if ($paid - $totalAmount > 0.009) {
            $errors[] = 'Paid amount cannot exceed total purchase amount.';
        }
        foreach ($lines as $index => $line) {
            $n = $index + 1;
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category) {
                $errors[] = "Line {$n}: choose a Dana type.";
            } elseif (! $category->creates_dana_stock) {
                $errors[] = "Line {$n}: scrap cannot be purchased into Dana inventory.";
            }
            if (trim((string) ($line['color'] ?? '')) === '') {
                $errors[] = "Line {$n}: color is required.";
            }
            if ((float) ($line['qty_kg'] ?? 0) <= 0) {
                $errors[] = "Line {$n}: quantity must be greater than 0 KG.";
            }
            if ((float) ($line['rate_per_kg'] ?? 0) < 0) {
                $errors[] = "Line {$n}: rate cannot be negative.";
            }
        }

        return $errors;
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
            $rate = (float) ($line['rate_per_kg'] ?? 0);
            if ($qty <= 0 && empty($line['category_id'])) {
                continue;
            }
            $out[] = [
                'category_id' => (int) ($line['category_id'] ?? 0),
                'color' => trim((string) ($line['color'] ?? '')),
                'qty_bags' => max(0, (int) ($line['qty_bags'] ?? 0)),
                'qty_kg' => MisMath::roundKg($qty),
                'rate_per_kg' => MisMath::roundMoney($rate),
                'amount' => MisMath::lineAmount($qty, $rate),
            ];
        }

        return $out;
    }
}
