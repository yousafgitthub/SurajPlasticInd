<?php

namespace Tests\Feature\Security;

use App\Enums\UserRole;
use App\Http\Middleware\PreventDuplicateMutations;
use App\Models\Mis\BagProduct;
use App\Models\Mis\Expense;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\IdempotencyKey;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\StockLot;
use App\Models\User;
use App\Support\Mis\FinishedLotService;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase8SecurityTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        SetupState::forgetCachedState();
    }

    public function test_staff_cannot_update_company_settings(): void
    {
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)
            ->put('/settings', [
                'company_name' => 'Hijacked Name',
                'company_address' => 'Nowhere',
                'company_phone' => '000',
                'receipt_language' => 'en',
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('mis_app_settings', [
            'setting_key' => 'company_name',
            'setting_value' => 'Hijacked Name',
        ]);
    }

    public function test_staff_can_view_company_settings(): void
    {
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('settings'));
    }

    public function test_admin_can_update_company_settings(): void
    {
        $this->actingAs($this->admin)
            ->put('/settings', [
                'company_name' => 'New Suraj Plastic Industry',
                'company_address' => 'Hayatabad',
                'company_phone' => '0319-3877767',
                'receipt_language' => 'en',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('mis_app_settings', [
            'setting_key' => 'company_address',
            'setting_value' => 'Hayatabad',
        ]);
    }

    public function test_staff_cannot_import_factory_local_storage(): void
    {
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)
            ->post(route('mis.factory-store.import'), [
                'expenses' => [[
                    'id' => 'expense_browser_x',
                    'date' => '2026-12-01',
                    'amount' => 99,
                    'status' => 'posted',
                    'categoryName' => 'Kitchen',
                ]],
                'payrolls' => [],
            ])
            ->assertForbidden();

        $this->assertSame(0, Expense::query()->count());
    }

    public function test_last_administrator_cannot_be_deactivated(): void
    {
        $this->actingAs($this->admin)
            ->put('/admin/users/'.$this->admin->id, [
                'name' => $this->admin->name,
                'email' => $this->admin->email,
                'role' => UserRole::Admin->value,
                'is_active' => false,
            ])
            ->assertSessionHasErrors('role');

        $this->assertTrue($this->admin->fresh()->is_active);
        $this->assertTrue($this->admin->fresh()->isAdmin());
    }

    public function test_last_administrator_cannot_be_demoted(): void
    {
        $this->actingAs($this->admin)
            ->put('/admin/users/'.$this->admin->id, [
                'name' => $this->admin->name,
                'email' => $this->admin->email,
                'role' => UserRole::Staff->value,
                'is_active' => true,
            ])
            ->assertSessionHasErrors('role');

        $this->assertTrue($this->admin->fresh()->isAdmin());
    }

    public function test_another_admin_can_be_demoted_when_one_active_admin_remains(): void
    {
        $second = User::factory()->admin()->create(['email' => 'second-admin@example.com']);

        $this->actingAs($this->admin)
            ->put('/admin/users/'.$second->id, [
                'name' => $second->name,
                'email' => $second->email,
                'role' => UserRole::Staff->value,
                'is_active' => true,
            ])
            ->assertRedirect(route('admin.users.index'));

        $this->assertFalse($second->fresh()->isAdmin());
        $this->assertTrue($this->admin->fresh()->isAdmin());
    }

    public function test_concurrent_last_admin_changes_keep_one_administrator(): void
    {
        $second = User::factory()->admin()->create(['email' => 'peer-admin@example.com']);

        $this->actingAs($this->admin)
            ->put('/admin/users/'.$second->id, [
                'name' => $second->name,
                'email' => $second->email,
                'role' => UserRole::Staff->value,
                'is_active' => true,
            ])
            ->assertRedirect();

        $this->actingAs($this->admin)
            ->put('/admin/users/'.$this->admin->id, [
                'name' => $this->admin->name,
                'email' => $this->admin->email,
                'role' => UserRole::Staff->value,
                'is_active' => true,
            ])
            ->assertSessionHasErrors('role');

        $this->assertSame(1, User::query()->where('role', UserRole::Admin)->where('is_active', true)->count());
    }

    public function test_duplicate_stock_lot_identity_is_rejected(): void
    {
        $product = BagProduct::query()->firstOrFail();
        $service = app(FinishedLotService::class);
        $first = $service->findOrCreate($product->id, Carbon::parse('2026-12-08 10:00:00'));
        $second = $service->findOrCreate($product->id, Carbon::parse('2026-12-08 11:00:00'));

        $this->assertSame($first->id, $second->id);
        $this->assertSame(1, StockLot::query()->where('stock_kind', 'finished')->where('product_id', $product->id)->count());

        $this->expectException(UniqueConstraintViolationException::class);
        StockLot::query()->create([
            'lot_identity' => $first->lot_identity,
            'stock_kind' => 'finished',
            'product_id' => $product->id,
        ]);
    }

    public function test_stale_idempotency_key_does_not_post_a_duplicate_receipt(): void
    {
        $key = (string) Str::uuid();
        $payload = $this->receiptPayload();
        $hash = hash('sha256', 'POST|raw-material/receiving|'.json_encode($payload));

        IdempotencyKey::query()->create([
            'user_id' => $this->admin->id,
            'key' => $key,
            'method' => 'POST',
            'path' => '/raw-material/receiving',
            'payload_hash' => $hash,
            'status' => 'processing',
        ]);

        $this->travel(PreventDuplicateMutations::PROCESSING_TTL_MINUTES + 1)->minutes();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $payload)
            ->assertStatus(409);

        $this->assertSame(0, PlasticReceipt::query()->count());
        $this->assertSame('abandoned', IdempotencyKey::query()->where('key', $key)->value('status'));

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => (string) Str::uuid()])
            ->post(route('receipts.store'), $payload)
            ->assertRedirect();

        $this->assertSame(1, PlasticReceipt::query()->count());
    }

    public function test_completed_idempotency_key_still_replays_without_a_second_post(): void
    {
        $key = (string) Str::uuid();
        $payload = $this->receiptPayload();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $payload)
            ->assertRedirect();

        $this->actingAs($this->admin)
            ->withHeaders(['Idempotency-Key' => $key])
            ->post(route('receipts.store'), $payload)
            ->assertRedirect();

        $this->assertSame(1, PlasticReceipt::query()->count());
    }

    public function test_expense_and_report_html_does_not_render_raw_markup(): void
    {
        $category = ExpenseCategory::query()->where('legacy_id', 'exp_electricity')->firstOrFail();
        $hall = Hall::query()->where('legacy_id', 'hall_a')->firstOrFail();

        $this->actingAs($this->admin)->post(route('people.expenses.store'), [
            'expense_date' => '2026-12-08',
            'category_id' => $category->id,
            'hall_ref' => (string) $hall->id,
            'amount' => 100,
            'payment_method' => 'cash',
            'payment_status' => 'paid',
            'description' => '<script>alert("xss")</script> & "quoted"',
            'post' => true,
        ])->assertRedirect();

        $this->actingAs($this->admin)
            ->get(route('people.expenses.index'))
            ->assertOk()
            ->assertDontSee('<script>alert("xss")</script>', false)
            ->assertInertia(fn ($page) => $page
                ->where('expenses.data.0.description', '<script>alert("xss")</script> & "quoted"'));

        $this->actingAs($this->admin)
            ->get(route('reports.expenses'))
            ->assertOk()
            ->assertDontSee('<script>alert("xss")</script>', false);
    }

    public function test_security_headers_are_present_and_hsts_is_off_on_http(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeaderMissing('Strict-Transport-Security');
    }

    public function test_staff_factory_routes_remain_available(): void
    {
        $staff = User::factory()->create(['role' => UserRole::Staff]);

        $this->actingAs($staff)->get('/')->assertOk();
        $this->actingAs($staff)->get('/people/expenses')->assertOk();
        $this->actingAs($staff)->get('/sales/payments')->assertOk();
        $this->actingAs($staff)->get('/people/khata')->assertOk();
        $this->actingAs($staff)->get('/reports')->assertOk();
        $this->actingAs($staff)->get('/enquiries')->assertOk();
        $this->actingAs($staff)->get('/admin/users')->assertForbidden();
    }

    /** @return array<string, mixed> */
    private function receiptPayload(): array
    {
        $supplier = Person::query()->create(['name' => 'Security Supplier', 'phone' => '0300']);
        $supplier->roles()->create(['role' => 'raw_supplier']);

        return [
            'receipt_date' => '2026-12-08',
            'person_id' => $supplier->id,
            'vehicle_ref' => 'SEC-1',
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => MaterialCategory::query()->where('name', 'Colorful')->firstOrFail()->id,
                'color_id' => MaterialColor::query()->where('name', 'Green')->firstOrFail()->id,
                'qty_kg' => 40,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ];
    }
}
