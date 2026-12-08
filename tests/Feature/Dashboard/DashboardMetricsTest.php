<?php

namespace Tests\Feature\Dashboard;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\BagProduct;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\User;
use App\Services\Mis\DashboardService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class DashboardMetricsTest extends TestCase
{
    use RefreshDatabase;
    use UsesMaterialColors;

    private User $admin;

    private Person $supplier;

    private MaterialCategory $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create(['name' => 'Factory Admin']);
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
    }

    public function test_empty_database_returns_zero_totals_and_empty_activity(): void
    {
        $response = $this->actingAs($this->admin)->get(route('dashboard'));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Dashboard')
            ->where('dashboard.stock.rawPlasticKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.wasteKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.purchasedDanaKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.manufacturedDanaKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.danaKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.finishedKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stockLinks.rawPlastic', '/raw-material/stock')
            ->where('dashboard.stockLinks.dana', '/dana/inventory')
            ->where('dashboard.stockLinks.finished', '/bags/finished')
            ->where('dashboard.finance.totalSales', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.totalPurchases', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.expenses', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.supplierPayable', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.customerReceivable', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.supplierCount', 0)
            ->where('dashboard.finance.customerCount', 0)
            ->where('dashboard.today.wastePurchasedKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.today.danaProducedKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.today.bagsProducedKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.today.salesAmount', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.today.expensesAmount', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.financeLinks.khata', '/people/khata')
            ->where('dashboard.financeLinks.dailyClosing', '/people/daily-closing')
            ->where('dashboard.production.danaKgThisMonth', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.production.bagKgThisMonth', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.production.danaBatchesThisMonth', 0)
            ->where('dashboard.danaToday', null)
            ->where('dashboard.bagsToday', null)
            ->has('dashboard.hallsThisMonth', 0)
            ->has('dashboard.activity', 0)
            ->missing('metrics')
            ->missing('dataSource'));
    }

    public function test_empty_payload_does_not_include_sample_design_figures(): void
    {
        $payload = app(DashboardService::class)->build();
        $encoded = json_encode($payload, JSON_THROW_ON_ERROR);

        $this->assertStringNotContainsString('8450', $encoded);
        $this->assertStringNotContainsString('5620', $encoded);
        $this->assertStringNotContainsString('450000', $encoded);
        $this->assertStringNotContainsString('280000', $encoded);
        $this->assertStringNotContainsString('Gul', $encoded);
        $this->assertNull($payload['danaToday']);
        $this->assertSame([], $payload['activity']);
        $this->assertSame([], $payload['hallsThisMonth']);
    }

    public function test_posted_receipt_feeds_stock_purchases_and_activity(): void
    {
        $receipt = $this->createPostedReceipt();

        $response = $this->actingAs($this->admin)->get(route('dashboard'));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->where('dashboard.stock.rawPlasticKg', fn ($value) => (float) $value === 150.0)
            ->where('dashboard.stock.wasteKg', fn ($value) => (float) $value === 150.0)
            ->where('dashboard.stock.finishedKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.totalPurchases', fn ($value) => (float) $value === 7000.0)
            ->where('dashboard.finance.supplierPayable', fn ($value) => (float) $value === 6500.0)
            ->where('dashboard.finance.supplierCount', 1)
            ->where('dashboard.finance.totalSales', fn ($value) => (float) $value === 0.0)
            ->has('dashboard.activity', 1)
            ->where('dashboard.activity.0.id', 'receipt-'.$receipt->id));
    }

    public function test_draft_receipt_is_excluded_from_dashboard_totals(): void
    {
        $this->actingAs($this->admin)->post(route('receipts.store'), $this->receiptPayload(['post' => false]));

        $this->assertSame(DocumentStatus::Draft, PlasticReceipt::query()->firstOrFail()->status);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(0.0, $payload['stock']['rawPlasticKg']);
        $this->assertSame(0.0, $payload['stock']['wasteKg']);
        $this->assertSame(0.0, $payload['finance']['totalPurchases']);
        $this->assertSame(0.0, $payload['finance']['supplierPayable']);
        $this->assertSame([], $payload['activity']);
        $this->assertSame(0, StockLot::query()->count());
    }

    public function test_cancelled_receipt_is_excluded_from_dashboard_totals(): void
    {
        $receipt = $this->createPostedReceipt();
        $this->actingAs($this->admin)->post(route('receipts.cancel', $receipt))->assertRedirect();

        $payload = app(DashboardService::class)->build();

        $this->assertSame(DocumentStatus::Cancelled, $receipt->fresh()->status);
        $this->assertSame(0.0, $payload['stock']['rawPlasticKg']);
        $this->assertSame(0.0, $payload['stock']['wasteKg']);
        $this->assertSame(0.0, $payload['finance']['totalPurchases']);
        $this->assertSame(0.0, $payload['finance']['supplierPayable']);
        $this->assertSame([], $payload['activity']);
    }

    public function test_posted_sales_and_expenses_are_separated_from_outstanding(): void
    {
        $customer = Person::query()->create(['name' => 'Buyer', 'phone' => '0311']);
        $today = now(DashboardService::TIMEZONE)->toDateString();

        SalesInvoice::query()->create([
            'number' => 'INV-DRAFT',
            'invoice_date' => $today,
            'person_id' => $customer->id,
            'total_amount' => 9999,
            'received_amount' => 0,
            'outstanding_amount' => 9999,
            'status' => DocumentStatus::Draft,
        ]);

        SalesInvoice::query()->create([
            'number' => 'INV-POSTED',
            'invoice_date' => $today,
            'person_id' => $customer->id,
            'total_amount' => 12000,
            'received_amount' => 2000,
            'outstanding_amount' => 10000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        SalesInvoice::query()->create([
            'number' => 'INV-CANCELLED',
            'invoice_date' => $today,
            'person_id' => $customer->id,
            'total_amount' => 5000,
            'received_amount' => 0,
            'outstanding_amount' => 5000,
            'status' => DocumentStatus::Cancelled,
        ]);

        $category = ExpenseCategory::query()->create(['name' => 'Electricity', 'is_active' => true]);
        Expense::query()->create([
            'number' => 'EXP-1',
            'expense_date' => $today,
            'category_id' => $category->id,
            'amount' => 2500.5,
            'description' => 'Hall A power',
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        Expense::query()->create([
            'number' => 'EXP-DRAFT',
            'expense_date' => $today,
            'category_id' => $category->id,
            'amount' => 800,
            'status' => DocumentStatus::Draft,
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(12000.0, $payload['finance']['totalSales']);
        $this->assertSame(10000.0, $payload['finance']['customerReceivable']);
        $this->assertSame(1, $payload['finance']['customerCount']);
        $this->assertSame(2500.5, $payload['finance']['expenses']);
        $this->assertSame(12000.0, $payload['today']['salesAmount']);
        $this->assertSame(2500.5, $payload['today']['expensesAmount']);
        $this->assertNotEquals(
            $payload['finance']['customerReceivable'],
            $payload['finance']['supplierPayable'],
        );
        $this->assertCount(2, $payload['activity']);
    }

    public function test_current_stock_is_distinct_from_period_production(): void
    {
        $today = now(DashboardService::TIMEZONE)->toDateString();
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $machine = Machine::query()->where('legacy_id', 'mach_1')->firstOrFail();
        $product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();

        DanaProductionBatch::query()->create([
            'number' => 'DN-1',
            'batch_date' => $today,
            'hall_id' => $hall->id,
            'machine_id' => $machine->id,
            'total_input_kg' => 100,
            'total_good_output_kg' => 82,
            'total_waste_kg' => 15,
            'unaccounted_kg' => 3,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        DanaProductionBatch::query()->create([
            'number' => 'DN-DRAFT',
            'batch_date' => $today,
            'hall_id' => $hall->id,
            'machine_id' => $machine->id,
            'total_input_kg' => 50,
            'total_good_output_kg' => 40,
            'status' => DocumentStatus::Draft,
        ]);

        BagProductionBatch::query()->create([
            'number' => 'BG-1',
            'batch_date' => $today,
            'product_id' => $product->id,
            'hall_id' => $hall->id,
            'machine_id' => $machine->id,
            'finished_kg' => 95,
            'waste_kg' => 5,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'manufactured',
            'available_kg' => 10,
            'avg_rate' => 0,
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(10.0, $payload['stock']['danaKg']);
        $this->assertSame(10.0, $payload['stock']['manufacturedDanaKg']);
        $this->assertSame(0.0, $payload['stock']['purchasedDanaKg']);
        $this->assertSame(82.0, $payload['production']['danaKgThisMonth']);
        $this->assertSame(95.0, $payload['production']['bagKgThisMonth']);
        $this->assertSame(1, $payload['production']['danaBatchesThisMonth']);
        $this->assertSame(1, $payload['production']['bagBatchesThisMonth']);
        $this->assertNotNull($payload['danaToday']);
        $this->assertSame(82.0, $payload['danaToday']['goodOutputKg']);
        $this->assertSame(3.0, $payload['danaToday']['unaccountedKg']);
        $this->assertNotNull($payload['bagsToday']);
        $this->assertSame(95.0, $payload['bagsToday']['finishedKg']);
        $this->assertCount(1, $payload['hallsThisMonth']);
        $this->assertSame('Hall A', $payload['hallsThisMonth'][0]['hall']);
        $this->assertSame(95.0, $payload['hallsThisMonth'][0]['bagKg']);
    }

    public function test_dana_purchase_outstanding_is_included_in_payables(): void
    {
        DanaPurchase::query()->create([
            'number' => 'DP-1',
            'purchase_date' => now(DashboardService::TIMEZONE)->toDateString(),
            'person_id' => $this->supplier->id,
            'total_kg' => 20,
            'total_amount' => 4000,
            'paid_amount' => 1000,
            'outstanding_amount' => 3000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(4000.0, $payload['finance']['totalPurchases']);
        $this->assertSame(3000.0, $payload['finance']['supplierPayable']);
        $this->assertSame(1, $payload['finance']['supplierCount']);
    }

    public function test_purchased_and_manufactured_dana_are_shown_separately(): void
    {
        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'purchased',
            'available_kg' => 25,
            'avg_rate' => 40,
        ]);
        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'manufactured',
            'available_kg' => 15,
            'avg_rate' => 0,
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(25.0, $payload['stock']['purchasedDanaKg']);
        $this->assertSame(15.0, $payload['stock']['manufacturedDanaKg']);
        $this->assertSame(40.0, $payload['stock']['danaKg']);
        $this->assertEqualsWithDelta(
            $payload['stock']['purchasedDanaKg'] + $payload['stock']['manufacturedDanaKg'],
            $payload['stock']['danaKg'],
            0.001,
        );
        $this->assertSame(0.0, $payload['stock']['finishedKg']);
    }

    public function test_dana_production_decreases_dashboard_raw_waste_stock(): void
    {
        $receipt = $this->createPostedReceipt();
        $lot = StockLot::query()->where('stock_kind', 'raw_plastic')->orderBy('id')->firstOrFail();
        $before = app(DashboardService::class)->build();
        $this->assertSame(150.0, $before['stock']['rawPlasticKg']);
        $this->assertSame(150.0, $before['stock']['wasteKg']);

        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $machine = Machine::query()->where('legacy_id', 'mach_1')->firstOrFail();
        $whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $scrapDana = DanaCategory::query()->where('legacy_id', 'dana_scrap')->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.production.store'), [
            'batch_date' => now(DashboardService::TIMEZONE)->toDateString(),
            'hall_id' => $hall->id,
            'machine_id' => $machine->id,
            'operator' => 'Rashid',
            'shift' => 'Day',
            'inputs' => [['raw_lot_id' => $lot->id, 'qty_kg' => 100]],
            'outputs' => [['category_id' => $whiteDana->id, 'color' => 'White', 'qty_kg' => 80]],
            'wastes' => [['category_id' => $scrapDana->id, 'qty_kg' => 15]],
            'post' => true,
        ])->assertRedirect();

        $after = app(DashboardService::class)->build();
        $this->assertSame(50.0, $after['stock']['rawPlasticKg']);
        $this->assertSame(50.0, $after['stock']['wasteKg']);
        $this->assertSame(80.0, $after['stock']['manufacturedDanaKg']);
        $this->assertSame(0.0, $after['stock']['purchasedDanaKg']);
        $this->assertSame(80.0, $after['stock']['danaKg']);
        $this->assertSame(0.0, $after['stock']['finishedKg']);
        $this->assertSame(DocumentStatus::Posted, $receipt->fresh()->status);
    }

    public function test_dashboard_stock_links_open_real_routes(): void
    {
        $this->actingAs($this->admin)->get('/raw-material/stock')->assertOk();
        $this->actingAs($this->admin)->get('/dana/inventory')->assertOk();
        $this->actingAs($this->admin)->get('/bags/finished')->assertOk();
        $this->actingAs($this->admin)->get('/sales/payments')->assertOk();
        $this->actingAs($this->admin)->get('/people/khata')->assertOk();
        $this->actingAs($this->admin)->get('/people/daily-closing')->assertOk();
        $this->actingAs($this->admin)->get('/dana/stock')->assertNotFound();
    }

    public function test_today_activity_excludes_drafts_cancelled_and_other_dates(): void
    {
        $today = now(DashboardService::TIMEZONE)->toDateString();
        $yesterday = now(DashboardService::TIMEZONE)->subDay()->toDateString();
        $category = ExpenseCategory::query()->create(['name' => 'Fuel', 'is_active' => true]);

        Expense::query()->create([
            'number' => 'EXP-TODAY',
            'expense_date' => $today,
            'category_id' => $category->id,
            'amount' => 400,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        Expense::query()->create([
            'number' => 'EXP-YDAY',
            'expense_date' => $yesterday,
            'category_id' => $category->id,
            'amount' => 900,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        Expense::query()->create([
            'number' => 'EXP-DRAFT',
            'expense_date' => $today,
            'category_id' => $category->id,
            'amount' => 50,
            'status' => DocumentStatus::Draft,
        ]);
        Expense::query()->create([
            'number' => 'EXP-CANCEL',
            'expense_date' => $today,
            'category_id' => $category->id,
            'amount' => 75,
            'status' => DocumentStatus::Cancelled,
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(400.0, $payload['today']['expensesAmount']);
        $this->assertSame(1300.0, $payload['finance']['expenses']);
    }

    public function test_recent_activity_includes_clickable_payment_link(): void
    {
        $today = now(DashboardService::TIMEZONE)->toDateString();
        $payment = \App\Models\Mis\PaymentDocument::query()->create([
            'number' => 'PAY-DASH-1',
            'payment_date' => $today,
            'person_id' => $this->supplier->id,
            'direction' => 'out',
            'amount' => 250,
            'method' => 'cash',
            'unallocated_amount' => 250,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $payload = app(DashboardService::class)->build();
        $row = collect($payload['activity'])->firstWhere('id', 'payment-'.$payment->id);

        $this->assertNotNull($row);
        $this->assertSame('/sales/payments/'.$payment->id, $row['href']);
        $this->assertSame('Payment · PAY-DASH-1', $row['title']);

        $this->actingAs($this->admin)
            ->get($row['href'])
            ->assertOk();
    }

    public function test_receivables_and_payables_are_never_netted_on_dashboard(): void
    {
        $customer = Person::query()->create(['name' => 'Buyer Two', 'phone' => '0312']);
        $today = now(DashboardService::TIMEZONE)->toDateString();

        SalesInvoice::query()->create([
            'number' => 'INV-REC',
            'invoice_date' => $today,
            'person_id' => $customer->id,
            'total_amount' => 8000,
            'received_amount' => 0,
            'outstanding_amount' => 8000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        DanaPurchase::query()->create([
            'number' => 'DP-PAY',
            'purchase_date' => $today,
            'person_id' => $this->supplier->id,
            'total_kg' => 10,
            'total_amount' => 3000,
            'paid_amount' => 0,
            'outstanding_amount' => 3000,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(8000.0, $payload['finance']['customerReceivable']);
        $this->assertSame(3000.0, $payload['finance']['supplierPayable']);
        $this->assertNotSame(
            $payload['finance']['customerReceivable'] - $payload['finance']['supplierPayable'],
            $payload['finance']['customerReceivable'],
        );
        $this->assertArrayNotHasKey('netBalance', $payload['finance']);
    }

    /** @return array<string, mixed> */
    private function receiptPayload(array $overrides = []): array
    {
        return array_merge([
            'receipt_date' => now(DashboardService::TIMEZONE)->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'ABC-123',
            'notes' => 'Test receipt',
            'paid_amount' => 500,
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'color_id' => $this->materialColorId('Green'),
                    'qty_kg' => 100,
                    'rate_per_kg' => 50,
                ],
                [
                    'category_id' => MaterialCategory::query()->where('name', 'White')->firstOrFail()->id,
                    'color_id' => $this->materialColorId('Natural'),
                    'qty_kg' => 50,
                    'rate_per_kg' => 40,
                ],
            ],
            'post' => true,
        ], $overrides);
    }

    private function createPostedReceipt(): PlasticReceipt
    {
        $this->actingAs($this->admin)->post(route('receipts.store'), $this->receiptPayload());

        return PlasticReceipt::query()->firstOrFail();
    }
}
