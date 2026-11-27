<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

final class SetupState
{
    private static ?bool $hasAdministrator = null;

    public static function hasAdministrator(): bool
    {
        if (self::$hasAdministrator !== null) {
            return self::$hasAdministrator;
        }

        self::$hasAdministrator = User::query()
            ->where('role', UserRole::Admin->value)
            ->exists();

        return self::$hasAdministrator;
    }

    public static function forgetCachedState(): void
    {
        self::$hasAdministrator = null;
        Cache::forget('mis.has_administrator');
    }

    public static function refreshAdministratorFlag(): bool
    {
        self::forgetCachedState();

        return self::hasAdministrator();
    }
}