<?php

namespace Tests\Feature\People;

use App\Enums\DocumentStatus;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\ExpenseItem;
use App\Models\Mis\FinanceLogEntry;
use App\Models\Mis\Hall;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ExpenseTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private ExpenseCategory $category;

    private Hall $hall;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $this->category = ExpenseCategory::query()->where('legacy_id', 'exp_electricity')->firstOrFail();
        $this->hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
    }

    public function test_create_page_loads_expense_form_props(): void
    {
        $this->actingAs($this->admin)
            ->get(route('people.expenses.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/expenses/new')
                ->has('categories')
                ->has('expenseItems')
                ->has('halls')
                ->has('people'));
    }

    public function test_paid_amount_cannot_exceed_total(): void
    {
        $this->actingAs($this->admin)
            ->from(route('people.expenses.index'))
            ->post(route('people.expenses.store'), $this->payload([
                'amount' => 1000,
                'paid_amount' => 1000.02,
            ]))
            ->assertSessionHasErrors('paid_amount');

        $this->assertSame(0, Expense::query()->count());
        $this->assertSame(0, KhataEntry::query()->count());
    }

    public function test_remaining_amount_is_total_minus_paid(): void
    {
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 1000,
            'paid_amount' => 350,
            'post' => true,
        ]))->assertRedirect(route('people.expenses.index'));

        $expense = Expense::query()->firstOrFail();
        $this->assertEqualsWithDelta(1000.0, (float) $expense->amount, 0.01);
        $this->assertEqualsWithDelta(350.0, (float) $expense->paid_amount, 0.01);
        $this->assertSame('partial', $expense->payment_status);
        $this->assertSame(DocumentStatus::Posted, $expense->status);

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/expenses')
                ->where('expenses.data.0.remaining_amount', fn ($value) => (float) $value === 650.0)
                ->where('summaries.postedAmount', fn ($value) => (float) $value === 1000.0)
                ->where('summaries.postedPaidAmount', fn ($value) => (float) $value === 350.0)
                ->where('summaries.postedOutstandingAmount', fn ($value) => (float) $value === 650.0));
    }

    public function test_blank_paid_amount_with_paid_status_records_the_full_amount(): void
    {
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 800,
            'payment_status' => 'paid',
        ]))->assertRedirect();

        $expense = Expense::query()->firstOrFail();
        $this->assertEqualsWithDelta(800.0, (float) $expense->paid_amount, 0.01);
        $this->assertSame('paid', $expense->payment_status);
    }

    public function test_unpaid_expense_stores_zero_paid_and_does_not_write_khata(): void
    {
        $person = Person::query()->create(['name' => 'Workshop Ali', 'phone' => '']);
        $person->roles()->create(['role' => 'raw_supplier']);

        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 1500,
            'paid_amount' => 0,
            'person_id' => $person->id,
            'post' => true,
        ]))->assertRedirect();

        $expense = Expense::query()->firstOrFail();
        $this->assertSame($person->id, $expense->person_id);
        $this->assertEqualsWithDelta(0.0, (float) $expense->paid_amount, 0.01);
        $this->assertSame('unpaid', $expense->payment_status);
        $this->assertSame(1, FinanceLogEntry::query()->where('reference_type', 'expense')->where('amount', 1500)->count());
        $this->assertSame(0, KhataEntry::query()->count());
    }

    public function test_draft_and_cancelled_expenses_are_excluded_from_posted_totals(): void
    {
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 400,
            'post' => true,
        ]));
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 250,
            'post' => false,
        ]));
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 90,
            'post' => true,
        ]));
        $cancelled = Expense::query()->where('amount', 90)->firstOrFail();
        $this->actingAs($this->admin)->post(route('people.expenses.cancel', $cancelled))->assertRedirect();

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('summaries.postedCount', 1)
                ->where('summaries.postedAmount', fn ($value) => (float) $value === 400.0));

        $this->assertSame(1, FinanceLogEntry::query()->count());
        $this->assertSame(0, KhataEntry::query()->count());
    }

    public function test_date_and_category_filters_limit_the_list(): void
    {
        $gas = ExpenseCategory::query()->where('legacy_id', 'exp_gas')->firstOrFail();
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'expense_date' => '2026-12-01',
            'amount' => 100,
            'post' => true,
        ]));
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'expense_date' => '2026-12-08',
            'category_id' => $gas->id,
            'amount' => 200,
            'post' => true,
        ]));

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index', ['from' => '2026-12-08', 'to' => '2026-12-08']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('expenses.data', 1)
                ->where('expenses.data.0.amount', fn ($value) => (float) $value === 200.0));

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index', ['category_id' => $this->category->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('expenses.data', 1)
                ->where('expenses.data.0.category', 'Electricity'));
    }

    public function test_payment_status_and_person_filters_work(): void
    {
        $person = Person::query()->create(['name' => 'Repair Shop', 'phone' => '']);
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 500,
            'paid_amount' => 0,
            'person_id' => $person->id,
            'post' => true,
        ]));
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 300,
            'paid_amount' => 300,
            'post' => true,
        ]));

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index', ['payment_status' => 'unpaid']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('expenses.data', 1)
                ->where('expenses.data.0.person', 'Repair Shop'));

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index', ['person_id' => $person->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('expenses.data', 1));
    }

    public function test_same_idempotency_key_does_not_create_a_second_expense(): void
    {
        $key = (string) Str::uuid();
        $payload = $this->payload(['amount' => 120, 'post' => true]);

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('people.expenses.store'), $payload)
            ->assertRedirect();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('people.expenses.store'), $payload)
            ->assertRedirect();

        $this->assertSame(1, Expense::query()->count());
        $this->assertSame(1, FinanceLogEntry::query()->count());
    }

    public function test_cancelling_posted_expense_reverses_finance_log_and_leaves_khata_untouched(): void
    {
        $this->actingAs($this->admin)->post(route('people.expenses.store'), $this->payload([
            'amount' => 640,
            'post' => true,
        ]))->assertRedirect();

        $expense = Expense::query()->firstOrFail();
        $this->assertSame(1, FinanceLogEntry::query()->where('reference_type', 'expense')->count());

        $this->actingAs($this->admin)->post(route('people.expenses.cancel', $expense))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $expense->fresh()->status);
        $this->assertSame(0, FinanceLogEntry::query()->count());
        $this->assertSame(0, KhataEntry::query()->count());
        $this->assertSame(1, Expense::query()->count());
    }

    public function test_quick_add_person_from_expenses_does_not_create_khata(): void
    {
        $this->actingAs($this->admin)
            ->from(route('people.expenses.index'))
            ->post(route('people.expenses.person.store'), [
                'name' => 'Expense Payee',
                'phone' => '03001112222',
                'role' => 'raw_supplier',
            ])
            ->assertRedirect(route('people.expenses.index'))
            ->assertSessionHas('createdPersonId');

        $person = Person::query()->where('name', 'Expense Payee')->firstOrFail();
        $this->assertTrue($person->roles()->where('role', 'raw_supplier')->exists());
        $this->assertSame(0, KhataEntry::query()->count());
    }

    public function test_existing_expense_history_without_a_person_still_lists(): void
    {
        Expense::query()->create([
            'number' => 'EX-OLD-1',
            'expense_date' => '2026-11-01',
            'category_id' => $this->category->id,
            'hall_ref' => 'general',
            'amount' => 75,
            'paid_amount' => 75,
            'payment_method' => 'cash',
            'payment_status' => 'paid',
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('expenses.data', 1)
                ->where('expenses.data.0.number', 'EX-OLD-1')
                ->where('expenses.data.0.person', null)
                ->where('expenses.data.0.expense_item', null)
                ->where('expenses.data.0.remaining_amount', fn ($value) => (float) $value === 0.0));
    }

    public function test_expense_item_is_optional_and_must_belong_to_category(): void
    {
        $kitchen = ExpenseCategory::query()->where('legacy_id', 'exp_kitchen')->firstOrFail();
        $kitchenItem = ExpenseItem::query()->where('category_id', $kitchen->id)->where('name', 'Floor Tiles')->firstOrFail();
        $electricItem = ExpenseItem::query()->where('category_id', $this->category->id)->firstOrFail();

        $this->actingAs($this->admin)
            ->from(route('people.expenses.index'))
            ->post(route('people.expenses.store'), $this->payload([
                'category_id' => $kitchen->id,
                'expense_item_id' => $electricItem->id,
                'amount' => 500,
            ]))
            ->assertSessionHasErrors('expense_item_id');

        $this->actingAs($this->admin)
            ->post(route('people.expenses.store'), $this->payload([
                'category_id' => $kitchen->id,
                'expense_item_id' => $kitchenItem->id,
                'amount' => 500,
                'post' => true,
            ]))
            ->assertRedirect(route('people.expenses.index'));

        $expense = Expense::query()->latest('id')->firstOrFail();
        $this->assertSame($kitchenItem->id, $expense->expense_item_id);
        $this->assertEqualsWithDelta(500.0, (float) $expense->amount, 0.01);

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index', ['expense_item_id' => $kitchenItem->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('expenses.data', 1)
                ->where('expenses.data.0.expense_item', 'Floor Tiles')
                ->where('expenseItems', fn ($items) => collect($items)->contains(
                    fn ($item) => ($item['name'] ?? null) === 'Floor Tiles',
                )));
    }

    public function test_legacy_expense_without_item_still_saves_and_lists(): void
    {
        $this->actingAs($this->admin)
            ->post(route('people.expenses.store'), $this->payload([
                'amount' => 120,
                'post' => true,
            ]))
            ->assertRedirect();

        $expense = Expense::query()->firstOrFail();
        $this->assertNull($expense->expense_item_id);
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'expense_date' => '2026-12-08',
            'category_id' => $this->category->id,
            'hall_ref' => (string) $this->hall->id,
            'amount' => 100,
            'payment_method' => 'cash',
            'description' => 'Test expense',
            'post' => false,
        ], $overrides);
    }
}
