<?php

/**
 * Print database identity only. Never prints the password.
 */

declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$c = config('database.connections.'.config('database.default'));

echo 'default='.config('database.default').PHP_EOL;
echo 'host='.($c['host'] ?? '').PHP_EOL;
echo 'port='.($c['port'] ?? '').PHP_EOL;
echo 'database='.($c['database'] ?? '').PHP_EOL;
echo 'username='.($c['username'] ?? '').PHP_EOL;
echo 'password_set='.((($c['password'] ?? '') !== '') ? 'yes' : 'no').PHP_EOL;
echo 'app_env='.config('app.env').PHP_EOL;
echo 'app_debug='.(config('app.debug') ? 'true' : 'false').PHP_EOL;
echo 'app_url='.config('app.url').PHP_EOL;

$row = DB::selectOne('SELECT DATABASE() AS db, CURRENT_USER() AS current_user, @@hostname AS hostname');
echo 'connected_database='.($row->db ?? '').PHP_EOL;
echo 'current_user='.($row->current_user ?? '').PHP_EOL;
echo 'mysql_hostname='.($row->hostname ?? '').PHP_EOL;
echo 'users_count='.DB::table('users')->count().PHP_EOL;
echo 'people_count='.DB::table('mis_people')->count().PHP_EOL;
echo 'receipts_count='.DB::table('mis_plastic_receipts')->count().PHP_EOL;
