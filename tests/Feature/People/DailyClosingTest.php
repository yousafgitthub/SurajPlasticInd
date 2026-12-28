<?php

namespace Tests\Feature\People;

use App\Enums\DocumentStatus;
use App\Models\Mis\CashAccount;
use App\Models\Mis\DailyClosing;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Models\User;
use App\Services\Mis\Sales\PaymentService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DailyClosingTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $staff;

    private Person $customer;

    private Person $supplier;

    private Person $worker;

    private CashAccount $cash;

    private CashAccount $bank;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->staff = User::factory()->create();
        $this->customer = Person::query()->create(['name' => 'Buyer', 'phone' => '0301']);
        $this->customer->roles()->create(['role' => 'customer']);
        $this->supplier = Person::query()->create(['name' => 'Supplier', 'phone' => '0302']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->worker = Person::query()->create(['name' => 'Rashid', 'phone' => '0303']);
        $this->worker->roles()->create(['role' => 'worker']);
        $this->cash = CashAccount::query()->where('code', 'factory_cash')->firstOrFail();
        $this->bank = CashAccount::query()->where('code', 'bank')->firstOrFail();
        $this->seedOpenDocuments();
    }

    public function test_cash_section_totals_match_table_row_sums(): void
    {
        $this->postPayment('2026-12-06', 'in', 40000, 'cash');
        $this->postPayment('2026-12-06', 'in', 5000, 'cash');
        $this->postPayment('2026-12-06', 'out', 18000, 'cash');
        $this->postPayment('2026-12-06', 'in', 9000, 'bank');

        $report = $this->page('2026-12-06', $this->cash->id);
        $receivedRows = collect($report['cashIn']);
        $paidRows = collect($report['cashOut']);
        $receivedSum = (float) $receivedRows->sum(fn ($row) => (float) $row['amount']);
        $paidSum = (float) $paidRows->sum(fn ($row) => (float) $row['amount']);

        $this->assertCount(2, $receivedRows);
        $this->assertCount(1, $paidRows);
        $this->assertEqualsWithDelta(45000.0, $receivedSum, 0.01);
        $this->assertEqualsWithDelta(18000.0, $paidSum, 0.01);
        $this->assertEqualsWithDelta($receivedSum, (float) $report['received'], 0.01);
        $this->assertEqualsWithDelta($paidSum, (float) $report['paid'], 0.01);
        $this->assertFalse($receivedRows->contains(fn ($row) => (float) $row['amount'] === 9000.0));
    }

    public function test_empty_day_uses_configured_opening_and_zero_movements(): void
    {
        $this->cash->update(['opening_balance' => 25000]);

        $this->actingAs($this->admin)
            ->get(route('people.daily-closing.index', ['date' => '2026-12-06', 'cash_account_id' => $this->cash->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/daily-closing')
                ->where('report.status', 'not_closed')
                ->where('report.opening.balance', fn ($value) => (float) $value === 25000.0)
                ->where('report.received', fn ($value) => (float) $value === 0.0)
                ->where('report.paid', fn ($value) => (float) $value === 0.0)
                ->where('report.expectedClosing', fn ($value) => (float) $value === 25000.0));
    }

    public function test_cash_customer_payment_counts_and_bank_payment_does_not(): void
    {
        $this->postPayment('2026-12-06', 'in', 40000, 'cash');
        $this->postPayment('2026-12-06', 'in', 9000, 'bank');

        $report = $this->page('2026-12-06', $this->cash->id);
        $this->assertEqualsWithDelta(40000.0, $report['received'], 0.01);
        $this->assertEqualsWithDelta(0.0, $report['paid'], 0.01);

        $bank = $this->page('2026-12-06', $this->bank->id);
        $this->assertEqualsWithDelta(9000.0, $bank['received'], 0.01);
        $this->assertEqualsWithDelta(0.0, $bank['paid'], 0.01);
    }

    public function test_invoice_is_not_cash_but_on_invoice_receipt_is(): void
    {
        $invoice = SalesInvoice::query()->create([
            'number' => 'INV-1',
            'invoice_date' => '2026-12-06',
            'person_id' => $this->customer->id,
            'total_amount' => 20000,
            'received_amount' => 5000,
            'outstanding_amount' => 15000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        \App\Models\Mis\KhataEntry::query()->create([
            'person_id' => $this->customer->id,
            'entry_date' => '2026-12-06',
            'entry_type' => 'receivable',
            'amount' => 20000,
            'reference_type' => 'sales_invoice',
            'reference_id' => (string) $invoice->id,
        ]);
        \App\Models\Mis\KhataEntry::query()->create([
            'person_id' => $this->customer->id,
            'entry_date' => '2026-12-06',
            'entry_type' => 'receipt',
            'amount' => 5000,
            'reference_type' => 'sales_invoice',
            'reference_id' => (string) $invoice->id,
        ]);

        $report = $this->page('2026-12-06', $this->cash->id);
        $this->assertEqualsWithDelta(5000.0, $report['received'], 0.01);
    }

    public function test_supplier_cash_and_bank_payments_split_by_account(): void
    {
        $this->postPayment('2026-12-06', 'out', 18000, 'cash');
        $this->postPayment('2026-12-06', 'out', 3000, 'bank');

        $cash = $this->page('2026-12-06', $this->cash->id);
        $this->assertEqualsWithDelta(18000.0, $cash['paid'], 0.01);
        $bank = $this->page('2026-12-06', $this->bank->id);
        $this->assertEqualsWithDelta(3000.0, $bank['paid'], 0.01);
    }

    public function test_payroll_counts_paid_amount_only_and_unpaid_expense_is_excluded(): void
    {
        $category = ExpenseCategory::query()->where('legacy_id', 'exp_electricity')->firstOrFail();
        $this->actingAs($this->admin)->post(route('people.payroll.store'), [
            'payroll_date' => '2026-12-06',
            'person_id' => $this->worker->id,
            'amount' => 8000,
            'paid_amount' => 3000,
            'payment_method' => 'cash',
            'post' => true,
        ])->assertRedirect();
        $this->actingAs($this->admin)->post(route('people.expenses.store'), [
            'expense_date' => '2026-12-06',
            'category_id' => $category->id,
            'hall_ref' => 'general',
            'amount' => 1500,
            'payment_method' => 'cash',
            'payment_status' => 'unpaid',
            'post' => true,
        ])->assertRedirect();
        $this->actingAs($this->admin)->post(route('people.expenses.store'), [
            'expense_date' => '2026-12-06',
            'category_id' => $category->id,
            'hall_ref' => 'general',
            'amount' => 700,
            'payment_method' => 'cash',
            'payment_status' => 'paid',
            'post' => true,
        ])->assertRedirect();

        $report = $this->page('2026-12-06', $this->cash->id);
        $this->assertEqualsWithDelta(3700.0, $report['paid'], 0.01);
        $this->assertEqualsWithDelta(3000.0, $report['operations']['payroll']['dailyPaid'], 0.01);
        $this->assertEqualsWithDelta(0.0, $report['operations']['payroll']['monthlyPaid'], 0.01);
        $this->assertSame(0, PayrollDocument::query()->where('period_type', 'monthly')->count());
        $this->assertTrue(Expense::query()->where('payment_status', 'unpaid')->exists());
    }

    public function test_balanced_close_and_shortage_requires_reason(): void
    {
        $this->cash->update(['opening_balance' => 25000]);
        $this->postPayment('2026-12-06', 'in', 40000, 'cash');
        $this->postPayment('2026-12-06', 'out', 18000, 'cash');

        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 46500,
        ])->assertSessionHasErrors();

        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 46500,
            'difference_reason' => 'Till short on evening count',
        ])->assertRedirect();

        $closed = DailyClosing::query()->where('status', 'closed')->firstOrFail();
        $this->assertEqualsWithDelta(25000.0, (float) $closed->opening_balance, 0.01);
        $this->assertEqualsWithDelta(40000.0, (float) $closed->total_cash_received, 0.01);
        $this->assertEqualsWithDelta(18000.0, (float) $closed->total_cash_paid, 0.01);
        $this->assertEqualsWithDelta(47000.0, (float) $closed->expected_closing_balance, 0.01);
        $this->assertEqualsWithDelta(46500.0, (float) $closed->actual_closing_balance, 0.01);
        $this->assertEqualsWithDelta(-500.0, (float) $closed->difference, 0.01);
    }

    public function test_cash_excess_close_and_duplicate_close_is_blocked(): void
    {
        $this->cash->update(['opening_balance' => 1000]);
        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 1100,
            'difference_reason' => 'Found extra notes',
        ])->assertRedirect();

        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 1100,
            'difference_reason' => 'Again',
        ])->assertSessionHasErrors();

        $this->assertSame(1, DailyClosing::query()->where('status', 'closed')->count());
    }

    public function test_staff_cannot_reopen_admin_can_and_history_keeps_previous_closing(): void
    {
        $this->cash->update(['opening_balance' => 1000]);
        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 1000,
        ])->assertRedirect();
        $closed = DailyClosing::query()->firstOrFail();

        $this->actingAs($this->staff)->post(route('people.daily-closing.reopen', $closed), [
            'reason' => 'Need to add a receipt',
        ])->assertSessionHasErrors();

        $this->actingAs($this->admin)->post(route('people.daily-closing.reopen', $closed), [
            'reason' => 'Need to add a receipt',
        ])->assertRedirect();

        $this->assertSame('closed', $closed->fresh()->status);
        $this->assertSame(1, DailyClosing::query()->where('status', 'reopened')->count());

        $this->postPayment('2026-12-06', 'in', 500, 'cash');
        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 1500,
        ])->assertRedirect();

        $this->assertSame(2, DailyClosing::query()->where('status', 'closed')->count());
        $this->actingAs($this->admin)
            ->get(route('people.daily-closing.history'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/daily-closing/history')
                ->has('history.rows', 2));
    }

    public function test_previous_closing_actual_becomes_next_opening(): void
    {
        $this->cash->update(['opening_balance' => 20000]);
        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-05',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 20000,
        ])->assertRedirect();

        $report = $this->page('2026-12-06', $this->cash->id);
        $this->assertEqualsWithDelta(20000.0, $report['opening']['balance'], 0.01);
        $this->assertSame('previous_closing', $report['opening']['source']);
        $this->assertNull($report['opening']['warning']);
    }

    public function test_gap_previous_day_is_flagged_and_closed_day_blocks_cash_posting(): void
    {
        $this->cash->update(['opening_balance' => 1000]);
        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-04',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 1000,
        ])->assertRedirect();

        $report = $this->page('2026-12-06', $this->cash->id);
        $this->assertSame('gap_previous_closing', $report['opening']['source']);
        $this->assertNotNull($report['opening']['warning']);

        $this->actingAs($this->admin)->post(route('people.daily-closing.close'), [
            'business_date' => '2026-12-06',
            'cash_account_id' => $this->cash->id,
            'actual_closing_balance' => 1000,
        ])->assertRedirect();

        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => '2026-12-06',
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => 100,
            'method' => 'cash',
            'allocations' => app(PaymentService::class)->allocateFifo($this->customer->id, 'in', 100),
            'post' => true,
        ])->assertSessionHasErrors();
    }

    public function test_no_internal_transfer_records_exist_to_count_as_income(): void
    {
        $this->assertSame(0, \Illuminate\Support\Facades\Schema::hasTable('mis_cash_transfers') ? 1 : 0);
        $report = $this->page('2026-12-06', $this->cash->id);
        $this->assertTrue(collect($report['missingNotes'])->contains(
            fn ($note) => str_contains($note, 'A sale is not cash until the customer pays in cash'),
        ));
        $this->assertFalse(collect($report['missingNotes'])->contains(
            fn ($note) => str_contains($note, 'not built') || str_contains($note, 'not in the product'),
        ));
    }

    /** @return array<string, mixed> */
    private function page(string $date, int $accountId): array
    {
        $response = $this->actingAs($this->admin)->get(route('people.daily-closing.index', [
            'date' => $date,
            'cash_account_id' => $accountId,
        ]));
        $response->assertOk();

        return $response->inertiaProps()['report'];
    }

    private function seedOpenDocuments(): void
    {
        SalesInvoice::query()->create([
            'number' => 'INV-DC',
            'invoice_date' => '2026-12-01',
            'person_id' => $this->customer->id,
            'total_amount' => 200000,
            'received_amount' => 0,
            'outstanding_amount' => 200000,
            'payment_status' => 'unpaid',
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        PlasticReceipt::query()->create([
            'number' => 'PR-DC',
            'receipt_date' => '2026-12-01',
            'person_id' => $this->supplier->id,
            'total_kg' => 1,
            'total_amount' => 200000,
            'paid_amount' => 0,
            'outstanding_amount' => 200000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
    }

    private function postPayment(string $date, string $direction, float $amount, string $method): void
    {
        $personId = $direction === 'in' ? $this->customer->id : $this->supplier->id;
        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => $date,
            'person_id' => $personId,
            'direction' => $direction,
            'amount' => $amount,
            'method' => $method,
            'allocations' => app(PaymentService::class)->allocateFifo($personId, $direction, $amount),
            'post' => true,
        ])->assertRedirect();
    }
}
