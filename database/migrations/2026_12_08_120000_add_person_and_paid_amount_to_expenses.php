<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mis_expenses', function (Blueprint $table) {
            $table->decimal('paid_amount', 14, 2)->default(0);
            $table->foreignId('person_id')->nullable()->constrained('mis_people')->nullOnDelete();
        });

        DB::table('mis_expenses')
            ->where('payment_status', 'paid')
            ->update(['paid_amount' => DB::raw('amount')]);
    }

    public function down(): void
    {
        Schema::table('mis_expenses', function (Blueprint $table) {
            $table->dropConstrainedForeignId('person_id');
            $table->dropColumn('paid_amount');
        });
    }
};
