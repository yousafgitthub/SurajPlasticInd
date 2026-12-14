<?php

declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

echo 'database='.config('database.connections.mysql.database').PHP_EOL;
echo 'username='.config('database.connections.mysql.username').PHP_EOL;
echo 'app_env='.config('app.env').PHP_EOL;
echo 'users='.DB::table('users')->count().PHP_EOL;
echo 'people='.DB::table('mis_people')->count().PHP_EOL;
echo 'receipts='.DB::table('mis_plastic_receipts')->count().PHP_EOL;
echo 'khata='.DB::table('mis_khata_entries')->count().PHP_EOL;
echo 'lots='.DB::table('mis_stock_lots')->count().PHP_EOL;
