<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_cash_accounts', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name', 128);
            $table->string('kind', 16);
            $table->decimal('opening_balance', 14, 2)->default(0);
            $table->date('opening_date')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        DB::table('mis_cash_accounts')->insert([
            [
                'code' => 'factory_cash',
                'name' => 'Factory Cash',
                'kind' => 'cash',
                'opening_balance' => 0,
                'opening_date' => null,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'code' => 'bank',
                'name' => 'Bank Account',
                'kind' => 'bank',
                'opening_balance' => 0,
                'opening_date' => null,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);

        Schema::create('mis_daily_closings', function (Blueprint $table) {
            $table->id();
            $table->date('business_date');
            $table->foreignId('cash_account_id')->constrained('mis_cash_accounts');
            $table->unsignedInteger('generation')->default(1);
            $table->decimal('opening_balance', 14, 2)->default(0);
            $table->decimal('total_cash_received', 14, 2)->default(0);
            $table->decimal('total_cash_paid', 14, 2)->default(0);
            $table->decimal('expected_closing_balance', 14, 2)->default(0);
            $table->decimal('actual_closing_balance', 14, 2)->nullable();
            $table->decimal('difference', 14, 2)->nullable();
            $table->text('difference_reason')->nullable();
            $table->string('status', 16)->default('draft');
            $table->string('opening_source', 32)->nullable();
            $table->json('snapshot')->nullable();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('closed_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['cash_account_id', 'business_date', 'generation'], 'mis_daily_closings_account_date_gen');
            $table->index(['business_date', 'status']);
        });

        Schema::create('mis_daily_closing_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('daily_closing_id')->constrained('mis_daily_closings')->cascadeOnDelete();
            $table->string('action', 32);
            $table->text('reason')->nullable();
            $table->foreignId('performed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('performed_at');
            $table->timestamps();
            $table->index(['daily_closing_id', 'performed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mis_daily_closing_audits');
        Schema::dropIfExists('mis_daily_closings');
        Schema::dropIfExists('mis_cash_accounts');
    }
};
