<?php

namespace App\Support\Mis;

/**
 * Production unaccounted KG. This is not a money figure.
 *
 * Dana:  raw input − good Dana (incl. Self-Waste) − scrap
 * Bags:  Dana input − finished bags − recorded waste
 *
 * Scrap/waste is subtracted so it is not counted as unaccounted.
 * The result may be positive, zero, or negative; it is not a save/post blocker.
 * Purchases, sales, expenses, and payments do not enter this formula.
 */
final class UnaccountedKg
{
    public static function of(float $inputKg, float $accountedKg, float $wasteKg): string
    {
        $input = (float) MisMath::roundKg($inputKg);
        $accounted = (float) MisMath::roundKg($accountedKg);
        $waste = (float) MisMath::roundKg($wasteKg);

        return MisMath::roundKg($input - $accounted - $waste);
    }
}
