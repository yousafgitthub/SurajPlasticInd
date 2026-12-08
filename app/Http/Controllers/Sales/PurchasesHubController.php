<?php

namespace App\Http\Controllers\Sales;

use App\Enums\DocumentStatus;
use App\Http\Controllers\Controller;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\PlasticReceipt;
use App\Support\Mis\MisMath;
use Inertia\Inertia;
use Inertia\Response;

class PurchasesHubController extends Controller
{
    public function index(): Response
    {
        $posted = DocumentStatus::Posted->value;

        $receipts = PlasticReceipt::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->orderByDesc('receipt_date')
            ->orderByDesc('id')
            ->limit(8)
            ->get()
            ->map(fn (PlasticReceipt $receipt) => [
                'id' => $receipt->id,
                'number' => $receipt->number,
                'personName' => $receipt->person?->name ?? '—',
                'totalKg' => (float) $receipt->total_kg,
                'outstandingAmount' => (float) $receipt->outstanding_amount,
            ])
            ->all();

        $purchases = DanaPurchase::query()
            ->with('person:id,name')
            ->where('status', $posted)
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->limit(8)
            ->get()
            ->map(fn (DanaPurchase $purchase) => [
                'id' => $purchase->id,
                'number' => $purchase->number,
                'personName' => $purchase->person?->name ?? '—',
                'totalKg' => (float) $purchase->total_kg,
                'outstandingAmount' => (float) $purchase->outstanding_amount,
            ])
            ->all();

        return Inertia::render('purchases', [
            'receipts' => $receipts,
            'danaPurchases' => $purchases,
            'summaries' => [
                'receiptCount' => PlasticReceipt::query()->where('status', $posted)->count(),
                'danaCount' => DanaPurchase::query()->where('status', $posted)->count(),
                'plasticOutstanding' => (float) MisMath::roundMoney(
                    (float) PlasticReceipt::query()->where('status', $posted)->sum('outstanding_amount'),
                ),
                'danaOutstanding' => (float) MisMath::roundMoney(
                    (float) DanaPurchase::query()->where('status', $posted)->sum('outstanding_amount'),
                ),
            ],
        ]);
    }
}
