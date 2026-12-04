<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\InitialSetupRequest;
use App\Models\User;
use App\Support\SetupState;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class InitialSetupController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Auth/Setup');
    }

    public function store(InitialSetupRequest $request): RedirectResponse
    {
        $lock = Cache::lock('mis.initial-admin-setup', 10);

        if (! $lock->get()) {
            return back()->withErrors(['email' => 'Setup is in progress. Please try again in a moment.']);
        }

        try {
            if (SetupState::hasAdministrator()) {
                abort(404);
            }

            DB::transaction(function () use ($request) {
                if (User::query()->where('role', UserRole::Admin)->exists()) {
                    abort(404);
                }

                $user = User::query()->create([
                    'name' => $request->string('name')->toString(),
                    'email' => $request->string('email')->toString(),
                    'password' => $request->string('password')->toString(),
                    'role' => UserRole::Admin,
                    'is_active' => true,
                ]);

                SetupState::forgetCachedState();

                Auth::login($user);

                (new MisMasterDataSeeder)->run();
            });
        } finally {
            $lock->release();
        }

        $request->session()->regenerate();

        return \App\Support\AuthRedirect::afterLogin('/');
    }
}