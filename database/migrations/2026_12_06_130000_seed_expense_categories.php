<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();
        $categories = [
            ['legacy_id' => 'exp_electricity', 'name' => 'Electricity'],
            ['legacy_id' => 'exp_gas', 'name' => 'Gas'],
            ['legacy_id' => 'exp_repair', 'name' => 'Machine repair'],
            ['legacy_id' => 'exp_kitchen', 'name' => 'Kitchen'],
            ['legacy_id' => 'exp_maintenance', 'name' => 'Maintenance'],
            ['legacy_id' => 'exp_other', 'name' => 'Other'],
        ];

        foreach ($categories as $category) {
            $exists = DB::table('mis_expense_categories')->where('legacy_id', $category['legacy_id'])->exists();
            if ($exists) {
                continue;
            }

            DB::table('mis_expense_categories')->insert([
                'legacy_id' => $category['legacy_id'],
                'name' => $category['name'],
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        // Keep categories; they may already have expenses attached.
    }
};
