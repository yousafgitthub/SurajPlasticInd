<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_stock_lots', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('stock_kind', 32);
            $table->foreignId('person_id')->nullable()->constrained('mis_people')->nullOnDelete();
            $table->unsignedBigInteger('category_id')->nullable();
            $table->string('color', 64)->default('');
            $table->string('sorted_state', 16)->nullable();
            $table->string('dana_source', 32)->nullable();
            $table->unsignedBigInteger('product_id')->nullable();
            $table->unsignedBigInteger('waste_type_id')->nullable();
            $table->decimal('available_kg', 14, 3)->default(0);
            $table->decimal('avg_rate', 14, 4)->default(0);
            $table->string('source_receipt_id', 64)->nullable();
            $table->string('source_batch_id', 64)->nullable();
            $table->unsignedBigInteger('hall_id')->nullable();
            $table->timestamp('last_movement_at')->nullable();
            $table->timestamps();
            $table->index(['stock_kind', 'category_id', 'color']);
            $table->index(['stock_kind', 'product_id']);
            $table->index('person_id');
        });

        Schema::create('mis_stock_movements', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('lot_id')->constrained('mis_stock_lots');
            $table->string('movement_type', 48);
            $table->decimal('qty_kg', 14, 3);
            $table->timestamp('occurred_at');
            $table->string('reference_type', 48);
            $table->string('reference_id', 64);
            $table->string('note', 500)->default('');
            $table->timestamps();
            $table->index(['reference_type', 'reference_id']);
            $table->index('occurred_at');
        });

        Schema::create('mis_khata_entries', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('person_id')->constrained('mis_people');
            $table->date('entry_date');
            $table->string('entry_type', 24);
            $table->decimal('amount', 14, 2);
            $table->string('reference_type', 48);
            $table->string('reference_id', 64);
            $table->string('note', 500)->default('');
            $table->boolean('is_reversal')->default(false);
            $table->timestamps();
            $table->index(['person_id', 'entry_date']);
            $table->index(['reference_type', 'reference_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_khata_entries');
        Schema::dropIfExists('mis_stock_movements');
        Schema::dropIfExists('mis_stock_lots');
    }
};