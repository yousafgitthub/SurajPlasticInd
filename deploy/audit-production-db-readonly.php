<?php

/**
 * Read-only production database inventory. SELECT only. No writes.
 * Run from the Laravel root: php deploy/audit-production-db-readonly.php
 */

declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "CLI only.\n");
    exit(1);
}

DB::prohibitDestructiveCommands(true);

$out = [
    'generated_at' => now()->toIso8601String(),
    'app_env' => config('app.env'),
    'app_url' => config('app.url'),
    'db_connection' => config('database.default'),
    'db_database' => config('database.connections.'.config('database.default').'.database'),
    'db_host' => config('database.connections.'.config('database.default').'.host'),
];

$schema = config('database.connections.'.config('database.default').'.database');

$tables = collect(DB::select(
    'SELECT TABLE_NAME, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH, TABLE_COMMENT
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ?
     ORDER BY TABLE_NAME',
    [$schema],
))->map(fn ($row) => (array) $row)->all();

$counts = [];
foreach ($tables as $table) {
    $name = $table['TABLE_NAME'];
    $counts[$name] = (int) DB::table($name)->count();
}

$out['tables'] = [];
foreach ($tables as $table) {
    $name = $table['TABLE_NAME'];
    $out['tables'][] = [
        'name' => $name,
        'exact_count' => $counts[$name],
        'engine_estimate' => (int) $table['TABLE_ROWS'],
        'data_bytes' => (int) $table['DATA_LENGTH'],
        'index_bytes' => (int) $table['INDEX_LENGTH'],
        'comment' => $table['TABLE_COMMENT'],
    ];
}

$out['foreign_keys'] = collect(DB::select(
    'SELECT k.CONSTRAINT_NAME, k.TABLE_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME,
            r.DELETE_RULE, r.UPDATE_RULE
     FROM information_schema.KEY_COLUMN_USAGE k
     LEFT JOIN information_schema.REFERENTIAL_CONSTRAINTS r
       ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
     WHERE k.TABLE_SCHEMA = ?
       AND k.REFERENCED_TABLE_NAME IS NOT NULL
     ORDER BY k.TABLE_NAME, k.CONSTRAINT_NAME, k.ORDINAL_POSITION',
    [$schema],
))->map(fn ($row) => (array) $row)->all();

$out['users'] = DB::table('users')
    ->select('id', 'name', 'email', 'role', 'is_active', 'email_verified_at', 'created_at', 'updated_at')
    ->orderBy('id')
    ->get()
    ->all();

$out['auth_counts'] = [
    'users' => $counts['users'] ?? 0,
    'password_reset_tokens' => $counts['password_reset_tokens'] ?? 0,
    'sessions' => $counts['sessions'] ?? 0,
];

$out['app_settings'] = Schema::hasTable('mis_app_settings')
    ? DB::table('mis_app_settings')->orderBy('id')->get()->all()
    : [];

$keywordSql = "LOWER(CONCAT_WS(' ',
    COALESCE(name,''), COALESCE(phone,''), COALESCE(notes,''), COALESCE(legacy_id,'')
))";

$people = DB::table('mis_people')->orderBy('id')->get();
$roles = DB::table('mis_person_roles')->get()->groupBy('person_id');

$docCountByPerson = function (string $table, string $column = 'person_id'): array {
    if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
        return [];
    }
    $posted = Schema::hasColumn($table, 'status')
        ? DB::raw("SUM(CASE WHEN status = 'posted' THEN 1 ELSE 0 END) as posted")
        : DB::raw('0 as posted');

    return DB::table($table)
        ->select($column, DB::raw('COUNT(*) as c'), $posted)
        ->whereNotNull($column)
        ->groupBy($column)
        ->get()
        ->keyBy($column)
        ->all();
};

$receiptsByPerson = $docCountByPerson('mis_plastic_receipts');
$danaPurchasesByPerson = $docCountByPerson('mis_dana_purchases');
$ordersByPerson = $docCountByPerson('mis_sales_customer_orders');
$invoicesByPerson = $docCountByPerson('mis_sales_invoices');
$paymentsByPerson = $docCountByPerson('mis_payment_documents');
$payrollsByPerson = $docCountByPerson('mis_payroll_documents');
$expensesByPerson = Schema::hasTable('mis_expenses') && Schema::hasColumn('mis_expenses', 'person_id')
    ? $docCountByPerson('mis_expenses')
    : [];

