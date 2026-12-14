<?php

namespace Tests\Feature\Mis;

use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\ExpenseItem;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\Mis\Person;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuickMasterDataTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        User::factory()->admin()->create();
        SetupState::forgetCachedState();
    }

    public function test_authenticated_user_can_quick_add_material_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('receipts.create'))
            ->post(route('mis.quick-master.category.store'), [
                'name' => 'Inline Category',
                'is_unsorted_bucket' => false,
            ])
            ->assertRedirect(route('receipts.create'))
            ->assertSessionHas('createdCategoryId');

        $this->assertDatabaseHas('mis_material_categories', [
            'name' => 'Inline Category',
            'is_active' => 1,
        ]);
    }

    public function test_quick_add_category_rejects_duplicate_name_case_insensitive(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('receipts.create'))
            ->post(route('mis.quick-master.category.store'), [
                'name' => 'white',
                'is_unsorted_bucket' => false,
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_authenticated_user_can_quick_add_material_color(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('sorting.index'))
            ->post(route('mis.quick-master.color.store'), [
                'name' => 'Inline Pink',
                'color_code' => '#FF69B4',
            ])
            ->assertRedirect(route('sorting.index'))
            ->assertSessionHas('createdColorId');

        $this->assertDatabaseHas('mis_material_colors', [
            'name' => 'Inline Pink',
            'color_code' => '#FF69B4',
            'is_active' => 1,
        ]);
    }

    public function test_authenticated_user_can_quick_add_good_dana_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.dana-category.store'), [
                'name' => 'Washing Dana — Inline',
                'purpose' => 'good',
                'default_color' => 'Blue',
            ])
            ->assertRedirect(route('dana.production.create'))
            ->assertSessionHas('createdDanaCategoryId');

        $this->assertDatabaseHas('mis_dana_categories', [
            'name' => 'Washing Dana — Inline',
            'kind' => 'washing',
            'default_color' => 'Blue',
            'creates_dana_stock' => 1,
            'is_active' => 1,
        ]);
    }

    public function test_authenticated_user_can_quick_add_scrap_dana_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.dana-category.store'), [
                'name' => 'Floor sweepings',
                'purpose' => 'scrap',
            ])
            ->assertSessionHas('createdDanaCategoryId');

        $category = DanaCategory::query()->where('name', 'Floor sweepings')->first();
        $this->assertNotNull($category);
        $this->assertSame('scrap', $category->kind);
        $this->assertFalse($category->creates_dana_stock);
    }

    public function test_authenticated_user_can_quick_add_production_hall(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.hall.store'), [
                'name' => 'Hall D',
            ])
            ->assertRedirect(route('dana.production.create'))
            ->assertSessionHas('createdHallId');

        $this->assertDatabaseHas('mis_halls', [
            'name' => 'Hall D',
            'is_active' => 1,
        ]);

        $this->actingAs($user)
            ->get(route('dana.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/production/new')
                ->has('halls')
                ->where('halls', fn ($halls) => collect($halls)->contains(fn ($hall) => ($hall['name'] ?? null) === 'Hall D')));
    }

    public function test_quick_add_production_hall_rejects_duplicate_name_case_insensitive(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.hall.store'), [
                'name' => 'hall a',
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_authenticated_user_can_quick_add_operator(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.operator.store'), [
                'name' => 'Rashid Operator',
                'phone' => '03001234567',
            ])
            ->assertRedirect(route('dana.production.create'))
            ->assertSessionHas('createdOperatorId');

        $person = Person::query()->where('name', 'Rashid Operator')->first();
        $this->assertNotNull($person);
        $this->assertTrue($person->roles()->where('role', 'worker')->exists());

        $this->actingAs($user)
            ->get(route('dana.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/production/new')
                ->where('operators', fn ($operators) => collect($operators)->contains(fn ($operator) => ($operator['name'] ?? null) === 'Rashid Operator')));
    }

    public function test_authenticated_user_can_quick_add_expense_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.expense-category.store'), [
                'name' => 'Office supplies',
            ])
            ->assertRedirect(route('people.expenses.index'))
            ->assertSessionHas('createdExpenseCategoryId');

        $this->assertDatabaseHas('mis_expense_categories', [
            'name' => 'Office supplies',
            'is_active' => 1,
        ]);

        $this->actingAs($user)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/expenses')
                ->where('categories', fn ($categories) => collect($categories)->contains(
                    fn ($category) => ($category['name'] ?? null) === 'Office supplies',
                )));
    }

    public function test_quick_add_expense_category_rejects_duplicate_name_case_insensitive(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.expense-category.store'), [
                'name' => 'electricity',
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_authenticated_user_can_quick_add_expense_item_for_category(): void
    {
        $user = User::factory()->create();
        $kitchen = ExpenseCategory::query()->where('legacy_id', 'exp_kitchen')->firstOrFail();

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.expense-item.store'), [
                'category_id' => $kitchen->id,
                'name' => 'New Kitchen Pan',
            ])
            ->assertRedirect(route('people.expenses.index'))
            ->assertSessionHas('createdExpenseItemId');

        $this->assertDatabaseHas('mis_expense_items', [
            'category_id' => $kitchen->id,
            'name' => 'New Kitchen Pan',
            'is_active' => 1,
        ]);

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.expense-item.store'), [
                'category_id' => $kitchen->id,
                'name' => 'floor tiles',
            ])
            ->assertSessionHasErrors('name');

        $this->assertSame(
            1,
            ExpenseItem::query()->where('category_id', $kitchen->id)->where('name', 'Floor Tiles')->count(),
        );
    }

    public function test_expense_can_be_saved_with_quick_added_category_and_hall(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.expense-category.store'), [
                'name' => 'Transport',
            ])
            ->assertSessionHas('createdExpenseCategoryId');

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.hall.store'), [
                'name' => 'Packing Hall',
            ])
            ->assertSessionHas('createdHallId');

        $category = ExpenseCategory::query()->where('name', 'Transport')->firstOrFail();
        $hall = Hall::query()->where('name', 'Packing Hall')->firstOrFail();

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('people.expenses.store'), [
                'expense_date' => '2026-12-07',
                'category_id' => $category->id,
                'hall_ref' => (string) $hall->id,
                'amount' => 250,
                'payment_method' => 'cash',
                'payment_status' => 'paid',
                'description' => 'Van hire',
            ])
            ->assertRedirect(route('people.expenses.index'));

        $expense = Expense::query()->firstOrFail();
        $this->assertSame($category->id, $expense->category_id);
        $this->assertSame((string) $hall->id, $expense->hall_ref);
        $this->assertEqualsWithDelta(250.0, (float) $expense->amount, 0.01);
        $this->assertSame('Van hire', $expense->description);
    }

    public function test_quick_add_hall_from_expenses_page_appears_in_hall_options(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('people.expenses.index'))
            ->post(route('mis.quick-master.hall.store'), [
                'name' => 'Finishing Hall',
            ])
            ->assertRedirect(route('people.expenses.index'))
            ->assertSessionHas('createdHallId');

        $this->actingAs($user)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/expenses')
                ->where('halls', fn ($halls) => collect($halls)->contains(
                    fn ($hall) => ($hall['name'] ?? null) === 'Finishing Hall',
                )));
    }

    public function test_guest_cannot_quick_add_master_data(): void
    {
        $this->post(route('mis.quick-master.category.store'), ['name' => 'X'])->assertRedirect();
        $this->post(route('mis.quick-master.color.store'), ['name' => 'Y'])->assertRedirect();
        $this->post(route('mis.quick-master.dana-category.store'), ['name' => 'Z', 'purpose' => 'good', 'default_color' => 'X'])->assertRedirect();
        $this->post(route('mis.quick-master.expense-category.store'), ['name' => 'Fuel'])->assertRedirect();
        $this->post(route('mis.quick-master.hall.store'), ['name' => 'Hall Z'])->assertRedirect();
        $this->post(route('mis.quick-master.operator.store'), ['name' => 'Guest Op'])->assertRedirect();
        $this->post(route('mis.quick-master.product.store'), ['name' => 'New Line'])->assertRedirect();
        $this->post(route('mis.quick-master.machine.store'), ['name' => 'Bag 9', 'hall_id' => 1])->assertRedirect();
        $this->post(route('sales.payments.person.store'), ['name' => 'Buyer', 'role' => 'customer'])->assertRedirect();
    }

    public function test_authenticated_user_can_quick_add_bag_product(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('bags.production.create'))
            ->post(route('mis.quick-master.product.store'), [
                'name' => 'Inline Crystal Lite',
            ])
            ->assertRedirect(route('bags.production.create'))
            ->assertSessionHas('createdProductId');

        $this->assertDatabaseHas('mis_bag_products', [
            'name' => 'Inline Crystal Lite',
            'is_active' => 1,
        ]);

        $this->actingAs($user)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->where('products', fn ($products) => collect($products)->contains(
                    fn ($product) => ($product['name'] ?? null) === 'Inline Crystal Lite',
                )));
    }

    public function test_quick_add_bag_product_rejects_duplicate_name_case_insensitive(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('bags.production.create'))
            ->post(route('mis.quick-master.product.store'), [
                'name' => 'suraj',
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_authenticated_user_can_quick_add_machine_for_a_hall(): void
    {
        $user = User::factory()->create();
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();

        $this->actingAs($user)
            ->from(route('bags.production.create'))
            ->post(route('mis.quick-master.machine.store'), [
                'hall_id' => $hall->id,
                'name' => 'Bag Line 9',
            ])
            ->assertRedirect(route('bags.production.create'))
            ->assertSessionHas('createdMachineId');

        $machine = Machine::query()->where('name', 'Bag Line 9')->firstOrFail();
        $this->assertSame($hall->id, $machine->hall_id);
        $this->assertTrue($machine->is_active);

        $this->actingAs($user)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->where('machines', fn ($machines) => collect($machines)->contains(
                    fn ($entry) => ($entry['name'] ?? null) === 'Bag Line 9' && (int) $entry['hallId'] === $hall->id,
                )));
    }

    public function test_quick_add_machine_rejects_duplicate_name_in_the_same_hall(): void
    {
        $user = User::factory()->create();
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $existing = Machine::query()->where('hall_id', $hall->id)->firstOrFail();

        $this->actingAs($user)
            ->from(route('bags.production.create'))
            ->post(route('mis.quick-master.machine.store'), [
                'hall_id' => $hall->id,
                'name' => $existing->name,
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_payment_form_can_quick_add_a_person(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('sales.payments.create'))
            ->post(route('sales.payments.person.store'), [
                'name' => 'Payment Customer',
                'phone' => '03110001111',
                'role' => 'customer',
            ])
            ->assertRedirect(route('sales.payments.create'))
            ->assertSessionHas('createdPersonId');

        $person = Person::query()->where('name', 'Payment Customer')->firstOrFail();
        $this->assertTrue($person->roles()->where('role', 'customer')->exists());

        $this->actingAs($user)
            ->get(route('sales.payments.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('sales/payments/new')
                ->where('people', fn ($people) => collect($people)->contains(
                    fn ($entry) => ($entry['name'] ?? null) === 'Payment Customer',
                )));
    }

    public function test_quick_added_product_and_worker_can_be_saved_on_a_bag_batch(): void
    {
        $user = User::factory()->create();
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $machine = Machine::query()->where('legacy_id', 'mach_bag_1')->firstOrFail();

        $this->actingAs($user)
            ->from(route('bags.production.create'))
            ->post(route('mis.quick-master.product.store'), ['name' => 'Quick Bag'])
            ->assertSessionHas('createdProductId');
        $this->actingAs($user)
            ->from(route('bags.production.create'))
            ->post(route('mis.quick-master.operator.store'), ['name' => 'Quick Worker'])
            ->assertSessionHas('createdOperatorId');

        $product = BagProduct::query()->where('name', 'Quick Bag')->firstOrFail();
        $this->assertTrue(Person::query()->where('name', 'Quick Worker')->whereHas('roles', fn ($q) => $q->where('role', 'worker'))->exists());

        $this->actingAs($user)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->where('operators', fn ($operators) => collect($operators)->contains(
                    fn ($operator) => ($operator['name'] ?? null) === 'Quick Worker',
                ))
                ->where('products', fn ($products) => collect($products)->contains(
                    fn ($entry) => ($entry['name'] ?? null) === 'Quick Bag',
                )));

        $this->assertSame($hall->id, $machine->hall_id);
    }
}