<?php

namespace App\Http\Controllers\Reports;

use App\Http\Controllers\Controller;
use App\Models\Mis\BagProduct;
use App\Models\Mis\ExpenseCategory;
use App\Models\Mis\Person;
use App\Models\Mis\StockLot;
use App\Support\Mis\MisMath;
use App\Services\Mis\Reports\FactoryReportService;
use App\Services\Mis\Reports\ProfitLossService;
use App\Support\Mis\ReportFilters;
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

    public function rawPlastic(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/raw-plastic', [
            'report' => $this->reports->rawPlastic($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['people' => $this->peopleOptions()],
        ]);
    }

    public function suppliers(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/suppliers', [
            'report' => $this->reports->rawPlastic($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['people' => $this->peopleOptions()],
        ]);
    }

    public function danaStock(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/dana-stock', [
            'report' => $this->reports->danaStock($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['colors' => $this->danaColorOptions()],
        ]);
    }

    public function waste(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/waste', [
            'report' => $this->reports->waste($filters),
            'filters' => ReportFilters::toInertia($filters),
        ]);
    }

    public function finishedStock(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/finished-stock', [
            'report' => $this->reports->finishedStock($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['products' => $this->productOptions()],
        ]);
    }

    public function khata(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/khata', [
            'report' => $this->reports->khata($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['people' => $this->peopleOptions()],
        ]);
    }

    public function payroll(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/payroll', [
            'report' => $this->reports->payroll($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['people' => $this->peopleOptions()],
        ]);
    }

    public function expenses(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/expenses', [
            'report' => $this->reports->expenses($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => [
                'categories' => ExpenseCategory::query()->orderBy('name')->get(['id', 'name']),
                'people' => $this->peopleOptions(),
            ],
        ]);
    }

    public function overview(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/overview', [
            'report' => $this->reports->financialOverview($filters),
            'filters' => ReportFilters::toInertia($filters),
        ]);
    }

    public function danaPurchase(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/dana-purchase', [
            'report' => $this->reports->danaPurchases($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['people' => $this->peopleOptions()],
        ]);
    }

    public function sales(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/sales', [
            'report' => $this->reports->sales($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['people' => $this->peopleOptions()],
        ]);
    }

    public function stock(Request $request): Response
    {
        $filters = ReportFilters::fromRequest($request);

        return Inertia::render('reports/stock-report', [
            'report' => $this->reports->stock($filters),
            'filters' => ReportFilters::toInertia($filters),
            'filterOptions' => ['products' => $this->productOptions()],
        ]);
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

    /** @return list<array{id: int, name: string}> */
    private function peopleOptions(): array
    {
        return Person::query()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Person $person) => ['id' => $person->id, 'name' => $person->name])
            ->all();
    }

    /** @return list<array{id: string, name: string}> */
    private function danaColorOptions(): array
    {
        return StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->whereNotNull('color')
            ->where('color', '!=', '')
            ->distinct()
            ->orderBy('color')
            ->pluck('color')
            ->map(fn ($color) => ['id' => (string) $color, 'name' => (string) $color])
            ->values()
            ->all();
    }

    /** @return list<array{id: int, name: string}> */
    private function productOptions(): array
    {
        return BagProduct::query()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (BagProduct $product) => ['id' => $product->id, 'name' => $product->name])
            ->all();
    }
}
