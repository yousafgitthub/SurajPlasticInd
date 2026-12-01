<?php

namespace App\Providers;

use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Shared MySQL/MariaDB (e.g. Namecheap) often limits index length to 767/1000 bytes under utf8mb4.
        Schema::defaultStringLength(191);
    }
}
