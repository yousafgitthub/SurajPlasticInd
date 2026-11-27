<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || ! $user->isAdmin()) {
            if ($request->header('X-Inertia')) {
                return Inertia::render('Errors/AccessDenied')
                    ->toResponse($request)
                    ->setStatusCode(403);
            }

            abort(403);
        }

        return $next($request);
    }
}