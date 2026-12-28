<?php

use App\Http\Controllers\PageController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

require __DIR__.'/public-host.php';
require __DIR__.'/auth.php';
require __DIR__.'/website.php';

// Legacy browsers may request /sw.js; serve a no-op worker (no navigation, no auth redirect target).
Route::get('/sw.js', static fn () => response(
    "// New Suraj Plastic Industry — no offline cache\nself.addEventListener('install', () => self.skipWaiting());\n",
    200,
    ['Content-Type' => 'application/javascript', 'Cache-Control' => 'no-store'],
));

Route::middleware(['auth', 'active', 'bootstrapped'])->group(function () {
    Route::post('/mis/quick-master/material-categories', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeMaterialCategory'])
        ->name('mis.quick-master.category.store');
    Route::post('/mis/quick-master/material-colors', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeMaterialColor'])
        ->name('mis.quick-master.color.store');
    Route::post('/mis/quick-master/dana-categories', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeDanaCategory'])
        ->name('mis.quick-master.dana-category.store');
    Route::post('/mis/quick-master/expense-categories', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeExpenseCategory'])
        ->name('mis.quick-master.expense-category.store');
    Route::post('/mis/quick-master/expense-items', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeExpenseItem'])
        ->name('mis.quick-master.expense-item.store');
    Route::post('/mis/quick-master/halls', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeHall'])
        ->name('mis.quick-master.hall.store');
    Route::post('/mis/quick-master/operators', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeOperator'])
        ->name('mis.quick-master.operator.store');
    Route::post('/mis/quick-master/products', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeProduct'])
        ->name('mis.quick-master.product.store');
    Route::post('/mis/quick-master/machines', [\App\Http\Controllers\Mis\QuickMasterDataController::class, 'storeMachine'])
        ->name('mis.quick-master.machine.store');

    Route::get('/search', [\App\Http\Controllers\Search\GlobalSearchController::class, 'index'])->name('search');
    Route::get('/', [\App\Http\Controllers\DashboardController::class, 'index'])->name('dashboard');
    Route::get('/settings', [\App\Http\Controllers\SettingsController::class, 'edit'])->name('settings.edit');
    Route::put('/settings', [\App\Http\Controllers\SettingsController::class, 'update'])
        ->middleware('admin')
        ->name('settings.update');
    Route::get('/enquiries', [\App\Http\Controllers\Website\WebsiteEnquiryAdminController::class, 'index'])->name('enquiries.index');
    Route::post('/enquiries/{enquiry}/spam', [\App\Http\Controllers\Website\WebsiteEnquiryAdminController::class, 'spam'])->name('enquiries.spam');
    Route::post('/enquiries/{enquiry}/delete', [\App\Http\Controllers\Website\WebsiteEnquiryAdminController::class, 'hide'])->name('enquiries.delete');
    Route::get('/waste/register', [PageController::class, 'show'])->defaults('page', 'waste/register');
    Route::get('/waste/stock', [PageController::class, 'show'])->defaults('page', 'waste/stock');

    Route::controller(\App\Http\Controllers\RawPlastic\PlasticReceiptController::class)->group(function () {
        Route::get('/raw-material/receiving', 'index')->name('receipts.index');
        Route::get('/raw-material/receiving/new', 'create')->name('receipts.create');
        Route::post('/raw-material/receiving', 'store')->name('receipts.store');
        Route::post('/raw-material/receiving/person', 'storePerson')->name('receipts.person.store');
        Route::get('/raw-material/receiving/{receipt}', 'show')->name('receipts.show');
        Route::get('/raw-material/receiving/{receipt}/edit', 'edit')->name('receipts.edit');
        Route::put('/raw-material/receiving/{receipt}', 'update')->name('receipts.update');
        Route::post('/raw-material/receiving/{receipt}/post', 'post')->name('receipts.post');
        Route::post('/raw-material/receiving/{receipt}/cancel', 'cancel')->name('receipts.cancel');
    });
    Route::controller(\App\Http\Controllers\RawPlastic\PlasticSortingController::class)->group(function () {
        Route::get('/raw-material/sorting', 'index')->name('sorting.index');
        Route::post('/raw-material/sorting', 'store')->name('sorting.store');
        Route::post('/raw-material/sorting/{batch}/cancel', 'cancel')->name('sorting.cancel');
    });
    Route::get('/raw-material/stock', [\App\Http\Controllers\RawPlastic\RawStockController::class, 'index'])
        ->name('raw-stock.index');

    Route::get('/people/khata', [\App\Http\Controllers\People\PersonKhataController::class, 'index'])
        ->name('people.khata');
    Route::get('/people/khata/{person}/statement', [\App\Http\Controllers\People\PersonKhataController::class, 'statement'])
        ->name('people.khata.statement');
    Route::post('/people/khata/{person}/payments', [\App\Http\Controllers\People\PersonKhataController::class, 'storePayment'])
        ->name('people.khata.payments.store');
    Route::post('/people', [\App\Http\Controllers\People\PersonController::class, 'store'])->name('people.store');
    Route::put('/people/{person}', [\App\Http\Controllers\People\PersonController::class, 'update'])->name('people.update');
    Route::get('/people/operators', [\App\Http\Controllers\People\OperatorDirectoryController::class, 'index'])
        ->name('people.operators');
    Route::get('/people/operators/theka', fn () => redirect()->route('people.payroll.index'));
    Route::controller(\App\Http\Controllers\People\PayrollController::class)->group(function () {
        Route::get('/people/payroll', 'index')->name('people.payroll.index');
        Route::get('/people/payroll/new', 'create')->name('people.payroll.create');
        Route::post('/people/payroll', 'store')->name('people.payroll.store');
        Route::get('/people/payroll/{payroll}', 'show')->name('people.payroll.show');
        Route::get('/people/payroll/{payroll}/edit', 'edit')->name('people.payroll.edit');
        Route::put('/people/payroll/{payroll}', 'update')->name('people.payroll.update');
        Route::post('/people/payroll/{payroll}/post', 'post')->name('people.payroll.post');
        Route::post('/people/payroll/{payroll}/cancel', 'cancel')->name('people.payroll.cancel');
    });

    Route::controller(\App\Http\Controllers\Dana\DanaProductionController::class)->group(function () {
        Route::get('/dana/production', 'index')->name('dana.production.index');
        Route::get('/dana/production/new', 'create')->name('dana.production.create');
        Route::post('/dana/production', 'store')->name('dana.production.store');
        Route::get('/dana/production/{batch}', 'show')->name('dana.production.show');
        Route::get('/dana/production/{batch}/edit', 'edit')->name('dana.production.edit');
        Route::put('/dana/production/{batch}', 'update')->name('dana.production.update');
        Route::post('/dana/production/{batch}/post', 'post')->name('dana.production.post');
        Route::post('/dana/production/{batch}/cancel', 'cancel')->name('dana.production.cancel');
    });
    Route::get('/dana/inventory', [\App\Http\Controllers\Dana\DanaInventoryController::class, 'index'])
        ->name('dana.inventory.index');
    Route::controller(\App\Http\Controllers\Dana\DanaPurchaseController::class)->group(function () {
        Route::get('/dana/purchases', 'index')->name('dana.purchases.index');
        Route::get('/dana/purchases/new', 'create')->name('dana.purchases.create');
        Route::post('/dana/purchases', 'store')->name('dana.purchases.store');
        Route::post('/dana/purchases/person', 'storePerson')->name('dana.purchases.person.store');
        Route::get('/dana/purchases/{purchase}', 'show')->name('dana.purchases.show');
        Route::get('/dana/purchases/{purchase}/edit', 'edit')->name('dana.purchases.edit');
        Route::put('/dana/purchases/{purchase}', 'update')->name('dana.purchases.update');
        Route::post('/dana/purchases/{purchase}/post', 'post')->name('dana.purchases.post');
        Route::post('/dana/purchases/{purchase}/cancel', 'cancel')->name('dana.purchases.cancel');
    });

    Route::controller(\App\Http\Controllers\Bags\BagProductionController::class)->group(function () {
        Route::get('/bags/production', 'index')->name('bags.production.index');
        Route::get('/bags/production/new', 'create')->name('bags.production.create');
        Route::post('/bags/production', 'store')->name('bags.production.store');
        Route::get('/bags/production/{batch}', 'show')->name('bags.production.show');
        Route::get('/bags/production/{batch}/edit', 'edit')->name('bags.production.edit');
        Route::put('/bags/production/{batch}', 'update')->name('bags.production.update');
        Route::post('/bags/production/{batch}/post', 'post')->name('bags.production.post');
        Route::post('/bags/production/{batch}/cancel', 'cancel')->name('bags.production.cancel');
    });
    Route::get('/bags/finished', [\App\Http\Controllers\Bags\FinishedStockController::class, 'index'])
        ->name('bags.finished.index');

    Route::controller(\App\Http\Controllers\Sales\SalesOrderController::class)->group(function () {
        Route::get('/sales/orders', 'index')->name('sales.orders.index');
        Route::get('/sales/orders/new', 'create')->name('sales.orders.create');
        Route::post('/sales/orders', 'store')->name('sales.orders.store');
        Route::post('/sales/orders/person', 'storePerson')->name('sales.orders.person.store');
        Route::get('/sales/orders/{order}', 'show')->name('sales.orders.show');
        Route::get('/sales/orders/{order}/edit', 'edit')->name('sales.orders.edit');
        Route::put('/sales/orders/{order}', 'update')->name('sales.orders.update');
        Route::post('/sales/orders/{order}/post', 'post')->name('sales.orders.post');
        Route::post('/sales/orders/{order}/cancel', 'cancel')->name('sales.orders.cancel');
    });
    Route::controller(\App\Http\Controllers\Sales\SalesInvoiceController::class)->group(function () {
        Route::get('/sales/invoices', 'index')->name('sales.invoices.index');
        Route::get('/sales/invoices/new', 'create')->name('sales.invoices.create');
        Route::post('/sales/invoices', 'store')->name('sales.invoices.store');
        Route::post('/sales/invoices/person', 'storePerson')->name('sales.invoices.person.store');
        Route::get('/sales/invoices/{invoice}', 'show')->name('sales.invoices.show');
        Route::get('/sales/invoices/{invoice}/edit', 'edit')->name('sales.invoices.edit');
        Route::put('/sales/invoices/{invoice}', 'update')->name('sales.invoices.update');
        Route::post('/sales/invoices/{invoice}/post', 'post')->name('sales.invoices.post');
        Route::post('/sales/invoices/{invoice}/cancel', 'cancel')->name('sales.invoices.cancel');
    });
    Route::controller(\App\Http\Controllers\Sales\PaymentController::class)->group(function () {
        Route::get('/sales/payments', 'index')->name('sales.payments.index');
        Route::get('/sales/payments/new', 'create')->name('sales.payments.create');
        Route::post('/sales/payments', 'store')->name('sales.payments.store');
        Route::post('/sales/payments/person', 'storePerson')->name('sales.payments.person.store');
        Route::get('/sales/payments/{payment}', 'show')->name('sales.payments.show');
        Route::get('/sales/payments/{payment}/edit', 'edit')->name('sales.payments.edit');
        Route::put('/sales/payments/{payment}', 'update')->name('sales.payments.update');
        Route::post('/sales/payments/{payment}/post', 'post')->name('sales.payments.post');
        Route::post('/sales/payments/{payment}/cancel', 'cancel')->name('sales.payments.cancel');
    });

    Route::get('/purchases', [\App\Http\Controllers\Sales\PurchasesHubController::class, 'index'])->name('purchases.index');

    Route::controller(\App\Http\Controllers\People\ExpenseController::class)->group(function () {
        Route::get('/people/expenses', 'index')->name('people.expenses.index');
        Route::get('/people/expenses/new', 'create')->name('people.expenses.create');
        Route::post('/people/expenses', 'store')->name('people.expenses.store');
        Route::post('/people/expenses/person', 'storePerson')->name('people.expenses.person.store');
        Route::post('/people/expenses/{expense}/cancel', 'cancel')->name('people.expenses.cancel');
    });

    Route::controller(\App\Http\Controllers\People\DailyClosingController::class)->group(function () {
        Route::get('/people/daily-closing', 'index')->name('people.daily-closing.index');
        Route::get('/people/daily-closing/history', 'history')->name('people.daily-closing.history');
        Route::post('/people/daily-closing', 'store')->name('people.daily-closing.store');
        Route::post('/people/daily-closing/close', 'close')->name('people.daily-closing.close');
        Route::post('/people/daily-closing/{closing}/reopen', 'reopen')->name('people.daily-closing.reopen');
    });

    Route::post('/mis/factory-store/import', [\App\Http\Controllers\Mis\FactoryLocalStorageImportController::class, 'store'])
        ->middleware('admin')
        ->name('mis.factory-store.import');

    Route::get('/reports', [\App\Http\Controllers\Reports\FactoryReportController::class, 'hub'])->name('reports.hub');
    Route::get('/reports/stock', [\App\Http\Controllers\Reports\FactoryReportController::class, 'stockGroup'])->name('reports.stock-group');
    Route::get('/reports/production', [\App\Http\Controllers\Reports\FactoryReportController::class, 'productionGroup'])->name('reports.production-group');
    Route::get('/reports/financial', [\App\Http\Controllers\Reports\FactoryReportController::class, 'financialGroup'])->name('reports.financial-group');
    Route::get('/reports/raw-plastic', [\App\Http\Controllers\Reports\FactoryReportController::class, 'rawPlastic'])->name('reports.raw-plastic');
    Route::get('/reports/suppliers', [\App\Http\Controllers\Reports\FactoryReportController::class, 'suppliers'])->name('reports.suppliers');
    Route::get('/reports/dana-production', [\App\Http\Controllers\Reports\ProductionReportController::class, 'dana'])->name('reports.dana-production');
    Route::get('/reports/dana-stock', [\App\Http\Controllers\Reports\FactoryReportController::class, 'danaStock'])->name('reports.dana-stock');
    Route::get('/reports/waste', [\App\Http\Controllers\Reports\FactoryReportController::class, 'waste'])->name('reports.waste');
    Route::get('/reports/bag-production', [\App\Http\Controllers\Reports\ProductionReportController::class, 'bags'])->name('reports.bag-production');
    Route::get('/reports/finished-stock', [\App\Http\Controllers\Reports\FactoryReportController::class, 'finishedStock'])->name('reports.finished-stock');
    Route::get('/reports/khata', [\App\Http\Controllers\Reports\FactoryReportController::class, 'khata'])->name('reports.khata');
    Route::get('/reports/payroll', [\App\Http\Controllers\Reports\FactoryReportController::class, 'payroll'])->name('reports.payroll');
    Route::get('/reports/expenses', [\App\Http\Controllers\Reports\FactoryReportController::class, 'expenses'])->name('reports.expenses');
    Route::get('/reports/overview', [\App\Http\Controllers\Reports\FactoryReportController::class, 'overview'])->name('reports.overview');
    Route::get('/reports/dana-purchase', [\App\Http\Controllers\Reports\FactoryReportController::class, 'danaPurchase'])->name('reports.dana-purchase');
    Route::get('/reports/sales', [\App\Http\Controllers\Reports\FactoryReportController::class, 'sales'])->name('reports.sales');
    Route::get('/reports/profit-loss', [\App\Http\Controllers\Reports\FactoryReportController::class, 'profitLoss'])->name('reports.profit-loss');
    Route::get('/reports/stock-report', [\App\Http\Controllers\Reports\FactoryReportController::class, 'stock'])->name('reports.stock');

    Route::get('/administration', fn () => Inertia::render('Administration/Overview'))
        ->middleware('admin');

    Route::middleware('admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('/users', [\App\Http\Controllers\Admin\UserController::class, 'index'])->name('users.index');
        Route::get('/users/create', [\App\Http\Controllers\Admin\UserController::class, 'create'])->name('users.create');
        Route::post('/users', [\App\Http\Controllers\Admin\UserController::class, 'store'])->name('users.store');
        Route::get('/users/{user}/edit', [\App\Http\Controllers\Admin\UserController::class, 'edit'])->name('users.edit');
        Route::put('/users/{user}', [\App\Http\Controllers\Admin\UserController::class, 'update'])->name('users.update');

        Route::get('/material-categories', [\App\Http\Controllers\Admin\MaterialCategoryController::class, 'index'])->name('material-categories.index');
        Route::get('/material-categories/create', [\App\Http\Controllers\Admin\MaterialCategoryController::class, 'create'])->name('material-categories.create');
        Route::post('/material-categories', [\App\Http\Controllers\Admin\MaterialCategoryController::class, 'store'])->name('material-categories.store');
        Route::get('/material-categories/{category}/edit', [\App\Http\Controllers\Admin\MaterialCategoryController::class, 'edit'])->name('material-categories.edit');
        Route::put('/material-categories/{category}', [\App\Http\Controllers\Admin\MaterialCategoryController::class, 'update'])->name('material-categories.update');

        Route::get('/material-colors', [\App\Http\Controllers\Admin\MaterialColorController::class, 'index'])->name('material-colors.index');
        Route::get('/material-colors/create', [\App\Http\Controllers\Admin\MaterialColorController::class, 'create'])->name('material-colors.create');
        Route::post('/material-colors', [\App\Http\Controllers\Admin\MaterialColorController::class, 'store'])->name('material-colors.store');
        Route::get('/material-colors/{color}/edit', [\App\Http\Controllers\Admin\MaterialColorController::class, 'edit'])->name('material-colors.edit');
        Route::put('/material-colors/{color}', [\App\Http\Controllers\Admin\MaterialColorController::class, 'update'])->name('material-colors.update');

        Route::get('/packaging', [\App\Http\Controllers\Admin\PackagingController::class, 'edit'])->name('packaging.edit');
        Route::put('/packaging', [\App\Http\Controllers\Admin\PackagingController::class, 'update'])->name('packaging.update');
    });

    Route::fallback([PageController::class, 'notFound']);
});