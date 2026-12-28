<?php

namespace Tests\Feature\Search;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\Mis\SalesInvoice;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GlobalSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_from_search(): void
    {
        $this->get('/search?q=Shahzad')->assertRedirect();
    }

    public function test_staff_can_search_people_bills_and_products(): void
    {
        User::factory()->admin()->create();
        $staff = User::factory()->create();
        SetupState::forgetCachedState();

        $person = Person::query()->create(['name' => 'Shahzad Traders', 'phone' => '03001234567']);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-02',
            'entry_type' => 'receivable',
            'amount' => 1000,
            'reference_type' => 'test',
            'reference_id' => 'search-1',
            'note' => 'opening',
        ]);
        $invoice = SalesInvoice::query()->create([
            'number' => 'SI-2026-0001',
            'invoice_date' => '2026-12-01',
            'person_id' => $person->id,
            'total_amount' => 1000,
            'received_amount' => 0,
            'outstanding_amount' => 1000,
            'payment_status' => 'unpaid',
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        $category = ExpenseCategory::query()->create(['name' => 'Fuel', 'is_active' => true]);
        Expense::query()->create([
            'number' => 'EX-2026-0001',
            'expense_date' => '2026-12-03',
            'category_id' => $category->id,
            'person_id' => $person->id,
            'amount' => 500,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        BagProduct::query()->create(['name' => 'Shopper 12x16', 'kg_per_bag' => 0.5, 'is_active' => true]);

        $this->actingAs($staff)
            ->getJson('/search?q=Shahz')
            ->assertOk()
            ->assertJsonPath('groups.0.type', 'people')
            ->assertJsonPath('groups.0.items.0.label', 'Shahzad Traders')
            ->assertJsonPath('groups.0.items.0.href', '/people/khata?person='.$person->id)
            ->assertJsonPath('groups.0.items.0.amount', 1000)
            ->assertJsonPath('groups.0.items.0.tone', 'receive');

        $this->actingAs($staff)
            ->getJson('/search?q=03001234567')
            ->assertOk()
            ->assertJsonPath('groups.0.items.0.label', 'Shahzad Traders');

        $this->actingAs($staff)
            ->getJson('/search?q=SI20260001')
            ->assertOk()
            ->assertJsonPath('groups.0.type', 'invoices')
            ->assertJsonPath('groups.0.items.0.label', 'SI-2026-0001')
            ->assertJsonPath('groups.0.items.0.href', '/sales/invoices/'.$invoice->id);

        $this->actingAs($staff)
            ->getJson('/search?q=EX20260001')
            ->assertOk()
            ->assertJsonFragment(['type' => 'expenses']);

        $this->actingAs($staff)
            ->getJson('/search?q=Shopper')
            ->assertOk()
            ->assertJsonPath('groups.0.type', 'products')
            ->assertJsonPath('groups.0.items.0.label', 'Shopper 12x16');

        $this->actingAs($staff)
            ->getJson('/search?q=zzznomatch')
            ->assertOk()
            ->assertJsonPath('groups', []);
    }
}
