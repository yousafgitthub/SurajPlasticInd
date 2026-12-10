<?php

namespace App\Support;

final class VersionedAsset
{
    /**
     * Public-disk URL with a filemtime query string so replacements bust browser cache
     * without changing the path stored in views or the database.
     */
    public static function url(string $path): string
    {
        $path = ltrim($path, '/');
        $url = asset($path);
        $absolute = public_path($path);

        if (is_file($absolute)) {
            return $url.'?v='.filemtime($absolute);
        }

        return $url;
    }
}
