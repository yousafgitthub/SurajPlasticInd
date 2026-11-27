<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_sorting_batches', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number');
            $table->date('batch_date');
            $table->foreignId('source_lot_id')->constrained('mis_stock_lots');
            $table->string('source_receipt_id', 64);
            $table->string('hall', 64)->default('');
            $table->string('operator', 128)->default('');
            $table->text('notes')->nullable();
            $table->decimal('input_kg', 14, 3);
            $table->decimal('unsorted_remainder_kg', 14, 3)->default(0);
            $table->string('status', 16);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'batch_date']);
            $table->index('source_receipt_id');
            $table->index('number');
        });

        Schema::create('mis_sorting_output_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sorting_batch_id')->constrained('mis_sorting_batches')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('mis_material_categories');
            $table->string('color', 64);
            $table->decimal('qty_kg', 14, 3);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_sorting_output_lines');
        Schema::dropIfExists('mis_sorting_batches');
    }
};