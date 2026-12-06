<?php

namespace App\Http\Controllers\Reports;

use App\Http\Controllers\Controller;
use App\Services\Mis\Reports\FactoryReportService;
use App\Services\Mis\Reports\ProfitLossService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class FactoryReportController extends Controller
{
    public function __construct(
        private readonly FactoryReportService $reports,
        private readonly ProfitLossService $profitLoss,
    ) {}

    public function hub(): Response
    {
        return Inertia::render('reports');
    }

    public function stockGroup(): Response
    {
        return Inertia::render('reports/stock');
    }

    public function productionGroup(): Response
    {
        return Inertia::render('reports/production');
    }

    public function financialGroup(): Response
    {
        return Inertia::render('reports/financial');
    }

    public function rawPlastic(): Response
    {
        return Inertia::render('reports/raw-plastic', ['report' => $this->reports->rawPlastic()]);
    }

    public function suppliers(): Response
    {
        return Inertia::render('reports/suppliers', ['report' => $this->reports->rawPlastic()]);
    }

    public function danaStock(): Response
    {
        return Inertia::render('reports/dana-stock', ['report' => $this->reports->danaStock()]);
    }

    public function waste(): Response
    {
        return Inertia::render('reports/waste', ['report' => $this->reports->waste()]);
    }

    public function finishedStock(): Response
    {
        return Inertia::render('reports/finished-stock', ['report' => $this->reports->finishedStock()]);
    }

    public function khata(): Response
    {
        return Inertia::render('reports/khata', ['report' => $this->reports->khata()]);
    }

    public function payroll(): Response
    {
        return Inertia::render('reports/payroll', ['report' => $this->reports->payroll()]);
    }

    public function expenses(): Response
    {
        return Inertia::render('reports/expenses', ['report' => $this->reports->expenses()]);
    }

    public function overview(): Response
    {
        return Inertia::render('reports/overview', ['report' => $this->reports->financialOverview()]);
    }

    public function danaPurchase(): Response
    {
        return Inertia::render('reports/dana-purchase', ['report' => $this->reports->danaPurchases()]);
    }

    public function sales(): Response
    {
        return Inertia::render('reports/sales', ['report' => $this->reports->sales()]);
    }

    public function stock(): Response
    {
        return Inertia::render('reports/stock-report', ['report' => $this->reports->stock()]);
    }

    public function profitLoss(Request $request): Response
    {
        $tz = ProfitLossService::TIMEZONE;
        $today = Carbon::now($tz);
        $year = $request->integer('year') ?: $today->year;
        $month = $request->integer('month') ?: $today->month;
        if ($month < 1 || $month > 12) {
            $month = $today->month;
        }
        $from = $request->get('from');
        $to = $request->get('to');
        if (! is_string($from) || $from === '' || ! is_string($to) || $to === '') {
            $from = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->toDateString();
            $to = Carbon::create($year, $month, 1, 0, 0, 0, $tz)->endOfMonth()->toDateString();
        }
        $section = (string) $request->get('section', 'calculation');
        $allowed = ['calculation', 'sales', 'raw', 'dana', 'bags', 'payroll', 'expenses'];
        if (! in_array($section, $allowed, true)) {
            $section = 'calculation';
        }

        return Inertia::render('reports/profit-loss', [
            'report' => $this->profitLoss->build([
                'from' => $from,
                'to' => $to,
                'year' => $year,
                'month' => $month,
                'section' => $section,
            ]),
            'filters' => [
                'from' => $from,
                'to' => $to,
                'year' => $year,
                'month' => $month,
                'section' => $section,
            ],
        ]);
    }
}
