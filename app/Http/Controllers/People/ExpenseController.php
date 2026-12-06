<?php

namespace App\Http\Controllers\People;

use App\Http\Controllers\Controller;
use App\Http\Requests\Expenses\StoreExpenseRequest;
use App\Models\Mis\Expense;
use App\Services\Mis\Expenses\ExpenseService;
use App\Support\Mis\MisUserMessage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ExpenseController extends Controller
{
    public function __construct(private readonly ExpenseService $expenses) {}

    public function index(Request $request): Response
    {
        $filters = $request->only(['q', 'category_id', 'hall_ref', 'status', 'from', 'to']);

        return Inertia::render('people/expenses', [
            'expenses' => $this->expenses->paginate($filters),
            'summaries' => $this->expenses->postedSummaries(),
            'filters' => $filters,
            'categories' => $this->expenses->categoryOptions(),
            'halls' => $this->expenses->hallOptions(),
        ]);
    }

    public function store(StoreExpenseRequest $request): RedirectResponse
    {
        try {
            $saved = $this->expenses->saveDraft(null, $request->validated(), (int) $request->user()->id);
            if ($request->boolean('post')) {
                $this->expenses->post($saved->id);
            }
        } catch (\Throwable $e) {
            return back()->withErrors(['form' => MisUserMessage::from($e)])->withInput();
        }

        return redirect()
            ->route('people.expenses.index')
            ->with('status', $request->boolean('post') ? 'Expense posted.' : 'Draft saved.');
    }

    public function cancel(Expense $expense): RedirectResponse
    {
        try {
            $this->expenses->cancel($expense->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['expense' => MisUserMessage::from($e)]);
        }

        return redirect()->route('people.expenses.index')->with('status', 'Expense cancelled.');
    }
}
