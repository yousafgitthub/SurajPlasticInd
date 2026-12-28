<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Inertia\Inertia;
use Inertia\Response;

class PasswordResetLinkController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Auth/ForgotPassword', [
            'status' => session('status'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'locale' => ['nullable', 'in:en,ur'],
        ]);

        app()->setLocale(($validated['locale'] ?? 'en') === 'ur' ? 'ur' : 'en');

        Password::sendResetLink(['email' => $validated['email']]);

        return back()->with('status', 'If that email address is in our system, we will send a password reset link shortly.');
    }
}
