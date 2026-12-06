<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mis_sales_customer_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('mis_sales_customer_orders', 'expected_delivery_date')) {
                $table->date('expected_delivery_date')->nullable()->after('order_date');
            }
        });

        Schema::table('mis_sales_customer_order_lines', function (Blueprint $table) {
            if (! Schema::hasColumn('mis_sales_customer_order_lines', 'invoiced_kg')) {
                $table->decimal('invoiced_kg', 14, 3)->default(0)->after('qty_kg');
            }
        });

        if (! Schema::hasColumn('mis_sales_invoice_lines', 'order_line_id')) {
            Schema::table('mis_sales_invoice_lines', function (Blueprint $table) {
                $table->unsignedBigInteger('order_line_id')->nullable()->after('invoice_id');
                $table->index('order_line_id');
            });

            if (Schema::getConnection()->getDriverName() !== 'sqlite') {
                Schema::table('mis_sales_invoice_lines', function (Blueprint $table) {
                    $table->foreign('order_line_id')
                        ->references('id')
                        ->on('mis_sales_customer_order_lines')
                        ->nullOnDelete();
                });
            }
        }
    }

    public function down(): void
    {
        // Keep columns; they hold invoice-progress history.
    }
};
