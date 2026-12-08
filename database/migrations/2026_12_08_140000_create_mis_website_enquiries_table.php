<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mis_website_enquiries', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20);
            $table->string('customer_name', 120);
            $table->string('company_name', 160)->nullable();
            $table->string('phone', 40);
            $table->string('email', 160)->nullable();
            $table->string('product_type', 64)->nullable();
            $table->string('product_requirement', 2000)->nullable();
            $table->string('quantity', 120)->nullable();
            $table->text('message')->nullable();
            $table->string('fingerprint', 64);
            $table->string('ip_hash', 64)->nullable();
            $table->timestamps();

            $table->index(['type', 'created_at']);
            $table->index('fingerprint');
        });
    }
};
