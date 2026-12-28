<?php

namespace Tests\Feature\People;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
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

        // Aggregate join for the page, paginator COUNT, and list totals. Not one query per person.
        $this->assertLessThanOrEqual(3, $khataSelects);

        $response->assertInertia(fn ($page) => $page
            ->component('people/khata')
            ->has('people.data', 3)
            ->where('people.data.0.remaining', fn ($value) => (float) $value === 60.0)
            ->where('people.data.0.total', fn ($value) => (float) $value === 100.0)
            ->where('people.data.1.remaining', fn ($value) => (float) $value === 60.0)
            ->where('people.data.2.remaining', fn ($value) => (float) $value === 60.0)
            ->where('people.data.0.lastPaymentDate', '2026-12-02')
            ->where('people.data.1.lastPaymentDate', '2026-12-02')
            ->where('people.data.2.lastPaymentDate', '2026-12-02'));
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
                ->where('ledger.receivableRemaining', fn ($value) => (float) $value === 0.0)
                ->where('ledger.payableRemaining', fn ($value) => (float) $value === 0.0)
                ->where('ledger.customerAccount.totalSales', fn ($value) => (float) $value === 0.0)
                ->where('ledger.supplierAccount.totalPurchases', fn ($value) => (float) $value === 0.0)
                ->has('ledger.payments', 0)
                ->has('ledger.transactions', 0));
    }

    public function test_partial_and_full_payments_update_remaining_from_mysql(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Customer Ali', 'phone' => '']);
        $person->roles()->create(['role' => 'customer']);
        $invoice = $this->postedInvoice($person, 50000, 'INV-KH-1');
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'receivable',
            'amount' => 50000,
            'reference_type' => 'sales_invoice',
            'reference_id' => (string) $invoice->id,
            'note' => 'invoice',
        ]);

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.total', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.paid', fn ($value) => (float) $value === 0.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.receivableRemaining', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.payableRemaining', fn ($value) => (float) $value === 0.0)
                ->where('ledger.customerAccount.totalSales', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.customerAccount.totalReceived', fn ($value) => (float) $value === 0.0)
                ->where('ledger.customerAccount.receivable', fn ($value) => (float) $value === 50000.0)
                ->has('ledger.payments', 0)
                ->has('ledger.transactions', 1)
                ->where('ledger.transactions.0.typeLabel', 'Bag Sale')
                ->where('ledger.transactions.0.voucherNumber', 'INV-KH-1'));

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
                ->where('ledger.payments.0.description', 'Customer Payment')
                ->where('ledger.payments.0.amount', fn ($value) => (float) $value === 15000.0)
                ->has('ledger.transactions', 2)
                ->where('ledger.transactions.0.typeLabel', 'Customer Payment'));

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
        $receipt = $this->postedReceipt($person, 30000, 'PR-KH-1');
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'payable',
            'amount' => 30000,
            'reference_type' => 'plastic_receipt',
            'reference_id' => (string) $receipt->id,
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
                ->where('ledger.supplierAccount.totalPurchases', fn ($value) => (float) $value === 30000.0)
                ->where('ledger.supplierAccount.totalPaid', fn ($value) => (float) $value === 8000.0)
                ->where('ledger.supplierAccount.payable', fn ($value) => (float) $value === 22000.0)
                ->where('ledger.payments.0.description', 'Supplier Payment')
                ->where('ledger.transactions.0.typeLabel', 'Supplier Payment')
                ->where('ledger.transactions.1.typeLabel', 'Waste Purchase')
                ->where('ledger.transactions.1.voucherNumber', 'PR-KH-1'));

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
                ->where('people.data.0.receivableRemaining', fn ($value) => (float) $value === 35000.0)
                ->where('people.data.0.payableRemaining', fn ($value) => (float) $value === 0.0)
                ->where('people.data.1.id', $supplier->id)
                ->where('people.data.1.total', fn ($value) => (float) $value === 30000.0)
                ->where('people.data.1.remaining', fn ($value) => (float) $value === 22000.0)
                ->where('people.data.1.receivableRemaining', fn ($value) => (float) $value === 0.0)
                ->where('people.data.1.payableRemaining', fn ($value) => (float) $value === 22000.0));
    }

    public function test_same_person_shows_customer_receivable_and_supplier_payable_separately(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = $this->personWithEntries('Dual Role', [
            ['receivable', 50000],
            ['payable', 30000],
        ]);
        $person->roles()->create(['role' => 'customer']);
        $person->roles()->create(['role' => 'raw_supplier']);

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 1)
                ->where('people.data.0.id', $person->id)
                ->where('people.data.0.receivableRemaining', fn ($value) => (float) $value === 50000.0)
                ->where('people.data.0.payableRemaining', fn ($value) => (float) $value === 30000.0)
                ->where('people.data.0.remaining', fn ($value) => (float) $value === 80000.0)
                ->where('people.data.0.total', fn ($value) => (float) $value === 80000.0));

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.receivableRemaining', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.payableRemaining', fn ($value) => (float) $value === 30000.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 80000.0)
                ->where('ledger.customerAccount.receivable', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.supplierAccount.payable', fn ($value) => (float) $value === 30000.0)
                ->where('ledger.customerAccount.totalSales', fn ($value) => (float) $value === 50000.0)
                ->where('ledger.supplierAccount.totalPurchases', fn ($value) => (float) $value === 30000.0));
    }

    public function test_khata_history_labels_source_documents_and_filters_without_changing_balances(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Feroz Dual', 'phone' => '']);
        $person->roles()->create(['role' => 'customer']);
        $person->roles()->create(['role' => 'dana_supplier']);

        $invoice = $this->postedInvoice($person, 40000, 'INV-FEROZ-1');
        $dana = DanaPurchase::query()->create([
            'number' => 'DP-FEROZ-1',
            'purchase_date' => '2026-12-02',
            'person_id' => $person->id,
            'total_kg' => 10,
            'total_amount' => 25000,
            'paid_amount' => 0,
            'outstanding_amount' => 25000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        $waste = $this->postedReceipt($person, 15000, 'PR-FEROZ-1');

        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'receivable',
            'amount' => 40000,
            'reference_type' => 'sales_invoice',
            'reference_id' => (string) $invoice->id,
            'note' => 'Receivable for INV-FEROZ-1',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-02',
            'entry_type' => 'payable',
            'amount' => 25000,
            'reference_type' => 'dana_purchase',
            'reference_id' => (string) $dana->id,
            'note' => 'Payable for DP-FEROZ-1',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-03',
            'entry_type' => 'payable',
            'amount' => 15000,
            'reference_type' => 'plastic_receipt',
            'reference_id' => (string) $waste->id,
            'note' => 'Payable for PR-FEROZ-1',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-04',
            'entry_type' => 'receipt',
            'amount' => 10000,
            'reference_type' => 'payment_doc',
            'reference_id' => '9001',
            'note' => 'Customer cash',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-05',
            'entry_type' => 'payment',
            'amount' => 5000,
            'reference_type' => 'payment_doc',
            'reference_id' => '9002',
            'note' => 'Supplier cash',
        ]);

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('ledger.customerAccount.totalSales', fn ($value) => (float) $value === 40000.0)
                ->where('ledger.customerAccount.totalReceived', fn ($value) => (float) $value === 10000.0)
                ->where('ledger.customerAccount.receivable', fn ($value) => (float) $value === 30000.0)
                ->where('ledger.supplierAccount.totalPurchases', fn ($value) => (float) $value === 40000.0)
                ->where('ledger.supplierAccount.totalPaid', fn ($value) => (float) $value === 5000.0)
                ->where('ledger.supplierAccount.payable', fn ($value) => (float) $value === 35000.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 65000.0)
                ->has('ledger.transactions', 5)
                ->where('ledger.transactions.0.typeLabel', 'Supplier Payment')
                ->where('ledger.transactions.1.typeLabel', 'Customer Payment')
                ->where('ledger.transactions.2.typeLabel', 'Waste Purchase')
                ->where('ledger.transactions.3.typeLabel', 'Dana Purchase')
                ->where('ledger.transactions.4.typeLabel', 'Bag Sale'));

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id.'&type=purchases')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.type', 'purchases')
                ->has('ledger.transactions', 2)
                ->where('ledger.transactions.0.typeLabel', 'Waste Purchase')
                ->where('ledger.transactions.1.typeLabel', 'Dana Purchase')
                ->where('ledger.customerAccount.receivable', fn ($value) => (float) $value === 30000.0)
                ->where('ledger.supplierAccount.payable', fn ($value) => (float) $value === 35000.0));

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id.'&type=sales')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('ledger.transactions', 1)
                ->where('ledger.transactions.0.typeLabel', 'Bag Sale')
                ->where('ledger.customerAccount.receivable', fn ($value) => (float) $value === 30000.0));

        $this->actingAs($admin)
            ->get('/people/khata?person='.$person->id.'&type=payments')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('ledger.transactions', 2)
                ->where('ledger.transactions.0.typeLabel', 'Supplier Payment')
                ->where('ledger.transactions.1.typeLabel', 'Customer Payment')
                ->where('ledger.remaining', fn ($value) => (float) $value === 65000.0));
    }

    public function test_person_settled_on_both_sides_is_hidden_from_khata_list(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $this->personWithEntries('Settled Dual', [
            ['receivable', 100],
            ['receipt', 100],
            ['payable', 50],
            ['payment', 50],
        ]);
        $open = $this->personWithEntries('Still Open', [
            ['receivable', 100],
            ['receipt', 100],
            ['payable', 40],
        ]);

        $this->actingAs($admin)
            ->get('/people/khata')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('people.data', 1)
                ->where('people.data.0.id', $open->id)
                ->where('people.data.0.receivableRemaining', fn ($value) => (float) $value === 0.0)
                ->where('people.data.0.payableRemaining', fn ($value) => (float) $value === 40.0));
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

    public function test_khata_statement_loads_full_history_for_selected_person(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Statement Ali', 'phone' => '03001234567']);
        $other = Person::query()->create(['name' => 'Other', 'phone' => '']);

        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-11-01',
            'entry_type' => 'receivable',
            'amount' => 1000,
            'reference_type' => 'test',
            'reference_id' => 'a1',
            'note' => 'opening sale',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-11-15',
            'entry_type' => 'receipt',
            'amount' => 400,
            'reference_type' => 'test',
            'reference_id' => 'a2',
            'note' => 'partial receipt',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'payable',
            'amount' => 500,
            'reference_type' => 'test',
            'reference_id' => 'a3',
            'note' => 'supplier buy',
        ]);
        KhataEntry::query()->create([
            'person_id' => $other->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'receivable',
            'amount' => 9999,
            'reference_type' => 'test',
            'reference_id' => 'other',
            'note' => 'must not appear',
        ]);

        $this->actingAs($admin)
            ->get(route('people.khata.statement', $person))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/khata-statement')
                ->where('person.id', $person->id)
                ->where('person.name', 'Statement Ali')
                ->where('person.phone', '03001234567')
                ->has('statement.transactions', 3)
                ->where('statement.transactions.0.date', '2026-11-01')
                ->where('statement.transactions.0.debit', fn ($value) => (float) $value === 1000.0)
                ->where('statement.transactions.1.credit', fn ($value) => (float) $value === 400.0)
                ->where('statement.opening.customerReceivable', fn ($value) => (float) $value === 0.0)
                ->where('statement.closing.customerReceivable', fn ($value) => (float) $value === 600.0)
                ->where('statement.closing.supplierPayable', fn ($value) => (float) $value === 500.0)
                ->where('statement.filteredTotals.debit', fn ($value) => (float) $value === 1000.0)
                ->where('statement.filteredTotals.credit', fn ($value) => (float) $value === 900.0));
    }

    public function test_khata_statement_debit_credit_and_date_filters(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Filter Person', 'phone' => '']);

        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-10-01',
            'entry_type' => 'receivable',
            'amount' => 2000,
            'reference_type' => 'test',
            'reference_id' => 'b1',
            'note' => 'before range',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-11-10',
            'entry_type' => 'receipt',
            'amount' => 500,
            'reference_type' => 'test',
            'reference_id' => 'b2',
            'note' => 'credit in range',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-11-20',
            'entry_type' => 'payment',
            'amount' => 300,
            'reference_type' => 'test',
            'reference_id' => 'b3',
            'note' => 'debit in range',
        ]);
        KhataEntry::query()->create([
            'person_id' => $person->id,
            'entry_date' => '2026-12-15',
            'entry_type' => 'payable',
            'amount' => 800,
            'reference_type' => 'test',
            'reference_id' => 'b4',
            'note' => 'after range',
        ]);

        $this->actingAs($admin)
            ->get(route('people.khata.statement', ['person' => $person, 'side' => 'debit', 'from' => '2026-11-01', 'to' => '2026-11-30']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.side', 'debit')
                ->where('filters.from', '2026-11-01')
                ->where('filters.to', '2026-11-30')
                ->has('statement.transactions', 1)
                ->where('statement.transactions.0.entryType', 'payment')
                ->where('statement.transactions.0.debit', fn ($value) => (float) $value === 300.0)
                ->where('statement.transactions.0.runningBalance', fn ($value) => (float) $value === -300.0)
                ->where('statement.opening.customerReceivable', fn ($value) => (float) $value === 2000.0)
                ->where('statement.opening.supplierPayable', fn ($value) => (float) $value === 0.0)
                ->where('statement.closing.customerReceivable', fn ($value) => (float) $value === 1500.0)
                ->where('statement.closing.supplierPayable', fn ($value) => (float) $value === -300.0)
                ->where('statement.filteredTotals.debit', fn ($value) => (float) $value === 300.0)
                ->where('statement.filteredTotals.credit', fn ($value) => (float) $value === 0.0)
                ->where('statement.periodTotals.debit', fn ($value) => (float) $value === 300.0)
                ->where('statement.periodTotals.credit', fn ($value) => (float) $value === 500.0)
                ->where('statement.periodTotals.count', 2));

        $this->actingAs($admin)
            ->get(route('people.khata.statement', ['person' => $person, 'side' => 'credit', 'from' => '2026-11-01', 'to' => '2026-11-30']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('statement.transactions', 1)
                ->where('statement.transactions.0.entryType', 'receipt')
                ->where('statement.filteredTotals.credit', fn ($value) => (float) $value === 500.0)
                ->where('statement.opening.customerReceivable', fn ($value) => (float) $value === 2000.0)
                ->where('statement.closing.customerReceivable', fn ($value) => (float) $value === 1500.0));
    }

    public function test_khata_statement_dual_role_totals_match_ledger_amounts(): void
    {
        $admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $person = Person::query()->create(['name' => 'Feroz Statement', 'phone' => '']);

        $rows = [
            ['2026-12-11', 'payable', 531250, 'dana_purchase', 'dx2'],
            ['2026-12-11', 'payment', 150000, 'dana_purchase', 'dx2'],
            ['2026-12-11', 'payment', 100000, 'payment_doc', 'pv1'],
            ['2026-12-11', 'payable', 562500, 'dana_purchase', 'dx6'],
            ['2026-12-11', 'payment', 100000, 'dana_purchase', 'dx6'],
            ['2026-12-13', 'receivable', 150, 'sales_invoice', 'si1'],
            ['2026-12-13', 'receipt', 150, 'sales_invoice', 'si1'],
            ['2026-12-13', 'receivable', 750, 'sales_invoice', 'si2'],
            ['2026-12-13', 'receipt', 500, 'sales_invoice', 'si2'],
        ];

        foreach ($rows as $index => [$date, $type, $amount, $refType, $refId]) {
            KhataEntry::query()->create([
                'person_id' => $person->id,
                'entry_date' => $date,
                'entry_type' => $type,
                'amount' => $amount,
                'reference_type' => $refType,
                'reference_id' => $refId,
                'note' => 'row-'.$index,
            ]);
        }

        $this->actingAs($admin)
            ->get(route('people.khata.statement', $person))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('statement.transactions', 9)
                ->where('statement.filteredTotals.count', 9)
                ->where('statement.filteredTotals.debit', fn ($value) => (float) $value === 350900.0)
                ->where('statement.filteredTotals.credit', fn ($value) => (float) $value === 1094400.0)
                ->where('statement.closing.customerReceivable', fn ($value) => (float) $value === 250.0)
                ->where('statement.closing.supplierPayable', fn ($value) => (float) $value === 743750.0)
                ->where('accounts.customer.receivable', fn ($value) => (float) $value === 250.0)
                ->where('accounts.supplier.payable', fn ($value) => (float) $value === 743750.0));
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

    private function postedInvoice(Person $person, float $amount, string $number): SalesInvoice
    {
        return SalesInvoice::query()->create([
            'number' => $number,
            'invoice_date' => '2026-12-01',
            'person_id' => $person->id,
            'total_amount' => $amount,
            'received_amount' => 0,
            'outstanding_amount' => $amount,
            'payment_status' => 'unpaid',
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
    }

    private function postedReceipt(Person $person, float $amount, string $number): PlasticReceipt
    {
        return PlasticReceipt::query()->create([
            'number' => $number,
            'receipt_date' => '2026-12-01',
            'person_id' => $person->id,
            'total_kg' => 1,
            'total_amount' => $amount,
            'paid_amount' => 0,
            'outstanding_amount' => $amount,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
    }
}
