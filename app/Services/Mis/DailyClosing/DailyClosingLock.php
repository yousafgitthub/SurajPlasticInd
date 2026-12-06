<?php

namespace App\Services\Mis\DailyClosing;

use App\Models\Mis\CashAccount;
use App\Models\Mis\DailyClosing;
use RuntimeException;

final class DailyClosingLock
{
    public function assertOpen(string $businessDate, string $method = 'cash'): void
    {
        $account = $this->accountForMethod($method);
        if (! $account) {
            return;
        }

        $latest = DailyClosing::query()
            ->where('cash_account_id', $account->id)
            ->whereDate('business_date', $businessDate)
            ->orderByDesc('generation')
            ->first();

        if ($latest && $latest->status === DailyClosing::STATUS_CLOSED) {
            throw new RuntimeException(
                "This business date is closed for {$account->name}. Reopen Daily Closing before changing money on {$businessDate}."
            );
        }
    }

    public function accountForMethod(string $method): ?CashAccount
    {
        $kind = $method === 'cash' ? 'cash' : 'bank';

        return CashAccount::query()
            ->where('kind', $kind)
            ->where('is_active', true)
            ->orderBy('id')
            ->first();
    }
}
