<?php

namespace App\Http\Controllers\Reports;

use App\Http\Controllers\Controller;
use App\Services\Mis\UnaccountedProductionService;
use Inertia\Inertia;
use Inertia\Response;

class ProductionReportController extends Controller
{
    public function __construct(private readonly UnaccountedProductionService $unaccounted) {}

    public function dana(): Response
    {
        return Inertia::render('reports/dana-production', [
            'report' => $this->unaccounted->danaReport(),
        ]);
    }

    public function bags(): Response
    {
        return Inertia::render('reports/bag-production', [
            'report' => $this->unaccounted->bagReport(),
        ]);
    }
}
