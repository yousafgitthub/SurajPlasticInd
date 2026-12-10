<?php

use App\Http\Controllers\Website\WebsiteController;
use App\Support\HostContext;
use Illuminate\Support\Facades\Route;

$publicHost = HostContext::publicHost();

if ($publicHost === null) {
    return;
}

Route::domain($publicHost)->group(function () {
    Route::get('/', [WebsiteController::class, 'home'])->name('public.home');
});
