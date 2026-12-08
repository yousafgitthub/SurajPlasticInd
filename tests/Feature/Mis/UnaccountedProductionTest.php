<?php

namespace Tests\Feature\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\User;
use App\Services\Mis\DashboardService;
use App\Services\Mis\UnaccountedProductionService;
use App\Support\Mis\UnaccountedKg;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class UnaccountedProductionTest extends TestCase
{
    use RefreshDatabase;
    use UsesMaterialColors;

    private User $admin;

    private Person $supplier;

    private MaterialCategory $rawCategory;

    private Hall $hall;

    private Machine $danaMachine;

    private Machine $bagMachine;

    private DanaCategory $whiteDana;

    private DanaCategory $colorDana;

    private DanaCategory $selfWasteDana;

    private DanaCategory $scrapDana;

    private BagProduct $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->rawCategory = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
        $this->hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $this->danaMachine = Machine::query()->where('legacy_id', 'mach_1')->firstOrFail();
        $this->bagMachine = Machine::query()->where('legacy_id', 'mach_bag_1')->firstOrFail();
        $this->whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->colorDana = DanaCategory::query()->where('legacy_id', 'dana_washing_colorful')->firstOrFail();
        $this->selfWasteDana = DanaCategory::query()->where('legacy_id', 'dana_self_waste')->firstOrFail();
        $this->scrapDana = DanaCategory::query()->where('legacy_id', 'dana_scrap')->firstOrFail();
        $this->product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();
    }

    public function test_reference_sheet_1000_kg_yields_20_unaccounted(): void
    {
        $lot = $this->postedRawLot(1000);

        $this->actingAs($this->admin)->post(route('dana.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'hall_id' => $this->hall->id,
            'machine_id' => $this->danaMachine->id,
            'inputs' => [['raw_lot_id' => $lot->id, 'qty_kg' => 1000]],
            'outputs' => [
                ['category_id' => $this->whiteDana->id, 'color' => 'White', 'qty_kg' => 300],
                ['category_id' => $this->colorDana->id, 'color' => 'Colorful', 'qty_kg' => 400],
                ['category_id' => $this->selfWasteDana->id, 'color' => 'Self-Waste', 'qty_kg' => 100],
            ],
            'wastes' => [['category_id' => $this->scrapDana->id, 'qty_kg' => 180]],
            'post' => true,
        ])->assertRedirect();

        $batch = DanaProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(20.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta(800.0, (float) $batch->total_good_output_kg, 0.001);
        $this->assertSame('20.000', UnaccountedKg::of(1000, 800, 180));

        $today = now(DashboardService::TIMEZONE)->toDateString();
        $dana = app(UnaccountedProductionService::class)->danaForDate($today);
        $this->assertNotNull($dana);
        $this->assertEqualsWithDelta(20.0, $dana['unaccountedKg'], 0.001);
        $this->assertEqualsWithDelta(1000.0, $dana['inputKg'], 0.001);
        $this->assertEqualsWithDelta(800.0, $dana['goodOutputKg'], 0.001);
        $this->assertEqualsWithDelta(180.0, $dana['wasteKg'], 0.001);
    }

    public function test_draft_batches_are_excluded_from_unaccounted_totals(): void
    {
        $lot = $this->postedRawLot(200);

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot, [
            'post' => false,
        ]))->assertRedirect();

        $today = now(DashboardService::TIMEZONE)->toDateString();
        $this->assertNull(app(UnaccountedProductionService::class)->danaForDate($today));
        $this->assertSame([], app(UnaccountedProductionService::class)->danaReport()['batches']);
    }

    public function test_two_posted_batches_add_and_are_not_double_counted(): void
    {
        $lot = $this->postedRawLot(300);

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot, [
            'inputs' => [['raw_lot_id' => $lot->id, 'qty_kg' => 100]],
            'post' => true,
        ]))->assertRedirect();

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot->fresh(), [
            'inputs' => [['raw_lot_id' => $lot->id, 'qty_kg' => 100]],
            'post' => true,
        ]))->assertRedirect();

        $today = now(DashboardService::TIMEZONE)->toDateString();
        $dana = app(UnaccountedProductionService::class)->danaForDate($today);
        $this->assertSame(2, $dana['batchCount']);
        $this->assertEqualsWithDelta(10.0, $dana['unaccountedKg'], 0.001);
        $this->assertCount(2, app(UnaccountedProductionService::class)->danaReport()['batches']);
    }

    public function test_receipts_purchases_sales_expenses_and_payments_do_not_change_unaccounted(): void
    {
        $lot = $this->postedRawLot(150);
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot, [
            'post' => true,
        ]))->assertRedirect();

        $today = now(DashboardService::TIMEZONE)->toDateString();
        $before = app(UnaccountedProductionService::class)->danaForDate($today)['unaccountedKg'];
        $this->assertEqualsWithDelta(5.0, $before, 0.001);

        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => $today,
            'person_id' => $this->supplier->id,
            'paid_amount' => 1000,
            'lines' => [[
                'category_id' => $this->rawCategory->id,
                'color_id' => $this->materialColorId('Green'),
                'qty_kg' => 40,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ])->assertRedirect();

        DanaPurchase::query()->create([
            'number' => 'DP-UNACC',
            'purchase_date' => $today,
            'person_id' => $this->supplier->id,
            'total_kg' => 20,
            'total_amount' => 4000,
            'paid_amount' => 0,
            'outstanding_amount' => 4000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        SalesInvoice::query()->create([
            'number' => 'INV-UNACC',
            'invoice_date' => $today,
            'person_id' => $this->supplier->id,
            'subtotal' => 5000,
            'discount' => 0,
            'total_amount' => 5000,
            'total_kg' => 10,
            'received_amount' => 0,
            'outstanding_amount' => 5000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $expenseCategory = ExpenseCategory::query()->first() ?? ExpenseCategory::query()->create([
            'name' => 'Fuel',
            'is_active' => true,
        ]);
        Expense::query()->create([
            'number' => 'EXP-UNACC',
            'expense_date' => $today,
            'category_id' => $expenseCategory->id,
            'amount' => 2500,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        PaymentDocument::query()->create([
            'number' => 'PAY-UNACC',
            'payment_date' => $today,
            'person_id' => $this->supplier->id,
            'direction' => 'out',
            'amount' => 500,
            'method' => 'cash',
            'unallocated_amount' => 500,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $after = app(UnaccountedProductionService::class)->danaForDate($today)['unaccountedKg'];
        $this->assertEqualsWithDelta($before, $after, 0.001);
        $this->assertEqualsWithDelta(5.0, $after, 0.001);
    }

    public function test_stale_header_is_recomputed_from_line_items(): void
    {
        $lot = $this->postedRawLot(150);
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot, [
            'post' => true,
        ]))->assertRedirect();

        $batch = DanaProductionBatch::query()->firstOrFail();
        $batch->update(['unaccounted_kg' => 999]);

        $totals = app(UnaccountedProductionService::class)->danaTotals($batch->fresh(['inputs', 'outputs', 'wastes']));
        $this->assertEqualsWithDelta(5.0, $totals['unaccountedKg'], 0.001);
    }

    public function test_unaccounted_formula_allows_negative_values(): void
    {
        $this->assertSame('-50.000', UnaccountedKg::of(50, 100, 0));
        $this->assertSame('-25.000', UnaccountedKg::of(50, 70, 5));
        $this->assertSame('10.000', UnaccountedKg::of(100, 80, 10));
    }

    public function test_bag_unaccounted_is_dana_minus_finished_minus_waste(): void
    {
        $danaLot = $this->postedDanaLot(100);

        $this->actingAs($this->admin)->post(route('bags.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'product_id' => $this->product->id,
            'hall_id' => $this->hall->id,
            'machine_id' => $this->bagMachine->id,
            'operator' => 'Imran',
            'inputs' => [['dana_lot_id' => $danaLot->id, 'qty_kg' => 100]],
            'finished_kg' => 90,
            'waste_kg' => 5,
            'post' => true,
        ])->assertRedirect();

        $today = now(DashboardService::TIMEZONE)->toDateString();
        $bags = app(UnaccountedProductionService::class)->bagsForDate($today);
        $this->assertNotNull($bags);
        $this->assertEqualsWithDelta(0.0, $bags['unaccountedKg'], 0.001);
        $this->assertEqualsWithDelta(100.0, $bags['danaKg'], 0.001);
        $this->assertEqualsWithDelta(90.0, $bags['finishedKg'], 0.001);
        $this->assertEqualsWithDelta(10.0, $bags['wasteKg'], 0.001);

        $this->actingAs($this->admin)
            ->get(route('reports.bag-production'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('reports/bag-production')
                ->has('report.batches', 1)
                ->where('report.batches.0.unaccountedKg', fn ($value) => (float) $value === 0.0)
                ->where('report.batches.0.wasteKg', fn ($value) => (float) $value === 10.0)
                ->where('report.batches.0.differenceKg', fn ($value) => (float) $value === -10.0)
                ->where('report.batches.0.totalDanaKg', fn ($value) => (float) $value === 100.0));
    }

    public function test_mysql_reports_expose_traceable_posted_batches(): void
    {
        $lot = $this->postedRawLot(150);
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot, [
            'post' => true,
        ]))->assertRedirect();

        $this->actingAs($this->admin)
            ->get(route('reports.dana-production'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('reports/dana-production')
                ->has('report.batches', 1)
                ->where('report.batches.0.unaccountedKg', fn ($value) => (float) $value === 5.0)
                ->where('report.batches.0.totalInputKg', fn ($value) => (float) $value === 100.0)
                ->has('report.formula'));
    }

    public function test_dashboard_payload_includes_today_unaccounted(): void
    {
        $lot = $this->postedRawLot(150);
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->danaPayload($lot, [
            'post' => true,
        ]))->assertRedirect();

        $payload = app(DashboardService::class)->build();
        $this->assertEqualsWithDelta(5.0, $payload['danaToday']['unaccountedKg'], 0.001);
        $this->assertNull($payload['bagsToday']);
    }

    /** @return array<string, mixed> */
    private function danaPayload(StockLot $lot, array $overrides = []): array
    {
        return array_merge([
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'hall_id' => $this->hall->id,
            'machine_id' => $this->danaMachine->id,
            'inputs' => [['raw_lot_id' => $lot->id, 'qty_kg' => 100]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 80,
            ]],
            'wastes' => [[
                'category_id' => $this->scrapDana->id,
                'qty_kg' => 15,
            ]],
            'post' => false,
        ], $overrides);
    }

    private function postedRawLot(float $qtyKg = 150): StockLot
    {
        $existingIds = StockLot::query()->where('stock_kind', 'raw_plastic')->pluck('id');

        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'UNACC-'.$qtyKg,
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $this->rawCategory->id,
                'color_id' => $this->materialColorId('Green'),
                'qty_kg' => $qtyKg,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ]);

        PlasticReceipt::query()->orderByDesc('id')->firstOrFail();

        return StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->whereNotIn('id', $existingIds)
            ->firstOrFail();
    }

    private function postedDanaLot(float $goodKg = 100): StockLot
    {
        $rawQty = $goodKg + 50;
        $rawLot = $this->postedRawLot($rawQty);

        $this->actingAs($this->admin)->post(route('dana.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'hall_id' => $this->hall->id,
            'machine_id' => $this->danaMachine->id,
            'inputs' => [['raw_lot_id' => $rawLot->id, 'qty_kg' => $goodKg + 20]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => $goodKg,
            ]],
            'wastes' => [[
                'category_id' => $this->scrapDana->id,
                'qty_kg' => 15,
            ]],
            'post' => true,
        ])->assertRedirect();

        return StockLot::query()->where('stock_kind', 'dana')->orderByDesc('id')->firstOrFail();
    }
}
