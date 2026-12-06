<?php

namespace Tests\Feature\Dashboard;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProductionBatch;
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
            ->where('dashboard.stock.danaKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.finishedKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.stock.wasteKg', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.totalSales', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.totalPurchases', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.expenses', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.supplierPayable', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.customerReceivable', fn ($value) => (float) $value === 0.0)
            ->where('dashboard.finance.supplierCount', 0)
            ->where('dashboard.finance.customerCount', 0)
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
            'available_kg' => 10,
            'avg_rate' => 0,
        ]);

        $payload = app(DashboardService::class)->build();

        $this->assertSame(10.0, $payload['stock']['danaKg']);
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
