<?php

namespace Tests\Feature\Admin;

use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MasterDataManagementTest extends TestCase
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

    public function test_staff_cannot_manage_material_colors(): void
    {
        $staff = User::factory()->create();

        $this->actingAs($staff)->get('/admin/material-colors')->assertForbidden();
    }

    public function test_admin_can_create_material_color(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/material-colors', ['name' => 'Pink', 'is_active' => true])
            ->assertRedirect(route('admin.material-colors.index'));

        $this->assertDatabaseHas('mis_material_colors', ['name' => 'Pink', 'is_active' => 1]);
    }

    public function test_duplicate_color_name_is_rejected(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/material-colors', ['name' => 'White', 'is_active' => true])
            ->assertSessionHasErrors('name');
    }

    public function test_duplicate_color_name_is_rejected_case_insensitively(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/material-colors', ['name' => 'white', 'is_active' => true])
            ->assertSessionHasErrors('name');
    }

    public function test_admin_can_create_category_with_description(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/material-categories', [
                'name' => 'Test category',
                'description' => 'For QA',
                'is_unsorted_bucket' => false,
                'is_active' => true,
            ])
            ->assertRedirect(route('admin.material-categories.index'));

        $this->assertDatabaseHas('mis_material_categories', [
            'name' => 'Test category',
            'description' => 'For QA',
        ]);
    }

    public function test_admin_can_deactivate_category(): void
    {
        $category = MaterialCategory::query()->where('name', 'Other')->firstOrFail();

        $this->actingAs($this->admin)
            ->put("/admin/material-categories/{$category->id}", [
                'name' => $category->name,
                'is_unsorted_bucket' => false,
                'is_active' => false,
            ])
            ->assertRedirect(route('admin.material-categories.index'));

        $this->assertFalse($category->fresh()->is_active);
    }

    public function test_inactive_color_not_allowed_on_receipt_submit(): void
    {
        $color = MaterialColor::query()->where('name', 'Green')->firstOrFail();
        $color->is_active = false;
        $color->save();

        $supplier = \App\Models\Mis\Person::query()->create(['name' => 'Supplier', 'phone' => '']);
        $supplier->roles()->create(['role' => 'raw_supplier']);
        $category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();

        $response = $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => '2026-11-27',
            'person_id' => $supplier->id,
            'vehicle_ref' => '',
            'notes' => '',
            'paid_amount' => 0,
            'lines' => [
                [
                    'category_id' => $category->id,
                    'color_id' => $color->id,
                    'qty_kg' => 10,
                    'rate_per_kg' => 10,
                ],
            ],
        ]);

        $response->assertSessionHasErrors('form');
    }
}