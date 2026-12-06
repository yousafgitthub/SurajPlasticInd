<?php

namespace Tests\Feature\RawPlastic;

use App\Enums\DocumentStatus;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\Mis\Person;
use App\Models\Mis\SortingBatch;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use App\Services\Mis\PlasticReceiptService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlasticSortingTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $supplier = Person::query()->create(['name' => 'Supplier', 'phone' => '']);
        $supplier->roles()->create(['role' => 'raw_supplier']);
        $unsorted = MaterialCategory::query()->where('is_unsorted_bucket', true)->firstOrFail();
        $colorful = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();

        app(PlasticReceiptService::class)->saveDraft(null, [
            'receipt_date' => '2026-11-27',
            'person_id' => $supplier->id,
            'vehicle_ref' => '',
            'notes' => '',
            'paid_amount' => 0,
            'lines' => [
                [
                    'category_id' => $unsorted->id,
                    'color_id' => $this->colorId('Mixed'),
                    'qty_kg' => 100,
                    'rate_per_kg' => 10,
                ],
            ],
        ], $this->admin->id);
        $receipt = \App\Models\Mis\PlasticReceipt::query()->firstOrFail();
        app(PlasticReceiptService::class)->post($receipt->id);

        $this->unsortedLotId = (int) \App\Models\Mis\StockLot::query()->where('sorted_state', 'unsorted')->value('id');
        $this->colorfulId = $colorful->id;
    }

    private int $unsortedLotId;

    private int $colorfulId;

    private function colorId(string $name): int
    {
        return MaterialColor::query()->where('name', $name)->firstOrFail()->id;
    }

    private function sortingPayload(array $overrides = []): array
    {
        return array_merge([
            'batch_date' => '2026-11-27',
            'source_lot_id' => $this->unsortedLotId,
            'hall' => 'Hall A',
            'operator' => 'Ali',
            'notes' => '',
            'input_kg' => 100,
            'unsorted_remainder_kg' => 20,
            'outputs' => [
                ['category_id' => $this->colorfulId, 'color_id' => $this->colorId('Green'), 'qty_kg' => 80],
            ],
            'post' => true,
        ], $overrides);
    }

    public function test_posting_sorting_creates_movements(): void
    {
        $this->actingAs($this->admin)->post(route('sorting.store'), $this->sortingPayload());

        $batch = SortingBatch::query()->first();
        $this->assertSame(DocumentStatus::Posted, $batch->status);
        $this->assertGreaterThanOrEqual(3, StockMovement::query()->where('reference_type', 'sorting')->count());
    }

    public function test_sorting_must_balance_input(): void
    {
        $response = $this->actingAs($this->admin)->post(route('sorting.store'), $this->sortingPayload([
            'input_kg' => 100,
            'unsorted_remainder_kg' => 0,
            'outputs' => [
                ['category_id' => $this->colorfulId, 'color_id' => $this->colorId('Green'), 'qty_kg' => 50],
            ],
        ]));

        $response->assertSessionHasErrors('form');
    }

    public function test_receipt_cancel_blocked_when_sorting_exists(): void
    {
        $this->actingAs($this->admin)->post(route('sorting.store'), $this->sortingPayload());
        $receipt = \App\Models\Mis\PlasticReceipt::query()->firstOrFail();

        $response = $this->actingAs($this->admin)->post(route('receipts.cancel', $receipt));
        $response->assertSessionHasErrors('receipt');
    }

    public function test_cancel_does_not_delete_unrelated_empty_raw_lots(): void
    {
        $other = StockLot::query()->create([
            'stock_kind' => 'raw_plastic',
            'category_id' => $this->colorfulId,
            'color' => 'Green',
            'sorted_state' => 'sorted',
            'available_kg' => 0,
            'avg_rate' => 0,
        ]);

        $this->actingAs($this->admin)->post(route('sorting.store'), $this->sortingPayload());
        $batch = SortingBatch::query()->firstOrFail();
        $this->actingAs($this->admin)->post(route('sorting.cancel', $batch))->assertRedirect();

        $this->assertTrue(StockLot::query()->whereKey($other->id)->exists());
    }
}