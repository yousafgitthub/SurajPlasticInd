<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_dana_production_batches', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('batch_date');
            $table->foreignId('hall_id')->constrained('mis_halls');
            $table->foreignId('machine_id')->nullable()->constrained('mis_machines');
            $table->string('operator', 128)->default('');
            $table->string('shift', 32)->default('');
            $table->text('notes')->nullable();
            $table->decimal('total_input_kg', 14, 3)->default(0);
            $table->decimal('total_good_output_kg', 14, 3)->default(0);
            $table->decimal('total_waste_kg', 14, 3)->default(0);
            $table->decimal('unaccounted_kg', 14, 3)->default(0);
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'batch_date']);
            $table->index('number');
        });

        Schema::create('mis_dana_production_inputs', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('batch_id')->constrained('mis_dana_production_batches')->cascadeOnDelete();
            $table->foreignId('raw_lot_id')->constrained('mis_stock_lots');
            $table->decimal('qty_kg', 14, 3);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_dana_production_outputs', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('batch_id')->constrained('mis_dana_production_batches')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('mis_dana_categories');
            $table->string('color', 64)->default('');
            $table->decimal('qty_kg', 14, 3);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_dana_production_wastes', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('batch_id')->constrained('mis_dana_production_batches')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('mis_dana_categories');
            $table->decimal('qty_kg', 14, 3);
            $table->string('note', 500)->default('');
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_dana_purchases', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('purchase_date');
            $table->foreignId('person_id')->constrained('mis_people');
            $table->text('notes')->nullable();
            $table->decimal('total_kg', 14, 3)->default(0);
            $table->decimal('total_amount', 14, 2)->default(0);
            $table->decimal('paid_amount', 14, 2)->default(0);
            $table->decimal('outstanding_amount', 14, 2)->default(0);
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'purchase_date']);
            $table->index('person_id');
            $table->index('number');
        });

        Schema::create('mis_dana_purchase_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_id')->constrained('mis_dana_purchases')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('mis_dana_categories');
            $table->string('color', 64)->default('');
            $table->decimal('qty_kg', 14, 3);
            $table->decimal('rate_per_kg', 14, 4);
            $table->decimal('amount', 14, 2);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_dana_purchase_lines');
        Schema::dropIfExists('mis_dana_purchases');
        Schema::dropIfExists('mis_dana_production_wastes');
        Schema::dropIfExists('mis_dana_production_outputs');
        Schema::dropIfExists('mis_dana_production_inputs');
        Schema::dropIfExists('mis_dana_production_batches');
    }
};