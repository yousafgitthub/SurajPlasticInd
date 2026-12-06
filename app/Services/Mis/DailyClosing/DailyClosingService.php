<?php

namespace App\Services\Mis\DailyClosing;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\CashAccount;
use App\Models\Mis\DailyClosing;
use App\Models\Mis\DailyClosingAudit;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\Expense;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Support\Mis\MisMath;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

final class DailyClosingService
{
    public const TIMEZONE = 'Asia/Karachi';

    /**
     * @return array<string, mixed>
     */
    public function build(?string $date, ?int $accountId): array
    {
        $tz = self::TIMEZONE;
        $businessDate = $this->normalizeDate($date) ?? Carbon::now($tz)->toDateString();
        $account = $this->resolveAccount($accountId);
        $computed = $this->compute($businessDate, $account);
        $current = $this->latestClosing($account->id, $businessDate);

        if ($current?->isClosed() && is_array($current->snapshot)) {
            $payload = $current->snapshot;
            $payload['frozen'] = true;
            $payload['status'] = DailyClosing::STATUS_CLOSED;
            $payload['canClose'] = false;
            $payload['canReopen'] = true;
            $payload['closingId'] = $current->id;
            $payload['generation'] = $current->generation;
            $payload['closedBy'] = $current->closer?->name;
            $payload['closedAt'] = $current->closed_at?->timezone($tz)->format('Y-m-d H:i');
            $payload['differenceReason'] = $current->difference_reason;
        } else {
            $payload = $computed;
            $payload['frozen'] = false;
            if ($current) {
                $payload['actualClosing'] = $current->actual_closing_balance !== null
                    ? (float) $current->actual_closing_balance
                    : null;
                $payload['differenceReason'] = $current->difference_reason;
            }
        }

        $payload['accounts'] = $this->accountOptions();
        $payload['audits'] = $current ? $current->audits()->with('performer:id,name')->get()->map(fn (DailyClosingAudit $audit) => [
            'id' => $audit->id,
            'action' => $audit->action,
            'reason' => $audit->reason,
            'performedBy' => $audit->performer?->name,
            'performedAt' => $audit->performed_at?->timezone($tz)->format('Y-m-d H:i'),
        ])->all() : [];

        return $payload;
    }

