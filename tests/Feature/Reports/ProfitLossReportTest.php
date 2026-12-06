<?php

namespace Tests\Feature\Reports;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\BagProductionInput;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\DanaProductionInput;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\User;
use App\Services\Mis\Reports\ProfitLossService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfitLossReportTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Person $customer;

    private Person $worker;

    private Hall $hall;

    private Machine $bagMachine;

    private BagProduct $product;

    private DanaCategory $whiteDana;

    private MaterialCategory $rawCategory;

    private ExpenseCategory $expenseCategory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->customer = Person::query()->create(['name' => 'Bilal Buyer', 'phone' => '0301']);
        $this->customer->roles()->create(['role' => 'customer']);
        $this->worker = Person::query()->create(['name' => 'Rashid Worker', 'phone' => '0302']);
        $this->worker->roles()->create(['role' => 'worker']);
        $this->hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $this->bagMachine = Machine::query()->where('legacy_id', 'mach_bag_1')->firstOrFail();
        $this->product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();
        $this->whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->rawCategory = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
        $this->expenseCategory = ExpenseCategory::query()->where('legacy_id', 'exp_electricity')->firstOrFail();
    }

    public function test_empty_period_is_zero_and_lists_missing_cost_notes(): void
    {
        $this->actingAs($this->admin)
            ->get(route('reports.profit-loss', ['year' => 2026, 'month' => 12]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('reports/profit-loss')
                ->where('filters.year', 2026)
                ->where('filters.month', 12)
                ->where('filters.from', '2026-12-01')
                ->where('filters.to', '2026-12-31')
                ->where('report.summary.salesRevenue', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.rawMaterialConsumptionCost', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.danaProductionCost', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.bagProductionCost', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.payrollCost', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.otherExpenses', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.grossProfit', fn ($value) => (float) $value === 0.0)
                ->where('report.summary.netProfit', fn ($value) => (float) $value === 0.0)
                ->where('report.inventory.finishedValueKnown', false)
                ->has('report.missingCosts', 8)
                ->has('report.months', 12)
                ->has('report.calculation', 8)
                ->has('report.details.sales', 0));
    }

    public function test_default_filters_are_the_current_karachi_month(): void
    {
        $today = now(ProfitLossService::TIMEZONE);

        $this->actingAs($this->admin)
            ->get(route('reports.profit-loss'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.year', $today->year)
                ->where('filters.month', $today->month)
                ->where('filters.from', $today->copy()->startOfMonth()->toDateString())
                ->where('filters.to', $today->copy()->endOfMonth()->toDateString()));
    }

    public function test_posted_invoice_revenue_excludes_orders_payments_and_unposted_invoices(): void
    {
        $this->invoice('INV-POSTED', '2026-12-10', 20000, 20, 5000);
        $this->invoice('INV-DRAFT', '2026-12-10', 9999, 9, 0, DocumentStatus::Draft);
        $this->invoice('INV-CANCEL', '2026-12-10', 4000, 4, 0, DocumentStatus::Cancelled);
        SalesCustomerOrder::query()->create([
            'number' => 'SO-1',
            'order_date' => '2026-12-05',
            'person_id' => $this->customer->id,
            'total_amount' => 50000,
            'total_kg' => 50,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);

        $report = $this->december();

        $this->assertSame(20000.0, $report['summary']['salesRevenue']);
        $this->assertSame(20.0, $report['summary']['soldKg']);
        $this->assertCount(1, $report['details']['sales']);
        $this->assertSame(5000.0, $report['details']['sales'][0]['receivedAmount']);
    }

    public function test_raw_purchases_in_stock_are_not_expenses_only_consumed_kg_is_costed(): void
    {
        $consumed = $this->rawLot(100, 50);
        $leftover = $this->rawLot(80, 50);
        $this->danaBatch('2026-12-08', $consumed, 100);

        $report = $this->december();

        $this->assertEqualsWithDelta(5000.0, $report['summary']['rawMaterialConsumptionCost'], 0.01);
        $this->assertEqualsWithDelta(0.0, $report['summary']['danaProductionCost'], 0.01);
        $this->assertEqualsWithDelta(80.0, $report['inventory']['rawKg'], 0.001);
        $this->assertEqualsWithDelta(4000.0, $report['inventory']['rawValue'], 0.01);
        $this->assertEqualsWithDelta(80.0, (float) $leftover->fresh()->available_kg, 0.001);
    }

    public function test_purchased_dana_consumed_is_costed_and_manufactured_dana_is_not_double_counted(): void
    {
        $purchased = $this->danaLot('purchased', 40, 80);
        $manufactured = $this->danaLot('manufactured', 50, 0);
        $this->bagBatch('2026-12-12', [
            [$purchased, 20],
            [$manufactured, 40],
        ], 55);

        $report = $this->december();

        $this->assertEqualsWithDelta(1600.0, $report['summary']['danaProductionCost'], 0.01);
        $this->assertEqualsWithDelta(0.0, $report['summary']['bagProductionCost'], 0.01);
        $this->assertEqualsWithDelta(1600.0, $report['summary']['productionCost'], 0.01);
        $this->assertEqualsWithDelta(20.0, $report['inventory']['purchasedDanaKg'], 0.001);
        $this->assertEqualsWithDelta(1600.0, $report['inventory']['purchasedDanaValue'], 0.01);
        $this->assertEqualsWithDelta(10.0, $report['inventory']['manufacturedDanaKg'], 0.001);
        $this->assertCount(1, $report['details']['dana']);
        $this->assertEqualsWithDelta(1600.0, $report['details']['dana'][0]['amount'], 0.01);
    }

    public function test_payroll_and_operating_expenses_reduce_net_not_gross(): void
    {
        $this->invoice('INV-SALES', '2026-12-15', 20000, 20, 0);
        $consumed = $this->rawLot(100, 50);
        $this->danaBatch('2026-12-08', $consumed, 100);
        $this->payroll('2026-12-20', 3000);
        $this->expense('2026-12-18', 1000);
        Expense::query()->create([
            'number' => 'EXP-DRAFT',
            'expense_date' => '2026-12-18',
            'category_id' => $this->expenseCategory->id,
            'amount' => 800,
            'status' => DocumentStatus::Draft,
        ]);

        $report = $this->december();

        $this->assertEqualsWithDelta(20000.0, $report['summary']['salesRevenue'], 0.01);
        $this->assertEqualsWithDelta(5000.0, $report['summary']['productionCost'], 0.01);
        $this->assertEqualsWithDelta(15000.0, $report['summary']['grossProfit'], 0.01);
        $this->assertEqualsWithDelta(3000.0, $report['summary']['payrollCost'], 0.01);
        $this->assertEqualsWithDelta(1000.0, $report['summary']['otherExpenses'], 0.01);
        $this->assertEqualsWithDelta(11000.0, $report['summary']['netProfit'], 0.01);
        $this->assertSame('Gross profit', $report['calculation'][4]['label']);
        $this->assertSame('Net profit', $report['calculation'][7]['label']);
    }

    public function test_unsold_finished_goods_are_not_deducted_because_finished_cost_is_unknown(): void
    {
        $purchased = $this->danaLot('purchased', 40, 80);
        $this->bagBatch('2026-12-12', [[$purchased, 20]], 70);
        $this->invoice('INV-PARTIAL', '2026-12-20', 9000, 20, 0);

        $report = $this->december();

        $this->assertEqualsWithDelta(1600.0, $report['summary']['productionCost'], 0.01);
        $this->assertEqualsWithDelta(7400.0, $report['summary']['grossProfit'], 0.01);
        $this->assertEqualsWithDelta(70.0, $report['summary']['finishedProducedKg'], 0.001);
        $this->assertEqualsWithDelta(20.0, $report['summary']['soldKg'], 0.001);
        $this->assertFalse($report['inventory']['finishedValueKnown']);
        $this->assertEqualsWithDelta(70.0, $report['inventory']['finishedKg'], 0.001);
        $this->assertTrue(collect($report['missingCosts'])->contains(
            fn ($note) => str_contains($note, 'Unsold finished bags are not deducted'),
        ));
    }

    public function test_monthly_comparison_splits_posted_activity_by_month(): void
    {
        $this->invoice('INV-NOV', '2026-11-10', 8000, 8, 0);
        $this->invoice('INV-DEC', '2026-12-10', 20000, 20, 0);
        $this->expense('2026-11-15', 500);
        $this->expense('2026-12-15', 1000);
        $this->payroll('2026-11-28', 2000);
        $this->payroll('2026-12-28', 3000);

        $report = $this->december();
        $november = $report['months'][10];
        $december = $report['months'][11];

        $this->assertSame('Nov 2026', $november['label']);
        $this->assertEqualsWithDelta(8000.0, $november['sales'], 0.01);
        $this->assertEqualsWithDelta(2500.0, $november['expenses'], 0.01);
        $this->assertEqualsWithDelta(8000.0, $november['grossProfit'], 0.01);
        $this->assertEqualsWithDelta(5500.0, $november['netProfit'], 0.01);

        $this->assertSame('Dec 2026', $december['label']);
        $this->assertEqualsWithDelta(20000.0, $december['sales'], 0.01);
        $this->assertEqualsWithDelta(4000.0, $december['expenses'], 0.01);
        $this->assertEqualsWithDelta(16000.0, $december['netProfit'], 0.01);
        $this->assertEqualsWithDelta(20000.0, $report['summary']['salesRevenue'], 0.01);
    }

    public function test_clickable_sections_return_underlying_rows_and_export_payload(): void
    {
        $this->invoice('INV-POSTED', '2026-12-10', 20000, 20, 3000);
        $this->payroll('2026-12-20', 3000);
        $this->expense('2026-12-18', 1000);

        $this->actingAs($this->admin)
            ->get(route('reports.profit-loss', [
                'year' => 2026,
                'month' => 12,
                'from' => '2026-12-01',
                'to' => '2026-12-31',
                'section' => 'sales',
            ]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.section', 'sales')
                ->where('report.details.sales.0.number', 'INV-POSTED')
                ->where('report.details.sales.0.amount', fn ($value) => (float) $value === 20000.0)
                ->where('report.details.payroll.0.amount', fn ($value) => (float) $value === 3000.0)
                ->where('report.details.expenses.0.amount', fn ($value) => (float) $value === 1000.0)
                ->where('report.calculation.7.label', 'Net profit')
                ->where('report.calculation.7.amount', fn ($value) => (float) $value === 16000.0));
    }

    public function test_financial_reports_hub_includes_profit_and_loss_card(): void
    {
        $this->actingAs($this->admin)
            ->get(route('reports.financial-group'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('reports/financial'));
    }

    /** @return array<string, mixed> */
    private function december(): array
    {
        return app(ProfitLossService::class)->build([
            'from' => '2026-12-01',
            'to' => '2026-12-31',
            'year' => 2026,
            'month' => 12,
            'section' => 'calculation',
        ]);
    }

    private function invoice(
        string $number,
        string $date,
        float $amount,
        float $kg,
        float $received,
        DocumentStatus $status = DocumentStatus::Posted,
    ): SalesInvoice {
        return SalesInvoice::query()->create([
            'number' => $number,
            'invoice_date' => $date,
            'person_id' => $this->customer->id,
            'total_amount' => $amount,
            'total_kg' => $kg,
            'received_amount' => $received,
            'outstanding_amount' => $amount - $received,
            'status' => $status,
            'posted_at' => $status === DocumentStatus::Posted ? now() : null,
        ]);
    }

    private function rawLot(float $kg, float $rate): StockLot
    {
        return StockLot::query()->create([
            'stock_kind' => 'raw_plastic',
            'category_id' => $this->rawCategory->id,
            'color' => 'Green',
            'available_kg' => $kg,
            'avg_rate' => $rate,
        ]);
    }

    private function danaLot(string $source, float $kg, float $rate): StockLot
    {
        return StockLot::query()->create([
            'stock_kind' => 'dana',
            'category_id' => $this->whiteDana->id,
            'color' => 'White',
            'dana_source' => $source,
            'available_kg' => $kg,
            'avg_rate' => $rate,
        ]);
    }

    private function danaBatch(string $date, StockLot $lot, float $qty): DanaProductionBatch
    {
        $batch = DanaProductionBatch::query()->create([
            'number' => 'DN-'.$date.'-'.$lot->id,
            'batch_date' => $date,
            'hall_id' => $this->hall->id,
            'total_input_kg' => $qty,
            'total_good_output_kg' => $qty * 0.8,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        DanaProductionInput::query()->create([
            'batch_id' => $batch->id,
            'raw_lot_id' => $lot->id,
            'qty_kg' => $qty,
        ]);
        $lot->update(['available_kg' => (float) $lot->available_kg - $qty]);

        return $batch;
    }

    /** @param list<array{0: StockLot, 1: float}> $inputs */
    private function bagBatch(string $date, array $inputs, float $finishedKg): BagProductionBatch
    {
        $danaKg = array_sum(array_map(fn ($row) => $row[1], $inputs));
        $batch = BagProductionBatch::query()->create([
            'number' => 'BG-'.$date.'-'.$finishedKg,
            'batch_date' => $date,
            'product_id' => $this->product->id,
            'hall_id' => $this->hall->id,
            'machine_id' => $this->bagMachine->id,
            'finished_kg' => $finishedKg,
            'total_dana_kg' => $danaKg,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
        foreach ($inputs as $index => [$lot, $qty]) {
            BagProductionInput::query()->create([
                'batch_id' => $batch->id,
                'dana_lot_id' => $lot->id,
                'qty_kg' => $qty,
                'line_order' => $index,
            ]);
            $lot->update(['available_kg' => (float) $lot->available_kg - $qty]);
        }
        StockLot::query()->create([
            'stock_kind' => 'finished',
            'product_id' => $this->product->id,
            'available_kg' => $finishedKg,
            'produced_kg' => $finishedKg,
            'avg_rate' => 0,
        ]);

        return $batch;
    }

    private function payroll(string $date, float $amount): PayrollDocument
    {
        return PayrollDocument::query()->create([
            'number' => 'PR-'.$date.'-'.$amount,
            'person_id' => $this->worker->id,
            'period_type' => 'monthly',
            'period_start' => $date,
            'period_end' => $date,
            'gross_earning' => $amount,
            'net_payable' => $amount,
            'paid_amount' => 0,
            'outstanding_amount' => $amount,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
    }

    private function expense(string $date, float $amount): Expense
    {
        return Expense::query()->create([
            'number' => 'EX-'.$date.'-'.$amount,
            'expense_date' => $date,
            'category_id' => $this->expenseCategory->id,
            'amount' => $amount,
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
    }
}
