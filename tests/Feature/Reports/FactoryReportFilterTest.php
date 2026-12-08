<?php

namespace Tests\Feature\Reports;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Machine;
use App\Models\Mis\Person;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\User;
use App\Services\Mis\DashboardService;
use App\Services\Mis\Reports\FactoryReportService;
use App\Services\Mis\UnaccountedProductionService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FactoryReportFilterTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
    }

    public function test_sales_report_date_filter_is_applied_server_side(): void
    {
        $customer = Person::query()->create(['name' => 'Sale Customer', 'phone' => '0310']);

        SalesInvoice::query()->create([
            'number' => 'INV-IN',
            'invoice_date' => '2026-12-02',
            'person_id' => $customer->id,
            'total_kg' => 10,
            'total_amount' => 1000,
            'received_amount' => 400,
            'outstanding_amount' => 600,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        SalesInvoice::query()->create([
            'number' => 'INV-OUT',
            'invoice_date' => '2026-11-01',
            'person_id' => $customer->id,
            'total_kg' => 5,
            'total_amount' => 500,
            'received_amount' => 0,
            'outstanding_amount' => 500,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        SalesInvoice::query()->create([
            'number' => 'INV-DRAFT',
            'invoice_date' => '2026-12-02',
            'person_id' => $customer->id,
            'total_kg' => 9,
            'total_amount' => 900,
            'received_amount' => 0,
            'outstanding_amount' => 900,
            'status' => DocumentStatus::Draft,
        ]);

        $this->actingAs($this->admin)
            ->get(route('reports.sales', ['from' => '2026-12-01', 'to' => '2026-12-31']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('reports/sales')
                ->has('report.invoices', 1)
                ->where('report.invoices.0.number', 'INV-IN')
                ->where('report.invoices.0.totalAmount', fn ($value) => (float) $value === 1000.0)
                ->where('report.invoices.0.outstandingAmount', fn ($value) => (float) $value === 600.0)
                ->where('filters.from', '2026-12-01')
                ->where('filters.to', '2026-12-31'));
    }

    public function test_sales_report_person_filter_is_applied_server_side(): void
    {
        $one = Person::query()->create(['name' => 'Customer One', 'phone' => '0311']);
        $two = Person::query()->create(['name' => 'Customer Two', 'phone' => '0312']);

        SalesInvoice::query()->create([
            'number' => 'INV-ONE',
            'invoice_date' => '2026-12-03',
            'person_id' => $one->id,
            'total_amount' => 200,
            'outstanding_amount' => 200,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        SalesInvoice::query()->create([
            'number' => 'INV-TWO',
            'invoice_date' => '2026-12-03',
            'person_id' => $two->id,
            'total_amount' => 300,
            'outstanding_amount' => 300,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->get(route('reports.sales', ['person_id' => $two->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('report.invoices', 1)
                ->where('report.invoices.0.number', 'INV-TWO'));
    }

    public function test_expense_report_date_and_category_filters_exclude_drafts(): void
    {
        $fuel = ExpenseCategory::query()->create(['name' => 'Fuel', 'is_active' => true]);
        $power = ExpenseCategory::query()->create(['name' => 'Power', 'is_active' => true]);

        Expense::query()->create([
            'number' => 'EXP-FUEL',
            'expense_date' => '2026-12-04',
            'category_id' => $fuel->id,
            'amount' => 150,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        Expense::query()->create([
            'number' => 'EXP-POWER',
            'expense_date' => '2026-12-04',
            'category_id' => $power->id,
            'amount' => 80,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        Expense::query()->create([
            'number' => 'EXP-OLD',
            'expense_date' => '2026-10-01',
            'category_id' => $fuel->id,
            'amount' => 40,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        Expense::query()->create([
            'number' => 'EXP-DRAFT',
            'expense_date' => '2026-12-04',
            'category_id' => $fuel->id,
            'amount' => 999,
            'status' => DocumentStatus::Draft,
        ]);

        $this->actingAs($this->admin)
            ->get(route('reports.expenses', [
                'from' => '2026-12-01',
                'to' => '2026-12-31',
                'category_id' => $fuel->id,
            ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('report.expenses', 1)
                ->where('report.expenses.0.number', 'EXP-FUEL')
                ->where('report.expenses.0.amount', fn ($value) => (float) $value === 150.0));
    }

    public function test_stock_report_matches_dashboard_ledger_and_splits_dana_source(): void
    {
        $product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();

        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'purchased',
            'color' => 'Green',
            'available_kg' => 40,
            'avg_rate' => 50,
        ]);
        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'manufactured',
            'color' => 'White',
            'available_kg' => 25,
            'avg_rate' => 0,
        ]);
        StockLot::query()->create([
            'stock_kind' => 'finished',
            'product_id' => $product->id,
            'available_kg' => 12,
            'produced_kg' => 12,
            'sold_kg' => 0,
            'avg_rate' => 0,
        ]);

        $dashboard = app(DashboardService::class)->build();
        $report = app(FactoryReportService::class)->stock();
        $purchased = (float) collect($report['dana']['typeRows'])->sum('purchasedKg');
        $manufactured = (float) collect($report['dana']['typeRows'])->sum('manufacturedKg');
        $available = (float) collect($report['dana']['typeRows'])->sum('availableKg');
        $finishedKg = (float) collect($report['finished']['rows'])->sum('availableKg');

        $this->assertEqualsWithDelta($dashboard['stock']['purchasedDanaKg'], $purchased, 0.001);
        $this->assertEqualsWithDelta($dashboard['stock']['manufacturedDanaKg'], $manufactured, 0.001);
        $this->assertEqualsWithDelta($dashboard['stock']['danaKg'], $available, 0.001);
        $this->assertEqualsWithDelta($dashboard['stock']['finishedKg'], $finishedKg, 0.001);
        $this->assertEqualsWithDelta(40.0, $purchased, 0.001);
        $this->assertEqualsWithDelta(25.0, $manufactured, 0.001);

        $this->actingAs($this->admin)
            ->get(route('reports.stock'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('reports/stock-report')
                ->has('report.dana.typeRows', 2)
                ->has('report.finished.rows', 1));
    }

    public function test_dana_stock_color_filter_is_applied_server_side(): void
    {
        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'purchased',
            'color' => 'Green',
            'available_kg' => 18,
            'avg_rate' => 40,
        ]);
        StockLot::query()->create([
            'stock_kind' => 'dana',
            'dana_source' => 'manufactured',
            'color' => 'White',
            'available_kg' => 22,
            'avg_rate' => 0,
        ]);

        $this->actingAs($this->admin)
            ->get(route('reports.dana-stock', ['color' => 'Green']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('report.typeRows', 1)
                ->where('report.typeRows.0.color', 'Green')
                ->where('report.typeRows.0.purchasedKg', fn ($value) => (float) $value === 18.0)
                ->where('report.typeRows.0.manufacturedKg', fn ($value) => (float) $value === 0.0));
    }

    public function test_bag_production_report_calculates_difference_and_waste(): void
    {
        $short = $this->createPostedBagBatch('BG-SHORT', 100, 90);
        $surplus = $this->createPostedBagBatch('BG-SURPLUS', 70, 85);
        $rows = collect(app(UnaccountedProductionService::class)->bagReport()['batches']);
        $shortRow = $rows->firstWhere('id', $short);
        $surplusRow = $rows->firstWhere('id', $surplus);

        $this->assertEqualsWithDelta(100.0, (float) $shortRow['totalDanaKg'], 0.001);
        $this->assertEqualsWithDelta(90.0, (float) $shortRow['finishedKg'], 0.001);
        $this->assertEqualsWithDelta(-10.0, (float) $shortRow['differenceKg'], 0.001);
        $this->assertEqualsWithDelta(10.0, (float) $shortRow['wasteKg'], 0.001);
        $this->assertEqualsWithDelta(70.0, (float) $surplusRow['totalDanaKg'], 0.001);
        $this->assertEqualsWithDelta(85.0, (float) $surplusRow['finishedKg'], 0.001);
        $this->assertEqualsWithDelta(15.0, (float) $surplusRow['differenceKg'], 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $surplusRow['wasteKg'], 0.001);

        $this->actingAs($this->admin)
            ->get(route('reports.bag-production'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('reports/bag-production')->has('report.batches', 2));
    }

    public function test_bag_production_date_and_product_filters_are_applied_server_side(): void
    {
        $suraj = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();
        $other = BagProduct::query()->create(['name' => 'Other Bag', 'is_active' => true]);

        $this->createPostedBagBatch('BG-TODAY', 50, 50, '2026-12-08', $suraj->id);
        $this->createPostedBagBatch('BG-OLD', 40, 40, '2026-11-01', $suraj->id);
        $this->createPostedBagBatch('BG-OTHER', 30, 30, '2026-12-08', $other->id);

        $this->actingAs($this->admin)
            ->get(route('reports.bag-production', [
                'from' => '2026-12-01',
                'to' => '2026-12-31',
                'product_id' => $suraj->id,
            ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('report.batches', 1)
                ->where('report.batches.0.number', 'BG-TODAY')
                ->where('filters.from', '2026-12-01')
                ->where('filters.product_id', (string) $suraj->id));
    }

    public function test_khata_report_keeps_receivables_and_payables_separate(): void
    {
        $customer = Person::query()->create(['name' => 'Khata Customer', 'phone' => '0320']);
        $supplier = Person::query()->create(['name' => 'Khata Supplier', 'phone' => '0321']);
        $customer->roles()->create(['role' => 'customer']);
        $supplier->roles()->create(['role' => 'raw_supplier']);

        KhataEntry::query()->create([
            'person_id' => $customer->id,
            'entry_date' => '2026-12-02',
            'entry_type' => 'receivable',
            'amount' => 5000,
            'reference_type' => 'test',
            'reference_id' => 'c1',
        ]);
        KhataEntry::query()->create([
            'person_id' => $supplier->id,
            'entry_date' => '2026-12-02',
            'entry_type' => 'payable',
            'amount' => 2000,
            'reference_type' => 'test',
            'reference_id' => 's1',
        ]);

        $people = collect(app(FactoryReportService::class)->khata()['people']);
        $customerRow = $people->firstWhere('id', $customer->id);
        $supplierRow = $people->firstWhere('id', $supplier->id);

        $this->assertEqualsWithDelta(5000.0, (float) $customerRow['receivable'], 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $customerRow['payable'], 0.001);
        $this->assertEqualsWithDelta(2000.0, (float) $supplierRow['payable'], 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $supplierRow['receivable'], 0.001);

        $this->actingAs($this->admin)
            ->get(route('reports.khata'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('reports/khata')->has('report.people', 2));
    }

    public function test_filtered_report_payload_is_the_csv_and_print_source(): void
    {
        $customer = Person::query()->create(['name' => 'Export Customer', 'phone' => '0330']);
        SalesInvoice::query()->create([
            'number' => 'INV-KEEP',
            'invoice_date' => '2026-12-05',
            'person_id' => $customer->id,
            'total_amount' => 700,
            'outstanding_amount' => 700,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        SalesInvoice::query()->create([
            'number' => 'INV-DROP',
            'invoice_date' => '2026-08-01',
            'person_id' => $customer->id,
            'total_amount' => 70,
            'outstanding_amount' => 70,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $this->actingAs($this->admin)
            ->get(route('reports.sales', ['from' => '2026-12-01', 'to' => '2026-12-31']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('report.invoices', 1)
                ->where('report.invoices.0.number', 'INV-KEEP')
                ->where('filters.from', '2026-12-01')
                ->where('filters.to', '2026-12-31')
                ->missing('report.invoices.1'));
    }

    private function createPostedBagBatch(
        string $number,
        float $danaKg,
        float $finishedKg,
        string $date = '2026-12-08',
        ?int $productId = null,
    ): int {
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $machine = Machine::query()->where('legacy_id', 'mach_bag_1')->firstOrFail();
        $productId ??= BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail()->id;
        $waste = max(0, $danaKg - $finishedKg);

        $batch = \App\Models\Mis\BagProductionBatch::query()->create([
            'number' => $number,
            'batch_date' => $date,
            'product_id' => $productId,
            'hall_id' => $hall->id,
            'machine_id' => $machine->id,
            'total_dana_kg' => $danaKg,
            'finished_kg' => $finishedKg,
            'waste_kg' => $waste,
            'unaccounted_kg' => $finishedKg - $danaKg - $waste,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        return $batch->id;
    }
}
