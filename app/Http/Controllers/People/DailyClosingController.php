<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Http\Requests\DailyClosing\CloseDailyClosingRequest;
use App\Http\Requests\DailyClosing\ReopenDailyClosingRequest;
use App\Http\Requests\DailyClosing\StoreDailyClosingDraftRequest;
use App\Models\Mis\DailyClosing;
use App\Services\Mis\DailyClosing\DailyClosingService;
use App\Support\Mis\MisUserMessage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DailyClosingController extends Controller
{
    public function __construct(private readonly DailyClosingService $closings) {}

    public function index(Request $request): Response
    {
        $date = $request->get('date');
        $accountId = $request->integer('cash_account_id') ?: null;

        return Inertia::render('people/daily-closing', [
            'report' => $this->closings->build(is_string($date) ? $date : null, $accountId),
        ]);
    }

    public function history(Request $request): Response
    {
        $from = $request->get('from');
        $to = $request->get('to');
        $accountId = $request->integer('cash_account_id') ?: null;

        return Inertia::render('people/daily-closing/history', [
            'history' => $this->closings->history(
                is_string($from) ? $from : null,
                is_string($to) ? $to : null,
                $accountId,
            ),
        ]);
    }

    public function store(StoreDailyClosingDraftRequest $request): RedirectResponse
    {
        try {
            $saved = $this->closings->saveDraft($request->validated(), (int) $request->user()->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('people.daily-closing.index', [
                'date' => $saved->business_date->toDateString(),
                'cash_account_id' => $saved->cash_account_id,
            ])
            ->with('status', 'Daily closing draft saved.');
    }

    public function close(CloseDailyClosingRequest $request): RedirectResponse
    {
        try {
            $saved = $this->closings->close($request->validated(), (int) $request->user()->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('people.daily-closing.index', [
                'date' => $saved->business_date->toDateString(),
                'cash_account_id' => $saved->cash_account_id,
            ])
            ->with('status', 'Day closed.');
    }

    public function reopen(ReopenDailyClosingRequest $request, DailyClosing $closing): RedirectResponse
    {
        try {
            $next = $this->closings->reopen(
                $closing->id,
                (string) $request->validated('reason'),
                (int) $request->user()->id,
                (bool) $request->user()->isAdmin(),
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('people.daily-closing.index', [
                'date' => $next->business_date->toDateString(),
                'cash_account_id' => $next->cash_account_id,
            ])
            ->with('status', 'Day reopened. Previous closing remains in history.');
    }
}
