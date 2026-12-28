<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Support\UserSessionInvalidator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;

class ChangePasswordController extends Controller
{
    public function edit(): RedirectResponse
    {
        return redirect()->to('/settings#change-password');
    }

    public function update(ChangePasswordRequest $request): RedirectResponse
    {
        $user = $request->user();

        $user->forceFill([
            'password' => $request->string('password')->toString(),
            'remember_token' => Str::random(60),
        ])->save();

        $request->session()->regenerate();
        UserSessionInvalidator::invalidate((int) $user->id, $request->session()->getId());

        return redirect()->to('/settings#change-password')->with('status', 'Your password has been changed.');
    }
}
