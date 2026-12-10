<?php

namespace App\Http\Middleware;

use App\Support\HostContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CanonicalPublicHost
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! HostContext::hostsAreSplit()) {
            return $next($request);
        }

        if (HostContext::isWww($request)) {
            return redirect()->away(
                HostContext::join(HostContext::publicRoot(), $request->getRequestUri()),
                301,
            );
        }

        if (HostContext::isPublicApex($request)) {
            if (HostContext::isApexHome($request)) {
                return app(SecurityHeaders::class)->handle(
                    $request,
                    static fn () => response()->view('website.home'),
                );
            }

            if (! HostContext::isPublicContentPath($request)) {
                return redirect()->away(
                    HostContext::join(HostContext::appRoot(), $request->getRequestUri()),
                    301,
                );
            }
        }

        return $next($request);
    }
}
