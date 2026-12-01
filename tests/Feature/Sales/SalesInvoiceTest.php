<?php

namespace Tests\Feature\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class SalesInvoiceTest extends TestCase
{
    use RefreshDatabase;
    use UsesMaterialColors;

    private User $admin;

    private Person $supplier;

    private Person $customer;

    private MaterialCategory $category;

    private Hall $hall;

    private Machine $washingMachine;

    private Machine $bagMachine;

    private DanaCategory $whiteDana;

    private DanaCategory $scrapDana;

    private BagProduct $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->customer = Person::query()->create(['name' => 'Bilal Customer', 'phone' => '0301']);
        $this->customer->roles()->create(['role' => 'customer']);
        $this->category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
        $this->hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $this->washingMachine = Machine::query()->where('legacy_id', 'mach_1')->firstOrFail();
        $this->bagMachine = Machine::query()->where('legacy_id', 'mach_bag_1')->firstOrFail();
        $this->whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->scrapDana = DanaCategory::query()->where('legacy_id', 'dana_scrap')->firstOrFail();
        $this->product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();
    }

    public function test_empty_sales_lists_render(): void
    {
        $this->actingAs($this->admin)
            ->get(route('sales.invoices.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('sales/invoices')
                ->has('invoices.data', 0)
                ->where('summaries.postedCount', 0));

        $this->actingAs($this->admin)
            ->get(route('sales.orders.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('sales/orders')->has('orders.data', 0));

        $this->actingAs($this->admin)
            ->get(route('sales.payments.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('sales/payments')->has('payments.data', 0));
    }

    public function test_posted_order_does_not_move_stock(): void
    {
        $this->postFinishedStock();

        $this->actingAs($this->admin)->post(route('sales.orders.store'), [
            'order_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'lines' => [[
                'product_id' => $this->product->id,
                'qty_kg' => 20,
                'rate_per_kg' => 100,
            ]],
            'post' => true,
        ])->assertRedirect();

        $order = SalesCustomerOrder::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $order->status);
        $this->assertEqualsWithDelta(70.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'sale')->count());
    }

    public function test_draft_invoice_does_not_move_stock_or_khata(): void
    {
        $this->postFinishedStock();

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload([
            'post' => false,
        ]))->assertRedirect();

        $invoice = SalesInvoice::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Draft, $invoice->status);
        $this->assertEqualsWithDelta(70.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'sale')->count());
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
    }

    public function test_posting_invoice_consumes_finished_stock_and_writes_khata(): void
    {
        $this->postFinishedStock();

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload([
            'post' => true,
            'received_amount' => 1000,
        ]))->assertRedirect();

        $invoice = SalesInvoice::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $invoice->status);
        $this->assertSame('partial', $invoice->payment_status);
        $this->assertEqualsWithDelta(4000.0, (float) $invoice->outstanding_amount, 0.01);

        $lot = StockLot::query()->where('stock_kind', 'finished')->firstOrFail();
        $this->assertEqualsWithDelta(20.0, (float) $lot->available_kg, 0.001);
        $this->assertEqualsWithDelta(50.0, (float) $lot->sold_kg, 0.001);

        $this->assertSame(1, StockMovement::query()->where('reference_type', 'sale')->where('movement_type', 'sale_out')->count());
        $this->assertSame(2, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
        $this->assertTrue(KhataEntry::query()->where('entry_type', 'receivable')->where('amount', 5000)->exists());
        $this->assertTrue(KhataEntry::query()->where('entry_type', 'receipt')->where('amount', 1000)->exists());
    }

    public function test_insufficient_finished_stock_is_rejected(): void
    {
        $this->postFinishedStock();

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload([
            'lines' => [[
                'product_id' => $this->product->id,
                'qty_kg' => 90,
                'rate_per_kg' => 100,
            ]],
        ]))->assertSessionHasErrors();
    }

    public function test_posted_invoice_cannot_be_posted_twice(): void
    {
        $this->postFinishedStock();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload(['post' => true]));
        $invoice = SalesInvoice::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('sales.invoices.post', $invoice))
            ->assertSessionHasErrors('invoice');

        $this->assertSame(1, StockMovement::query()->where('reference_type', 'sale')->where('reference_id', (string) $invoice->id)->count());
    }

    public function test_cancel_posted_invoice_reverses_stock_and_khata(): void
    {
        $this->postFinishedStock();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload(['post' => true]));
        $invoice = SalesInvoice::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('sales.invoices.cancel', $invoice))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $invoice->fresh()->status);
        $this->assertEqualsWithDelta(70.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertEqualsWithDelta(0.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('sold_kg'), 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'sale')->count());
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
    }

    public function test_payment_allocation_updates_invoice_outstanding(): void
    {
        $this->postFinishedStock();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload(['post' => true]));
        $invoice = SalesInvoice::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => 5000,
            'method' => 'cash',
            'allocations' => [[
                'target_type' => 'sales_invoice',
                'target_id' => (string) $invoice->id,
                'amount' => 5000,
            ]],
            'post' => true,
        ])->assertRedirect();

        $invoice->refresh();
        $this->assertEqualsWithDelta(5000.0, (float) $invoice->received_amount, 0.01);
        $this->assertEqualsWithDelta(0.0, (float) $invoice->outstanding_amount, 0.01);
        $this->assertSame('paid', $invoice->payment_status);

        $payment = PaymentDocument::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $payment->status);
        $this->assertSame(1, KhataEntry::query()->where('reference_type', 'payment_doc')->count());
    }

    public function test_cancel_payment_restores_invoice_outstanding(): void
    {
        $this->postFinishedStock();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload(['post' => true]));
        $invoice = SalesInvoice::query()->firstOrFail();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => 2000,
            'method' => 'cash',
            'allocations' => [[
                'target_type' => 'sales_invoice',
                'target_id' => (string) $invoice->id,
                'amount' => 2000,
            ]],
            'post' => true,
        ]);
        $payment = PaymentDocument::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('sales.payments.cancel', $payment))->assertRedirect();

        $invoice->refresh();
        $this->assertEqualsWithDelta(0.0, (float) $invoice->received_amount, 0.01);
        $this->assertEqualsWithDelta(5000.0, (float) $invoice->outstanding_amount, 0.01);
        $this->assertSame('unpaid', $invoice->payment_status);
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'payment_doc')->count());
    }

    public function test_invoice_cancel_blocked_when_payment_exists(): void
    {
        $this->postFinishedStock();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload(['post' => true]));
        $invoice = SalesInvoice::query()->firstOrFail();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => 500,
            'method' => 'cash',
            'allocations' => [[
                'target_type' => 'sales_invoice',
                'target_id' => (string) $invoice->id,
                'amount' => 500,
            ]],
            'post' => true,
        ]);

        $this->actingAs($this->admin)->post(route('sales.invoices.cancel', $invoice))
            ->assertSessionHasErrors('invoice');
        $this->assertSame(DocumentStatus::Posted, $invoice->fresh()->status);
    }

    public function test_dashboard_includes_posted_sales_only(): void
    {
        $this->postFinishedStock();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload(['post' => true]));
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), $this->invoicePayload([
            'post' => false,
            'lines' => [[
                'product_id' => $this->product->id,
                'qty_kg' => 5,
                'rate_per_kg' => 100,
            ]],
        ]));

        $this->actingAs($this->admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('dashboard.finance.totalSales', fn ($value) => (float) $value === 5000.0)
                ->where('dashboard.finance.customerReceivable', fn ($value) => (float) $value === 5000.0)
                ->where('dashboard.stock.finishedKg', fn ($value) => (float) $value === 20.0));
    }

    /** @return array<string, mixed> */
    private function invoicePayload(array $overrides = []): array
    {
        return array_merge([
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'lines' => [[
                'product_id' => $this->product->id,
                'qty_kg' => 50,
                'rate_per_kg' => 100,
            ]],
            'post' => false,
        ], $overrides);
    }

    private function postFinishedStock(): void
    {
        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'SALE-1',
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $this->category->id,
                'color_id' => $this->materialColorId('Green'),
                'qty_kg' => 100,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ]);
        $rawLot = StockLot::query()->where('stock_kind', 'raw_plastic')->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'hall_id' => $this->hall->id,
            'machine_id' => $this->washingMachine->id,
            'operator' => 'Rashid',
            'shift' => 'Day',
            'inputs' => [['raw_lot_id' => $rawLot->id, 'qty_kg' => 100]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 80,
            ]],
            'wastes' => [[
                'category_id' => $this->scrapDana->id,
                'qty_kg' => 15,
                'note' => 'Scrap',
            ]],
            'post' => true,
        ]);
        $danaLot = StockLot::query()->where('stock_kind', 'dana')->firstOrFail();

        $this->actingAs($this->admin)->post(route('bags.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'product_id' => $this->product->id,
            'hall_id' => $this->hall->id,
            'machine_id' => $this->bagMachine->id,
            'operator' => 'Imran',
            'inputs' => [['dana_lot_id' => $danaLot->id, 'qty_kg' => 80]],
            'finished_kg' => 70,
            'waste_kg' => 5,
            'post' => true,
        ]);
    }
}
