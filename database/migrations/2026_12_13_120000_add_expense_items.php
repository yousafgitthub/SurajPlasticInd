<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // mis_expense_categories / mis_expenses are MyISAM in this environment —
        // avoid DB foreign keys; enforce relationships in the application layer.
        if (Schema::hasTable('mis_expense_items') && ! Schema::hasColumn('mis_expenses', 'expense_item_id')) {
            Schema::dropIfExists('mis_expense_items');
        }

        if (! Schema::hasTable('mis_expense_items')) {
            Schema::create('mis_expense_items', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('category_id');
                $table->string('name', 128);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->unique(['category_id', 'name']);
                $table->index(['category_id', 'is_active']);
            });
        }

        if (! Schema::hasColumn('mis_expenses', 'expense_item_id')) {
            Schema::table('mis_expenses', function (Blueprint $table) {
                $table->unsignedBigInteger('expense_item_id')->nullable()->after('category_id');
                $table->index('expense_item_id');
            });
        }

        $now = now();
        $seed = [
            'exp_kitchen' => [
                'Floor Tiles',
                'Utensils',
                'Cooking Equipment',
                'Gas Cylinder',
                'Kitchen Maintenance',
                'Other',
            ],
            'exp_electricity' => [
                'Electricity Bill',
                'Wiring',
                'Switches',
                'Electrical Repairs',
            ],
            'exp_maintenance' => [
                'Building Repair',
                'Plumbing',
                'Painting',
            ],
            'exp_gas' => [
                'Gas Bill',
                'Cylinder',
            ],
            'exp_repair' => [
                'Machine Parts',
                'Service Call',
            ],
            'exp_other' => [
                'Miscellaneous',
            ],
        ];

        foreach ($seed as $legacyId => $names) {
            $categoryId = DB::table('mis_expense_categories')->where('legacy_id', $legacyId)->value('id');
            if (! $categoryId) {
                continue;
            }
            foreach ($names as $name) {
                $exists = DB::table('mis_expense_items')
                    ->where('category_id', $categoryId)
                    ->where('name', $name)
                    ->exists();
                if ($exists) {
                    continue;
                }
                DB::table('mis_expense_items')->insert([
                    'category_id' => $categoryId,
                    'name' => $name,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('mis_expenses', 'expense_item_id')) {
            Schema::table('mis_expenses', function (Blueprint $table) {
                $table->dropIndex(['expense_item_id']);
                $table->dropColumn('expense_item_id');
            });
        }
        Schema::dropIfExists('mis_expense_items');
    }
};
