<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PageController extends Controller
{
    public function show(Request $request): Response
    {
        $page = (string) $request->route('page');
        $id = $request->route('id');

        $props = array_filter([
            'id' => $id,
            'person' => $request->query('person'),
            'tab' => $request->query('tab'),
            'order' => $request->query('order'),
            'invoice' => $request->query('invoice'),
            'batch' => $request->query('batch'),
            'dashboard' => $request->query('dashboard'),
        ], static fn ($value) => $value !== null && $value !== '');

        return Inertia::render($page, $props);
    }

    public function notFound(): HttpResponse
    {
        return Inertia::render('NotFound')->toResponse(request())->setStatusCode(404);
    }
}