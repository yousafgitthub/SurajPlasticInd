<?php

namespace App\Support\Mis;

use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;

final class MaterialLineRules
{
    public const UNSORTED_DEFAULT_COLOR_NAME = 'Mixed';

    public static function receiptLineRequiresColor(MaterialCategory $category): bool
    {
        return ! $category->is_unsorted_bucket;
    }

    public static function normalizeColorId(mixed $colorId): ?int
    {
        if ($colorId === null || $colorId === '' || $colorId === 0 || $colorId === '0') {
            return null;
        }

        $id = (int) $colorId;

        return $id > 0 ? $id : null;
    }

    /**
     * @return array{color_id: ?int, color: string}
     */
    public static function resolveReceiptLineColor(MaterialCategory $category, ?int $colorId): array
    {
        if ($colorId !== null) {
            $color = MaterialColor::query()->find($colorId);
            if (! $color) {
                throw new \InvalidArgumentException('Please select a valid color.');
            }

            return ['color_id' => $color->id, 'color' => $color->name];
        }

        if (self::receiptLineRequiresColor($category)) {
            throw new \InvalidArgumentException('Please select a color for this material.');
        }

        $mixed = MaterialColor::query()
            ->where('is_active', true)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(self::UNSORTED_DEFAULT_COLOR_NAME)])
            ->first();

        if ($mixed) {
            return ['color_id' => $mixed->id, 'color' => $mixed->name];
        }

        return ['color_id' => null, 'color' => self::UNSORTED_DEFAULT_COLOR_NAME];
    }
}