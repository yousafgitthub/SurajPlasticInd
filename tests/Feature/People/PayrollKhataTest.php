<?php

namespace Tests\Feature\People;

use App\Enums\DocumentStatus;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayrollKhataTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Person $worker;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $this->worker = Person::query()->create(['name' => 'Rashid', 'phone' => '0300']);
        $this->worker->roles()->create(['role' => 'worker']);
    }

    public function test_posted_payroll_creates_khata_and_not_a_payment_document(): void
    {
        $this->actingAs($this->admin)->post(route('people.payroll.store'), [
            'payroll_date' => '2026-12-06',
            'person_id' => $this->worker->id,
            'amount' => 5000,
            'paid_amount' => 2000,
            'payment_method' => 'cash',
            'post' => true,
        ])->assertRedirect();

        $payroll = PayrollDocument::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $payroll->status);
        $this->assertEqualsWithDelta(5000, (float) $payroll->net_payable, 0.01);
        $this->assertEqualsWithDelta(2000, (float) $payroll->paid_amount, 0.01);
        $this->assertEqualsWithDelta(3000, (float) $payroll->outstanding_amount, 0.01);

        $khata = KhataEntry::query()->where('reference_type', 'payroll')->where('reference_id', (string) $payroll->id)->get();
        $this->assertCount(2, $khata);
        $this->assertNotNull($khata->firstWhere('entry_type', 'payable'));
        $this->assertNotNull($khata->firstWhere('entry_type', 'payment'));
        $this->assertSame(0, PaymentDocument::query()->count());
    }

    public function test_cancelling_posted_payroll_removes_khata_rows(): void
    {
        $this->actingAs($this->admin)->post(route('people.payroll.store'), [
            'payroll_date' => '2026-12-06',
            'person_id' => $this->worker->id,
            'amount' => 1000,
            'paid_amount' => 1000,
            'post' => true,
        ])->assertRedirect();

        $payroll = PayrollDocument::query()->firstOrFail();
        $this->actingAs($this->admin)->post(route('people.payroll.cancel', $payroll))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $payroll->fresh()->status);
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'payroll')->count());
    }

    public function test_khata_page_shows_payroll_transaction_amount_paid_remaining(): void
    {
        $this->actingAs($this->admin)->post(route('people.payroll.store'), [
            'payroll_date' => '2026-12-06',
            'person_id' => $this->worker->id,
            'amount' => 5000,
            'paid_amount' => 2000,
            'post' => true,
        ])->assertRedirect();

        $this->actingAs($this->admin)
            ->get('/people/khata?person='.$this->worker->id)
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('people/khata')
                ->where('ledger.total', fn ($value) => (float) $value === 5000.0)
                ->where('ledger.paid', fn ($value) => (float) $value === 2000.0)
                ->where('ledger.remaining', fn ($value) => (float) $value === 3000.0)
                ->has('ledger.payments', 1)
                ->where('ledger.payments.0.description', 'Payroll Payment')
                ->where('ledger.payments.0.amount', fn ($value) => (float) $value === 2000.0)
                ->where('ledger.transactions.0.typeLabel', 'Payroll Payment')
                ->where('ledger.transactions.1.typeLabel', 'Payroll'));
    }

    public function test_theka_route_redirects_to_payroll(): void
    {
        $this->actingAs($this->admin)
            ->get('/people/operators/theka')
            ->assertRedirect(route('people.payroll.index'));
    }
}
