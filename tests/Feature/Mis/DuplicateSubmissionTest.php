<?php

namespace Tests\Feature\Mis;

use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\User;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class DuplicateSubmissionTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Person $supplier;

    private MaterialCategory $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
    }

    public function test_same_idempotency_key_does_not_create_a_second_receipt(): void
    {
        $key = (string) Str::uuid();
        $payload = $this->payload();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $payload)
            ->assertRedirect();

        $this->assertSame(1, PlasticReceipt::query()->count());
        $first = PlasticReceipt::query()->firstOrFail();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $payload)
            ->assertRedirect();

        $this->assertSame(1, PlasticReceipt::query()->count());
        $this->assertSame($first->id, PlasticReceipt::query()->firstOrFail()->id);
    }

    public function test_different_idempotency_keys_create_separate_receipts(): void
    {
        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => (string) Str::uuid()])
            ->post(route('receipts.store'), $this->payload())
            ->assertRedirect();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => (string) Str::uuid()])
            ->post(route('receipts.store'), $this->payload(['vehicle_ref' => 'XYZ-9']))
            ->assertRedirect();

        $this->assertSame(2, PlasticReceipt::query()->count());
    }

    public function test_reusing_a_key_with_a_different_payload_is_rejected(): void
    {
        $key = (string) Str::uuid();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $this->payload())
            ->assertRedirect();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $this->payload(['vehicle_ref' => 'CHANGED']))
            ->assertStatus(409);

        $this->assertSame(1, PlasticReceipt::query()->count());
    }

    public function test_requests_without_an_idempotency_key_still_save(): void
    {
        $this->actingAs($this->admin)
            ->post(route('receipts.store'), $this->payload())
            ->assertRedirect();

        $this->assertSame(1, PlasticReceipt::query()->count());
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'receipt_date' => '2026-12-06',
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'ABC-123',
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $this->category->id,
                'color_id' => MaterialColor::query()->where('name', 'Green')->firstOrFail()->id,
                'qty_kg' => 100,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ], $overrides);
    }
}
