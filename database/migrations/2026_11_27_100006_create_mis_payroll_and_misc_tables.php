<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_machine_operators', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->foreignId('person_id')->constrained('mis_people');
            $table->foreignId('hall_id')->constrained('mis_halls');
            $table->foreignId('machine_id')->constrained('mis_machines');
            $table->decimal('per_kg_rate', 14, 4)->default(0);
            $table->string('payment_method', 24)->default('cash');
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['person_id', 'is_active']);
            $table->index(['hall_id', 'machine_id']);
        });

        Schema::create('mis_payroll_documents', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->foreignId('person_id')->constrained('mis_people');
            $table->string('period_type', 16)->default('monthly');
            $table->date('period_start');
            $table->date('period_end');
            $table->decimal('gross_earning', 14, 2)->default(0);
            $table->decimal('advance_amount', 14, 2)->default(0);
            $table->decimal('deduction_amount', 14, 2)->default(0);
            $table->decimal('net_payable', 14, 2)->default(0);
            $table->decimal('paid_amount', 14, 2)->default(0);
            $table->decimal('outstanding_amount', 14, 2)->default(0);
            $table->string('payment_method', 24)->default('cash');
            $table->text('notes')->nullable();
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'period_end']);
            $table->index('person_id');
            $table->index('number');
        });

        Schema::create('mis_theka_entries', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('entry_date');
            $table->foreignId('operator_id')->constrained('mis_machine_operators');
            $table->foreignId('person_id')->constrained('mis_people');
            $table->foreignId('hall_id')->constrained('mis_halls');
            $table->foreignId('machine_id')->constrained('mis_machines');
            $table->decimal('production_kg', 14, 3)->default(0);
            $table->decimal('rate_per_kg', 14, 4)->default(0);
            $table->decimal('earning_amount', 14, 2)->default(0);
            $table->foreignId('dana_batch_id')->nullable()->constrained('mis_dana_production_batches')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->string('approval_status', 16)->default('draft');
            $table->unsignedBigInteger('payroll_id')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
            $table->index(['approval_status', 'entry_date']);
            $table->index('number');
            $table->index('payroll_id');
        });

        Schema::create('mis_payroll_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_document_id')->constrained('mis_payroll_documents')->cascadeOnDelete();
            $table->foreignId('theka_entry_id')->nullable()->constrained('mis_theka_entries')->nullOnDelete();
            $table->string('description', 500)->default('');
            $table->decimal('amount', 14, 2);
            $table->unsignedSmallInteger('line_order')->default(0);
            $table->timestamps();
        });

        Schema::create('mis_expenses', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->unique();
            $table->date('expense_date');
            $table->foreignId('category_id')->constrained('mis_expense_categories');
            $table->string('hall_ref', 64)->default('');
            $table->decimal('amount', 14, 2);
            $table->string('payment_method', 24)->default('cash');
            $table->string('description', 500)->default('');
            $table->string('attachment_name', 255)->default('');
            $table->string('payment_status', 16)->default('unpaid');
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'expense_date']);
            $table->index('category_id');
            $table->index('number');
        });

        Schema::create('mis_finance_log', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->date('log_date');
            $table->string('entry_type', 32);
            $table->decimal('amount', 14, 2);
            $table->string('reference_type', 48);
            $table->string('reference_id', 64);
            $table->string('note', 500)->default('');
            $table->timestamps();
            $table->index(['reference_type', 'reference_id']);
            $table->index('log_date');
        });

        Schema::create('mis_factory_imports', function (Blueprint $table) {
            $table->id();
            $table->string('checksum', 64)->unique();
            $table->string('source_filename', 255)->nullable();
            $table->timestamp('imported_at');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('mis_waste_records', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->nullable()->unique();
            $table->string('number', 32)->nullable();
            $table->date('record_date');
            $table->foreignId('waste_type_id')->constrained('mis_waste_types');
            $table->decimal('qty_kg', 14, 3)->default(0);
            $table->foreignId('hall_id')->nullable()->constrained('mis_halls')->nullOnDelete();
            $table->foreignId('stock_lot_id')->nullable()->constrained('mis_stock_lots')->nullOnDelete();
            $table->string('reference_type', 48)->nullable();
            $table->string('reference_id', 64)->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 16)->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('posted_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'record_date']);
            $table->index('waste_type_id');
        });

        Schema::table('mis_stock_lots', function (Blueprint $table) {
            $table->decimal('produced_kg', 14, 3)->nullable()->default(0)->after('available_kg');
            $table->decimal('sold_kg', 14, 3)->nullable()->default(0)->after('produced_kg');
            $table->decimal('adjusted_kg', 14, 3)->nullable()->default(0)->after('sold_kg');
        });
    }

    public function down(): void
    {
        Schema::table('mis_stock_lots', function (Blueprint $table) {
            $table->dropColumn(['produced_kg', 'sold_kg', 'adjusted_kg']);
        });

        Schema::dropIfExists('mis_waste_records');
        Schema::dropIfExists('mis_factory_imports');
        Schema::dropIfExists('mis_finance_log');
        Schema::dropIfExists('mis_expenses');
        Schema::dropIfExists('mis_payroll_lines');
        Schema::dropIfExists('mis_theka_entries');
        Schema::dropIfExists('mis_payroll_documents');
        Schema::dropIfExists('mis_machine_operators');
    }
};