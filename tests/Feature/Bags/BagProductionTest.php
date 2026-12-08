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
        $this->assertEqualsWithDelta(10.0, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $batch->unaccounted_kg, 0.001);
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

    public function test_finished_kg_greater_than_dana_is_valid_with_zero_waste(): void
    {
        $lot = $this->postedDanaLot(70);
        $before = (float) $lot->available_kg;

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'post' => true,
            'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => 70]],
            'finished_kg' => 100,
            'waste_kg' => 40,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $batch->status);
        $this->assertEqualsWithDelta(70.0, (float) $batch->total_dana_kg, 0.001);
        $this->assertEqualsWithDelta(100.0, (float) $batch->finished_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(-30.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta($before - 70, (float) $lot->fresh()->available_kg, 0.001);

        $finished = StockLot::query()->where('stock_kind', 'finished')->where('product_id', $this->product->id)->firstOrFail();
        $this->assertEqualsWithDelta(100.0, (float) $finished->available_kg, 0.001);
        $this->assertEqualsWithDelta(100.0, (float) $finished->produced_kg, 0.001);
    }

    public function test_finished_kg_less_than_dana_records_calculated_waste(): void
    {
        $lot = $this->postedDanaLot(100);
        $before = (float) $lot->available_kg;

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'post' => true,
            'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => 100]],
            'finished_kg' => 90,
            'waste_kg' => 0,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(100.0, (float) $batch->total_dana_kg, 0.001);
        $this->assertEqualsWithDelta(90.0, (float) $batch->finished_kg, 0.001);
        $this->assertEqualsWithDelta(10.0, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta($before - 100, (float) $lot->fresh()->available_kg, 0.001);

        $finished = StockLot::query()->where('stock_kind', 'finished')->where('product_id', $this->product->id)->firstOrFail();
        $this->assertEqualsWithDelta(90.0, (float) $finished->available_kg, 0.001);
        $this->assertSame(0, StockLot::query()->where('stock_kind', 'waste')->count());
    }

    public function test_equal_dana_and_finished_has_zero_waste(): void
    {
        $lot = $this->postedDanaLot(100);
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'post' => true,
            'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => 100]],
            'finished_kg' => 100,
            'waste_kg' => 25,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(0.0, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $batch->unaccounted_kg, 0.001);
    }

    public function test_multiple_dana_input_rows_are_summed(): void
    {
        $first = $this->postedDanaLot(40);
        $second = $this->postedDanaLot(30);

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($first, [
            'post' => true,
            'inputs' => [
                ['dana_lot_id' => $first->id, 'qty_kg' => 40],
                ['dana_lot_id' => $second->id, 'qty_kg' => 30],
            ],
            'finished_kg' => 100,
            'waste_kg' => 99,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(70.0, (float) $batch->total_dana_kg, 0.001);
        $this->assertEqualsWithDelta(100.0, (float) $batch->finished_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $batch->waste_kg, 0.001);
        $this->assertSame(2, $batch->inputs()->count());
        $this->assertEqualsWithDelta(0.0, (float) $first->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $second->fresh()->available_kg, 0.001);

        $finished = StockLot::query()->where('stock_kind', 'finished')->where('product_id', $this->product->id)->firstOrFail();
        $this->assertEqualsWithDelta(100.0, (float) $finished->available_kg, 0.001);
    }

    public function test_negative_quantities_are_rejected(): void
    {
        $lot = $this->postedDanaLot(80);

        $this->actingAs($this->admin)
            ->from(route('bags.production.create'))
            ->post(route('bags.production.store'), $this->payload($lot, [
                'finished_kg' => -10,
            ]))
            ->assertSessionHasErrors('finished_kg');

        $this->actingAs($this->admin)
            ->from(route('bags.production.create'))
            ->post(route('bags.production.store'), $this->payload($lot, [
                'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => -5]],
            ]))
            ->assertSessionHasErrors('inputs.0.qty_kg');

        $this->assertSame(0, BagProductionBatch::query()->count());
    }

    public function test_client_submitted_waste_and_difference_are_ignored(): void
    {
        $lot = $this->postedDanaLot(70);
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'post' => true,
            'inputs' => [['dana_lot_id' => $lot->id, 'qty_kg' => 70]],
            'finished_kg' => 100,
            'waste_kg' => 55,
            'difference_kg' => 1,
            'unaccounted_kg' => 999,
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertEqualsWithDelta(0.0, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(-30.0, (float) $batch->unaccounted_kg, 0.001);
        $this->assertEqualsWithDelta(100.0, (float) $batch->finished_kg, 0.001);
        $this->assertEqualsWithDelta(70.0, (float) $batch->total_dana_kg, 0.001);
    }

    public function test_same_idempotency_key_does_not_post_a_second_batch(): void
    {
        $lot = $this->postedDanaLot(80);
        $key = (string) \Illuminate\Support\Str::uuid();
        $payload = $this->payload($lot, ['post' => true]);

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('bags.production.store'), $payload)
            ->assertRedirect();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('bags.production.store'), $payload)
            ->assertRedirect();

        $this->assertSame(1, BagProductionBatch::query()->count());
        $this->assertSame(2, StockMovement::query()->where('reference_type', 'bag_production')->count());
    }

    public function test_decimal_quantities_save_and_waste_is_calculated(): void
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
        $this->assertEqualsWithDelta(9.75, (float) $batch->waste_kg, 0.001);
        $this->assertEqualsWithDelta(0.0, (float) $batch->unaccounted_kg, 0.001);
    }

    public function test_dana_options_group_same_category_and_color_across_lots(): void
    {
        $this->postedPurchasedDanaLot(100);
        $this->postedPurchasedDanaLot(300);
        $this->postedPurchasedDanaLot(50, 'Blue');

        $this->actingAs($this->admin)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->where('danaLots', function ($lots) {
                    $rows = collect($lots);
                    $white = $rows->first(fn ($lot) => ($lot['color'] ?? null) === 'White');
                    $blue = $rows->first(fn ($lot) => ($lot['color'] ?? null) === 'Blue');

                    return $rows->count() === 2
                        && $white
                        && $blue
                        && ($white['categoryName'] ?? null) === 'Washing Dana — White'
                        && ($blue['categoryName'] ?? null) === 'Washing Dana — White'
                        && abs((float) $white['availableKg'] - 400.0) < 0.001
                        && abs((float) $blue['availableKg'] - 50.0) < 0.001;
                }));
    }

    public function test_same_color_different_dana_types_stay_separate_with_names(): void
    {
        $crystal = DanaCategory::query()->create([
            'legacy_id' => 'dana_crystal_test',
            'name' => 'Crystal - dana',
            'kind' => 'washing',
            'default_color' => 'Natural',
            'creates_dana_stock' => true,
            'is_active' => true,
        ]);

        $this->postedPurchasedDanaLot(100, 'Natural');
        $this->postedPurchasedDanaLot(400, 'Natural', $crystal);

        $this->actingAs($this->admin)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->where('danaLots', function ($lots) {
                    $rows = collect($lots)->where('color', 'Natural')->values();
                    $washing = $rows->first(fn ($lot) => ($lot['categoryName'] ?? null) === 'Washing Dana — White');
                    $crystal = $rows->first(fn ($lot) => ($lot['categoryName'] ?? null) === 'Crystal - dana');

                    return $rows->count() === 2
                        && $washing
                        && $crystal
                        && abs((float) $washing['availableKg'] - 100.0) < 0.001
                        && abs((float) $crystal['availableKg'] - 400.0) < 0.001;
                }));
    }

    public function test_grouped_dana_input_allocates_fifo_across_underlying_lots(): void
    {
        $first = $this->postedPurchasedDanaLot(100);
        $second = $this->postedPurchasedDanaLot(300);

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($first, [
            'inputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 250,
            ]],
            'finished_kg' => 240,
            'post' => true,
        ]))->assertRedirect();

        $this->assertEqualsWithDelta(0.0, (float) $first->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(150.0, (float) $second->fresh()->available_kg, 0.001);

        $batch = BagProductionBatch::query()->with('inputs')->firstOrFail();
        $this->assertCount(2, $batch->inputs);
        $this->assertEqualsWithDelta(100.0, (float) $batch->inputs[0]->qty_kg, 0.001);
        $this->assertEqualsWithDelta(150.0, (float) $batch->inputs[1]->qty_kg, 0.001);
        $this->assertSame($first->id, (int) $batch->inputs[0]->dana_lot_id);
        $this->assertSame($second->id, (int) $batch->inputs[1]->dana_lot_id);
    }

    public function test_purchased_and_manufactured_dana_of_same_type_are_grouped(): void
    {
        $purchased = $this->postedPurchasedDanaLot(100);
        $manufactured = $this->postedDanaLot(80);

        $this->actingAs($this->admin)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->where('danaLots', function ($lots) {
                    $rows = collect($lots);

                    return $rows->count() === 1
                        && abs((float) ($rows->first()['availableKg'] ?? 0) - 180.0) < 0.001;
                }));

        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($purchased, [
            'inputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 150,
            ]],
            'finished_kg' => 140,
            'post' => true,
        ]))->assertRedirect();

        $this->assertEqualsWithDelta(0.0, (float) $purchased->fresh()->available_kg, 0.001);
        $this->assertEqualsWithDelta(30.0, (float) $manufactured->fresh()->available_kg, 0.001);
    }

    public function test_grouped_dana_input_rejects_insufficient_combined_stock(): void
    {
        $this->postedPurchasedDanaLot(10);
        $this->postedPurchasedDanaLot(10);

        $this->actingAs($this->admin)->post(route('bags.production.store'), [
            'batch_date' => now('Asia/Karachi')->toDateString(),
            'product_id' => $this->product->id,
            'hall_id' => $this->hall->id,
            'machine_id' => $this->bagMachine->id,
            'operator' => 'Imran',
            'shift' => 'Day',
            'notes' => 'Test bag batch',
            'inputs' => [[
                'category_id' => $this->whiteDana->id,
                'color' => 'White',
                'qty_kg' => 25,
            ]],
            'finished_kg' => 20,
            'post' => false,
        ])->assertSessionHasErrors();
    }

    public function test_create_form_includes_workers_for_operator_dropdown(): void
    {
        $worker = Person::query()->create(['name' => 'Bag Operator', 'phone' => '']);
        $worker->roles()->create(['role' => 'worker']);

        $this->actingAs($this->admin)
            ->get(route('bags.production.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/new')
                ->has('operators')
                ->where('operators', fn ($operators) => collect($operators)->contains(
                    fn ($operator) => ($operator['name'] ?? null) === 'Bag Operator',
                )));
    }

    public function test_draft_batch_keeps_existing_free_text_operator_on_edit(): void
    {
        $lot = $this->postedDanaLot();
        $this->actingAs($this->admin)->post(route('bags.production.store'), $this->payload($lot, [
            'operator' => 'Imran Free Text',
        ]))->assertRedirect();

        $batch = BagProductionBatch::query()->firstOrFail();
        $this->assertSame('Imran Free Text', $batch->operator);

        $this->actingAs($this->admin)
            ->get(route('bags.production.edit', $batch))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('bags/production/id/edit')
                ->where('batch.operator', 'Imran Free Text'));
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

    private function postedPurchasedDanaLot(float $qtyKg = 40, string $color = 'White', ?DanaCategory $category = null): StockLot
    {
        $category ??= $this->whiteDana;

        $this->actingAs($this->admin)->post(route('dana.purchases.store'), [
            'purchase_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'notes' => 'Dana for bags',
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $category->id,
                'color' => $color,
                'qty_bags' => 1,
                'qty_kg' => $qtyKg,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ])->assertRedirect();

        return StockLot::query()->where('stock_kind', 'dana')->orderByDesc('id')->firstOrFail();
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
