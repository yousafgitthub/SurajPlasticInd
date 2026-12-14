<?php

namespace Tests\Feature\Admin;

use App\Enums\UserRole;
use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\User;
use App\Support\SetupState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PackagingConfigurationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        SetupState::forgetCachedState();
    }

    public function test_admin_packaging_page_lists_masters(): void
    {
        $admin = User::factory()->admin()->create();
        $product = BagProduct::query()->create(['name' => 'PP Bag', 'is_active' => true]);
        $category = DanaCategory::query()->create([
            'name' => 'Washed Dana',
            'kind' => 'washing',
            'default_color' => 'Natural',
            'creates_dana_stock' => true,
            'is_active' => true,
        ]);

        $this->actingAs($admin)
            ->get('/admin/packaging')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Packaging/Edit')
                ->has('packaging.bagProducts', 1)
                ->where('packaging.bagProducts.0.id', $product->id)
                ->where('packaging.bagProducts.0.kgPerBag', null)
                ->has('packaging.danaCategories', 1)
                ->where('packaging.danaCategories.0.id', $category->id));
    }

    public function test_admin_can_save_update_and_clear_kg_per_bag(): void
    {
        $admin = User::factory()->admin()->create();
        $product = BagProduct::query()->create(['name' => 'HD Bag', 'is_active' => true]);
        $category = DanaCategory::query()->create([
            'name' => 'Scrap Dana',
            'kind' => 'scrap',
            'default_color' => '',
            'creates_dana_stock' => true,
            'is_active' => true,
        ]);

        $this->actingAs($admin)
            ->put('/admin/packaging', [
                'bag_products' => [
                    ['id' => $product->id, 'kg_per_bag' => 25],
                ],
                'dana_categories' => [
                    ['id' => $category->id, 'kg_per_bag' => 30],
                ],
            ])
            ->assertRedirect();

        $this->assertSame(25.0, (float) $product->fresh()->kg_per_bag);
        $this->assertSame(30.0, (float) $category->fresh()->kg_per_bag);

        $this->actingAs($admin)
            ->put('/admin/packaging', [
                'bag_products' => [
                    ['id' => $product->id, 'kg_per_bag' => 28],
                ],
                'dana_categories' => [
                    ['id' => $category->id, 'kg_per_bag' => 30],
                ],
            ])
            ->assertRedirect();

        $this->assertSame(28.0, (float) $product->fresh()->kg_per_bag);

        $this->actingAs($admin)
            ->put('/admin/packaging', [
                'bag_products' => [
                    ['id' => $product->id, 'kg_per_bag' => null],
                ],
                'dana_categories' => [
                    ['id' => $category->id, 'kg_per_bag' => ''],
                ],
            ])
            ->assertRedirect();

        $this->assertNull($product->fresh()->kg_per_bag);
        $this->assertNull($category->fresh()->kg_per_bag);
    }

    public function test_zero_and_negative_kg_per_bag_are_rejected(): void
    {
        $admin = User::factory()->admin()->create();
        $product = BagProduct::query()->create(['name' => 'Bag A', 'is_active' => true]);
        $category = DanaCategory::query()->create([
            'name' => 'Dana A',
            'kind' => 'washing',
            'default_color' => '',
            'creates_dana_stock' => true,
            'is_active' => true,
        ]);

        $this->actingAs($admin)
            ->from('/admin/packaging')
            ->put('/admin/packaging', [
                'bag_products' => [
                    ['id' => $product->id, 'kg_per_bag' => 0],
                ],
                'dana_categories' => [
                    ['id' => $category->id, 'kg_per_bag' => null],
                ],
            ])
            ->assertRedirect('/admin/packaging')
            ->assertSessionHasErrors('bag_products.0.kg_per_bag');

        $this->actingAs($admin)
            ->from('/admin/packaging')
            ->put('/admin/packaging', [
                'bag_products' => [
                    ['id' => $product->id, 'kg_per_bag' => -5],
                ],
                'dana_categories' => [
                    ['id' => $category->id, 'kg_per_bag' => null],
                ],
            ])
            ->assertRedirect('/admin/packaging')
            ->assertSessionHasErrors('bag_products.0.kg_per_bag');

        $this->assertNull($product->fresh()->kg_per_bag);
    }

    public function test_staff_cannot_open_or_update_packaging(): void
    {
        User::factory()->admin()->create();
        SetupState::forgetCachedState();
        $staff = User::factory()->create(['role' => UserRole::Staff]);
        $product = BagProduct::query()->create(['name' => 'Bag B', 'is_active' => true]);
        $category = DanaCategory::query()->create([
            'name' => 'Dana B',
            'kind' => 'washing',
            'default_color' => '',
            'creates_dana_stock' => true,
            'is_active' => true,
        ]);

        $this->actingAs($staff)->get('/admin/packaging')->assertForbidden();

        $this->actingAs($staff)
            ->put('/admin/packaging', [
                'bag_products' => [
                    ['id' => $product->id, 'kg_per_bag' => 25],
                ],
                'dana_categories' => [
                    ['id' => $category->id, 'kg_per_bag' => 30],
                ],
            ])
            ->assertForbidden();

        $this->assertNull($product->fresh()->kg_per_bag);
    }

    public function test_bag_mode_helper_requires_active_positive_weight(): void
    {
        $active = BagProduct::query()->create(['name' => 'Active', 'kg_per_bag' => 25, 'is_active' => true]);
        $inactive = BagProduct::query()->create(['name' => 'Inactive', 'kg_per_bag' => 25, 'is_active' => false]);
        $blank = BagProduct::query()->create(['name' => 'Blank', 'kg_per_bag' => null, 'is_active' => true]);

        $this->assertSame(25.0, $active->bagModeKgPerBag());
        $this->assertNull($inactive->bagModeKgPerBag());
        $this->assertNull($blank->bagModeKgPerBag());
    }

    public function test_sales_product_options_expose_kg_per_bag(): void
    {
        $admin = User::factory()->admin()->create();
        BagProduct::query()->create(['name' => 'Sale Bag', 'kg_per_bag' => 25, 'is_active' => true]);

        $this->actingAs($admin)
            ->get('/sales/orders/new')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('products.0.kgPerBag', fn ($value) => (float) $value === 25.0));
    }
}
