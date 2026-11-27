<?php

namespace App\Support\Mis;

final class SalesMoney
{
    public static function paymentStatus(float $total, float $received): string
    {
        if ($received <= MisMath::KG_EPS) {
            return 'unpaid';
        }
        if ($total - $received <= MisMath::KG_EPS) {
            return 'paid';
        }

        return 'partial';
    }
}
