<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\FactoryImport;
use App\Models\Mis\PayrollDocument;
use App\Services\Mis\Expenses\ExpenseService;
use App\Services\Mis\Payroll\PayrollService;
use App\Services\Mis\People\PersonService;
use Illuminate\Support\Facades\DB;

final class FactoryLocalStorageImportService
{
    public function __construct(
        private readonly ExpenseService $expenses,
        private readonly PayrollService $payroll,
        private readonly PersonService $people,
    ) {}

    /**
     * One-time import of browser-stored expenses and payroll. Operational modules
     * already live in MySQL, so receipts/production/sales from the demo seed are skipped.
     *
     * @param  array<string, mixed>  $payload
     * @return array{imported: bool, reason: string, expenses: int, payrolls: int}
     */
    public function import(array $payload, int $userId): array
    {
        $expenses = array_values(array_filter(
            is_array($payload['expenses'] ?? null) ? $payload['expenses'] : [],
            'is_array',
        ));
        $payrolls = array_values(array_filter(
            is_array($payload['payrolls'] ?? null) ? $payload['payrolls'] : [],
            'is_array',
        ));

        if ($expenses === [] && $payrolls === []) {
            return ['imported' => false, 'reason' => 'empty', 'expenses' => 0, 'payrolls' => 0];
        }

        $checksum = hash('sha256', json_encode(['expenses' => $expenses, 'payrolls' => $payrolls]));
        if (FactoryImport::query()->where('checksum', $checksum)->exists()) {
            return ['imported' => false, 'reason' => 'already_imported', 'expenses' => 0, 'payrolls' => 0];
        }

        return DB::transaction(function () use ($expenses, $payrolls, $checksum, $userId) {
            if (FactoryImport::query()->where('checksum', $checksum)->lockForUpdate()->exists()) {
                return ['imported' => false, 'reason' => 'already_imported', 'expenses' => 0, 'payrolls' => 0];
            }

            $expenseCount = 0;
            foreach ($expenses as $row) {
                try {
                    if ($this->importExpense($row, $userId)) {
                        $expenseCount++;
                    }
                } catch (\Throwable) {
                    continue;
                }
            }

            $payrollCount = 0;
            foreach ($payrolls as $row) {
                try {
                    if ($this->importPayroll($row, $userId)) {
                        $payrollCount++;
                    }
                } catch (\Throwable) {
                    continue;
                }
            }

            FactoryImport::query()->create([
                'checksum' => $checksum,
                'source_filename' => 'localStorage:suraj-plastic.factory.v6',
                'imported_at' => now(),
                'user_id' => $userId,
                'notes' => json_encode([
                    'expenses' => $expenseCount,
                    'payrolls' => $payrollCount,
                ]),
            ]);

            return [
                'imported' => true,
                'reason' => 'ok',
                'expenses' => $expenseCount,
                'payrolls' => $payrollCount,
            ];
        });
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function importExpense(array $row, int $userId): bool
    {
        $legacyId = trim((string) ($row['id'] ?? ''));
        $number = trim((string) ($row['number'] ?? ''));
        if ($this->alreadyImportedExpense($legacyId, $number)) {
            return false;
        }

        $category = $this->resolveCategory((string) ($row['categoryId'] ?? ''), (string) ($row['categoryName'] ?? ''));
        if (! $category) {
            return false;
        }

        $status = (string) ($row['status'] ?? 'draft');
        if ($status === 'cancelled') {
            return false;
        }

        $saved = $this->expenses->saveDraft(null, [
            'expense_date' => (string) ($row['date'] ?? ''),
            'category_id' => $category->id,
            'hall_ref' => (string) ($row['hallId'] ?? ExpenseService::GENERAL_HALL),
            'amount' => (float) ($row['amount'] ?? 0),
            'payment_method' => (string) ($row['paymentMethod'] ?? 'cash'),
            'payment_status' => (string) ($row['paymentStatus'] ?? 'paid'),
            'description' => (string) ($row['description'] ?? ''),
            'attachment_name' => (string) ($row['attachmentName'] ?? ''),
        ], $userId);

        if ($legacyId !== '') {
            $saved->legacy_id = $legacyId;
            if ($number !== '' && ! Expense::query()->where('number', $number)->where('id', '!=', $saved->id)->exists()) {
                $saved->number = $number;
            }
            $saved->save();
        }

        if ($status === 'posted') {
            $this->expenses->post($saved->id);
        }

        return true;
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function importPayroll(array $row, int $userId): bool
    {
        $legacyId = trim((string) ($row['id'] ?? ''));
        $number = trim((string) ($row['number'] ?? ''));
        if ($this->alreadyImportedPayroll($legacyId, $number)) {
            return false;
        }

        $status = (string) ($row['status'] ?? 'draft');
        if ($status === 'cancelled') {
            return false;
        }

        $personName = trim((string) ($row['personName'] ?? ''));
        if ($personName === '') {
            return false;
        }

        $person = $this->people->findOrCreateWithRole($personName, '', 'worker');
        $date = (string) ($row['date'] ?? $row['periodEnd'] ?? '');
        $amount = (float) ($row['amount'] ?? $row['netPayable'] ?? $row['grossEarning'] ?? 0);
        $paid = (float) ($row['paidAmount'] ?? $row['paid_amount'] ?? 0);

        $saved = $this->payroll->saveDraft(null, [
            'payroll_date' => $date,
            'person_id' => $person->id,
            'amount' => $amount,
            'paid_amount' => $paid,
            'payment_method' => (string) ($row['paymentMethod'] ?? 'cash'),
        ], $userId);

        if ($legacyId !== '') {
            $saved->legacy_id = $legacyId;
            if ($number !== '' && ! PayrollDocument::query()->where('number', $number)->where('id', '!=', $saved->id)->exists()) {
                $saved->number = $number;
            }
            $saved->save();
        }

        if ($status === 'posted') {
            $this->payroll->post($saved->id);
        }

        return true;
    }

    private function alreadyImportedExpense(string $legacyId, string $number): bool
    {
        if ($legacyId !== '' && Expense::query()->where('legacy_id', $legacyId)->exists()) {
            return true;
        }

        return $number !== '' && Expense::query()->where('number', $number)->exists();
    }

    private function alreadyImportedPayroll(string $legacyId, string $number): bool
    {
        if ($legacyId !== '' && PayrollDocument::query()->where('legacy_id', $legacyId)->exists()) {
            return true;
        }

        return $number !== '' && PayrollDocument::query()->where('number', $number)->exists();
    }

    private function resolveCategory(string $legacyId, string $name): ?ExpenseCategory
    {
        if ($legacyId !== '') {
            $match = ExpenseCategory::query()->where('legacy_id', $legacyId)->first();
            if ($match) {
                return $match;
            }
        }

        $name = trim($name);
        if ($name === '') {
            return ExpenseCategory::query()->where('legacy_id', 'exp_other')->first()
                ?? ExpenseCategory::query()->orderBy('id')->first();
        }

        return ExpenseCategory::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->first()
            ?? ExpenseCategory::query()->where('legacy_id', 'exp_other')->first();
    }
}
