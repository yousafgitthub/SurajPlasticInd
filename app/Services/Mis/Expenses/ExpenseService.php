<?php

namespace App\Services\Mis\Expenses;

use App\Enums\DocumentStatus;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

final class ExpenseService
{
    public const GENERAL_HALL = 'general';

    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly ExpensePostingService $posting,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Expense::query()
            ->with('category:id,name')
            ->orderByDesc('expense_date')
            ->orderByDesc('id');

        if (! empty($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }
        if (! empty($filters['hall_ref'])) {
            $query->where('hall_ref', $filters['hall_ref']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('expense_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('expense_date', '<=', $filters['to']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($inner) use ($needle) {
                $inner->where('number', 'like', $needle)
                    ->orWhere('description', 'like', $needle);
            });
        }

        $hallNames = $this->hallNameMap();

        return $query
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Expense $expense) => $this->listRow($expense, $hallNames));
    }

    /**
     * @return array{postedCount: int, postedAmount: float}
     */
    public function postedSummaries(): array
    {
        $row = Expense::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('COUNT(*) as posted_count, COALESCE(SUM(amount), 0) as posted_amount')
            ->first();

        return [
            'postedCount' => (int) ($row->posted_count ?? 0),
            'postedAmount' => (float) ($row->posted_amount ?? 0),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?Expense $existing, array $payload, int $userId): Expense
    {
        $categoryId = (int) ($payload['category_id'] ?? 0);
        $category = ExpenseCategory::query()->find($categoryId);
        if (! $category || ! $category->is_active) {
            throw new InvalidArgumentException('Select an expense category.');
        }

        $amount = (float) MisMath::roundMoney((float) ($payload['amount'] ?? 0));
        if ($amount <= 0) {
            throw new InvalidArgumentException('Enter an expense amount greater than zero.');
        }

        $date = (string) ($payload['expense_date'] ?? '');
        if ($date === '') {
            throw new InvalidArgumentException('Enter the expense date.');
        }

        $hallRef = $this->normalizeHallRef((string) ($payload['hall_ref'] ?? self::GENERAL_HALL));

        $method = (string) ($payload['payment_method'] ?? 'cash');
        $paymentStatus = (string) ($payload['payment_status'] ?? 'paid');
        if (! in_array($paymentStatus, ['paid', 'unpaid'], true)) {
            $paymentStatus = 'paid';
        }

        return DB::transaction(function () use ($existing, $payload, $category, $amount, $date, $hallRef, $method, $paymentStatus, $userId) {
            if ($existing) {
                $locked = Expense::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new RuntimeException('Only draft expenses can be edited.');
                }
            }

            $doc = $existing ?? new Expense;
            if (! $doc->exists) {
                $year = (int) date('Y', strtotime($date));
                $doc->number = $this->numbers->next('expense', 'EX', $year);
                $doc->created_by = $userId;
            }

            $doc->fill([
                'expense_date' => $date,
                'category_id' => $category->id,
                'hall_ref' => $hallRef,
                'amount' => $amount,
                'payment_method' => $method,
                'description' => trim((string) ($payload['description'] ?? '')),
                'attachment_name' => trim((string) ($payload['attachment_name'] ?? '')),
                'payment_status' => $paymentStatus,
                'status' => DocumentStatus::Draft,
            ]);
            $doc->save();

            return $doc->fresh('category');
        });
    }

    public function post(int $id): Expense
    {
        return $this->posting->post(Expense::query()->findOrFail($id));
    }

    public function cancel(int $id): Expense
    {
        return $this->posting->cancel(Expense::query()->findOrFail($id));
    }

    /**
     * @return list<array{id: int, name: string}>
     */
    public function categoryOptions(): array
    {
        return ExpenseCategory::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (ExpenseCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
            ])
            ->all();
    }

    /**
     * @return list<array{id: string, name: string}>
     */
    public function hallOptions(): array
    {
        $halls = Hall::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Hall $hall) => [
                'id' => (string) $hall->id,
                'name' => $hall->name,
            ])
            ->all();

        return array_merge(
            [['id' => self::GENERAL_HALL, 'name' => 'General']],
            $halls,
        );
    }

    public function hallLabel(string $hallRef): string
    {
        if ($hallRef === '' || $hallRef === self::GENERAL_HALL || $hallRef === 'hall_general') {
            return 'General';
        }

        return $this->hallNameMap()[$hallRef] ?? $hallRef;
    }

    public function normalizeHallRef(string $hallRef): string
    {
        $hallRef = trim($hallRef);
        if ($hallRef === '' || $hallRef === self::GENERAL_HALL || $hallRef === 'hall_general') {
            return self::GENERAL_HALL;
        }

        $hall = Hall::query()
            ->where('id', $hallRef)
            ->orWhere('legacy_id', $hallRef)
            ->first();
        if (! $hall) {
            throw new InvalidArgumentException('Select a hall allocation.');
        }

        return (string) $hall->id;
    }

    /**
     * @return array<string, mixed>
     */
    public function transform(Expense $expense): array
    {
        $expense->loadMissing('category');

        return $this->listRow($expense, $this->hallNameMap());
    }

    /**
     * @param  array<string, string>  $hallNames
     * @return array<string, mixed>
     */
    private function listRow(Expense $expense, array $hallNames): array
    {
        $hallRef = (string) $expense->hall_ref;

        return [
            'id' => $expense->id,
            'number' => $expense->number,
            'date' => $expense->expense_date?->format('Y-m-d'),
            'category_id' => $expense->category_id,
            'category' => $expense->category?->name ?? '—',
            'hall_ref' => $hallRef === '' ? self::GENERAL_HALL : $hallRef,
            'hall' => $this->labelFromMap($hallRef, $hallNames),
            'amount' => (float) $expense->amount,
            'payment_method' => $expense->payment_method,
            'payment_status' => $expense->payment_status,
            'description' => $expense->description,
            'attachment_name' => $expense->attachment_name,
            'status' => $expense->status->value,
        ];
    }

    /**
     * @return array<string, string>
     */
    private function hallNameMap(): array
    {
        $map = [self::GENERAL_HALL => 'General', 'hall_general' => 'General'];
        foreach (Hall::query()->get(['id', 'name', 'legacy_id']) as $hall) {
            $map[(string) $hall->id] = $hall->name;
            if ($hall->legacy_id) {
                $map[(string) $hall->legacy_id] = $hall->name;
            }
        }

        return $map;
    }

    /**
     * @param  array<string, string>  $hallNames
     */
    private function labelFromMap(string $hallRef, array $hallNames): string
    {
        if ($hallRef === '' || $hallRef === self::GENERAL_HALL || $hallRef === 'hall_general') {
            return 'General';
        }

        return $hallNames[$hallRef] ?? $hallRef;
    }
}
