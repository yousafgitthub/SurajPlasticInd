<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

final class UserSessionInvalidator
{
    public static function invalidate(int $userId, ?string $keepSessionId = null): void
    {
        if (! Schema::hasTable('sessions')) {
            return;
        }

        $query = DB::table('sessions')->where('user_id', $userId);

        if (is_string($keepSessionId) && $keepSessionId !== '') {
            $query->where('id', '!=', $keepSessionId);
        }

        $query->delete();
    }
}
