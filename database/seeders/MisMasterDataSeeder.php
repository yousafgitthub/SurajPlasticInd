<?php

namespace Database\Seeders;

use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Hall;
use App\Models\Mis\Machine;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use Illuminate\Database\Seeder;

class MisMasterDataSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['legacy_id' => 'cat_unsorted', 'name' => 'Mixed / Unsorted', 'is_unsorted_bucket' => true],
            ['legacy_id' => 'cat_colorful', 'name' => 'Colorful', 'is_unsorted_bucket' => false],
            ['legacy_id' => 'cat_white', 'name' => 'White', 'is_unsorted_bucket' => false],
            ['legacy_id' => 'cat_milky', 'name' => 'Milky', 'is_unsorted_bucket' => false],
            ['legacy_id' => 'cat_other', 'name' => 'Other', 'is_unsorted_bucket' => false],
        ];

        foreach ($categories as $category) {
            MaterialCategory::query()->firstOrCreate(
                ['legacy_id' => $category['legacy_id']],
                [
                    'name' => $category['name'],
                    'is_unsorted_bucket' => $category['is_unsorted_bucket'],
                    'is_active' => true,
                ],
            );
        }

        $colors = [
            ['legacy_id' => 'color_white', 'name' => 'White'],
            ['legacy_id' => 'color_colorful', 'name' => 'Colorful'],
            ['legacy_id' => 'color_milky', 'name' => 'Milky'],
            ['legacy_id' => 'color_mixed', 'name' => 'Mixed'],
            ['legacy_id' => 'color_natural', 'name' => 'Natural'],
            ['legacy_id' => 'color_green', 'name' => 'Green'],
            ['legacy_id' => 'color_blue', 'name' => 'Blue'],
        ];

        foreach ($colors as $color) {
            MaterialColor::query()->firstOrCreate(
                ['legacy_id' => $color['legacy_id']],
                ['name' => $color['name'], 'is_active' => true],
            );
        }

        $halls = [
            ['legacy_id' => 'hall_a', 'name' => 'Hall A'],
            ['legacy_id' => 'hall_b', 'name' => 'Hall B'],
            ['legacy_id' => 'hall_c', 'name' => 'Hall C'],
        ];

        foreach ($halls as $hall) {
            Hall::query()->firstOrCreate(
                ['legacy_id' => $hall['legacy_id']],
                ['name' => $hall['name'], 'is_active' => true],
            );
        }

        $hallIdsByLegacy = Hall::query()->pluck('id', 'legacy_id');

        $machines = [
            ['legacy_id' => 'mach_1', 'name' => 'Dana Machine 1', 'hall_legacy' => 'hall_a'],
            ['legacy_id' => 'mach_2', 'name' => 'Dana Machine 2', 'hall_legacy' => 'hall_a'],
            ['legacy_id' => 'mach_3', 'name' => 'Dana Machine 3', 'hall_legacy' => 'hall_b'],
            ['legacy_id' => 'mach_4', 'name' => 'Dana Machine 4', 'hall_legacy' => 'hall_c'],
            ['legacy_id' => 'mach_bag_1', 'name' => 'Bag Machine 1', 'hall_legacy' => 'hall_a'],
            ['legacy_id' => 'mach_bag_2', 'name' => 'Bag Machine 2', 'hall_legacy' => 'hall_b'],
        ];

        foreach ($machines as $machine) {
            Machine::query()->firstOrCreate(
                ['legacy_id' => $machine['legacy_id']],
                [
                    'name' => $machine['name'],
                    'hall_id' => $hallIdsByLegacy[$machine['hall_legacy']],
                    'is_active' => true,
                ],
            );
        }

        $danaCategories = [
            [
                'legacy_id' => 'dana_washing_white',
                'name' => 'Washing Dana — White',
                'kind' => 'washing',
                'default_color' => 'White',
                'creates_dana_stock' => true,
            ],
            [
                'legacy_id' => 'dana_washing_colorful',
                'name' => 'Washing Dana — Colorful',
                'kind' => 'washing',
                'default_color' => 'Colorful',
                'creates_dana_stock' => true,
            ],
            [
                'legacy_id' => 'dana_self_waste',
                'name' => 'Self-Waste Dana',
                'kind' => 'self_waste',
                'default_color' => 'Self-Waste',
                'creates_dana_stock' => true,
            ],
            [
                'legacy_id' => 'dana_scrap',
                'name' => 'Scrap / Waste',
                'kind' => 'scrap',
                'default_color' => 'Scrap',
                'creates_dana_stock' => false,
            ],
        ];

        foreach ($danaCategories as $danaCategory) {
            DanaCategory::query()->firstOrCreate(
                ['legacy_id' => $danaCategory['legacy_id']],
                [
                    'name' => $danaCategory['name'],
                    'kind' => $danaCategory['kind'],
                    'default_color' => $danaCategory['default_color'],
                    'creates_dana_stock' => $danaCategory['creates_dana_stock'],
                    'is_active' => true,
                ],
            );
        }

        $bagProducts = [
            ['legacy_id' => 'prod_suraj', 'name' => 'Suraj'],
            ['legacy_id' => 'prod_light_start', 'name' => 'Light Start'],
            ['legacy_id' => 'prod_abha', 'name' => 'Abha'],
            ['legacy_id' => 'prod_crystal', 'name' => 'Crystal'],
        ];

        foreach ($bagProducts as $bagProduct) {
            BagProduct::query()->firstOrCreate(
                ['legacy_id' => $bagProduct['legacy_id']],
                ['name' => $bagProduct['name'], 'is_active' => true],
            );
        }

        $expenseCategories = [
            ['legacy_id' => 'exp_electricity', 'name' => 'Electricity'],
            ['legacy_id' => 'exp_gas', 'name' => 'Gas'],
            ['legacy_id' => 'exp_repair', 'name' => 'Machine repair'],
            ['legacy_id' => 'exp_kitchen', 'name' => 'Kitchen'],
            ['legacy_id' => 'exp_maintenance', 'name' => 'Maintenance'],
            ['legacy_id' => 'exp_other', 'name' => 'Other'],
        ];

        foreach ($expenseCategories as $expenseCategory) {
            ExpenseCategory::query()->firstOrCreate(
                ['legacy_id' => $expenseCategory['legacy_id']],
                ['name' => $expenseCategory['name'], 'is_active' => true],
            );
        }
    }
}