<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_plastic_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('receipt_date');
            $table->foreignId('person_id')->constrained('mis_people');
            $table->string('vehicle_ref', 64)->default('');
            $table->text('notes')->nullable();
            $table->decimal('total_kg', 14, 3)->default(0);
            $table->decimal('total_amount', 14, 2)->default(0);
            $table->decimal('paid_amount', 14, 2)->default(0);
            $table->decimal('outstanding_amount', 14, 2)->default(0);
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'receipt_date']);
            $table->index('person_id');
        });

        Schema::create('mis_plastic_receipt_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('receipt_id')->constrained('mis_plastic_receipts')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('mis_material_categories');
            $table->string('color', 64)->default('');
            $table->decimal('qty_kg', 14, 3);
            $table->decimal('rate_per_kg', 14, 4);
            $table->decimal('amount', 14, 2);
            $table->string('sorted_state', 16)->default('unsorted');
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_plastic_receipt_lines');
        Schema::dropIfExists('mis_plastic_receipts');
    }
};