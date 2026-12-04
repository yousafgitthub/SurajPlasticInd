<?php

use App\Http\Controllers\PageController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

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

    Route::get('/', [\App\Http\Controllers\DashboardController::class, 'index'])->name('dashboard');
    Route::get('/settings', [PageController::class, 'show'])->defaults('page', 'settings');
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
    Route::post('/people', [\App\Http\Controllers\People\PersonController::class, 'store'])->name('people.store');
    Route::put('/people/{person}', [\App\Http\Controllers\People\PersonController::class, 'update'])->name('people.update');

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
        Route::get('/sales/payments/{payment}', 'show')->name('sales.payments.show');
        Route::get('/sales/payments/{payment}/edit', 'edit')->name('sales.payments.edit');
        Route::put('/sales/payments/{payment}', 'update')->name('sales.payments.update');
        Route::post('/sales/payments/{payment}/post', 'post')->name('sales.payments.post');
        Route::post('/sales/payments/{payment}/cancel', 'cancel')->name('sales.payments.cancel');
    });

    Route::get('/purchases', [PageController::class, 'show'])->defaults('page', 'purchases');

    Route::get('/people/operators', [PageController::class, 'show'])->defaults('page', 'people/operators');
    Route::get('/people/operators/theka', [PageController::class, 'show'])->defaults('page', 'people/operators/theka');
    Route::get('/people/payroll', [PageController::class, 'show'])->defaults('page', 'people/payroll');
    Route::get('/people/payroll/{id}', [PageController::class, 'show'])
        ->defaults('page', 'people/payroll/id')->where('id', '[\w-]+');
    Route::get('/people/expenses', [PageController::class, 'show'])->defaults('page', 'people/expenses');

    Route::get('/reports', [PageController::class, 'show'])->defaults('page', 'reports');
    Route::get('/reports/stock', [PageController::class, 'show'])->defaults('page', 'reports/stock');
    Route::get('/reports/production', [PageController::class, 'show'])->defaults('page', 'reports/production');
    Route::get('/reports/financial', [PageController::class, 'show'])->defaults('page', 'reports/financial');
    Route::get('/reports/raw-plastic', [PageController::class, 'show'])->defaults('page', 'reports/raw-plastic');
    Route::get('/reports/suppliers', [PageController::class, 'show'])->defaults('page', 'reports/suppliers');
    Route::get('/reports/dana-production', [PageController::class, 'show'])->defaults('page', 'reports/dana-production');
    Route::get('/reports/dana-stock', [PageController::class, 'show'])->defaults('page', 'reports/dana-stock');
    Route::get('/reports/waste', [PageController::class, 'show'])->defaults('page', 'reports/waste');
    Route::get('/reports/bag-production', [PageController::class, 'show'])->defaults('page', 'reports/bag-production');
    Route::get('/reports/finished-stock', [PageController::class, 'show'])->defaults('page', 'reports/finished-stock');
    Route::get('/reports/khata', [PageController::class, 'show'])->defaults('page', 'reports/khata');
    Route::get('/reports/payroll', [PageController::class, 'show'])->defaults('page', 'reports/payroll');
    Route::get('/reports/expenses', [PageController::class, 'show'])->defaults('page', 'reports/expenses');
    Route::get('/reports/overview', [PageController::class, 'show'])->defaults('page', 'reports/overview');
    Route::get('/reports/dana-purchase', [PageController::class, 'show'])->defaults('page', 'reports/dana-purchase');
    Route::get('/reports/sales', [PageController::class, 'show'])->defaults('page', 'reports/sales');
    Route::get('/reports/stock-report', [PageController::class, 'show'])->defaults('page', 'reports/stock-report');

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
    });

    Route::fallback([PageController::class, 'notFound']);
});