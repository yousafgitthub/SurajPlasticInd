<?php

namespace App\Support\Mis;

use App\Models\Mis\MaterialCategory;
use App\Models\Mis\MaterialColor;
use App\Models\Mis\PlasticReceiptLine;
use App\Models\Mis\SortingOutputLine;
use App\Models\Mis\StockLot;
use Illuminate\Support\Collection;

final class MasterDataCatalog
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public static function categoryOptions(bool $activeOnly = true, array $includeIds = []): array
    {
        $query = MaterialCategory::query()->orderBy('name');
        if ($activeOnly) {
            $query->where(function ($q) use ($includeIds) {
                $q->where('is_active', true);
                if ($includeIds !== []) {
                    $q->orWhereIn('id', $includeIds);
                }
            });
        }

        return $query
            ->get(['id', 'name', 'is_unsorted_bucket', 'is_active'])
            ->map(fn (MaterialCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'isUnsortedBucket' => $category->is_unsorted_bucket,
                'isActive' => $category->is_active,
            ])
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function colorOptions(bool $activeOnly = true, array $includeIds = []): array
    {
        $query = MaterialColor::query()->orderBy('name');
        if ($activeOnly) {
            $query->where(function ($q) use ($includeIds) {
                $q->where('is_active', true);
                if ($includeIds !== []) {
                    $q->orWhereIn('id', $includeIds);
                }
            });
        }

        return $query
            ->get(['id', 'name', 'color_code', 'is_active'])
            ->map(fn (MaterialColor $color) => [
                'id' => $color->id,
                'name' => $color->name,
                'colorCode' => $color->color_code,
                'isActive' => $color->is_active,
            ])
            ->all();
    }

  /**
   * @param  array<int, array<string, mixed>>  $lines
   */
    public static function assertReceiptLines(array $lines): void
    {
        $categoryIds = collect($lines)->pluck('category_id')->map(fn ($id) => (int) $id)->unique();
        $colorIds = collect($lines)
            ->map(fn ($line) => MaterialLineRules::normalizeColorId($line['color_id'] ?? null))
            ->filter()
            ->unique();

        $categories = MaterialCategory::query()->whereIn('id', $categoryIds)->get()->keyBy('id');
        $colors = $colorIds->isNotEmpty()
            ? MaterialColor::query()->whereIn('id', $colorIds)->get()->keyBy('id')
            : collect();

        foreach ($lines as $index => $line) {
            $n = $index + 1;
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category || ! $category->is_active) {
                throw new \InvalidArgumentException("Line {$n}: choose an active material category.");
            }

            $colorId = MaterialLineRules::normalizeColorId($line['color_id'] ?? null);
            if (MaterialLineRules::receiptLineRequiresColor($category)) {
                $color = $colorId ? $colors->get($colorId) : null;
                if (! $color || ! $color->is_active) {
                    throw new \InvalidArgumentException("Line {$n}: Please select a color for this material.");
                }
            } elseif ($colorId !== null) {
                $color = $colors->get($colorId);
                if (! $color || ! $color->is_active) {
                    throw new \InvalidArgumentException("Line {$n}: This color is inactive.");
                }
            }
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $outputs
     */
    public static function assertSortingOutputs(array $outputs): void
    {
        $categoryIds = collect($outputs)->pluck('category_id')->map(fn ($id) => (int) $id)->unique();
        $colorIds = collect($outputs)->pluck('color_id')->map(fn ($id) => (int) $id)->unique();

        $categories = MaterialCategory::query()->whereIn('id', $categoryIds)->get()->keyBy('id');
        $colors = MaterialColor::query()->whereIn('id', $colorIds)->get()->keyBy('id');

        foreach ($outputs as $index => $line) {
            $n = $index + 1;
            $category = $categories->get((int) ($line['category_id'] ?? 0));
            if (! $category || ! $category->is_active || $category->is_unsorted_bucket) {
                throw new \InvalidArgumentException("Output {$n}: choose an active sorted material category.");
            }

            $color = $colors->get((int) ($line['color_id'] ?? 0));
            if (! $color || ! $color->is_active) {
                throw new \InvalidArgumentException("Output {$n}: choose an active material color.");
            }
        }
    }

    public static function categoryInUse(int $categoryId): bool
    {
        return PlasticReceiptLine::query()->where('category_id', $categoryId)->exists()
            || SortingOutputLine::query()->where('category_id', $categoryId)->exists()
            || StockLot::query()->where('category_id', $categoryId)->exists();
    }

    public static function colorInUse(int $colorId): bool
    {
        return PlasticReceiptLine::query()->where('color_id', $colorId)->exists()
            || SortingOutputLine::query()->where('color_id', $colorId)->exists();
    }

    /**
     * @param  Collection<int, MaterialColor>  $colors
     */
    public static function colorSnapshot(Collection $colors, int $colorId): string
    {
        $color = $colors->get($colorId);
        if (! $color) {
            throw new \InvalidArgumentException('Invalid material color.');
        }

        return $color->name;
    }
}