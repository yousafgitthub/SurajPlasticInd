<?php

namespace App\Support;

use Illuminate\Http\Request;

final class HostContext
{
    public static function publicHost(): ?string
    {
        $host = parse_url((string) config('app.public_url'), PHP_URL_HOST);

        return is_string($host) && $host !== '' ? strtolower($host) : null;
    }

    public static function appHost(): ?string
    {
        $host = parse_url((string) config('app.url'), PHP_URL_HOST);

        return is_string($host) && $host !== '' ? strtolower($host) : null;
    }

    public static function publicRoot(): string
    {
        return rtrim((string) config('app.public_url'), '/');
    }

    public static function appRoot(): string
    {
        return rtrim((string) config('app.url'), '/');
    }

    public static function hostsAreSplit(): bool
    {
        $public = self::publicHost();
        $app = self::appHost();

        return $public !== null && $app !== null && $public !== $app;
    }

    public static function isWww(Request $request): bool
    {
        $public = self::publicHost();

        return $public !== null && strtolower($request->getHost()) === 'www.'.$public;
    }

    public static function isPublicApex(Request $request): bool
    {
        $public = self::publicHost();

        return $public !== null && strtolower($request->getHost()) === $public;
    }

    public static function isPublicSite(Request $request): bool
    {
        return self::isWww($request) || self::isPublicApex($request);
    }

    public static function join(string $root, string $uri): string
    {
        $root = rtrim($root, '/');

        if ($uri === '' || $uri === '/') {
            return $root.'/';
        }

        return $root.(str_starts_with($uri, '/') ? $uri : '/'.$uri);
    }

    public static function isApexHome(Request $request): bool
    {
        $path = $request->path();

        return $path === '/' || $path === '' || $request->getPathInfo() === '/';
    }

    public static function isPublicContentPath(Request $request): bool
    {
        if (self::isApexHome($request)) {
            return true;
        }

        return $request->is(
            'website',
            'website/*',
            'up',
            'sw.js',
            'favicon.ico',
            'robots.txt',
            'build/*',
            'images/*',
            'storage/*',
        );
    }

    public static function staffLoginUrl(): string
    {
        if (self::hostsAreSplit()) {
            return self::appRoot().'/login';
        }

        return route('login');
    }
}
