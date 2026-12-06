<?php

namespace Tests\Feature\RawPlastic;

use App\Enums\DocumentStatus;
use App\Enums\UserRole;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Models\User;
use App\Services\Mis\PlasticReceiptService;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PlasticReceiptTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Person $supplier;

    private MaterialCategory $category;

    private function colorId(string $name): int
    {
        return MaterialColor::query()->where('name', $name)->firstOrFail()->id;
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
    }

  /** @return array<string, mixed> */
    private function validPayload(array $overrides = []): array
    {
        return array_merge([
            'receipt_date' => '2026-11-27',
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'ABC-123',
            'notes' => 'Test receipt',
            'paid_amount' => 500,
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'color_id' => $this->colorId('Green'),
                    'qty_kg' => 100,
                    'rate_per_kg' => 50,
                ],
                [
                    'category_id' => MaterialCategory::query()->where('name', 'White')->firstOrFail()->id,
                    'color_id' => $this->colorId('Natural'),
                    'qty_kg' => 50,
                    'rate_per_kg' => 40,
                ],
            ],
            'post' => false,
        ], $overrides);
    }

    public function test_decimal_paid_amount_is_stored_and_outstanding_is_correct(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'paid_amount' => '1500.50',
        ]));

        $response->assertRedirect();
        $receipt = PlasticReceipt::query()->firstOrFail();
        $this->assertEqualsWithDelta(1500.50, (float) $receipt->paid_amount, 0.01);
        $this->assertEqualsWithDelta(5499.50, (float) $receipt->outstanding_amount, 0.01);
    }

    public function test_posted_khata_uses_saved_paid_amount(): void
    {
        $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'paid_amount' => '10.50',
            'post' => true,
        ]))->assertRedirect();

        $receipt = PlasticReceipt::query()->firstOrFail();
        $this->assertEqualsWithDelta(10.50, (float) $receipt->paid_amount, 0.01);
        $this->assertEqualsWithDelta(6989.50, (float) $receipt->outstanding_amount, 0.01);

        $payment = KhataEntry::query()
            ->where('reference_type', 'plastic_receipt')
            ->where('reference_id', (string) $receipt->id)
            ->where('entry_type', 'payment')
            ->firstOrFail();
        $payable = KhataEntry::query()
            ->where('reference_type', 'plastic_receipt')
            ->where('reference_id', (string) $receipt->id)
            ->where('entry_type', 'payable')
            ->firstOrFail();

        $this->assertEqualsWithDelta(10.50, (float) $payment->amount, 0.01);
        $this->assertEqualsWithDelta(7000.0, (float) $payable->amount, 0.01);
    }

    public function test_admin_can_create_draft_receipt(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload());

        $response->assertRedirect();
        $receipt = PlasticReceipt::query()->first();
        $this->assertNotNull($receipt);
        $this->assertSame(DocumentStatus::Draft, $receipt->status);
        $this->assertSame(2, $receipt->lines()->count());
        $this->assertEqualsWithDelta(7000.0, (float) $receipt->total_amount, 0.01);
        $this->assertEqualsWithDelta(6500.0, (float) $receipt->outstanding_amount, 0.01);
    }

    public function test_staff_user_can_access_receiving_routes(): void
    {
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)->get(route('receipts.index'))->assertOk();
        $this->actingAs($staff)->get(route('receipts.create'))->assertOk();
    }

    public function test_required_fields_are_validated(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), ['lines' => []]);

        $response->assertSessionHasErrors(['receipt_date', 'person_id', 'lines']);
    }

    public function test_paid_amount_cannot_exceed_total(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'paid_amount' => 99999,
        ]));

        $response->assertSessionHasErrors(['form']);
    }

    public function test_draft_can_be_edited(): void
    {
        $create = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload());
        $receipt = PlasticReceipt::query()->firstOrFail();

        $this->actingAs($this->admin)->put(route('receipts.update', $receipt), $this->validPayload([
            'paid_amount' => 0,
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'color_id' => $this->colorId('Blue'),
                    'qty_kg' => 10,
                    'rate_per_kg' => 100,
                ],
            ],
        ]))->assertRedirect();

        $receipt->refresh();
        $this->assertEqualsWithDelta(10.0, (float) $receipt->total_kg, 0.001);
        $this->assertEqualsWithDelta(1000.0, (float) $receipt->total_amount, 0.01);
        $this->assertEqualsWithDelta(1000.0, (float) $receipt->outstanding_amount, 0.01);
    }

    public function test_posting_creates_stock_lots_and_movements(): void
    {
        $receipt = $this->createPostedReceipt();

        $this->assertSame(DocumentStatus::Posted, $receipt->status);
        $this->assertSame(2, StockLot::query()->where('source_receipt_id', (string) $receipt->id)->count());
        $this->assertSame(2, StockMovement::query()->where('reference_id', (string) $receipt->id)->count());
    }

    public function test_posting_creates_khata_entries(): void
    {
        $receipt = $this->createPostedReceipt();

        $khata = KhataEntry::query()
            ->where('reference_type', 'plastic_receipt')
            ->where('reference_id', (string) $receipt->id)
            ->get();

        $this->assertCount(2, $khata);
        $this->assertNotNull($khata->firstWhere('entry_type', 'payable'));
        $this->assertNotNull($khata->firstWhere('entry_type', 'payment'));
    }

    public function test_repeated_posting_does_not_duplicate_stock_or_khata(): void
    {
        $receipt = $this->createPostedReceipt();

        $response = $this->actingAs($this->admin)->post(route('receipts.post', $receipt));
        $response->assertSessionHasErrors('receipt');

        $this->assertSame(
            2,
            StockMovement::query()->where('reference_id', (string) $receipt->id)->count(),
        );
        $this->assertSame(
            2,
            KhataEntry::query()->where('reference_id', (string) $receipt->id)->count(),
        );
    }

    public function test_duplicate_posting_via_service_is_rejected(): void
    {
        $receipt = $this->createPostedReceipt();
        $service = app(PlasticReceiptService::class);

        $this->expectException(\RuntimeException::class);
        $service->post($receipt->id);
    }

    public function test_cancellation_reverses_posted_effects(): void
    {
        $receipt = $this->createPostedReceipt();

        $this->actingAs($this->admin)->post(route('receipts.cancel', $receipt))->assertRedirect();

        $receipt->refresh();
        $this->assertSame(DocumentStatus::Cancelled, $receipt->status);
        $this->assertSame(0, KhataEntry::query()->where('reference_id', (string) $receipt->id)->count());
        $this->assertSame(0, StockMovement::query()->where('reference_id', (string) $receipt->id)->count());
        $this->assertSame(0, StockLot::query()->where('source_receipt_id', (string) $receipt->id)->count());
    }

    public function test_cancellation_blocked_when_stock_consumed(): void
    {
        $receipt = $this->createPostedReceipt();
        $lot = StockLot::query()->where('source_receipt_id', (string) $receipt->id)->firstOrFail();

        StockMovement::query()->create([
            'lot_id' => $lot->id,
            'movement_type' => 'sorting_out',
            'qty_kg' => -1,
            'occurred_at' => now(),
            'reference_type' => 'sorting',
            'reference_id' => 'demo',
            'note' => 'consumption',
        ]);

        $response = $this->actingAs($this->admin)->post(route('receipts.cancel', $receipt));
        $response->assertSessionHasErrors('receipt');
    }

    public function test_listing_supports_search_and_pagination(): void
    {
        foreach (range(1, 3) as $i) {
            $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
                'vehicle_ref' => "TRUCK-{$i}",
            ]));
        }

        $this->actingAs($this->admin)
            ->get(route('receipts.index', ['q' => 'TRUCK-2']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('raw-material/receiving')
                ->has('receipts.data', 1));

        PlasticReceipt::query()->delete();
        foreach (range(1, 20) as $i) {
            $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
                'vehicle_ref' => "BULK-{$i}",
            ]));
        }

        $this->actingAs($this->admin)
            ->get(route('receipts.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('receipts.per_page', 15)
                ->where('receipts.total', 20));
    }

    public function test_zero_total_receipt_skips_payable_khata_but_can_post(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'paid_amount' => 0,
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'color_id' => $this->colorId('Colorful'),
                    'qty_kg' => 1,
                    'rate_per_kg' => 0,
                ],
            ],
            'post' => true,
        ]));

        $response->assertRedirect();
        $receipt = PlasticReceipt::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $receipt->status);
        $this->assertSame(0, KhataEntry::query()->where('reference_id', (string) $receipt->id)->count());
    }

    public function test_concurrent_post_attempts_only_succeed_once(): void
    {
        $create = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload());
        $receipt = PlasticReceipt::query()->firstOrFail();
        $service = app(PlasticReceiptService::class);

        $results = DB::transaction(function () use ($service, $receipt) {
            $first = null;
            $second = null;
            try {
                $first = $service->post($receipt->id);
            } catch (\Throwable $e) {
                $first = $e;
            }
            try {
                $second = $service->post($receipt->id);
            } catch (\Throwable $e) {
                $second = $e;
            }

            return [$first, $second];
        });

        $success = collect($results)->filter(fn ($r) => $r instanceof PlasticReceipt)->count();
        $failures = collect($results)->filter(fn ($r) => $r instanceof \Throwable)->count();
        $this->assertSame(1, $success);
        $this->assertSame(1, $failures);
    }

    private function createPostedReceipt(): PlasticReceipt
    {
        $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload(['post' => true]));

        return PlasticReceipt::query()->with('lines')->firstOrFail();
    }

    public function test_unsorted_line_may_omit_color(): void
    {
        $unsorted = MaterialCategory::query()->where('is_unsorted_bucket', true)->firstOrFail();

        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'lines' => [
                [
                    'category_id' => $unsorted->id,
                    'qty_kg' => 25,
                    'rate_per_kg' => 40,
                ],
            ],
        ]));

        $response->assertRedirect();
        $line = PlasticReceipt::query()->firstOrFail()->lines()->first();
        $this->assertSame('Mixed', $line->color);
    }

    public function test_sorted_line_requires_color(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'qty_kg' => 10,
                    'rate_per_kg' => 50,
                ],
            ],
        ]));

        $response->assertSessionHasErrors('lines.0.color_id');
    }

    public function test_invalid_color_id_is_rejected(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'color_id' => 999999,
                    'qty_kg' => 10,
                    'rate_per_kg' => 50,
                ],
            ],
        ]));

        $response->assertSessionHasErrors('lines.0.color_id');
    }

    public function test_validation_preserves_submitted_receipt_header(): void
    {
        $response = $this->actingAs($this->admin)->post(route('receipts.store'), $this->validPayload([
            'vehicle_ref' => 'KEEP-REF',
            'lines' => [
                [
                    'category_id' => $this->category->id,
                    'qty_kg' => 10,
                    'rate_per_kg' => 50,
                ],
            ],
        ]));

        $response->assertSessionHasErrors('lines.0.color_id');
        $response->assertSessionHasInput('vehicle_ref', 'KEEP-REF');
    }
}