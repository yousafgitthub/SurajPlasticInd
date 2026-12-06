<?php

namespace App\Providers;

use App\Database\ConfigureSharedMysqlSchema;
use Illuminate\Support\Facades\DB;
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
        ConfigureSharedMysqlSchema::apply();

        // Block migrate:fresh, migrate:refresh, migrate:reset, migrate:rollback, and db:wipe
        // against the live MySQL database. PHPUnit uses sqlite :memory: and still needs RefreshDatabase.
        DB::prohibitDestructiveCommands(! $this->app->runningUnitTests());
    }
}
