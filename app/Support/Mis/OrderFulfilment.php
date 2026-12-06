<?php

namespace App\Support\Mis;

final class OrderFulfilment
{
    public const Pending = 'pending';

    public const Partial = 'partial';

    public const Invoiced = 'invoiced';

    public const Completed = 'completed';

    public const Cancelled = 'cancelled';

    public static function fromQuantities(float $orderedKg, float $invoicedKg, bool $cancelled = false): string
    {
        if ($cancelled) {
            return self::Cancelled;
        }
        if ($invoicedKg <= MisMath::KG_EPS) {
            return self::Pending;
        }
        if ($orderedKg - $invoicedKg > MisMath::KG_EPS) {
            return self::Partial;
        }

        return self::Invoiced;
    }

    public static function label(string $status): string
    {
        return match ($status) {
            self::Partial, 'partial' => 'Partially Invoiced',
            self::Invoiced, 'invoiced', 'fulfilled' => 'Fully Invoiced',
            self::Completed, 'completed' => 'Completed',
            self::Cancelled, 'cancelled' => 'Cancelled',
            default => 'Pending',
        };
    }

    public static function paymentLabel(string $status): string
    {
        return match ($status) {
            'paid' => 'Paid',
            'partial' => 'Partially Paid',
            default => 'Unpaid',
        };
    }
}
