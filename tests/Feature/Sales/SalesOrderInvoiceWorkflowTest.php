<?php

namespace Tests\Feature\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Person;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use App\Support\Mis\OrderFulfilment;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SalesOrderInvoiceWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Person $customer;

    private BagProduct $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->customer = Person::query()->create(['name' => 'Bilal Customer', 'phone' => '0301']);
        $this->customer->roles()->create(['role' => 'customer']);
        $this->product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();
        $this->seedFinishedStock(1500);
    }

    public function test_partial_invoices_update_remaining_quantity_and_do_not_hide_the_order(): void
    {
        $order = $this->postOrder(1000, 200);

        $this->assertSame(OrderFulfilment::Pending, $order->fulfilment_status);
        $this->assertEqualsWithDelta(1500.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);

        $first = $this->postInvoiceFromOrder($order, 400, 200);
        $order->refresh();
        $this->assertSame(OrderFulfilment::Partial, $order->fulfilment_status);
        $this->assertEqualsWithDelta(400.0, (float) $order->lines()->value('invoiced_kg'), 0.001);
        $this->assertSame(DocumentStatus::Posted, $order->status);

        $this->actingAs($this->admin)
            ->get(route('sales.orders.show', $order))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('order.totalKg', fn ($value) => (float) $value === 1000.0)
                ->where('order.invoicedKg', fn ($value) => (float) $value === 400.0)
                ->where('order.remainingKg', fn ($value) => (float) $value === 600.0)
                ->where('order.canInvoice', true)
                ->where('order.fulfilmentStatus', OrderFulfilment::Partial)
                ->has('order.invoices', 1));

        $second = $this->postInvoiceFromOrder($order, 300, 200);
        $this->actingAs($this->admin)
            ->get(route('sales.orders.show', $order))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('order.invoicedKg', fn ($value) => (float) $value === 700.0)
                ->where('order.remainingKg', fn ($value) => (float) $value === 300.0)
                ->where('order.canInvoice', true)
                ->has('order.invoices', 2));

        $third = $this->postInvoiceFromOrder($order, 300, 200);
        $order->refresh();
        $this->assertSame(OrderFulfilment::Invoiced, $order->fulfilment_status);
        $this->assertNotSame(OrderFulfilment::Completed, $order->fulfilment_status);

        $this->actingAs($this->admin)
            ->get(route('sales.orders.show', $order))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('order.remainingKg', fn ($value) => (float) $value === 0.0)
                ->where('order.canInvoice', false)
                ->where('order.fulfilmentStatus', OrderFulfilment::Invoiced)
                ->has('order.invoices', 3));

        $this->actingAs($this->admin)
            ->get(route('sales.invoices.create', ['order' => $order->id]))
            ->assertRedirect(route('sales.orders.show', $order));

        $this->actingAs($this->admin)
            ->post(route('sales.invoices.store'), $this->invoiceFromOrderPayload($order, 1, 200, true))
            ->assertSessionHasErrors();

        $this->assertSame(3, SalesInvoice::query()->where('order_id', $order->id)->count());
        $this->actingAs($this->admin)->get(route('sales.invoices.show', $first))->assertOk();
        $this->actingAs($this->admin)->get(route('sales.invoices.show', $second))->assertOk();
        $this->actingAs($this->admin)->get(route('sales.invoices.show', $third))->assertOk();

        $this->actingAs($this->admin)
            ->get(route('sales.orders.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('orders.data.0.remaining_kg', fn ($value) => (float) $value === 0.0)
                ->where('orders.data.0.fulfilment_status', OrderFulfilment::Invoiced));

        $this->assertEqualsWithDelta(1000.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('sold_kg'), 0.001);
        $this->assertEqualsWithDelta(500.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertEqualsWithDelta(
            -1000.0,
            (float) StockMovement::query()->where('reference_type', 'sale')->sum('qty_kg'),
            0.001,
        );

        $this->assertSame(3, KhataEntry::query()->where('reference_type', 'sales_invoice')->where('entry_type', 'receivable')->count());
        $this->assertTrue(KhataEntry::query()->where('entry_type', 'receivable')->where('amount', 80000)->exists());
        $this->assertSame(2, KhataEntry::query()->where('entry_type', 'receivable')->where('amount', 60000)->count());
    }

    public function test_draft_invoice_does_not_consume_remaining_or_stock(): void
    {
        $order = $this->postOrder(1000, 200);

        $this->actingAs($this->admin)
            ->post(route('sales.invoices.store'), $this->invoiceFromOrderPayload($order, 400, 200, false))
            ->assertRedirect();

        $order->refresh();
        $this->assertSame(OrderFulfilment::Pending, $order->fulfilment_status);
        $this->assertEqualsWithDelta(0.0, (float) $order->lines()->value('invoiced_kg'), 0.001);
        $this->assertEqualsWithDelta(1500.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
    }

    public function test_second_invoice_cannot_exceed_remaining_quantity(): void
    {
        $order = $this->postOrder(1000, 200);
        $this->postInvoiceFromOrder($order, 400, 200);

        $this->actingAs($this->admin)
            ->post(route('sales.invoices.store'), $this->invoiceFromOrderPayload($order, 601, 200, true))
            ->assertSessionHasErrors();

        $this->assertSame(1, SalesInvoice::query()->where('status', DocumentStatus::Posted)->count());
        $this->assertEqualsWithDelta(400.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('sold_kg'), 0.001);
    }

    public function test_posting_two_overlapping_invoices_cannot_double_bill_remaining(): void
    {
        $order = $this->postOrder(1000, 200);
        $lineId = (int) $order->lines()->value('id');

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'order_id' => $order->id,
            'discount' => 0,
            'received_amount' => 0,
            'post' => false,
            'lines' => [[
                'product_id' => $this->product->id,
                'order_line_id' => $lineId,
                'qty_kg' => 600,
                'rate_per_kg' => 200,
            ]],
        ])->assertRedirect();
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'order_id' => $order->id,
            'discount' => 0,
            'received_amount' => 0,
            'post' => false,
            'lines' => [[
                'product_id' => $this->product->id,
                'order_line_id' => $lineId,
                'qty_kg' => 600,
                'rate_per_kg' => 200,
            ]],
        ])->assertRedirect();

        $drafts = SalesInvoice::query()->where('status', DocumentStatus::Draft)->orderBy('id')->get();
        $this->assertCount(2, $drafts);

        $this->actingAs($this->admin)->post(route('sales.invoices.post', $drafts[0]))->assertRedirect();
        $this->actingAs($this->admin)->post(route('sales.invoices.post', $drafts[1]))->assertSessionHasErrors();

        $this->assertSame(1, SalesInvoice::query()->where('status', DocumentStatus::Posted)->count());
        $this->assertEqualsWithDelta(600.0, (float) $order->fresh()->lines()->value('invoiced_kg'), 0.001);
        $this->assertEqualsWithDelta(600.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('sold_kg'), 0.001);
    }

    public function test_partial_payment_does_not_change_order_fulfilment(): void
    {
        $order = $this->postOrder(1000, 200);
        $invoice = $this->postInvoiceFromOrder($order, 400, 200);

        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => 30000,
            'method' => 'cash',
            'allocations' => [[
                'target_type' => 'sales_invoice',
                'target_id' => (string) $invoice->id,
                'amount' => 30000,
            ]],
            'post' => true,
        ])->assertRedirect();

        $invoice->refresh();
        $this->assertSame('partial', $invoice->payment_status);
        $this->assertEqualsWithDelta(30000.0, (float) $invoice->received_amount, 0.01);
        $this->assertEqualsWithDelta(50000.0, (float) $invoice->outstanding_amount, 0.01);

        $order->refresh();
        $this->assertSame(OrderFulfilment::Partial, $order->fulfilment_status);
        $this->assertSame('unpaid', $order->payment_status);

        $this->assertTrue(KhataEntry::query()->where('reference_type', 'sales_invoice')->where('entry_type', 'receivable')->where('amount', 80000)->exists());
        $this->assertSame(1, KhataEntry::query()->where('reference_type', 'payment_doc')->count());
    }

    public function test_direct_sale_without_order_still_posts_stock_and_khata(): void
    {
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'post' => true,
            'lines' => [[
                'product_id' => $this->product->id,
                'qty_kg' => 50,
                'rate_per_kg' => 100,
            ]],
        ])->assertRedirect();

        $invoice = SalesInvoice::query()->firstOrFail();
        $this->assertNull($invoice->order_id);
        $this->assertEqualsWithDelta(50.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('sold_kg'), 0.001);
        $this->assertTrue(KhataEntry::query()->where('reference_type', 'sales_invoice')->where('entry_type', 'receivable')->exists());
    }

    public function test_cancelling_an_invoice_restores_remaining_quantity(): void
    {
        $order = $this->postOrder(1000, 200);
        $invoice = $this->postInvoiceFromOrder($order, 400, 200);

        $this->actingAs($this->admin)->post(route('sales.invoices.cancel', $invoice))->assertRedirect();

        $order->refresh();
        $this->assertSame(OrderFulfilment::Pending, $order->fulfilment_status);
        $this->assertEqualsWithDelta(0.0, (float) $order->lines()->value('invoiced_kg'), 0.001);
        $this->assertEqualsWithDelta(0.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('sold_kg'), 0.001);
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
    }

    public function test_create_invoice_form_prefills_remaining_quantity(): void
    {
        $order = $this->postOrder(1000, 200);
        $this->postInvoiceFromOrder($order, 400, 200);

        $this->actingAs($this->admin)
            ->get(route('sales.invoices.create', ['order' => $order->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('sales/invoices/new')
                ->where('fromOrder.number', $order->number)
                ->where('fromOrder.lines.0.orderedKg', fn ($value) => (float) $value === 1000.0)
                ->where('fromOrder.lines.0.invoicedKg', fn ($value) => (float) $value === 400.0)
                ->where('fromOrder.lines.0.remainingKg', fn ($value) => (float) $value === 600.0)
                ->where('fromOrder.lines.0.qtyKg', fn ($value) => (float) $value === 600.0)
                ->where('fromOrder.lines.0.ratePerKg', fn ($value) => (float) $value === 200.0));
    }

    private function postOrder(float $qtyKg, float $rate): SalesCustomerOrder
    {
        $this->actingAs($this->admin)->post(route('sales.orders.store'), [
            'order_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'lines' => [[
                'product_id' => $this->product->id,
                'qty_kg' => $qtyKg,
                'rate_per_kg' => $rate,
            ]],
            'post' => true,
        ])->assertRedirect();

        return SalesCustomerOrder::query()->firstOrFail();
    }

    private function postInvoiceFromOrder(SalesCustomerOrder $order, float $qtyKg, float $rate): SalesInvoice
    {
        $before = SalesInvoice::query()->count();
        $this->actingAs($this->admin)
            ->post(route('sales.invoices.store'), $this->invoiceFromOrderPayload($order, $qtyKg, $rate, true))
            ->assertRedirect();

        $this->assertSame($before + 1, SalesInvoice::query()->count());

        return SalesInvoice::query()->orderByDesc('id')->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function invoiceFromOrderPayload(SalesCustomerOrder $order, float $qtyKg, float $rate, bool $post): array
    {
        $order->loadMissing('lines');

        return [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'order_id' => $order->id,
            'discount' => 0,
            'received_amount' => 0,
            'post' => $post,
            'lines' => [[
                'product_id' => $this->product->id,
                'order_line_id' => $order->lines->first()?->id,
                'qty_kg' => $qtyKg,
                'rate_per_kg' => $rate,
            ]],
        ];
    }

    private function seedFinishedStock(float $qtyKg): void
    {
        StockLot::query()->create([
            'stock_kind' => 'finished',
            'product_id' => $this->product->id,
            'available_kg' => $qtyKg,
            'produced_kg' => $qtyKg,
            'sold_kg' => 0,
            'adjusted_kg' => 0,
            'avg_rate' => 0,
        ]);
    }
}
