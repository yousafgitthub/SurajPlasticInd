<?php

namespace App\Http\Controllers\Website;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\View\View;

class QuoteRequestController extends Controller
{
    public function create(): View
    {
        return view('website.quote');
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:120'],
            'company_name' => ['nullable', 'string', 'max:160'],
            'phone' => ['required', 'string', 'max:40'],
            'email' => ['required', 'email', 'max:160'],
            'product_requirement' => ['required', 'string', 'max:2000'],
            'quantity' => ['nullable', 'string', 'max:120'],
            'message' => ['nullable', 'string', 'max:4000'],
        ]);

        Log::info('Public website quote request', $validated);

        $inbox = config('website.quote_inbox');
        if ($inbox && config('mail.default') !== 'log') {
            $body = collect($validated)->map(fn ($value, $key) => str_replace('_', ' ', $key).': '.$value)->implode("\n");
            Mail::raw($body, function ($message) use ($inbox): void {
                $message->to($inbox)->subject('Quote request — '.config('website.name'));
            });
        }

        return redirect()
            ->route('website.quote')
            ->with('quote_success', true);
    }
}