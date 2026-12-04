<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user?->toInertiaArray(),
            ],
            'flash' => [
                'status' => fn () => $request->session()->get('status'),
                'createdPersonId' => fn () => $request->session()->get('createdPersonId'),
                'createdCategoryId' => fn () => $request->session()->get('createdCategoryId'),
                'createdColorId' => fn () => $request->session()->get('createdColorId'),
                'createdDanaCategoryId' => fn () => $request->session()->get('createdDanaCategoryId'),
            ],
        ];
    }
}
