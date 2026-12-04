<?php

namespace App\Support\Mis;

final class MaterialColorCode
{
    public static function normalize(?string $value): ?string
    {
        $raw = trim((string) $value);
        if ($raw === '') {
            return null;
        }

        $raw = ltrim($raw, '#');
        if (! preg_match('/^[0-9A-Fa-f]{6}$/', $raw)) {
            return null;
        }

        return '#'.strtoupper($raw);
    }
}