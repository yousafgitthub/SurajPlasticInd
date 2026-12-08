<?php

namespace App\Http\Controllers\Mis;

use App\Http\Controllers\Controller;
use App\Http\Requests\Mis\ImportFactoryStoreRequest;
use App\Services\Mis\FactoryLocalStorageImportService;
use App\Support\Mis\MisUserMessage;
use Illuminate\Http\RedirectResponse;

class FactoryLocalStorageImportController extends Controller
{
    public function __construct(private readonly FactoryLocalStorageImportService $importer) {}

    public function store(ImportFactoryStoreRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        try {
            $result = $this->importer->import($validated, (int) $request->user()->id);
        } catch (\Throwable $e) {
            return back()->withErrors(['import' => MisUserMessage::from($e)]);
        }

        $parts = [];
        if ($result['expenses'] > 0) {
            $parts[] = $result['expenses'].' expense(s)';
        }
        if ($result['payrolls'] > 0) {
            $parts[] = $result['payrolls'].' payroll document(s)';
        }

        $status = match ($result['reason']) {
            'ok' => $parts === []
                ? 'Browser records were already in MySQL.'
                : 'Imported '.implode(' and ', $parts).' from this browser into MySQL.',
            'already_imported' => 'Browser records were already imported.',
            default => 'No browser business records needed importing.',
        };

        return back()->with('status', $status)->with('factoryStoreImported', true);
    }
}
