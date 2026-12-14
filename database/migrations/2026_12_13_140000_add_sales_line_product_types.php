<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('mis_sales_customer_order_lines', 'line_type')) {
            Schema::table('mis_sales_customer_order_lines', function (Blueprint $table) {
                $table->string('line_type', 16)->default('bag')->after('order_id');
                $table->unsignedBigInteger('dana_category_id')->nullable()->after('product_id');
                $table->string('color', 64)->nullable()->after('dana_category_id');
                $table->index(['line_type', 'dana_category_id']);
            });
        }

        if (! Schema::hasColumn('mis_sales_invoice_lines', 'line_type')) {
            Schema::table('mis_sales_invoice_lines', function (Blueprint $table) {
                $table->string('line_type', 16)->default('bag')->after('order_line_id');
                $table->unsignedBigInteger('dana_category_id')->nullable()->after('product_id');
                $table->string('color', 64)->nullable()->after('dana_category_id');
                $table->index(['line_type', 'dana_category_id']);
            });
        }

        $this->makeProductIdNullable('mis_sales_customer_order_lines');
        $this->makeProductIdNullable('mis_sales_invoice_lines');
    }

    public function down(): void
    {
        // Additive migration — keep columns so historical Dana lines remain readable.
    }

    private function makeProductIdNullable(string $table): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'sqlite') {
            // RefreshDatabase tests rebuild from scratch; SQLite accepts null inserts once
            // the application layer stops requiring product_id. Skip FK surgery here.
            return;
        }

        $fk = DB::selectOne(
            'SELECT CONSTRAINT_NAME AS name
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND COLUMN_NAME = ?
               AND REFERENCED_TABLE_NAME IS NOT NULL
             LIMIT 1',
            [$table, 'product_id']
        );

        if ($fk !== null) {
            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->dropForeign(['product_id']);
            });
        }

        $column = DB::selectOne("SHOW COLUMNS FROM {$table} WHERE Field = 'product_id'");
        if ($column !== null && strtoupper((string) $column->Null) === 'NO') {
            DB::statement("ALTER TABLE {$table} MODIFY product_id BIGINT UNSIGNED NULL");
        }

        $fkAfter = DB::selectOne(
            'SELECT CONSTRAINT_NAME AS name
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND COLUMN_NAME = ?
               AND REFERENCED_TABLE_NAME IS NOT NULL
             LIMIT 1',
            [$table, 'product_id']
        );

        if ($fkAfter === null) {
            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->foreign('product_id')->references('id')->on('mis_bag_products')->nullOnDelete();
            });
        }
    }
};
