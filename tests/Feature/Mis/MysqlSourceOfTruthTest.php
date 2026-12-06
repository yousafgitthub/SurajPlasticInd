<?php

namespace Tests\Feature\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\FactoryImport;
use App\Models\Mis\FinanceLogEntry;
use App\Models\Mis\Hall;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MysqlSourceOfTruthTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
    }

    public function test_posted_expense_is_stored_in_mysql_and_shown_on_the_list(): void
    {
        $category = ExpenseCategory::query()->where('legacy_id', 'exp_electricity')->firstOrFail();
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();

        $this->actingAs($this->admin)->post(route('people.expenses.store'), [
            'expense_date' => '2026-12-06',
            'category_id' => $category->id,
            'hall_ref' => (string) $hall->id,
            'amount' => 1500.5,
            'payment_method' => 'cash',
            'payment_status' => 'paid',
            'description' => 'Hall A power',
            'post' => true,
        ])->assertRedirect(route('people.expenses.index'));

        $expense = Expense::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $expense->status);
        $this->assertEqualsWithDelta(1500.5, (float) $expense->amount, 0.01);
        $this->assertSame((string) $hall->id, $expense->hall_ref);
        $this->assertSame(1, FinanceLogEntry::query()->where('reference_type', 'expense')->count());

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/expenses')
                ->where('summaries.postedCount', 1)
                ->where('summaries.postedAmount', fn ($value) => (float) $value === 1500.5));
    }

    public function test_cancelling_posted_expense_removes_the_finance_log_row(): void
    {
        $category = ExpenseCategory::query()->where('legacy_id', 'exp_gas')->firstOrFail();
        $this->actingAs($this->admin)->post(route('people.expenses.store'), [
            'expense_date' => '2026-12-06',
            'category_id' => $category->id,
            'hall_ref' => 'general',
            'amount' => 800,
            'post' => true,
        ])->assertRedirect();

        $expense = Expense::query()->firstOrFail();
        $this->actingAs($this->admin)->post(route('people.expenses.cancel', $expense))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $expense->fresh()->status);
        $this->assertSame(0, FinanceLogEntry::query()->count());
    }

    public function test_browser_expenses_and_payroll_import_into_mysql_once(): void
    {
        $payload = [
            'expenses' => [[
                'id' => 'expense_browser_1',
                'number' => 'EX-2026-0099',
                'date' => '2026-12-01',
                'categoryId' => 'exp_kitchen',
                'categoryName' => 'Kitchen',
                'hallId' => 'hall_general',
                'amount' => 250,
                'paymentMethod' => 'cash',
                'paymentStatus' => 'paid',
                'description' => 'Tea',
                'attachmentName' => '',
                'status' => 'posted',
            ]],
            'payrolls' => [[
                'id' => 'payroll_browser_1',
                'number' => 'PR-2026-0099',
                'date' => '2026-12-02',
                'personName' => 'Imran Operator',
                'amount' => 4000,
                'paidAmount' => 1000,
                'paymentMethod' => 'cash',
                'status' => 'posted',
            ]],
        ];

        $this->actingAs($this->admin)->post(route('mis.factory-store.import'), $payload)->assertRedirect();
        $this->assertSame(1, Expense::query()->count());
        $this->assertSame(1, PayrollDocument::query()->count());
        $this->assertSame(1, Person::query()->where('name', 'Imran Operator')->count());
        $this->assertSame(1, FactoryImport::query()->count());

        $this->actingAs($this->admin)->post(route('mis.factory-store.import'), $payload)->assertRedirect();
        $this->assertSame(1, Expense::query()->count());
        $this->assertSame(1, PayrollDocument::query()->count());
    }

    public function test_reports_and_purchases_hub_read_mysql_not_browser_state(): void
    {
        PlasticReceipt::query()->create([
            'number' => 'RP-MYSQL-1',
            'receipt_date' => '2026-12-06',
            'person_id' => Person::query()->create(['name' => 'Gul Supplier', 'phone' => '0301'])->id,
            'total_kg' => 100,
            'total_amount' => 8500,
            'paid_amount' => 0,
            'outstanding_amount' => 8500,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->get(route('reports.raw-plastic'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('reports/raw-plastic')
                ->where('report.receipts.0.number', 'RP-MYSQL-1')
                ->where('report.receipts.0.totalKg', fn ($value) => (float) $value === 100.0));

        $this->actingAs($this->admin)
            ->get(route('purchases.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('purchases')
                ->where('summaries.receiptCount', 1)
                ->where('receipts.0.number', 'RP-MYSQL-1'));
    }

    public function test_demo_seed_receipts_are_not_imported_from_browser_payload(): void
    {
        $this->actingAs($this->admin)->post(route('mis.factory-store.import'), [
            'expenses' => [],
            'payrolls' => [],
        ])->assertRedirect();

        $this->assertSame(0, PlasticReceipt::query()->count());
        $this->assertSame(0, Expense::query()->count());
        $this->assertSame(0, FactoryImport::query()->count());
    }
}
