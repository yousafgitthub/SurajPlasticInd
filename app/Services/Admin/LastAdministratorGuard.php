<?php

namespace App\Services\Admin;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Validation\ValidationException;

final class LastAdministratorGuard
{
    public function assertCanChange(User $target, UserRole $newRole, bool $newActive): void
    {
        $currentlyActiveAdmin = $target->isAdmin() && $target->is_active;
        $willBeActiveAdmin = $newRole === UserRole::Admin && $newActive;
        if (! $currentlyActiveAdmin || $willBeActiveAdmin) {
            return;
        }

        $otherActiveAdmins = User::query()
            ->where('id', '!=', $target->id)
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->lockForUpdate()
            ->count();

        if ($otherActiveAdmins === 0) {
            throw ValidationException::withMessages([
                'role' => 'The last active administrator cannot be demoted or deactivated.',
            ]);
        }
    }
}
