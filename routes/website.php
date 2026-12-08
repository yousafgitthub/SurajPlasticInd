<?php

use App\Http\Controllers\Website\ContactEnquiryController;
use App\Http\Controllers\Website\QuoteRequestController;
use App\Http\Controllers\Website\WebsiteController;
use Illuminate\Support\Facades\Route;

Route::prefix('website')->name('website.')->group(function () {
    Route::get('/', [WebsiteController::class, 'home'])->name('home');
    Route::get('/about', [WebsiteController::class, 'about'])->name('about');
    Route::get('/products', [WebsiteController::class, 'products'])->name('products');
    Route::get('/manufacturing', [WebsiteController::class, 'manufacturing'])->name('manufacturing');
    Route::get('/quality', [WebsiteController::class, 'quality'])->name('quality');
    Route::get('/gallery', [WebsiteController::class, 'gallery'])->name('gallery');
    Route::get('/contact', [WebsiteController::class, 'contact'])->name('contact');
    Route::post('/contact', [ContactEnquiryController::class, 'store'])
        ->middleware('throttle:5,10')
        ->name('contact.store');

    Route::get('/quote', [QuoteRequestController::class, 'create'])->name('quote');
    Route::post('/quote', [QuoteRequestController::class, 'store'])
        ->middleware('throttle:5,10')
        ->name('quote.store');
});