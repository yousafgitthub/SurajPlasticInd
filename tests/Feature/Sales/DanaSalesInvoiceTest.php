<?php

namespace Tests\Feature\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\Person;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use App\Support\Mis\DanaLotService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class DanaSalesInvoiceTest extends TestCase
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

    public function test_bags_only_invoice_still_posts(): void
    {
        $this->seedFinishedStock(40);

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'lines' => [[
                'line_type' => 'bag',
                'product_id' => $this->product->id,
                'qty_kg' => 10,
                'rate_per_kg' => 100,
            ]],
            'post' => true,
        ])->assertRedirect();

        $this->assertEqualsWithDelta(30.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertSame(1, StockMovement::query()->where('reference_type', 'sale')->count());
    }

    public function test_dana_only_invoice_deducts_purchased_and_manufactured_fifo(): void
    {
        $purchased = $this->createDanaLot('purchased', 20, 90);
        $manufactured = $this->createDanaLot('manufactured', 30, 0);
        $this->assertTrue($purchased->id < $manufactured->id);

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'lines' => [[
                'line_type' => 'dana',
                'dana_category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 35,
                'rate_per_kg' => 250,
            ]],
            'post' => true,
        ])->assertRedirect();

        $invoice = SalesInvoice::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $invoice->status);
        $this->assertEqualsWithDelta(8750.0, (float) $invoice->total_amount, 0.01);
        $this->assertEqualsWithDelta(0.0, (float) $purchased->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(15.0, (float) $manufactured->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(20.0, (float) $purchased->fresh()->sold_kg, 0.001);
        $this->assertEqualsWithDelta(15.0, (float) $manufactured->fresh()->sold_kg, 0.001);
        $this->assertSame(2, StockMovement::query()->where('reference_type', 'sale')->count());
        $this->assertTrue(KhataEntry::query()->where('entry_type', 'receivable')->where('amount', 8750)->exists());
    }

    public function test_mixed_bags_and_dana_invoice(): void
    {
        $this->seedFinishedStock(40);
        // Dedicated purchased lot (newer id) — FIFO consumes older manufactured White first.
        $purchased = $this->createDanaLot('purchased', 25, 80);
        $manufacturedBefore = (float) StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('dana_source', 'manufactured')
            ->where('category_id', $this->whiteDana->id)
            ->value('available_kg');

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 1000,
            'lines' => [
                [
                    'line_type' => 'bag',
                    'product_id' => $this->product->id,
                    'qty_kg' => 10,
                    'rate_per_kg' => 500,
                ],
                [
                    'line_type' => 'dana',
                    'dana_category_id' => $this->whiteDana->id,
                    'color' => 'White',
                    'qty_kg' => 20,
                    'rate_per_kg' => 250,
                ],
            ],
            'post' => true,
        ])->assertRedirect();

        $invoice = SalesInvoice::query()->with('lines')->firstOrFail();
        $this->assertSame(2, $invoice->lines->count());
        $this->assertEqualsWithDelta(10000.0, (float) $invoice->total_amount, 0.01);
        $this->assertEqualsWithDelta(9000.0, (float) $invoice->outstanding_amount, 0.01);
        $this->assertEqualsWithDelta(30.0, (float) StockLot::query()->where('stock_kind', 'finished')->value('available_kg'), 0.001);
        $this->assertEqualsWithDelta(
            $manufacturedBefore - 20.0,
            (float) StockLot::query()
                ->where('stock_kind', 'dana')
                ->where('dana_source', 'manufactured')
                ->where('category_id', $this->whiteDana->id)
                ->value('available_kg'),
            0.001,
        );
        $this->assertEqualsWithDelta(25.0, (float) $purchased->fresh()->available_kg, 0.001);
        $this->assertSame(2, StockMovement::query()->where('reference_type', 'sale')->count());
        $this->assertSame(2, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
    }

    public function test_insufficient_dana_stock_is_rejected(): void
    {
        $this->createDanaLot('purchased', 10, 80);

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'lines' => [[
                'line_type' => 'dana',
                'dana_category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 40,
                'rate_per_kg' => 250,
            ]],
            'post' => false,
        ])->assertSessionHasErrors();

        $this->assertSame(0, SalesInvoice::query()->count());
    }

    public function test_full_payment_on_dana_invoice(): void
    {
        $this->createDanaLot('purchased', 15, 80);

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 3750,
            'lines' => [[
                'line_type' => 'dana',
                'dana_category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 15,
                'rate_per_kg' => 250,
            ]],
            'post' => true,
        ])->assertRedirect();

        $invoice = SalesInvoice::query()->firstOrFail();
        $this->assertSame('paid', $invoice->payment_status);
        $this->assertEqualsWithDelta(0.0, (float) $invoice->outstanding_amount, 0.01);
    }

    public function test_cancel_dana_invoice_reverses_stock_and_khata(): void
    {
        $lot = $this->createDanaLot('purchased', 20, 80);

        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'lines' => [[
                'line_type' => 'dana',
                'dana_category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 12,
                'rate_per_kg' => 200,
            ]],
            'post' => true,
        ])->assertRedirect();

        $invoice = SalesInvoice::query()->firstOrFail();
        $this->actingAs($this->admin)->post(route('sales.invoices.cancel', $invoice))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $invoice->fresh()->status);
        $this->assertEqualsWithDelta(20.0, (float) $lot->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $lot->fresh()->sold_kg, 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'sale')->count());
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'sales_invoice')->count());
    }

    public function test_double_post_dana_invoice_is_blocked(): void
    {
        $this->createDanaLot('purchased', 10, 80);
        $this->actingAs($this->admin)->post(route('sales.invoices.store'), [
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'discount' => 0,
            'received_amount' => 0,
            'lines' => [[
                'line_type' => 'dana',
                'dana_category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 5,
                'rate_per_kg' => 200,
            ]],
            'post' => true,
        ]);
        $invoice = SalesInvoice::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('sales.invoices.post', $invoice))
            ->assertSessionHasErrors('invoice');
        $this->assertSame(1, StockMovement::query()->where('reference_type', 'sale')->where('reference_id', (string) $invoice->id)->count());
    }

    private function createDanaLot(string $source, float $kg, float $rate): StockLot
    {
        $lot = app(DanaLotService::class)->findOrCreate(
            $this->whiteDana->id,
            'White',
            $source,
            $source === 'purchased' ? 'purchase-test' : 'batch-test',
            $source === 'purchased' ? $this->supplier->id : null,
            $source === 'manufactured' ? $this->hall->id : null,
            $rate,
            Carbon::now('Asia/Karachi'),
        );
        $lot->available_kg = $kg;
        $lot->produced_kg = $kg;
        $lot->sold_kg = 0;
        $lot->save();

        return $lot->fresh();
    }

    private function seedFinishedStock(float $finishedKg): void
    {
        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'DANA-SALE',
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
        $danaLot = StockLot::query()->where('stock_kind', 'dana')->where('dana_source', 'manufactured')->firstOrFail();

        $this->actingAs($this->admin)->post(route('bags.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'product_id' => $this->product->id,
            'hall_id' => $this->hall->id,
            'machine_id' => $this->bagMachine->id,
            'operator' => 'Imran',
            'inputs' => [['dana_lot_id' => $danaLot->id, 'qty_kg' => min(80, $finishedKg + 10)]],
            'finished_kg' => $finishedKg,
            'waste_kg' => 5,
            'post' => true,
        ]);
    }
}
