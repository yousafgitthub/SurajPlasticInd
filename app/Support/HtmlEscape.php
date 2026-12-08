<?php

namespace App\Support;

final class HtmlEscape
{
    public static function text(mixed $value): string
    {
        return str_replace(
            ['&', '<', '>', '"', "'"],
            ['&amp;', '&lt;', '&gt;', '&quot;', '&#39;'],
            (string) ($value ?? ''),
        );
    }
}
