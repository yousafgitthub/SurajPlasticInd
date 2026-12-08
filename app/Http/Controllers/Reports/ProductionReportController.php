<?php

namespace App\Http\Controllers\Reports;

use App\Http\Controllers\Controller;
use App\Models\Mis\BagProduct;
use App\Services\Mis\UnaccountedProductionService;
use App\Support\Mis\ReportFilters;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductionReportController extends Controller
{
    public function __construct(private readonly UnaccountedProductionService $unaccounted) {}

    public function dana(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/dana-production', [
            'report' => $this->unaccounted->danaReport($filters),
            'filters' => ReportFilters::toInertia($filters),
        ]);
    }

    public function bags(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/bag-production', [
            'report' => $this->unaccounted->bagReport($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => [
                'products' => BagProduct::query()
                    ->orderBy('name')
                    ->get(['id', 'name'])
                    ->map(fn (BagProduct $product) => ['id' => $product->id, 'name' => $product->name])
                    ->all(),
            ],
        ]);
    }
}
