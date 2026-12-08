<?php

namespace App\Services\Mis\Expenses;

use App\Enums\DocumentStatus;
use App\Models\Mis\Expense;
use App\Models\Mis\FinanceLogEntry;
use App\Services\Mis\DailyClosing\DailyClosingLock;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class ExpensePostingService
{
    public function __construct(private readonly DailyClosingLock $closingLock) {}

    public function post(Expense $expense): Expense
    {
        return DB::transaction(function () use ($expense) {
            $locked = Expense::query()->lockForUpdate()->findOrFail($expense->id);
            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft expenses can be posted.');
            }
            if ($locked->payment_status === 'paid') {
                $this->closingLock->assertOpen($locked->expense_date->toDateString(), (string) $locked->payment_method);
            }

            $ref = (string) $locked->id;
            if (FinanceLogEntry::query()->where('reference_type', 'expense')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Expense already posted.');
            }

            // Posted cost is the full expense total. Unpaid/partial amounts are not
            // written to Khata until an owner-approved credit-expense rule exists.
            FinanceLogEntry::query()->create([
                'log_date' => $locked->expense_date,
                'entry_type' => 'expense_out',
                'amount' => $locked->amount,
                'reference_type' => 'expense',
                'reference_id' => $ref,
                'note' => $locked->number,
            ]);

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = now();
            $locked->save();

            return $locked->fresh('category');
        });
    }

    public function cancel(Expense $expense): Expense
    {
        return DB::transaction(function () use ($expense) {
            $locked = Expense::query()->lockForUpdate()->findOrFail($expense->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Expense is already cancelled.');
            }

            if ($locked->status === DocumentStatus::Posted) {
                if ($locked->payment_status === 'paid') {
                    $this->closingLock->assertOpen($locked->expense_date->toDateString(), (string) $locked->payment_method);
                }
                FinanceLogEntry::query()
                    ->where('reference_type', 'expense')
                    ->where('reference_id', (string) $locked->id)
                    ->delete();
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked->fresh('category');
        });
    }
}
