<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('mis_dana_purchase_lines', 'qty_bags')) {
            Schema::table('mis_dana_purchase_lines', function (Blueprint $table) {
                $table->unsignedInteger('qty_bags')->default(0)->after('color');
            });
        }

        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            return;
        }

        Schema::table('mis_dana_production_batches', function (Blueprint $table) {
            $table->dropForeign(['machine_id']);
        });

        DB::statement('ALTER TABLE mis_dana_production_batches MODIFY machine_id BIGINT UNSIGNED NULL');

        Schema::table('mis_dana_production_batches', function (Blueprint $table) {
            $table->foreign('machine_id')->references('id')->on('mis_machines')->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('mis_dana_purchase_lines', 'qty_bags')) {
            Schema::table('mis_dana_purchase_lines', function (Blueprint $table) {
                $table->dropColumn('qty_bags');
            });
        }
    }
};
