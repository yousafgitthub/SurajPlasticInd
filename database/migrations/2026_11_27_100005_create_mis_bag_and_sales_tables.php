<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_bag_production_batches', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('batch_date');
            $table->foreignId('product_id')->constrained('mis_bag_products');
            $table->foreignId('hall_id')->constrained('mis_halls');
            $table->foreignId('machine_id')->constrained('mis_machines');
            $table->string('operator', 128)->default('');
            $table->string('shift', 32)->default('');
            $table->text('notes')->nullable();
            $table->decimal('finished_kg', 14, 3)->default(0);
            $table->decimal('waste_kg', 14, 3)->default(0);
            $table->decimal('total_dana_kg', 14, 3)->default(0);
            $table->decimal('unaccounted_kg', 14, 3)->default(0);
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'batch_date']);
            $table->index('number');
        });

        Schema::create('mis_bag_production_inputs', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('batch_id')->constrained('mis_bag_production_batches')->cascadeOnDelete();
            $table->foreignId('dana_lot_id')->constrained('mis_stock_lots');
            $table->decimal('qty_kg', 14, 3);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_sales_customer_orders', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('order_date');
            $table->foreignId('person_id')->constrained('mis_people');
            $table->text('notes')->nullable();
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('discount', 14, 2)->default(0);
            $table->decimal('total_amount', 14, 2)->default(0);
            $table->decimal('total_kg', 14, 3)->default(0);
            $table->string('fulfilment_status', 16)->default('open');
            $table->string('payment_status', 16)->default('unpaid');
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'order_date']);
            $table->index('person_id');
            $table->index('number');
        });

        Schema::create('mis_sales_customer_order_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('mis_sales_customer_orders')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('mis_bag_products')->nullOnDelete();
            $table->decimal('qty_kg', 14, 3);
            $table->decimal('rate_per_kg', 14, 4);
            $table->decimal('amount', 14, 2);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_sales_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('invoice_date');
            $table->foreignId('person_id')->constrained('mis_people');
            $table->foreignId('order_id')->nullable()->constrained('mis_sales_customer_orders')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('discount', 14, 2)->default(0);
            $table->decimal('total_amount', 14, 2)->default(0);
            $table->decimal('total_kg', 14, 3)->default(0);
            $table->decimal('received_amount', 14, 2)->default(0);
            $table->decimal('outstanding_amount', 14, 2)->default(0);
            $table->string('payment_status', 16)->default('unpaid');
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'invoice_date']);
            $table->index('person_id');
            $table->index('number');
        });

        Schema::create('mis_sales_invoice_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained('mis_sales_invoices')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('mis_bag_products')->nullOnDelete();
            $table->decimal('qty_kg', 14, 3);
            $table->decimal('rate_per_kg', 14, 4);
            $table->decimal('amount', 14, 2);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_payment_documents', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('payment_date');
            $table->foreignId('person_id')->constrained('mis_people');
            $table->string('direction', 8);
            $table->decimal('amount', 14, 2);
            $table->string('method', 24)->default('cash');
            $table->string('reference', 128)->default('');
            $table->text('notes')->nullable();
            $table->decimal('unallocated_amount', 14, 2)->default(0);
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'payment_date']);
            $table->index('person_id');
            $table->index('number');
        });

        Schema::create('mis_payment_allocations', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('payment_document_id')->constrained('mis_payment_documents')->cascadeOnDelete();
            $table->string('target_type', 48);
            $table->string('target_id', 64);
            $table->decimal('amount', 14, 2);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
            $table->index(['target_type', 'target_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_payment_allocations');
        Schema::dropIfExists('mis_payment_documents');
        Schema::dropIfExists('mis_sales_invoice_lines');
        Schema::dropIfExists('mis_sales_invoices');
        Schema::dropIfExists('mis_sales_customer_order_lines');
        Schema::dropIfExists('mis_sales_customer_orders');
        Schema::dropIfExists('mis_bag_production_inputs');
        Schema::dropIfExists('mis_bag_production_batches');
    }
};