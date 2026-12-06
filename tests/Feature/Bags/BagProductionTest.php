<?php

namespace Tests\Feature\Bags;

use App\Enums\DocumentStatus;
use App\Models\Mis\BagProduct;
use App\Models\Mis\BagProductionBatch;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\Person;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class BagProductionTest extends TestCase
{
    use RefreshDatabase;
    use UsesMaterialColors;

    private User $admin;

    private Person $supplier;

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
        $this->category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
        $this->hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $this->washingMachine = Machine::query()->where('legacy_id', 'mach_1')->firstOrFail();
        $this->bagMachine = Machine::query()->where('legacy_id', 'mach_bag_1')->firstOrFail();
        $this->whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->scrapDana = DanaCategory::query()->where('legacy_id', 'dana_scrap')->firstOrFail();
        $this->product = BagProduct::query()->where('legacy_id', 'prod_suraj')->firstOrFail();
    }

    public function test_empty_list_renders_without_factory_store_props(): void
    {
        $this->actingAs($this->admin)
            ->get(route('bags.production.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production')
                ->has('batches.data', 0)
                ->where('summaries.postedCount', 0)
                ->where('summaries.postedFinishedKg', fn ($value) => (float) $value === 0.0));
    }

    public function test_finished_stock_empty_state(): void
    {
        $this->actingAs($this->admin)
            ->get(route('bags.finished.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/finished')
                ->has('lots.data', 0)
                ->where('summaries.availableKg', fn ($value) => (float) $value === 0.0)
                ->where('summaries.producedKg', fn ($value) => (float) $value === 0.0));
    }

    public function test_draft_batch_does_not_move_stock(): void
    {
        $lot = $this->postedDanaLot();
        $available = (float) $lot->available_kg;

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'post' => false,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Draft, $batch->status);
        $this->assertEqualsWithDelta(80.0, (float) $batch->total_dana_kg, 0.001);
        $this->assertEqualsWithDelta(70.0, (float) $batch->finished_kg, 0.001);
        $this->assertEqualsWithDelta(5.0, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(5.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta($available, (float) $lot->fresh()->available_kg, 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'bag_production')->count());
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'finished')->count());
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'waste')->count());
    }

    public function test_posting_consumes_dana_and_creates_finished_stock(): void
    {
        $lot = $this->postedDanaLot();
        $before = (float) $lot->available_kg;

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'post' => true,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $batch->status);
        $this->assertEqualsWithDelta($before - 80, (float) $lot->fresh()->available_kg, 0.001);

        $finished = StockLot::query()->where('stock_kind', 'finished')->where('product_id', $this->product->id)->firstOrFail();
        $this->assertEqualsWithDelta(70.0, (float) $finished->available_kg, 0.001);
        $this->assertEqualsWithDelta(70.0, (float) $finished->produced_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $finished->sold_kg, 0.001);

        $this->assertSame(0, StockLot::query()->where('stock_kind', 'waste')->count());
        $this->assertSame(2, StockMovement::query()->where('reference_type', 'bag_production')->where('reference_id', (string) $batch->id)->count());
        $this->assertTrue(StockMovement::query()->where('reference_type', 'bag_production')->where('movement_type', 'bag_out')->exists());
        $this->assertTrue(StockMovement::query()->where('reference_type', 'bag_production')->where('movement_type', 'production_in')->exists());
    }

    public function test_second_posted_batch_merges_into_same_finished_lot(): void
    {
        $firstLot = $this->postedDanaLot(80);
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($firstLot, [
            'post' => true,
            'inputs' => [['dana_lot_id' => $firstLot->id, 'qty_kg' => 80]],
            'finished_kg' => 70,
            'waste_kg' => 5,
        ]))->assertRedirect();

        $secondLot = $this->postedDanaLot(50);
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($secondLot, [
            'post' => true,
            'inputs' => [['dana_lot_id' => $secondLot->id, 'qty_kg' => 50]],
            'finished_kg' => 45,
            'waste_kg' => 0,
        ]))->assertRedirect();

        $this->assertSame(1, StockLot::query()->where('stock_kind', 'finished')->where('product_id', $this->product->id)->count());
        $finished = StockLot::query()->where('stock_kind', 'finished')->where('product_id', $this->product->id)->firstOrFail();
        $this->assertEqualsWithDelta(115.0, (float) $finished->available_kg, 0.001);
        $this->assertEqualsWithDelta(115.0, (float) $finished->produced_kg, 0.001);
    }

    public function test_finished_kg_may_exceed_dana_consumed(): void
    {
        $cases = [
            ['dana' => 50, 'finished' => 100, 'waste' => 0, 'unaccounted' => -50],
            ['dana' => 50, 'finished' => 70, 'waste' => 5, 'unaccounted' => -25],
            ['dana' => 100, 'finished' => 80, 'waste' => 10, 'unaccounted' => 10],
        ];

        foreach ($cases as $index => $case) {
            $lot = $this->postedDanaLot($case['dana']);
            $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
                'post' => true,
                'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => $case['dana']]],
                'finished_kg' => $case['finished'],
                'waste_kg' => $case['waste'],
            ]))->assertRedirect();

            $batch = BagProductionBatch::query()->orderByDesc('id')->firstOrFail();
            $this->assertEqualsWithDelta($case['dana'], (float) $batch->total_dana_kg, 0.001, "case {$index} dana");
            $this->assertEqualsWithDelta($case['finished'], (float) $batch->finished_kg, 0.001, "case {$index} finished");
            $this->assertEqualsWithDelta($case['waste'], (float) $batch->waste_kg, 0.001, "case {$index} waste");
            $this->assertEqualsWithDelta($case['unaccounted'], (float) $batch->unaccounted_kg, 0.001, "case {$index} unaccounted");
            $this->assertEqualsWithDelta(0.0, (float) $lot->fresh()->available_kg, 0.001, "case {$index} lot remaining");
        }
    }

    public function test_decimal_quantities_save_and_unaccounted_is_correct(): void
    {
        $lot = $this->postedDanaLot(90);

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => '80.25']],
            'finished_kg' => '70.50',
            'waste_kg' => '4.25',
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(80.25, (float) $batch->total_dana_kg, 0.001);
        $this->assertEqualsWithDelta(70.50, (float) $batch->finished_kg, 0.001);
        $this->assertEqualsWithDelta(4.25, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(5.50, (float) $batch->unaccounted_kg, 0.001);
    }

    public function test_operator_and_finished_kg_are_required(): void
    {
        $lot = $this->postedDanaLot();

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'operator' => '',
        ]))->assertSessionHasErrors();

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'finished_kg' => 0,
        ]))->assertSessionHasErrors();
    }

    public function test_posted_batch_cannot_be_posted_twice(): void
    {
        $lot = $this->postedDanaLot();
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, ['post' => true]));
        $batch = BagProductionBatch::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('bags.production.post', $batch))
            ->assertSessionHasErrors('batch');

        $this->assertSame(2, StockMovement::query()->where('reference_type', 'bag_production')->where('reference_id', (string) $batch->id)->count());
    }

    public function test_cancel_posted_batch_reverses_stock(): void
    {
        $lot = $this->postedDanaLot();
        $before = (float) $lot->available_kg;
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, ['post' => true]));
        $batch = BagProductionBatch::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('bags.production.cancel', $batch))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $batch->fresh()->status);
        $this->assertEqualsWithDelta($before, (float) $lot->fresh()->available_kg, 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'bag_production')->count());
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'finished')->where('available_kg', '>', 0.001)->count());
    }

    public function test_cancel_blocked_when_finished_goods_already_sold(): void
    {
        $lot = $this->postedDanaLot();
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, ['post' => true]));
        $batch = BagProductionBatch::query()->firstOrFail();

        $finished = StockLot::query()->where('stock_kind', 'finished')->firstOrFail();
        $finished->available_kg = 10;
        $finished->sold_kg = 60;
        $finished->save();

        $this->actingAs($this->admin)->post(route('bags.production.cancel', $batch))
            ->assertSessionHasErrors('batch');

        $this->assertSame(DocumentStatus::Posted, $batch->fresh()->status);
        $this->assertSame(2, StockMovement::query()->where('reference_type', 'bag_production')->where('reference_id', (string) $batch->id)->count());
    }

    public function test_dashboard_includes_posted_bag_production_only(): void
    {
        $lot = $this->postedDanaLot(80);
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, ['post' => true]));

        $second = $this->postedDanaLot(40);
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($second, [
            'post' => false,
            'inputs' => [['dana_lot_id' => $second->id, 'qty_kg' => 20]],
            'finished_kg' => 15,
            'waste_kg' => 0,
        ]));

        $this->actingAs($this->admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('dashboard.production.bagKgThisMonth', fn ($value) => (float) $value === 70.0)
                ->where('dashboard.production.bagBatchesThisMonth', 1)
                ->where('dashboard.stock.finishedKg', fn ($value) => (float) $value === 70.0));
    }

    /** @return array<string, mixed> */
    private function payload(StockLot $lot, array $overrides = []): array
    {
        return array_merge([
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'product_id' => $this->product->id,
            'hall_id' => $this->hall->id,
            'machine_id' => $this->bagMachine->id,
            'operator' => 'Imran',
            'shift' => 'Day',
            'notes' => 'Test bag batch',
            'inputs' => [[
                'dana_lot_id' => $lot->id,
                'qty_kg' => 80,
            ]],
            'finished_kg' => 70,
            'waste_kg' => 5,
            'post' => false,
        ], $overrides);
    }

    private function postedDanaLot(float $goodKg = 80): StockLot
    {
        $rawQty = max($goodKg + 20, 100);

        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'BAG-'.$rawQty,
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $this->category->id,
                'color_id' => $this->materialColorId('Green'),
                'qty_kg' => $rawQty,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ]);

        $rawLot = StockLot::query()->where('stock_kind', 'raw_plastic')->orderByDesc('id')->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'hall_id' => $this->hall->id,
            'machine_id' => $this->washingMachine->id,
            'operator' => 'Rashid',
            'shift' => 'Day',
            'notes' => 'Dana for bags',
            'inputs' => [[
                'raw_lot_id' => $rawLot->id,
                'qty_kg' => $goodKg + 20,
            ]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => $goodKg,
            ]],
            'wastes' => [[
                'category_id' => $this->scrapDana->id,
                'qty_kg' => 15,
                'note' => 'Scrap',
            ]],
            'post' => true,
        ]);

        return StockLot::query()->where('stock_kind', 'dana')->orderByDesc('id')->firstOrFail();
    }
}
