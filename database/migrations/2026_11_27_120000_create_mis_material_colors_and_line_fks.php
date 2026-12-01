<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_material_colors', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique('name');
        });

        $now = now();
        foreach ([
            ['legacy_id' => 'color_white', 'name' => 'White'],
            ['legacy_id' => 'color_colorful', 'name' => 'Colorful'],
            ['legacy_id' => 'color_milky', 'name' => 'Milky'],
            ['legacy_id' => 'color_mixed', 'name' => 'Mixed'],
            ['legacy_id' => 'color_natural', 'name' => 'Natural'],
            ['legacy_id' => 'color_green', 'name' => 'Green'],
            ['legacy_id' => 'color_blue', 'name' => 'Blue'],
        ] as $color) {
            DB::table('mis_material_colors')->insert([
                'legacy_id' => $color['legacy_id'],
                'name' => $color['name'],
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        Schema::table('mis_plastic_receipt_lines', function (Blueprint $table) {
            $table->foreignId('color_id')->nullable()->after('category_id')->constrained('mis_material_colors');
        });

        Schema::table('mis_sorting_output_lines', function (Blueprint $table) {
            $table->foreignId('color_id')->nullable()->after('category_id')->constrained('mis_material_colors');
        });

        $colorsByName = DB::table('mis_material_colors')->pluck('id', 'name');

        DB::table('mis_plastic_receipt_lines')
            ->select(['id', 'color'])
            ->orderBy('id')
            ->chunkById(200, function ($lines) use ($colorsByName) {
                foreach ($lines as $line) {
                    $name = trim((string) $line->color);
                    if ($name === '') {
                        continue;
                    }
                    $colorId = $colorsByName[$name]
                        ?? DB::table('mis_material_colors')
                            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
                            ->value('id');
                    if ($colorId) {
                        DB::table('mis_plastic_receipt_lines')->where('id', $line->id)->update(['color_id' => $colorId]);
                    }
                }
            });

        DB::table('mis_sorting_output_lines')
            ->select(['id', 'color'])
            ->orderBy('id')
            ->chunkById(200, function ($lines) use ($colorsByName) {
                foreach ($lines as $line) {
                    $name = trim((string) $line->color);
                    if ($name === '') {
                        continue;
                    }
                    $colorId = $colorsByName[$name]
                        ?? DB::table('mis_material_colors')
                            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
                            ->value('id');
                    if ($colorId) {
                        DB::table('mis_sorting_output_lines')->where('id', $line->id)->update(['color_id' => $colorId]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('mis_sorting_output_lines', function (Blueprint $table) {
            $table->dropConstrainedForeignId('color_id');
        });

        Schema::table('mis_plastic_receipt_lines', function (Blueprint $table) {
            $table->dropConstrainedForeignId('color_id');
        });

        Schema::dropIfExists('mis_material_colors');
    }
};