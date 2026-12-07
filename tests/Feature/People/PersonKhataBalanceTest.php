<?php

namespace Tests\Feature\People;

use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PersonKhataBalanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_khata_list_balances_use_one_aggregate_query(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();

        foreach (['A', 'B', 'C'] as $name) {
            $person = Person::query()->create(['name' => $name, 'phone' => '']);
            KhataEntry::query()->create([
                'person_id' => $person->id,
                'entry_date' => '2026-12-02',
                'entry_type' => 'receivable',
                'amount' => 100,
                'reference_type' => 'test',
                'reference_id' => $name,
                'note' => 'opening',
            ]);
            KhataEntry::query()->create([
                'person_id' => $person->id,
                'entry_date' => '2026-12-02',
                'entry_type' => 'receipt',
                'amount' => 40,
                'reference_type' => 'test',
                'reference_id' => $name.'-pay',
                'note' => 'receipt',
            ]);
        }

        DB::flushQueryLog();
        DB::enableQueryLog();

        $response = $this->actingAs($admin)->get('/people/khata');
        $response->assertOk();

        $khataSelects = collect(DB::getQueryLog())
            ->filter(fn (array $query) => str_contains($query['query'], 'mis_khata_entries')
                && ! str_contains(strtolower($query['query']), 'insert'))
            ->count();

        // One aggregate join, plus the paginator COUNT query that repeats it. Not one query per person.
        $this->assertLessThanOrEqual(2, $khataSelects);

        $response->assertInertia(fn ($page) => $page
            ->component('people/khata')
            ->has('people.data', 3)
            ->where('people.data.0.remaining', fn ($value) => (float) $value === 60.0)
            ->where('people.data.0.total', fn ($value) => (float) $value === 100.0)
            ->where('people.data.1.remaining', fn ($value) => (float) $value === 60.0)
            ->where('people.data.2.remaining', fn ($value) => (float) $value === 60.0));
    }

    public function test_person_with_no_transactions_has_zero_totals(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Empty', 'phone' => '']);

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.total', fn ($value) => (float) $value === 0.0)
                ->where('ledger.paid', fn ($value) => (float) $value === 0.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 0.0)
                ->has('ledger.payments', 0));
    }

    public function test_partial_and_full_payments_update_remaining_from_mysql(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Customer Ali', 'phone' => '']);
        $person->roles()->create(['role' => 'customer']);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'receivable',
            'amount' => 50000,
            'reference_type' => 'sales_invoice',
            'reference_id' => '1',
            'note' => 'invoice',
        ]);

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.total', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.paid', fn ($value) => (float) $value === 0.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 50000.0)
                ->has('ledger.payments', 0));

        $this->actingAs($admin)->post(route('people.khata.payments.store', $person), [
            'payment_date' => '2026-12-04',
            'amount' => 15000,
        ])->assertRedirect();

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.total', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.paid', fn ($value) => (float) $value === 15000.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 35000.0)
                ->has('ledger.payments', 1)
                ->where('ledger.payments.0.date', '2026-12-04')
                ->where('ledger.payments.0.description', 'Payment received')
                ->where('ledger.payments.0.amount', fn ($value) => (float) $value === 15000.0));

        $this->actingAs($admin)->post(route('people.khata.payments.store', $person), [
            'payment_date' => '2026-12-06',
            'amount' => 10000,
        ])->assertRedirect();
        $this->actingAs($admin)->post(route('people.khata.payments.store', $person), [
            'payment_date' => '2026-12-01',
            'amount' => 25000,
        ])->assertRedirect();

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.paid', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 0.0)
                ->has('ledger.payments', 3)
                ->where('ledger.payments.0.date', '2026-12-06')
                ->where('ledger.payments.2.date', '2026-12-01'));

        $this->assertSame(3, PaymentDocument::query()->where('person_id', $person->id)->where('status', 'posted')->count());
        $this->assertSame(3, KhataEntry::query()->where('person_id', $person->id)->where('entry_type', 'receipt')->count());
        $this->assertSame(1, KhataEntry::query()->where('person_id', $person->id)->where('entry_type', 'receivable')->count());
    }

    public function test_supplier_payment_reduces_payable_remaining(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Supplier Ahmed', 'phone' => '']);
        $person->roles()->create(['role' => 'raw_supplier']);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'payable',
            'amount' => 30000,
            'reference_type' => 'plastic_receipt',
            'reference_id' => '1',
            'note' => 'receipt',
        ]);

        $this->actingAs($admin)->post(route('people.khata.payments.store', $person), [
            'payment_date' => '2026-12-06',
            'amount' => 8000,
        ])->assertRedirect();

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.total', fn ($value) => (float) $value === 30000.0)
                ->where('ledger.paid', fn ($value) => (float) $value === 8000.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 22000.0)
                ->where('ledger.payments.0.description', 'Payment'));

        $payment = PaymentDocument::query()->firstOrFail();
        $this->assertSame('out', $payment->direction);
        $this->assertSame(1, KhataEntry::query()->where('entry_type', 'payment')->count());
    }

    public function test_khata_search_filters_by_name(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $ali = Person::query()->create(['name' => 'Ali', 'phone' => '']);
        Person::query()->create(['name' => 'Ahmed', 'phone' => '']);

        KhataEntry::query()->create([
            'person_id' => $ali->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'receivable',
            'amount' => 100,
            'reference_type' => 'test',
            'reference_id' => 'ali',
            'note' => 'opening',
        ]);

        $this->actingAs($admin)
            ->get('/people/khata?q=Ali')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 1)
                ->where('people.data.0.name', 'Ali')
                ->where('people.total', 1));
    }

    public function test_khata_list_consolidates_multiple_transactions_per_person(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = $this->personWithEntries('Abbas', [
            ['receivable', 10000],
            ['receivable', 5000],
            ['receipt', 5000],
        ]);

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 1)
                ->where('people.total', 1)
                ->where('people.data.0.id', $person->id)
                ->where('people.data.0.name', 'Abbas')
                ->where('people.data.0.total', fn ($value) => (float) $value === 15000.0)
                ->where('people.data.0.remaining', fn ($value) => (float) $value === 10000.0));
    }

    public function test_khata_list_hides_zero_and_negative_remaining(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $this->personWithEntries('Ali', [
            ['receivable', 5000],
            ['receipt', 5000],
        ]);
        $this->personWithEntries('Amir', []);
        $this->personWithEntries('Overpaid', [
            ['receivable', 100],
            ['receipt', 150],
        ]);
        $unpaid = $this->personWithEntries('Imran', [
            ['receivable', 10000],
        ]);
        $small = $this->personWithEntries('Abbas Khan', [
            ['receivable', 50],
        ]);

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 2)
                ->where('people.total', 2)
                ->where('people.data.0.id', $small->id)
                ->where('people.data.0.remaining', fn ($value) => (float) $value === 50.0)
                ->where('people.data.1.id', $unpaid->id)
                ->where('people.data.1.remaining', fn ($value) => (float) $value === 10000.0));
    }

    public function test_khata_list_keeps_same_name_people_separate(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $first = $this->personWithEntries('Abbas', [['receivable', 10000]]);
        $second = $this->personWithEntries('Abbas', [['receivable', 50]]);

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 2)
                ->where('people.data.0.id', $first->id)
                ->where('people.data.0.remaining', fn ($value) => (float) $value === 10000.0)
                ->where('people.data.1.id', $second->id)
                ->where('people.data.1.remaining', fn ($value) => (float) $value === 50.0));
    }

    public function test_khata_list_customer_and_supplier_remaining_use_existing_rules(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $customer = $this->personWithEntries('Customer Ali', [
            ['receivable', 50000],
            ['receipt', 15000],
        ]);
        $customer->roles()->create(['role' => 'customer']);
        $supplier = $this->personWithEntries('Supplier Ahmed', [
            ['payable', 30000],
            ['payment', 8000],
        ]);
        $supplier->roles()->create(['role' => 'raw_supplier']);

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 2)
                ->where('people.data.0.id', $customer->id)
                ->where('people.data.0.total', fn ($value) => (float) $value === 50000.0)
                ->where('people.data.0.remaining', fn ($value) => (float) $value === 35000.0)
                ->where('people.data.1.id', $supplier->id)
                ->where('people.data.1.total', fn ($value) => (float) $value === 30000.0)
                ->where('people.data.1.remaining', fn ($value) => (float) $value === 22000.0));
    }

    public function test_khata_pagination_counts_unique_people_with_outstanding(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();

        for ($i = 1; $i <= 21; $i++) {
            $this->personWithEntries(sprintf('Open %02d', $i), [['receivable', 10]]);
        }
        for ($i = 1; $i <= 5; $i++) {
            $this->personWithEntries(sprintf('Settled %02d', $i), [
                ['receivable', 10],
                ['receipt', 10],
            ]);
        }

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 20)
                ->where('people.total', 21)
                ->where('people.per_page', 20)
                ->where('people.last_page', 2));

        $this->actingAs($admin)
            ->get('/people/khata?page=2')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 1)
                ->where('people.total', 21)
                ->where('people.current_page', 2));

        $this->actingAs($admin)
            ->get('/people/khata?q=Settled')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 0)
                ->where('people.total', 0));
    }

    public function test_staff_cannot_open_admin_users(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $staff = User::factory()->create();

        $this->actingAs($staff)->get('/admin/users')->assertForbidden();
        $this->actingAs($admin)->get('/admin/users')
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    /**
     * @param  list<array{0: string, 1: float}>  $entries
     */
    private function personWithEntries(string $name, array $entries): Person
    {
        $person = Person::query()->create(['name' => $name, 'phone' => '']);
        foreach ($entries as $index => $entry) {
            KhataEntry::query()->create([
                'person_id' => $person->id,
                'entry_date' => '2026-12-01',
                'entry_type' => $entry[0],
                'amount' => $entry[1],
                'reference_type' => 'test',
                'reference_id' => $name.'-'.$index,
                'note' => 'test',
            ]);
        }

        return $person;
    }
}
