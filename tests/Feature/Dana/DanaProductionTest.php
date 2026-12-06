<?php

namespace Tests\Feature\Dana;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaProductionBatch;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class DanaProductionTest extends TestCase
{
    use RefreshDatabase;
    use UsesMaterialColors;

    private User $admin;

    private Person $supplier;

    private MaterialCategory $category;

    private Hall $hall;

    private Machine $machine;

    private DanaCategory $whiteDana;

    private DanaCategory $scrapDana;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
        $this->hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();
        $this->machine = Machine::query()->where('legacy_id', 'mach_1')->firstOrFail();
        $this->whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->scrapDana = DanaCategory::query()->where('legacy_id', 'dana_scrap')->firstOrFail();
    }

    public function test_create_form_includes_active_production_halls(): void
    {
        $this->actingAs($this->admin)
            ->get(route('dana.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/production/new')
                ->has('halls')
                ->where('halls.0.name', 'Hall A'));
    }

    public function test_empty_list_renders_without_factory_store_props(): void
    {
        $this->actingAs($this->admin)
            ->get(route('dana.production.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/production')
                ->has('batches.data', 0)
                ->where('summaries.postedCount', 0)
                ->where('summaries.postedGoodKg', fn ($value) => (float) $value === 0.0));
    }

    public function test_draft_batch_does_not_move_stock(): void
    {
        $lot = $this->postedRawLot();
        $available = (float) $lot->available_kg;

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, [
            'post' => false,
        ]))->assertRedirect();

        $batch = DanaProductionBatch::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Draft, $batch->status);
        $this->assertEqualsWithDelta(100.0, (float) $batch->total_input_kg, 0.001);
        $this->assertEqualsWithDelta(80.0, (float) $batch->total_good_output_kg, 0.001);
        $this->assertEqualsWithDelta(15.0, (float) $batch->total_waste_kg, 0.001);
        $this->assertEqualsWithDelta(5.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta($available, (float) $lot->fresh()->available_kg, 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'dana_production')->count());
    }

    public function test_posting_consumes_raw_plastic_and_creates_dana_stock(): void
    {
        $lot = $this->postedRawLot();
        $before = (float) $lot->available_kg;

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, [
            'post' => true,
        ]))->assertRedirect();

        $batch = DanaProductionBatch::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $batch->status);
        $this->assertEqualsWithDelta($before - 100, (float) $lot->fresh()->available_kg, 0.001);

        $danaLot = StockLot::query()->where('stock_kind', 'dana')->firstOrFail();
        $this->assertEqualsWithDelta(80.0, (float) $danaLot->available_kg, 0.001);
        $this->assertSame('manufactured', $danaLot->dana_source);
        $this->assertSame(2, StockMovement::query()->where('reference_type', 'dana_production')->count());
    }

    public function test_machine_and_operator_are_optional(): void
    {
        $lot = $this->postedRawLot();

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, [
            'machine_id' => null,
            'operator' => '',
            'notes' => '',
        ]))->assertRedirect();

        $batch = DanaProductionBatch::query()->firstOrFail();
        $this->assertNull($batch->machine_id);
        $this->assertSame('', $batch->operator);
    }

    public function test_draft_and_scrap_output_rules_are_enforced(): void
    {
        $lot = $this->postedRawLot();

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, [
            'outputs' => [[
                'category_id' => $this->scrapDana->id,
                'color' => 'Scrap',
                'qty_kg' => 80,
            ]],
            'wastes' => [],
        ]))->assertSessionHasErrors();
    }

    public function test_raw_lots_of_same_category_and_color_are_grouped_and_consumed_fifo(): void
    {
        $first = $this->postedRawLot(10);
        $second = $this->postedRawLot(10);
        $third = $this->postedRawLot(10);
        $otherColor = $this->postedRawLot(10, 'Blue');

        $this->actingAs($this->admin)
            ->get(route('dana.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/production/new')
                ->where('rawLots', function ($lots) {
                    $rows = collect($lots);
                    $green = $rows->first(fn ($lot) => ($lot['color'] ?? null) === 'Green');

                    return $rows->count() === 2
                        && $green
                        && abs((float) $green['availableKg'] - 30.0) < 0.001;
                }));

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($first, [
            'machine_id' => null,
            'operator' => '',
            'inputs' => [[
                'category_id' => $this->category->id,
                'color' => 'Green',
                'qty_kg' => 25,
            ]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 20,
            ]],
            'wastes' => [],
            'post' => true,
        ]))->assertRedirect();

        $this->assertEqualsWithDelta(0.0, (float) $first->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $second->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(5.0, (float) $third->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(10.0, (float) $otherColor->fresh()->available_kg, 0.001);

        $batch = DanaProductionBatch::query()->with('inputs')->firstOrFail();
        $this->assertCount(3, $batch->inputs);
        $this->assertEqualsWithDelta(10.0, (float) $batch->inputs[0]->qty_kg, 0.001);
        $this->assertEqualsWithDelta(10.0, (float) $batch->inputs[1]->qty_kg, 0.001);
        $this->assertEqualsWithDelta(5.0, (float) $batch->inputs[2]->qty_kg, 0.001);
        $this->assertSame($first->id, (int) $batch->inputs[0]->raw_lot_id);
        $this->assertSame($second->id, (int) $batch->inputs[1]->raw_lot_id);
        $this->assertSame($third->id, (int) $batch->inputs[2]->raw_lot_id);
    }

    public function test_three_mix_blue_lots_show_one_30kg_option_and_consume_15_fifo(): void
    {
        $mix = MaterialCategory::query()->where('is_unsorted_bucket', true)->firstOrFail();
        $first = $this->postedRawLot(10, 'Blue', $mix);
        $second = $this->postedRawLot(10, 'Blue', $mix);
        $third = $this->postedRawLot(10, 'Blue', $mix);

        $this->actingAs($this->admin)
            ->get(route('dana.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('dana/production/new')
                ->where('rawLots', function ($lots) {
                    $rows = collect($lots);
                    $mixBlue = $rows->first(fn ($lot) => ($lot['color'] ?? null) === 'Blue');

                    return $rows->count() === 1
                        && $mixBlue
                        && abs((float) $mixBlue['availableKg'] - 30.0) < 0.001;
                }));

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($first, [
            'machine_id' => null,
            'operator' => '',
            'inputs' => [[
                'category_id' => $mix->id,
                'color' => 'Blue',
                'qty_kg' => 15,
            ]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 12,
            ]],
            'wastes' => [],
            'post' => true,
        ]))->assertRedirect();

        $this->assertEqualsWithDelta(0.0, (float) $first->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(5.0, (float) $second->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(10.0, (float) $third->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(15.0, (float) StockLot::query()
            ->whereIn('id', [$first->id, $second->id, $third->id])
            ->sum('available_kg'), 0.001);
    }

    public function test_good_output_and_scrap_may_exceed_input(): void
    {
        $lot = $this->postedRawLot();

        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, [
            'post' => true,
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 90,
            ]],
            'wastes' => [[
                'category_id' => $this->scrapDana->id,
                'qty_kg' => 20,
                'note' => 'too much',
            ]],
        ]))->assertRedirect();

        $batch = DanaProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(100.0, (float) $batch->total_input_kg, 0.001);
        $this->assertEqualsWithDelta(90.0, (float) $batch->total_good_output_kg, 0.001);
        $this->assertEqualsWithDelta(20.0, (float) $batch->total_waste_kg, 0.001);
        $this->assertEqualsWithDelta(-10.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta(50.0, (float) $lot->fresh()->available_kg, 0.001);
        $danaLot = StockLot::query()->where('stock_kind', 'dana')->firstOrFail();
        $this->assertEqualsWithDelta(90.0, (float) $danaLot->available_kg, 0.001);
    }

    public function test_posted_batch_cannot_be_posted_twice(): void
    {
        $lot = $this->postedRawLot();
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, ['post' => true]));
        $batch = DanaProductionBatch::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.production.post', $batch))
            ->assertSessionHasErrors('batch');

        $this->assertSame(2, StockMovement::query()->where('reference_type', 'dana_production')->where('reference_id', (string) $batch->id)->count());
    }

    public function test_cancel_posted_batch_reverses_stock(): void
    {
        $lot = $this->postedRawLot();
        $before = (float) $lot->available_kg;
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, ['post' => true]));
        $batch = DanaProductionBatch::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.production.cancel', $batch))->assertRedirect();

        $this->assertSame(DocumentStatus::Cancelled, $batch->fresh()->status);
        $this->assertEqualsWithDelta($before, (float) $lot->fresh()->available_kg, 0.001);
        $this->assertSame(0, StockMovement::query()->where('reference_type', 'dana_production')->count());
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'dana')->where('available_kg', '>', 0.001)->count());
    }

    public function test_cancel_does_not_delete_unrelated_empty_raw_lots(): void
    {
        $consumedLot = $this->postedRawLot(100);
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($consumedLot, [
            'post' => true,
            'inputs' => [['raw_lot_id' => $consumedLot->id, 'qty_kg' => 100]],
        ]));
        $this->assertEqualsWithDelta(0.0, (float) $consumedLot->fresh()->available_kg, 0.001);

        $nextLot = $this->postedRawLot(150);
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($nextLot, ['post' => true]));
        $laterBatch = DanaProductionBatch::query()->orderByDesc('id')->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.production.cancel', $laterBatch))->assertRedirect();

        $this->assertNotNull($consumedLot->fresh());
        $this->assertEqualsWithDelta(0.0, (float) $consumedLot->fresh()->available_kg, 0.001);
        $this->assertGreaterThan(0, StockMovement::query()->where('lot_id', $consumedLot->id)->count());
    }

    public function test_dashboard_includes_posted_dana_production_only(): void
    {
        $lot = $this->postedRawLot();
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, ['post' => true]));
        $this->actingAs($this->admin)->post(route('dana.production.store'), $this->payload($lot, [
            'post' => false,
            'inputs' => [['raw_lot_id' => $lot->id, 'qty_kg' => 10]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 8,
            ]],
            'wastes' => [],
        ]));

        $this->actingAs($this->admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('dashboard.production.danaKgThisMonth', fn ($value) => (float) $value === 80.0)
                ->where('dashboard.production.danaBatchesThisMonth', 1)
                ->where('dashboard.danaToday.goodOutputKg', fn ($value) => (float) $value === 80.0)
                ->where('dashboard.stock.danaKg', fn ($value) => (float) $value === 80.0));
    }

    /** @return array<string, mixed> */
    private function payload(StockLot $lot, array $overrides = []): array
    {
        return array_merge([
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'hall_id' => $this->hall->id,
            'machine_id' => $this->machine->id,
            'operator' => 'Rashid',
            'shift' => 'Day',
            'notes' => 'Test batch',
            'inputs' => [[
                'raw_lot_id' => $lot->id,
                'qty_kg' => 100,
            ]],
            'outputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 80,
            ]],
            'wastes' => [[
                'category_id' => $this->scrapDana->id,
                'qty_kg' => 15,
                'note' => 'Machine scrap',
            ]],
            'post' => false,
        ], $overrides);
    }

    private function postedRawLot(float $qtyKg = 150, string $color = 'Green', ?MaterialCategory $category = null): StockLot
    {
        $existingIds = StockLot::query()->where('stock_kind', 'raw_plastic')->pluck('id');
        $category ??= $this->category;

        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'ABC-123',
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $category->id,
                'color_id' => $this->materialColorId($color),
                'qty_kg' => $qtyKg,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ]);

        PlasticReceipt::query()->firstOrFail();

        return StockLot::query()
            ->where('stock_kind', 'raw_plastic')
            ->whereNotIn('id', $existingIds)
            ->firstOrFail();
    }
}
