<?php

namespace App\Http\Middleware;

use App\Support\SetupState;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureInitialSetupAvailable
{
    public function handle(Request $request, Closure $next): Response
    {
        if (SetupState::hasAdministrator()) {
            abort(404);
        }

        return $next($request);
    }
}