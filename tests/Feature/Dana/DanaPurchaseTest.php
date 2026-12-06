<?php

namespace Tests\Feature\Dana;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DanaPurchaseTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Person $supplier;

    private DanaCategory $whiteDana;

    private DanaCategory $scrapDana;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->supplier = Person::query()->create(['name' => 'Dana Supplier', 'phone' => '0321']);
        $this->supplier->roles()->create(['role' => 'dana_supplier']);
        $this->whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->scrapDana = DanaCategory::query()->where('legacy_id', 'dana_scrap')->firstOrFail();
    }

    public function test_empty_purchase_list_and_inventory_are_zero(): void
    {
        $this->actingAs($this->admin)
            ->get(route('dana.purchases.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/purchases')
                ->has('purchases.data', 0)
                ->where('summaries.postedCount', 0));

        $this->actingAs($this->admin)
            ->get(route('dana.inventory.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/inventory')
                ->has('lots.data', 0)
                ->where('totals.manufacturedKg', fn ($value) => (float) $value === 0.0)
                ->where('totals.purchasedKg', fn ($value) => (float) $value === 0.0));
    }

    public function test_draft_purchase_does_not_move_stock_or_khata(): void
    {
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload())->assertRedirect();

        $purchase = DanaPurchase::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Draft, $purchase->status);
        $this->assertEqualsWithDelta(40.0, (float) $purchase->total_kg, 0.001);
        $this->assertEqualsWithDelta(2000.0, (float) $purchase->total_amount, 0.01);
        $this->assertEqualsWithDelta(1500.0, (float) $purchase->outstanding_amount, 0.01);
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'dana')->count());
        $this->assertSame(0, KhataEntry::query()->count());
    }

    public function test_posting_creates_purchased_dana_and_khata(): void
    {
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload(['post' => true]))->assertRedirect();

        $purchase = DanaPurchase::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $purchase->status);

        $lot = StockLot::query()->where('stock_kind', 'dana')->firstOrFail();
        $this->assertSame('purchased', $lot->dana_source);
        $this->assertEqualsWithDelta(40.0, (float) $lot->available_kg, 0.001);
        $this->assertSame(1, StockMovement::query()->where('reference_type', 'dana_purchase')->count());
        $this->assertNotNull(KhataEntry::query()->where('entry_type', 'payable')->first());
        $this->assertNotNull(KhataEntry::query()->where('entry_type', 'payment')->first());
    }

    public function test_paid_amount_accepts_decimal_text_and_computes_remaining_balance(): void
    {
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload([
            'paid_amount' => '1500.50',
            'lines' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_bags' => 2,
                'qty_kg' => 40,
                'rate_per_kg' => 50,
            ]],
        ]))->assertRedirect();

        $purchase = DanaPurchase::query()->with('lines')->firstOrFail();
        $this->assertEqualsWithDelta(40.0, (float) $purchase->total_kg, 0.001);
        $this->assertEqualsWithDelta(2000.0, (float) $purchase->total_amount, 0.01);
        $this->assertEqualsWithDelta(1500.50, (float) $purchase->paid_amount, 0.01);
        $this->assertEqualsWithDelta(499.50, (float) $purchase->outstanding_amount, 0.01);
        $this->assertSame(2, (int) $purchase->lines->first()->qty_bags);
    }

    public function test_scrap_cannot_be_purchased_and_paid_cannot_exceed_total(): void
    {
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload([
            'lines' => [[
                'category_id' => $this->scrapDana->id,
                'color' => 'Scrap',
                'qty_kg' => 10,
                'rate_per_kg' => 20,
            ]],
        ]))->assertSessionHasErrors();

        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload([
            'paid_amount' => 99999,
        ]))->assertSessionHasErrors();
    }

    public function test_cancel_posted_purchase_reverses_stock_and_khata(): void
    {
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload(['post' => true]));
        $purchase = DanaPurchase::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.purchases.cancel', $purchase))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $purchase->fresh()->status);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'dana_purchase')->count());
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'dana_purchase')->count());
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'dana')->where('available_kg', '>', 0.001)->count());
    }

    public function test_dashboard_counts_posted_purchases_only(): void
    {
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload(['post' => true]));
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), $this->payload(['post' => false, 'paid_amount' => 0]));

        $this->actingAs($this->admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('dashboard.finance.totalPurchases', fn ($value) => (float) $value === 2000.0)
                ->where('dashboard.finance.supplierPayable', fn ($value) => (float) $value === 1500.0)
                ->where('dashboard.stock.danaKg', fn ($value) => (float) $value === 40.0));
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'purchase_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'notes' => 'External dana',
            'paid_amount' => 500,
            'lines' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_bags' => 2,
                'qty_kg' => 40,
                'rate_per_kg' => 50,
            ]],
            'post' => false,
        ], $overrides);
    }
}
