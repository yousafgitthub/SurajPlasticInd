<?php

namespace App\Http\Middleware;

use App\Support\SetupState;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureApplicationIsBootstrapped
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! SetupState::hasAdministrator()) {
            return redirect()->route('setup.show');
        }

        return $next($request);
    }
}