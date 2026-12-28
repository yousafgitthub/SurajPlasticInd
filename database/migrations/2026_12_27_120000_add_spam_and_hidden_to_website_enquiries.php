<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mis_website_enquiries', function (Blueprint $table) {
            $table->boolean('is_spam')->default(false)->after('ip_hash');
            $table->timestamp('hidden_at')->nullable()->after('is_spam');
            $table->index(['is_spam', 'hidden_at']);
        });
    }

    public function down(): void
    {
        Schema::table('mis_website_enquiries', function (Blueprint $table) {
            $table->dropIndex(['is_spam', 'hidden_at']);
            $table->dropColumn(['is_spam', 'hidden_at']);
        });
    }
};
