<?php

namespace Tests\Feature\Mis;

use App\Models\Mis\DanaCategory;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuickMasterDataTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        User::factory()->create();
        SetupState::forgetCachedState();
    }

    public function test_authenticated_user_can_quick_add_material_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('receipts.create'))
            ->post(route('mis.quick-master.category.store'), [
                'name' => 'Inline Category',
                'is_unsorted_bucket' => false,
            ])
            ->assertRedirect(route('receipts.create'))
            ->assertSessionHas('createdCategoryId');

        $this->assertDatabaseHas('mis_material_categories', [
            'name' => 'Inline Category',
            'is_active' => 1,
        ]);
    }

    public function test_quick_add_category_rejects_duplicate_name_case_insensitive(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('receipts.create'))
            ->post(route('mis.quick-master.category.store'), [
                'name' => 'white',
                'is_unsorted_bucket' => false,
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_authenticated_user_can_quick_add_material_color(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('sorting.index'))
            ->post(route('mis.quick-master.color.store'), [
                'name' => 'Inline Pink',
                'color_code' => '#FF69B4',
            ])
            ->assertRedirect(route('sorting.index'))
            ->assertSessionHas('createdColorId');

        $this->assertDatabaseHas('mis_material_colors', [
            'name' => 'Inline Pink',
            'color_code' => '#FF69B4',
            'is_active' => 1,
        ]);
    }

    public function test_authenticated_user_can_quick_add_good_dana_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.dana-category.store'), [
                'name' => 'Washing Dana — Inline',
                'purpose' => 'good',
                'default_color' => 'Blue',
            ])
            ->assertRedirect(route('dana.production.create'))
            ->assertSessionHas('createdDanaCategoryId');

        $this->assertDatabaseHas('mis_dana_categories', [
            'name' => 'Washing Dana — Inline',
            'kind' => 'washing',
            'default_color' => 'Blue',
            'creates_dana_stock' => 1,
            'is_active' => 1,
        ]);
    }

    public function test_authenticated_user_can_quick_add_scrap_dana_category(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->from(route('dana.production.create'))
            ->post(route('mis.quick-master.dana-category.store'), [
                'name' => 'Floor sweepings',
                'purpose' => 'scrap',
            ])
            ->assertSessionHas('createdDanaCategoryId');

        $category = DanaCategory::query()->where('name', 'Floor sweepings')->first();
        $this->assertNotNull($category);
        $this->assertSame('scrap', $category->kind);
        $this->assertFalse($category->creates_dana_stock);
    }

    public function test_guest_cannot_quick_add_master_data(): void
    {
        $this->post(route('mis.quick-master.category.store'), ['name' => 'X'])->assertRedirect();
        $this->post(route('mis.quick-master.color.store'), ['name' => 'Y'])->assertRedirect();
        $this->post(route('mis.quick-master.dana-category.store'), ['name' => 'Z', 'purpose' => 'good', 'default_color' => 'X'])->assertRedirect();
    }
}