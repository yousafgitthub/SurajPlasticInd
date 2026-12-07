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

        $machineFk = DB::selectOne(
            "SELECT CONSTRAINT_NAME AS name
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'mis_dana_production_batches'
               AND COLUMN_NAME = 'machine_id'
               AND REFERENCED_TABLE_NAME IS NOT NULL
             LIMIT 1"
        );

        if ($machineFk !== null) {
            Schema::table('mis_dana_production_batches', function (Blueprint $table) {
                $table->dropForeign(['machine_id']);
            });
        }

        $machineColumn = DB::selectOne(
            "SHOW COLUMNS FROM mis_dana_production_batches WHERE Field = 'machine_id'"
        );

        if ($machineColumn !== null && strtoupper((string) $machineColumn->Null) === 'NO') {
            DB::statement('ALTER TABLE mis_dana_production_batches MODIFY machine_id BIGINT UNSIGNED NULL');
        }

        $machineFkAfter = DB::selectOne(
            "SELECT CONSTRAINT_NAME AS name
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'mis_dana_production_batches'
               AND COLUMN_NAME = 'machine_id'
               AND REFERENCED_TABLE_NAME IS NOT NULL
             LIMIT 1"
        );

        if ($machineFkAfter === null) {
            Schema::table('mis_dana_production_batches', function (Blueprint $table) {
                $table->foreign('machine_id')->references('id')->on('mis_machines')->nullOnDelete();
            });
        }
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
