<?php

namespace App\Support;

use Illuminate\Http\RedirectResponse;

final class AuthRedirect
{
  /**
   * Redirect after login, ignoring unsafe "intended" URLs (e.g. /sw.js cached from a prior PWA).
   */
  public static function afterLogin(string $default = '/'): RedirectResponse
  {
    $intended = session()->pull('url.intended', $default);

    if (! self::isSafeAppPath($intended)) {
      $intended = $default;
    }

    return redirect($intended);
  }

  public static function isSafeAppPath(string $url): bool
  {
    $path = parse_url($url, PHP_URL_PATH) ?? '/';

    if ($path === '/' || $path === '') {
      return true;
    }

    $blocked = [
      '/sw.js',
      '/service-worker.js',
      '/manifest.json',
      '/favicon.ico',
      '/robots.txt',
      '/up',
    ];

    if (in_array($path, $blocked, true)) {
      return false;
    }

    if (preg_match('#^/(build|storage|vendor|@vite|_ignition)#', $path)) {
      return false;
    }

    if (preg_match('#\.(js|css|map|json|woff2?|png|jpe?g|gif|svg|ico|webp|txt)$#i', $path)) {
      return false;
    }

    return str_starts_with($path, '/') && ! str_starts_with($path, '//');
  }
}