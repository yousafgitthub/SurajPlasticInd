<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_people', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->string('phone', 32)->default('');
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index('name');
        });

        Schema::create('mis_person_roles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('person_id')->constrained('mis_people')->cascadeOnDelete();
            $table->string('role', 32);
            $table->unique(['person_id', 'role']);
            $table->index('role');
        });

        Schema::create('mis_material_categories', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->boolean('is_unsorted_bucket')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('mis_halls', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('mis_machines', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('hall_id')->constrained('mis_halls');
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['hall_id', 'is_active']);
        });

        Schema::create('mis_bag_products', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('mis_dana_categories', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->string('kind', 32);
            $table->string('default_color', 64)->default('');
            $table->boolean('creates_dana_stock')->default(true);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('mis_expense_categories', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('mis_waste_types', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('name');
            $table->string('disposition', 32)->default('stock');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('mis_document_counters', function (Blueprint $table) {
            $table->string('name', 64)->primary();
            $table->unsignedInteger('next_value')->default(1);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_document_counters');
        Schema::dropIfExists('mis_waste_types');
        Schema::dropIfExists('mis_expense_categories');
        Schema::dropIfExists('mis_dana_categories');
        Schema::dropIfExists('mis_bag_products');
        Schema::dropIfExists('mis_machines');
        Schema::dropIfExists('mis_halls');
        Schema::dropIfExists('mis_material_categories');
        Schema::dropIfExists('mis_person_roles');
        Schema::dropIfExists('mis_people');
    }
};