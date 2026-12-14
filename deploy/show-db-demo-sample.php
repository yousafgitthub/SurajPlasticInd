<?php

/**
 * Read-only sample of people, receipts, imports. No writes. No passwords.
 */

declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

echo 'database='.config('database.connections.mysql.database').PHP_EOL;
echo 'app_env='.config('app.env').PHP_EOL;

$tables = [
    'users', 'mis_people', 'mis_person_roles', 'mis_plastic_receipts', 'mis_plastic_receipt_lines',
    'mis_dana_purchases', 'mis_dana_production_batches', 'mis_bag_production_batches',
    'mis_sales_invoices', 'mis_payment_documents', 'mis_expenses', 'mis_payroll_documents',
    'mis_stock_lots', 'mis_stock_movements', 'mis_khata_entries', 'mis_factory_imports',
    'mis_halls', 'mis_machines', 'mis_bag_products', 'mis_app_settings', 'sessions',
];

foreach ($tables as $table) {
    if (! Schema::hasTable($table)) {
        echo "count.$table=missing".PHP_EOL;
        continue;
    }
    echo "count.$table=".DB::table($table)->count().PHP_EOL;
}

echo "--- people ---".PHP_EOL;
foreach (DB::table('mis_people')->orderBy('id')->get(['id', 'name', 'phone', 'created_at']) as $row) {
    echo $row->id.'|'.$row->name.'|'.$row->phone.'|'.$row->created_at.PHP_EOL;
}

if (Schema::hasTable('mis_plastic_receipts')) {
    echo "--- receipts ---".PHP_EOL;
    foreach (DB::table('mis_plastic_receipts')->orderBy('id')->get(['id', 'number', 'status', 'date', 'person_id']) as $row) {
        echo $row->id.'|'.$row->number.'|'.$row->status.'|'.$row->date.'|person='.$row->person_id.PHP_EOL;
    }
}

if (Schema::hasTable('mis_factory_imports')) {
    echo "--- imports ---".PHP_EOL;
    foreach (DB::table('mis_factory_imports')->orderBy('id')->get() as $row) {
        echo json_encode($row, JSON_UNESCAPED_UNICODE).PHP_EOL;
    }
}
