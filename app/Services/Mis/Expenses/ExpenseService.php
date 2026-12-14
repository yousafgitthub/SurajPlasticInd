<?php

namespace App\Services\Mis\Expenses;

use App\Enums\DocumentStatus;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\ExpenseItem;
use App\Models\Mis\Hall;
use App\Models\Mis\Person;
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
            ->with(['category:id,name', 'expenseItem:id,name,category_id', 'person:id,name'])
            ->orderByDesc('expense_date')
            ->orderByDesc('id');

        if (! empty($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }
        if (! empty($filters['expense_item_id'])) {
            $query->where('expense_item_id', $filters['expense_item_id']);
        }
        if (! empty($filters['hall_ref'])) {
            $query->where('hall_ref', $filters['hall_ref']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['payment_status'])) {
            $query->where('payment_status', $filters['payment_status']);
        }
        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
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
                    ->orWhere('description', 'like', $needle)
                    ->orWhere('attachment_name', 'like', $needle)
                    ->orWhereHas('person', fn ($person) => $person->where('name', 'like', $needle))
                    ->orWhereHas('expenseItem', fn ($item) => $item->where('name', 'like', $needle));
            });
        }

        $hallNames = $this->hallNameMap();

        return $query
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Expense $expense) => $this->listRow($expense, $hallNames));
    }

    /**
     * @return array{postedCount: int, postedAmount: float, postedPaidAmount: float, postedOutstandingAmount: float}
     */
    public function postedSummaries(): array
    {
        $row = Expense::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('COUNT(*) as posted_count, COALESCE(SUM(amount), 0) as posted_amount, COALESCE(SUM(paid_amount), 0) as posted_paid_amount')
            ->first();

        $postedAmount = (float) ($row->posted_amount ?? 0);
        $postedPaid = (float) ($row->posted_paid_amount ?? 0);

        return [
            'postedCount' => (int) ($row->posted_count ?? 0),
            'postedAmount' => $postedAmount,
            'postedPaidAmount' => $postedPaid,
            'postedOutstandingAmount' => (float) MisMath::outstanding($postedAmount, $postedPaid),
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

        $expenseItemId = $this->resolveExpenseItemId($payload['expense_item_id'] ?? null, $category->id);

        $amount = (float) MisMath::roundMoney((float) ($payload['amount'] ?? 0));
        if ($amount <= 0) {
            throw new InvalidArgumentException('Enter an expense amount greater than zero.');
        }

        $paidAmount = $this->resolvePaidAmount($payload, $amount);
        if ($paidAmount - $amount > 0.01) {
            throw new InvalidArgumentException('Paid amount cannot be more than the expense total.');
        }

        $date = (string) ($payload['expense_date'] ?? '');
        if ($date === '') {
            throw new InvalidArgumentException('Enter the expense date.');
        }

        $hallRef = $this->normalizeHallRef((string) ($payload['hall_ref'] ?? self::GENERAL_HALL));
        $method = (string) ($payload['payment_method'] ?? 'cash');
        $personId = $this->resolvePersonId($payload['person_id'] ?? null);

        return DB::transaction(function () use ($existing, $payload, $category, $expenseItemId, $amount, $paidAmount, $date, $hallRef, $method, $personId, $userId) {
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
                'expense_item_id' => $expenseItemId,
                'person_id' => $personId,
                'hall_ref' => $hallRef,
                'amount' => $amount,
                'paid_amount' => $paidAmount,
                'payment_method' => $method,
                'description' => trim((string) ($payload['description'] ?? '')),
                'attachment_name' => trim((string) ($payload['attachment_name'] ?? '')),
                'payment_status' => $this->paymentStatus($amount, $paidAmount),
                'status' => DocumentStatus::Draft,
            ]);
            $doc->save();

            return $doc->fresh(['category', 'expenseItem', 'person']);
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
     * Active expense items for filters and the add drawer (classification only).
     *
     * @return list<array{id: int, name: string, category_id: int}>
     */
    public function expenseItemOptions(): array
    {
        return ExpenseItem::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'category_id'])
            ->map(fn (ExpenseItem $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'category_id' => (int) $item->category_id,
            ])
            ->all();
    }

    /**
     * @return list<array{id: int, name: string}>
     */
    public function personOptions(): array
    {
        return Person::query()
            ->orderBy('name')
            ->orderBy('id')
            ->get(['id', 'name'])
            ->map(fn (Person $person) => [
                'id' => $person->id,
                'name' => $person->name,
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
        $expense->loadMissing(['category', 'expenseItem', 'person']);

        return $this->listRow($expense, $this->hallNameMap());
    }

    /**
     * @param  array<string, string>  $hallNames
     * @return array<string, mixed>
     */
    private function listRow(Expense $expense, array $hallNames): array
    {
        $hallRef = (string) $expense->hall_ref;
        $amount = (float) $expense->amount;
        $paid = (float) $expense->paid_amount;

        return [
            'id' => $expense->id,
            'number' => $expense->number,
            'date' => $expense->expense_date?->format('Y-m-d'),
            'category_id' => $expense->category_id,
            'category' => $expense->category?->name ?? '—',
            'expense_item_id' => $expense->expense_item_id,
            'expense_item' => $expense->expenseItem?->name,
            'person_id' => $expense->person_id,
            'person' => $expense->person?->name,
            'hall_ref' => $hallRef === '' ? self::GENERAL_HALL : $hallRef,
            'hall' => $this->labelFromMap($hallRef, $hallNames),
            'amount' => $amount,
            'paid_amount' => $paid,
            'remaining_amount' => (float) MisMath::outstanding($amount, $paid),
            'payment_method' => $expense->payment_method,
            'payment_status' => $expense->payment_status,
            'description' => $expense->description,
            'attachment_name' => $expense->attachment_name,
            'status' => $expense->status->value,
        ];
    }

    private function resolveExpenseItemId(mixed $itemId, int $categoryId): ?int
    {
        $id = (int) $itemId;
        if ($id <= 0) {
            return null;
        }

        $item = ExpenseItem::query()->find($id);
        if (! $item || ! $item->is_active) {
            throw new InvalidArgumentException('Select a valid expense item.');
        }
        if ((int) $item->category_id !== $categoryId) {
            throw new InvalidArgumentException('Expense item does not belong to the selected category.');
        }

        return $item->id;
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function resolvePaidAmount(array $payload, float $amount): float
    {
        if (array_key_exists('paid_amount', $payload) && $payload['paid_amount'] !== '' && $payload['paid_amount'] !== null) {
            return (float) MisMath::roundMoney((float) $payload['paid_amount']);
        }

        $status = (string) ($payload['payment_status'] ?? 'paid');

        return $status === 'unpaid' ? 0.0 : $amount;
    }

    private function resolvePersonId(mixed $personId): ?int
    {
        $id = (int) $personId;

        return $id > 0 ? $id : null;
    }

    private function paymentStatus(float $amount, float $paidAmount): string
    {
        $remaining = (float) MisMath::outstanding($amount, $paidAmount);
        if ($remaining <= 0.01) {
            return 'paid';
        }
        if ($paidAmount <= 0.01) {
            return 'unpaid';
        }

        return 'partial';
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