$khataByPerson = DB::table('mis_khata_entries')
    ->select('person_id', DB::raw('COUNT(*) as c'), DB::raw('SUM(amount) as sum_amount'))
    ->groupBy('person_id')
    ->get()
    ->keyBy('person_id');

$out['people'] = $people->map(function ($person) use (
    $roles, $receiptsByPerson, $danaPurchasesByPerson, $ordersByPerson, $invoicesByPerson,
    $paymentsByPerson, $payrollsByPerson, $expensesByPerson, $khataByPerson
) {
    $id = $person->id;
    $roleRows = $roles->get($id, collect());

    return [
        'id' => $id,
        'legacy_id' => $person->legacy_id,
        'name' => $person->name,
        'phone' => $person->phone,
        'notes' => $person->notes,
        'roles' => $roleRows->pluck('role')->values()->all(),
        'created_at' => $person->created_at,
        'docs' => [
            'plastic_receipts' => $receiptsByPerson[$id]->c ?? 0,
            'plastic_receipts_posted' => $receiptsByPerson[$id]->posted ?? 0,
            'dana_purchases' => $danaPurchasesByPerson[$id]->c ?? 0,
            'orders' => $ordersByPerson[$id]->c ?? 0,
            'invoices' => $invoicesByPerson[$id]->c ?? 0,
            'payments' => $paymentsByPerson[$id]->c ?? 0,
            'payrolls' => $payrollsByPerson[$id]->c ?? 0,
            'expenses' => $expensesByPerson[$id]->c ?? 0,
            'khata_entries' => $khataByPerson[$id]->c ?? 0,
            'khata_sum' => $khataByPerson[$id]->sum_amount ?? 0,
        ],
    ];
})->all();

$keywordPattern = '%(test|demo|dummy|sample|lorem|asdf|foo bar|fake|placeholder|seed)%';

$out['keyword_hits'] = [];
$textTables = [
    'mis_people' => ['name', 'phone', 'notes', 'legacy_id'],
    'mis_plastic_receipts' => ['number', 'vehicle_ref', 'notes'],
    'mis_dana_purchases' => ['number', 'notes'],
    'mis_dana_production_batches' => ['number', 'notes'],
    'mis_bag_production_batches' => ['number', 'notes'],
    'mis_sales_customer_orders' => ['number', 'notes'],
    'mis_sales_invoices' => ['number', 'notes'],
    'mis_payment_documents' => ['number', 'notes'],
    'mis_expenses' => ['number', 'description', 'hall_ref'],
    'mis_payroll_documents' => ['number', 'notes'],
    'mis_theka_entries' => ['number', 'notes'],
    'mis_khata_entries' => ['note', 'legacy_id'],
    'mis_stock_movements' => ['note', 'legacy_id'],
    'mis_stock_lots' => ['legacy_id', 'color', 'source_receipt_id', 'source_batch_id'],
    'mis_website_enquiries' => ['name', 'phone', 'email', 'message', 'company'],
    'mis_factory_imports' => ['source_filename', 'notes'],
    'mis_halls' => ['name', 'legacy_id'],
    'mis_machines' => ['name', 'legacy_id'],
    'mis_bag_products' => ['name', 'legacy_id'],
    'mis_material_categories' => ['name', 'legacy_id'],
    'mis_dana_categories' => ['name', 'legacy_id'],
    'mis_expense_categories' => ['name', 'legacy_id'],
    'mis_waste_types' => ['name', 'legacy_id'],
    'mis_material_colors' => ['name', 'legacy_id'],
    'users' => ['name', 'email'],
];

foreach ($textTables as $table => $columns) {
    if (! Schema::hasTable($table)) {
        continue;
    }
    $existing = array_values(array_filter($columns, fn ($col) => Schema::hasColumn($table, $col)));
    if ($existing === []) {
        continue;
    }
    $concat = 'LOWER(CONCAT_WS(\' \', '.implode(', ', array_map(fn ($c) => "COALESCE(`$c`,'')", $existing)).'))';
    $rows = DB::table($table)
        ->whereRaw("$concat REGEXP ?", ['test|demo|dummy|sample|lorem|asdf|fake|placeholder|seed'])
        ->limit(100)
        ->get();
    if ($rows->isNotEmpty()) {
        $out['keyword_hits'][$table] = $rows->all();
    }
}

