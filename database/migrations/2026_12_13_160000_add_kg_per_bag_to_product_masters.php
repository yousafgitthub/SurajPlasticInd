<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mis_bag_products', function (Blueprint $table) {
            $table->decimal('kg_per_bag', 14, 3)->nullable()->after('name');
        });

        Schema::table('mis_dana_categories', function (Blueprint $table) {
            $table->decimal('kg_per_bag', 14, 3)->nullable()->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('mis_bag_products', function (Blueprint $table) {
            $table->dropColumn('kg_per_bag');
        });

        Schema::table('mis_dana_categories', function (Blueprint $table) {
            $table->dropColumn('kg_per_bag');
        });
    }
};
