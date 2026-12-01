<?php

namespace App\Database;

use Illuminate\Support\Facades\Schema;

/**
 * Shared MySQL/MariaDB (Namecheap, cPanel, etc.) often use utf8mb4 with a ~1000-byte
 * limit per index key. Indexed utf8mb4 VARCHAR(n) uses up to 4×n bytes, so a lone
 * 255-char unique/primary key exceeds the limit, and composite indexes on multiple
 * default-length strings fail even after defaultStringLength(191).
 */
final class ConfigureSharedMysqlSchema
{
    public static function apply(): void
    {
        Schema::defaultStringLength(self::defaultStringLength());
    }

    public static function defaultStringLength(): int
    {
        return max(64, (int) config('database.schema.default_string_length', 191));
    }

    /**
     * VARCHAR length for string columns that appear in multi-column (or wide) indexes.
     */
    public static function indexedStringLength(): int
    {
        return max(32, (int) config('database.schema.indexed_string_length', 100));
    }
}