$summarizeDocs = function (string $table, array $columns) use (&$out): void {
    if (! Schema::hasTable($table)) {
        $out['documents'][$table] = ['missing' => true];

        return;
    }
    try {
        $status = Schema::hasColumn($table, 'status')
            ? DB::table($table)->select('status', DB::raw('COUNT(*) as c'))->groupBy('status')->pluck('c', 'status')
            : [];
        $select = array_values(array_filter($columns, fn ($c) => Schema::hasColumn($table, $c)));
        $out['documents'][$table] = [
            'count' => DB::table($table)->count(),
            'by_status' => $status,
            'rows' => DB::table($table)->orderBy('id')->limit(200)->get($select === [] ? ['*'] : $select)->all(),
            'min_created_at' => Schema::hasColumn($table, 'created_at') ? DB::table($table)->min('created_at') : null,
            'max_created_at' => Schema::hasColumn($table, 'created_at') ? DB::table($table)->max('created_at') : null,
        ];
    } catch (Throwable $e) {
        $out['documents'][$table] = [
            'count' => DB::table($table)->count(),
            'error' => $e->getMessage(),
        ];
    }
};

$out['documents'] = [];
$summarizeDocs('mis_plastic_receipts', ['id', 'number', 'receipt_date', 'person_id', 'vehicle_ref', 'notes', 'total_kg', 'total_amount', 'paid_amount', 'outstanding_amount', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_dana_purchases', ['id', 'number', 'purchase_date', 'person_id', 'notes', 'total_kg', 'total_amount', 'paid_amount', 'outstanding_amount', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_dana_production_batches', ['id', 'number', 'batch_date', 'hall_id', 'machine_id', 'operator_id', 'notes', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_bag_production_batches', ['id', 'number', 'batch_date', 'hall_id', 'machine_id', 'product_id', 'operator_id', 'notes', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_sorting_batches', ['id', 'number', 'batch_date', 'person_id', 'notes', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_sales_customer_orders', ['id', 'number', 'order_date', 'person_id', 'notes', 'total_amount', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_sales_invoices', ['id', 'number', 'invoice_date', 'person_id', 'order_id', 'notes', 'total_amount', 'paid_amount', 'outstanding_amount', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_payment_documents', ['id', 'number', 'payment_date', 'person_id', 'amount', 'method', 'notes', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_expenses', ['id', 'number', 'expense_date', 'category_id', 'person_id', 'amount', 'description', 'payment_status', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_payroll_documents', ['id', 'number', 'person_id', 'period_start', 'period_end', 'net_payable', 'paid_amount', 'notes', 'status', 'created_by', 'posted_at', 'created_at', 'legacy_id']);
$summarizeDocs('mis_theka_entries', ['id', 'number', 'entry_date', 'person_id', 'operator_id', 'production_kg', 'earning_amount', 'notes', 'approval_status', 'payroll_id', 'created_at', 'legacy_id']);
$summarizeDocs('mis_waste_records', ['id', 'number', 'record_date', 'waste_type_id', 'qty_kg', 'notes', 'created_at', 'legacy_id']);
$summarizeDocs('mis_website_enquiries', ['id', 'name', 'phone', 'email', 'company', 'message', 'status', 'created_at']);
$summarizeDocs('mis_factory_imports', ['id', 'checksum', 'source_filename', 'imported_at', 'user_id', 'notes', 'created_at']);
$summarizeDocs('mis_daily_closings', ['id', 'closing_date', 'status', 'created_by', 'posted_at', 'created_at']);
$summarizeDocs('mis_idempotency_keys', ['id', 'key', 'route', 'created_at']);

$out['masters'] = [];
foreach ([
    'mis_halls' => ['id', 'legacy_id', 'name', 'is_active', 'created_at'],
    'mis_machines' => ['id', 'legacy_id', 'hall_id', 'name', 'is_active', 'created_at'],
    'mis_bag_products' => ['id', 'legacy_id', 'name', 'is_active', 'created_at'],
    'mis_material_categories' => ['id', 'legacy_id', 'name', 'is_unsorted_bucket', 'is_active', 'created_at'],
    'mis_material_colors' => ['id', 'legacy_id', 'name', 'is_active', 'created_at'],
    'mis_dana_categories' => ['id', 'legacy_id', 'name', 'kind', 'default_color', 'creates_dana_stock', 'is_active', 'created_at'],
    'mis_expense_categories' => ['id', 'legacy_id', 'name', 'is_active', 'created_at'],
    'mis_waste_types' => ['id', 'legacy_id', 'name', 'disposition', 'is_active', 'created_at'],
    'mis_cash_accounts' => ['id', 'name', 'is_active', 'created_at'],
    'mis_machine_operators' => ['id', 'legacy_id', 'person_id', 'hall_id', 'machine_id', 'per_kg_rate', 'payment_method', 'is_active', 'notes', 'created_at'],
    'mis_document_counters' => ['name', 'next_value'],
] as $table => $cols) {
    if (! Schema::hasTable($table)) {
        continue;
    }
    $existing = array_values(array_filter($cols, fn ($c) => Schema::hasColumn($table, $c)));
    $query = DB::table($table);
    $query = Schema::hasColumn($table, 'id') ? $query->orderBy('id') : $query->orderBy($existing[0] ?? 'name');
    $out['masters'][$table] = $query->get($existing === [] ? ['*'] : $existing)->all();
}

$out['stock'] = [
    'lots_by_kind' => DB::table('mis_stock_lots')
        ->select('stock_kind', DB::raw('COUNT(*) as lots'), DB::raw('SUM(available_kg) as kg'), DB::raw('SUM(available_kg * avg_rate) as value'))
        ->groupBy('stock_kind')
        ->get()
        ->all(),
    'lots' => DB::table('mis_stock_lots')->orderBy('id')->limit(300)->get()->all(),
    'empty_lots' => DB::table('mis_stock_lots')->where('available_kg', 0)->count(),
    'positive_lots' => DB::table('mis_stock_lots')->where('available_kg', '>', 0)->count(),
    'movements_by_type' => DB::table('mis_stock_movements')
        ->select('movement_type', 'reference_type', DB::raw('COUNT(*) as c'), DB::raw('SUM(qty_kg) as kg'))
        ->groupBy('movement_type', 'reference_type')
        ->get()
        ->all(),
    'movements_sample' => DB::table('mis_stock_movements')->orderBy('id')->limit(100)->get()->all(),
];

$out['khata'] = [
    'by_type' => DB::table('mis_khata_entries')
        ->select('entry_type', 'is_reversal', DB::raw('COUNT(*) as c'), DB::raw('SUM(amount) as sum_amount'))
        ->groupBy('entry_type', 'is_reversal')
        ->get()
        ->all(),
    'by_person' => DB::table('mis_khata_entries as k')
        ->join('mis_people as p', 'p.id', '=', 'k.person_id')
        ->select('p.id', 'p.name', DB::raw('COUNT(*) as entries'), DB::raw('SUM(k.amount) as sum_amount'))
        ->groupBy('p.id', 'p.name')
        ->orderBy('p.id')
        ->get()
        ->all(),
    'rows' => DB::table('mis_khata_entries')->orderBy('id')->limit(300)->get()->all(),
];

$out['finance_log'] = [
    'by_type' => Schema::hasTable('mis_finance_log')
        ? DB::table('mis_finance_log')
            ->select('entry_type', 'reference_type', DB::raw('COUNT(*) as c'), DB::raw('SUM(amount) as sum_amount'))
            ->groupBy('entry_type', 'reference_type')
            ->get()
            ->all()
        : [],
    'rows' => Schema::hasTable('mis_finance_log')
        ? DB::table('mis_finance_log')->orderBy('id')->limit(200)->get()->all()
        : [],
];

$out['payment_allocations'] = Schema::hasTable('mis_payment_allocations')
    ? DB::table('mis_payment_allocations')->orderBy('id')->limit(200)->get()->all()
    : [];

$out['line_counts'] = [];
foreach ([
    'mis_plastic_receipt_lines',
    'mis_sorting_output_lines',
    'mis_dana_purchase_lines',
    'mis_dana_production_inputs',
    'mis_dana_production_outputs',
    'mis_dana_production_wastes',
    'mis_bag_production_inputs',
    'mis_sales_customer_order_lines',
    'mis_sales_invoice_lines',
    'mis_payroll_lines',
    'mis_daily_closing_audits',
] as $table) {
    if (Schema::hasTable($table)) {
        $out['line_counts'][$table] = DB::table($table)->count();
    }
}

$json = json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
if ($json === false) {
    fwrite(STDERR, json_last_error_msg()."\n");
    exit(1);
}

$target = $argv[1] ?? 'php://stdout';
file_put_contents($target, $json);
fwrite(STDERR, "Wrote ".strlen($json)." bytes to {$target}\n");
