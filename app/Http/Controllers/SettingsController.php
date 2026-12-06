<?php

namespace App\Http\Controllers;

use App\Http\Requests\Settings\UpdateCompanySettingsRequest;
use App\Services\Mis\AppSettingsService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function __construct(private readonly AppSettingsService $settings) {}

    public function edit(): Response
    {
        return Inertia::render('settings', [
            'company' => $this->settings->company(),
        ]);
    }

    public function update(UpdateCompanySettingsRequest $request): RedirectResponse
    {
        $this->settings->updateCompany($request->validated());

        return back()->with('status', 'Company details saved.');
    }
}
