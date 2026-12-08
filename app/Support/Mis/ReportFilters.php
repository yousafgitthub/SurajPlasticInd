<?php

namespace App\Support\Mis;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

final class ReportFilters
{
    /**
     * @return array{from: ?string, to: ?string, product_id: ?int, person_id: ?int, category_id: ?int, color: ?string}
     */
    public static function fromRequest(Request $request): array
    {
        return [
            'from' => self::date($request->query('from')),
            'to' => self::date($request->query('to')),
            'product_id' => self::positiveInt($request->query('product_id')),
            'person_id' => self::positiveInt($request->query('person_id')),
            'category_id' => self::positiveInt($request->query('category_id')),
            'color' => self::text($request->query('color')),
        ];
    }

    /**
     * @param  Builder<\Illuminate\Database\Eloquent\Model>  $query
     * @param  array{from?: ?string, to?: ?string}  $filters
     */
    public static function constrainDate(Builder $query, string $column, array $filters): void
    {
        if (! empty($filters['from'])) {
            $query->whereDate($column, '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate($column, '<=', $filters['to']);
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{from: string, to: string, product_id: string, person_id: string, category_id: string, color: string}
     */
    public static function toInertia(array $filters): array
    {
        return [
            'from' => (string) ($filters['from'] ?? ''),
            'to' => (string) ($filters['to'] ?? ''),
            'product_id' => isset($filters['product_id']) ? (string) $filters['product_id'] : '',
            'person_id' => isset($filters['person_id']) ? (string) $filters['person_id'] : '',
            'category_id' => isset($filters['category_id']) ? (string) $filters['category_id'] : '',
            'color' => (string) ($filters['color'] ?? ''),
        ];
    }

    private static function date(mixed $value): ?string
    {
        if (! is_string($value) || $value === '') {
            return null;
        }
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return null;
        }

        return $value;
    }

    private static function positiveInt(mixed $value): ?int
    {
        $id = (int) $value;

        return $id > 0 ? $id : null;
    }

    private static function text(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }
        $text = trim($value);

        return $text === '' ? null : mb_substr($text, 0, 64);
    }
}
