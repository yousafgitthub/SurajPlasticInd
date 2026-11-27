<?php

namespace App\Support\Mis;

final class MisMath
{
    public const KG_EPS = 0.001;

    public static function roundKg(float $value): string
    {
        return number_format(round($value, 3), 3, '.', '');
    }

    public static function roundMoney(float $value): string
    {
        return number_format(round($value, 2), 2, '.', '');
    }

    public static function lineAmount(float $qtyKg, float $ratePerKg): string
    {
        return self::roundMoney((float) self::roundKg($qtyKg) * $ratePerKg);
    }

    public static function outstanding(float $totalAmount, float $paidAmount): string
    {
        return self::roundMoney(max($totalAmount - $paidAmount, 0));
    }
}