    /**
     * @return array<string, mixed>
     */
    public function compute(string $date, CashAccount $account): array
    {
        $opening = $this->opening($date, $account);
        $linesIn = $this->cashInLines($date, $account);
        $linesOut = $this->cashOutLines($date, $account);
        $received = $this->sumAmounts($linesIn);
        $paid = $this->sumAmounts($linesOut);
        $expected = (float) MisMath::roundMoney($opening['balance'] + $received - $paid);
        $current = $this->latestClosing($account->id, $date);
        $actual = $current?->actual_closing_balance !== null ? (float) $current->actual_closing_balance : null;
        $difference = $actual !== null ? (float) MisMath::roundMoney($actual - $expected) : null;

        return [
            'date' => $date,
            'account' => $this->accountPayload($account),
            'status' => $current->status ?? 'not_closed',
            'generation' => $current->generation ?? null,
            'closingId' => $current?->id,
            'opening' => $opening,
            'received' => $received,
            'paid' => $paid,
            'expectedClosing' => $expected,
            'actualClosing' => $actual,
            'difference' => $difference,
            'differenceLabel' => $this->differenceLabel($difference),
            'differenceReason' => $current?->difference_reason,
            'closedBy' => $current?->closer?->name,
            'closedAt' => $current?->closed_at?->timezone(self::TIMEZONE)->format('Y-m-d H:i'),
            'cashIn' => $linesIn,
            'cashOut' => $linesOut,
            'operations' => $this->operations($date),
            'missingNotes' => $this->missingNotes($account),
            'canClose' => ! $current || $current->status !== DailyClosing::STATUS_CLOSED,
            'canReopen' => $current?->status === DailyClosing::STATUS_CLOSED,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(array $payload, int $userId): DailyClosing
    {
        return DB::transaction(function () use ($payload, $userId) {
            $date = $this->normalizeDate((string) ($payload['business_date'] ?? ''))
                ?? throw new InvalidArgumentException('Select the business date.');
            $account = $this->resolveAccount(isset($payload['cash_account_id']) ? (int) $payload['cash_account_id'] : null);
            $current = $this->lockLatest($account->id, $date);
            if ($current?->isClosed()) {
                throw new RuntimeException('This date is already closed. Reopen it before changing the draft.');
            }

            $computed = $this->compute($date, $account);
            $openingBalance = $computed['opening']['balance'];
            if (($computed['opening']['source'] ?? '') === 'configured' || ($computed['opening']['source'] ?? '') === 'missing') {
                if (array_key_exists('opening_balance', $payload) && $payload['opening_balance'] !== null && $payload['opening_balance'] !== '') {
                    $openingBalance = (float) MisMath::roundMoney((float) $payload['opening_balance']);
                    $account->opening_balance = $openingBalance;
                    if (! $account->opening_date) {
                        $account->opening_date = $date;
                    }
                    $account->save();
                }
            }

            $actual = $this->nullableMoney($payload['actual_closing_balance'] ?? null);
            $expected = (float) MisMath::roundMoney($openingBalance + $computed['received'] - $computed['paid']);
            $row = $current ?? new DailyClosing;
            if (! $row->exists) {
                $row->cash_account_id = $account->id;
                $row->business_date = $date;
                $row->generation = 1;
                $row->created_by = $userId;
            }
            $row->fill($this->moneyFields($openingBalance, $computed['received'], $computed['paid'], $expected, $actual, (string) ($payload['difference_reason'] ?? '')));
            $row->opening_source = $computed['opening']['source'];
            $row->status = $row->generation > 1 ? DailyClosing::STATUS_REOPENED : DailyClosing::STATUS_DRAFT;
            $row->save();
            $this->audit($row, $row->wasRecentlyCreated ? 'created' : 'drafted', null, $userId);

            return $row->fresh(['account', 'closer', 'audits']);
        });
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function close(array $payload, int $userId): DailyClosing
    {
        return DB::transaction(function () use ($payload, $userId) {
            $date = $this->normalizeDate((string) ($payload['business_date'] ?? ''))
                ?? throw new InvalidArgumentException('Select the business date.');
            $account = $this->resolveAccount(isset($payload['cash_account_id']) ? (int) $payload['cash_account_id'] : null);
            $current = $this->lockLatest($account->id, $date);
            if ($current?->isClosed()) {
                throw new RuntimeException('This date is already closed for '.$account->name.'.');
            }

            $computed = $this->compute($date, $account);
            $openingBalance = $computed['opening']['balance'];
            if (in_array($computed['opening']['source'], ['configured', 'missing'], true)
                && array_key_exists('opening_balance', $payload) && $payload['opening_balance'] !== null && $payload['opening_balance'] !== '') {
                $openingBalance = (float) MisMath::roundMoney((float) $payload['opening_balance']);
                $account->opening_balance = $openingBalance;
                if (! $account->opening_date) {
                    $account->opening_date = $date;
                }
                $account->save();
            }

            $actual = $this->nullableMoney($payload['actual_closing_balance'] ?? null);
            if ($actual === null) {
                throw new InvalidArgumentException('Enter the actual counted cash before closing.');
            }
            $expected = (float) MisMath::roundMoney($openingBalance + $computed['received'] - $computed['paid']);
            $difference = (float) MisMath::roundMoney($actual - $expected);
            $reason = trim((string) ($payload['difference_reason'] ?? ''));
            if (abs($difference) >= 0.01 && $reason === '') {
                throw new InvalidArgumentException('Enter a brief explanation for the cash difference before closing.');
            }

            $row = $current ?? new DailyClosing;
            if (! $row->exists) {
                $row->cash_account_id = $account->id;
                $row->business_date = $date;
                $row->generation = 1;
                $row->created_by = $userId;
            }

            $row->fill($this->moneyFields($openingBalance, $computed['received'], $computed['paid'], $expected, $actual, $reason));
            $row->opening_source = $computed['opening']['source'];
            $row->status = DailyClosing::STATUS_CLOSED;
            $row->closed_by = $userId;
            $row->closed_at = now();
            $snapshot = $computed;
            $snapshot['opening']['balance'] = $openingBalance;
            $snapshot['expectedClosing'] = $expected;
            $snapshot['actualClosing'] = $actual;
            $snapshot['difference'] = $difference;
            $snapshot['differenceLabel'] = $this->differenceLabel($difference);
            $snapshot['differenceReason'] = $reason;
            $snapshot['status'] = DailyClosing::STATUS_CLOSED;
            $snapshot['closedBy'] = null;
            $snapshot['frozen'] = true;
            $row->snapshot = $snapshot;
            $row->save();
            $this->audit($row, 'closed', $reason !== '' ? $reason : null, $userId);

            return $row->fresh(['account', 'closer', 'audits.performer']);
        });
    }

    public function reopen(int $closingId, string $reason, int $userId, bool $isAdmin): DailyClosing
    {
        if (! $isAdmin) {
            throw new RuntimeException('Only an administrator can reopen a closed day.');
        }
        $reason = trim($reason);
        if ($reason === '') {
            throw new InvalidArgumentException('Enter a reason for reopening this day.');
        }

        return DB::transaction(function () use ($closingId, $reason, $userId) {
            $closed = DailyClosing::query()->lockForUpdate()->findOrFail($closingId);
            if (! $closed->isClosed()) {
                throw new RuntimeException('Only a closed day can be reopened.');
            }
            $latest = $this->lockLatest((int) $closed->cash_account_id, $closed->business_date->toDateString());
            if (! $latest || $latest->id !== $closed->id || ! $latest->isClosed()) {
                throw new RuntimeException('This closing is not the current closed record for that date.');
            }

            $this->audit($closed, 'reopened', $reason, $userId);

            $next = new DailyClosing;
            $next->cash_account_id = $closed->cash_account_id;
            $next->business_date = $closed->business_date;
            $next->generation = (int) $closed->generation + 1;
            $next->created_by = $userId;
            $next->status = DailyClosing::STATUS_REOPENED;
            $next->opening_balance = $closed->opening_balance;
            $next->opening_source = $closed->opening_source;
            $next->difference_reason = null;
            $next->save();
            $this->audit($next, 'reopened_draft', $reason, $userId);

            return $next->fresh(['account']);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function history(?string $from, ?string $to, ?int $accountId): array
    {
        $query = DailyClosing::query()
            ->with(['account:id,name,kind', 'closer:id,name'])
            ->where('status', DailyClosing::STATUS_CLOSED)
            ->orderByDesc('business_date')
            ->orderByDesc('generation');

        if ($from) {
            $query->whereDate('business_date', '>=', $from);
        }
        if ($to) {
            $query->whereDate('business_date', '<=', $to);
        }
        if ($accountId) {
            $query->where('cash_account_id', $accountId);
        }

        $rows = $query->limit(366)->get()->map(fn (DailyClosing $row) => [
            'id' => $row->id,
            'date' => $row->business_date->format('Y-m-d'),
            'accountName' => $row->account?->name,
            'accountId' => $row->cash_account_id,
            'generation' => $row->generation,
            'opening' => (float) $row->opening_balance,
            'received' => (float) $row->total_cash_received,
            'paid' => (float) $row->total_cash_paid,
            'expected' => (float) $row->expected_closing_balance,
            'actual' => (float) $row->actual_closing_balance,
            'difference' => (float) $row->difference,
            'status' => $row->status,
            'closedBy' => $row->closer?->name,
        ])->all();

        return [
            'rows' => $rows,
            'accounts' => $this->accountOptions(),
            'filters' => [
                'from' => $from,
                'to' => $to,
                'cash_account_id' => $accountId,
            ],
        ];
    }

    /**
     * @return array{balance: float, source: string, previousDate: ?string, warning: ?string}
     */
    public function opening(string $date, CashAccount $account): array
    {
        $previous = DailyClosing::query()
            ->where('cash_account_id', $account->id)
            ->whereDate('business_date', '<', $date)
            ->where('status', DailyClosing::STATUS_CLOSED)
            ->orderByDesc('business_date')
            ->orderByDesc('generation')
            ->first();

        $yesterday = Carbon::parse($date, self::TIMEZONE)->subDay()->toDateString();

        if ($previous) {
            $prevDate = $previous->business_date->format('Y-m-d');
            $warning = $prevDate === $yesterday
                ? null
                : "Previous calendar day {$yesterday} is not closed. Opening cash is taken from the last closed day ({$prevDate}).";

            return [
                'balance' => (float) $previous->actual_closing_balance,
                'source' => $prevDate === $yesterday ? 'previous_closing' : 'gap_previous_closing',
                'previousDate' => $prevDate,
                'warning' => $warning,
            ];
        }

        $configured = (float) $account->opening_balance;
        $openingDate = $account->opening_date?->format('Y-m-d');
        if ($openingDate && $openingDate > $date) {
            return [
                'balance' => 0.0,
                'source' => 'missing',
                'previousDate' => null,
                'warning' => "No closing exists before {$date}. Configured opening starts on {$openingDate}.",
            ];
        }

        return [
            'balance' => $configured,
            'source' => $configured == 0.0 ? 'missing' : 'configured',
            'previousDate' => null,
            'warning' => $configured == 0.0
                ? 'No previous closing. Enter the opening cash for this account before the first close, or leave zero if the till starts empty.'
                : "No previous closing. Using the configured opening cash of this account.",
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function cashInLines(string $date, CashAccount $account): array
    {
        $lines = [];
        $posted = DocumentStatus::Posted;

        $payments = PaymentDocument::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->where('direction', 'in')
            ->whereDate('payment_date', $date)
            ->orderBy('id')
            ->get();
        foreach ($payments as $doc) {
            if (! $this->methodBelongsToAccount((string) $doc->method, $account)) {
                continue;
            }
            $lines[] = $this->line(
                'payment_in',
                $doc->payment_date->format('Y-m-d'),
                $doc->number,
                $doc->person?->name ?? '—',
                (float) $doc->amount,
                (string) $doc->method,
                '/sales/payments/'.$doc->id,
            );
        }

        if ($account->isPhysicalCash()) {
            $invoices = SalesInvoice::query()
                ->with('person:id,name')
                ->where('status', $posted)
                ->whereDate('invoice_date', $date)
                ->where('received_amount', '>', 0)
                ->orderBy('id')
                ->get(['id', 'number', 'invoice_date', 'person_id', 'received_amount']);
            foreach ($invoices as $invoice) {
                $khataReceived = (float) DB::table('mis_khata_entries')
                    ->where('reference_type', 'sales_invoice')
                    ->where('reference_id', (string) $invoice->id)
                    ->where('entry_type', 'receipt')
                    ->sum('amount');
                if ($khataReceived <= 0) {
                    continue;
                }
                $lines[] = $this->line(
                    'invoice_receipt',
                    $invoice->invoice_date->format('Y-m-d'),
                    $invoice->number,
                    $invoice->person?->name ?? '—',
                    $khataReceived,
                    'cash',
                    '/sales/invoices/'.$invoice->id,
                );
            }
        }

        return $lines;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function cashOutLines(string $date, CashAccount $account): array
    {
        $lines = [];
        $posted = DocumentStatus::Posted;

        $payments = PaymentDocument::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->where('direction', 'out')
            ->whereDate('payment_date', $date)
            ->orderBy('id')
            ->get();
        foreach ($payments as $doc) {
            if (! $this->methodBelongsToAccount((string) $doc->method, $account)) {
                continue;
            }
            $lines[] = $this->line(
                'payment_out',
                $doc->payment_date->format('Y-m-d'),
                $doc->number,
                $doc->person?->name ?? '—',
                (float) $doc->amount,
                (string) $doc->method,
                '/sales/payments/'.$doc->id,
            );
        }

        if ($account->isPhysicalCash()) {
            $receipts = PlasticReceipt::query()
                ->with('person:id,name')
                ->where('status', $posted)
                ->whereDate('receipt_date', $date)
                ->orderBy('id')
                ->get(['id', 'number', 'receipt_date', 'person_id']);
            foreach ($receipts as $receipt) {
                $paid = (float) DB::table('mis_khata_entries')
                    ->where('reference_type', 'plastic_receipt')
                    ->where('reference_id', (string) $receipt->id)
                    ->where('entry_type', 'payment')
                    ->sum('amount');
                if ($paid <= 0) {
                    continue;
                }
                $lines[] = $this->line(
                    'raw_payment',
                    $receipt->receipt_date->format('Y-m-d'),
                    $receipt->number,
                    $receipt->person?->name ?? '—',
                    $paid,
                    'cash',
                    '/raw-material/receiving/'.$receipt->id,
                );
            }

            $purchases = DanaPurchase::query()
                ->with('person:id,name')
                ->where('status', $posted)
                ->whereDate('purchase_date', $date)
                ->orderBy('id')
                ->get(['id', 'number', 'purchase_date', 'person_id']);
            foreach ($purchases as $purchase) {
                $paid = (float) DB::table('mis_khata_entries')
                    ->where('reference_type', 'dana_purchase')
                    ->where('reference_id', (string) $purchase->id)
                    ->where('entry_type', 'payment')
                    ->sum('amount');
                if ($paid <= 0) {
                    continue;
                }
                $lines[] = $this->line(
                    'dana_payment',
                    $purchase->purchase_date->format('Y-m-d'),
                    $purchase->number,
                    $purchase->person?->name ?? '—',
                    $paid,
                    'cash',
                    '/dana/purchases/'.$purchase->id,
                );
            }
        }

        $expenses = Expense::query()
            ->with('category:id,name')
            ->where('status', $posted)
            ->where('payment_status', 'paid')
            ->whereDate('expense_date', $date)
            ->orderBy('id')
            ->get();
        foreach ($expenses as $expense) {
            if (! $this->methodBelongsToAccount((string) $expense->payment_method, $account)) {
                continue;
            }
            $lines[] = $this->line(
                'expense',
                $expense->expense_date->format('Y-m-d'),
                $expense->number,
                $expense->category?->name ?? 'Expense',
                (float) $expense->amount,
                (string) $expense->payment_method,
                '/people/expenses',
            );
        }

        $payrolls = PayrollDocument::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->whereDate('period_end', $date)
            ->where('paid_amount', '>', 0)
            ->orderBy('id')
            ->get();
        foreach ($payrolls as $payroll) {
            if (! $this->methodBelongsToAccount((string) $payroll->payment_method, $account)) {
                continue;
            }
            $lines[] = $this->line(
                'payroll',
                $payroll->period_end->format('Y-m-d'),
                $payroll->number,
                $payroll->person?->name ?? 'Worker',
                (float) $payroll->paid_amount,
                (string) $payroll->payment_method,
                '/people/payroll/'.$payroll->id,
            );
        }

        return $lines;
    }

    /**
     * @return array<string, mixed>
     */
    private function operations(string $date): array
    {
        $posted = DocumentStatus::Posted;

        $receipts = PlasticReceipt::query()
            ->where('status', $posted)
            ->whereDate('receipt_date', $date)
            ->selectRaw('COALESCE(SUM(total_kg),0) as kg, COALESCE(SUM(total_amount),0) as amount')
            ->first();
        $receiptPayments = (float) DB::table('mis_khata_entries')
            ->where('entry_type', 'payment')
            ->where('reference_type', 'plastic_receipt')
            ->whereDate('entry_date', $date)
            ->sum('amount');
        $receiptPayments += (float) DB::table('mis_payment_allocations')
            ->join('mis_payment_documents', 'mis_payment_documents.id', '=', 'mis_payment_allocations.payment_document_id')
            ->where('mis_payment_allocations.target_type', 'plastic_receipt')
            ->where('mis_payment_documents.status', $posted->value)
            ->where('mis_payment_documents.direction', 'out')
            ->whereDate('mis_payment_documents.payment_date', $date)
            ->sum('mis_payment_allocations.amount');

        $dana = DanaProductionBatch::query()
            ->where('status', $posted)
            ->whereDate('batch_date', $date)
            ->selectRaw('COALESCE(SUM(total_good_output_kg),0) as produced, COALESCE(SUM(total_input_kg),0) as consumed')
            ->first();

        $bags = BagProductionBatch::query()
            ->where('status', $posted)
            ->whereDate('batch_date', $date)
            ->selectRaw('COALESCE(SUM(finished_kg),0) as finished, COALESCE(SUM(total_dana_kg),0) as dana, COALESCE(SUM(waste_kg),0) as waste')
            ->first();

        $sales = SalesInvoice::query()
            ->where('status', $posted)
            ->whereDate('invoice_date', $date)
            ->selectRaw('COUNT(*) as invoices, COALESCE(SUM(total_kg),0) as kg, COALESCE(SUM(total_amount),0) as amount')
            ->first();

        $pendingOrders = SalesCustomerOrder::query()
            ->where('status', $posted)
            ->whereIn('fulfilment_status', ['pending', 'partial', 'open'])
            ->count();

        $payrolls = PayrollDocument::query()
            ->where('status', $posted)
            ->whereDate('period_end', $date)
            ->get(['period_type', 'paid_amount', 'net_payable']);
        $dailyPaid = 0.0;
        $monthlyPaid = 0.0;
        foreach ($payrolls as $row) {
            $paid = (float) $row->paid_amount;
            if ($row->period_type === 'monthly') {
                $monthlyPaid += $paid;
            } else {
                $dailyPaid += $paid;
            }
        }

        $danaPurchases = DanaPurchase::query()
            ->where('status', $posted)
            ->whereDate('purchase_date', $date)
            ->selectRaw('COALESCE(SUM(total_amount),0) as amount, COALESCE(SUM(total_kg),0) as kg')
            ->first();

        return [
            'raw' => [
                'receivedKg' => round((float) ($receipts->kg ?? 0), 3),
                'purchaseAmount' => (float) MisMath::roundMoney((float) ($receipts->amount ?? 0) + (float) ($danaPurchases->amount ?? 0)),
                'supplierPayments' => (float) MisMath::roundMoney($receiptPayments),
            ],
            'dana' => [
                'producedKg' => round((float) ($dana->produced ?? 0), 3),
                'rawConsumedKg' => round((float) ($dana->consumed ?? 0), 3),
                'wasteConsumedKg' => 0.0,
            ],
            'bags' => [
                'producedKg' => round((float) ($bags->finished ?? 0), 3),
                'shoppingKg' => 0.0,
                'rollKg' => 0.0,
                'danaConsumedKg' => round((float) ($bags->dana ?? 0), 3),
                'wasteGeneratedKg' => round((float) ($bags->waste ?? 0), 3),
            ],
            'sales' => [
                'invoiceCount' => (int) ($sales->invoices ?? 0),
                'invoicedKg' => round((float) ($sales->kg ?? 0), 3),
                'invoicedAmount' => (float) MisMath::roundMoney((float) ($sales->amount ?? 0)),
                'deliveredKg' => 0.0,
                'pendingOrders' => $pendingOrders,
            ],
            'payroll' => [
                'dailyPaid' => (float) MisMath::roundMoney($dailyPaid),
                'monthlyPaid' => (float) MisMath::roundMoney($monthlyPaid),
                'totalPaid' => (float) MisMath::roundMoney($dailyPaid + $monthlyPaid),
            ],
        ];
    }

    /**
     * @return list<string>
     */
    private function missingNotes(CashAccount $account): array
    {
        $notes = [
            'Customer invoices are not cash. Only posted cash receipts and on-invoice cash received are counted.',
            'Bank, JazzCash, EasyPaisa and other non-cash methods are kept on the Bank Account closing, not Factory Cash.',
            'Supplier bills are not cash until paid. Initial paid amounts on receipts/purchases have no payment method and are treated as Factory Cash.',
            'Payroll cash is the paid amount only, not the wage payable. Unpaid expenses are excluded.',
            'There is no internal cash-to-bank transfer document yet, so transfers cannot appear as income or expense.',
            'Reusable waste consumption and shopping/roll bag splits are not in the product/waste stock modules yet, so those lines are zero.',
            'Delivery/dispatch is not built. Delivered KG is zero; invoiced KG is shown separately.',
        ];
        if ($account->kind === 'bank') {
            array_unshift($notes, 'This is the bank book, not counted physical cash. Do not mix it with Factory Cash.');
        }

        return $notes;
    }

    private function methodBelongsToAccount(string $method, CashAccount $account): bool
    {
        $isCash = $method === 'cash';

        return $account->isPhysicalCash() ? $isCash : ! $isCash;
    }

    /**
     * @param  list<array{amount: float}>  $lines
     */
    private function sumAmounts(array $lines): float
    {
        $total = 0.0;
        foreach ($lines as $line) {
            $total += (float) $line['amount'];
        }

        return (float) MisMath::roundMoney($total);
    }

    /**
     * @return array<string, mixed>
     */
    private function line(string $type, string $date, string $number, string $person, float $amount, string $method, string $href): array
    {
        return [
            'type' => $type,
            'date' => $date,
            'number' => $number,
            'person' => $person,
            'amount' => (float) MisMath::roundMoney($amount),
            'method' => $method,
            'href' => $href,
        ];
    }

    private function differenceLabel(?float $difference): ?string
    {
        if ($difference === null) {
            return null;
        }
        if (abs($difference) < 0.01) {
            return 'Balanced';
        }

        return $difference < 0 ? 'Cash Short' : 'Cash Excess';
    }

    private function resolveAccount(?int $accountId): CashAccount
    {
        if ($accountId) {
            $account = CashAccount::query()->where('is_active', true)->find($accountId);
            if ($account) {
                return $account;
            }
        }

        return CashAccount::query()->where('code', 'factory_cash')->where('is_active', true)->firstOrFail();
    }

    /**
     * @return list<array{id: int, name: string, kind: string, code: string}>
     */
    private function accountOptions(): array
    {
        return CashAccount::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get(['id', 'name', 'kind', 'code'])
            ->map(fn (CashAccount $account) => [
                'id' => $account->id,
                'name' => $account->name,
                'kind' => $account->kind,
                'code' => $account->code,
            ])
            ->all();
    }

    /**
     * @return array{id: int, name: string, kind: string, code: string}
     */
    private function accountPayload(CashAccount $account): array
    {
        return [
            'id' => $account->id,
            'name' => $account->name,
            'kind' => $account->kind,
            'code' => $account->code,
        ];
    }

    private function latestClosing(int $accountId, string $date): ?DailyClosing
    {
        return DailyClosing::query()
            ->with(['closer:id,name', 'account:id,name,kind,code'])
            ->where('cash_account_id', $accountId)
            ->whereDate('business_date', $date)
            ->orderByDesc('generation')
            ->first();
    }

    private function lockLatest(int $accountId, string $date): ?DailyClosing
    {
        return DailyClosing::query()
            ->lockForUpdate()
            ->where('cash_account_id', $accountId)
            ->whereDate('business_date', $date)
            ->orderByDesc('generation')
            ->first();
    }

    private function audit(DailyClosing $closing, string $action, ?string $reason, int $userId): void
    {
        DailyClosingAudit::query()->create([
            'daily_closing_id' => $closing->id,
            'action' => $action,
            'reason' => $reason,
            'performed_by' => $userId,
            'performed_at' => now(),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function moneyFields(float $opening, float $received, float $paid, float $expected, ?float $actual, string $reason): array
    {
        $difference = $actual !== null ? (float) MisMath::roundMoney($actual - $expected) : null;

        return [
            'opening_balance' => MisMath::roundMoney($opening),
            'total_cash_received' => MisMath::roundMoney($received),
            'total_cash_paid' => MisMath::roundMoney($paid),
            'expected_closing_balance' => MisMath::roundMoney($expected),
            'actual_closing_balance' => $actual !== null ? MisMath::roundMoney($actual) : null,
            'difference' => $difference !== null ? MisMath::roundMoney($difference) : null,
            'difference_reason' => $reason !== '' ? $reason : null,
        ];
    }

    private function nullableMoney(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        return (float) MisMath::roundMoney((float) $value);
    }

    private function normalizeDate(?string $date): ?string
    {
        if (! is_string($date) || $date === '') {
            return null;
        }
        try {
            return Carbon::parse($date, self::TIMEZONE)->toDateString();
        } catch (\Throwable) {
            return null;
        }
    }
}
