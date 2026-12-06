<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Services\Mis\DailyClosing\DailyClosingLock;
use App\Support\Mis\MisMath;
use App\Support\Mis\SalesMoney;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class PaymentPostingService
{
    public function __construct(private readonly DailyClosingLock $closingLock) {}

    public function post(PaymentDocument $document): PaymentDocument
    {
        return DB::transaction(function () use ($document) {
            $locked = PaymentDocument::query()->lockForUpdate()->with('allocations')->findOrFail($document->id);
            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft payments can be posted.');
            }
            $this->closingLock->assertOpen($locked->payment_date->toDateString(), (string) $locked->method);

            $ref = (string) $locked->id;
            if (KhataEntry::query()->where('reference_type', 'payment_doc')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Payment already posted.');
            }

            $postedAt = now();
            KhataEntry::query()->create([
                'person_id' => $locked->person_id,
                'entry_date' => $locked->payment_date,
                'entry_type' => $locked->direction === 'in' ? 'receipt' : 'payment',
                'amount' => $locked->amount,
                'reference_type' => 'payment_doc',
                'reference_id' => $ref,
                'note' => "{$locked->number} ".($locked->direction === 'in' ? 'receipt' : 'payment')." ({$locked->method})",
            ]);

            foreach ($locked->allocations as $allocation) {
                $this->applyAllocation($allocation->target_type, (string) $allocation->target_id, (float) $allocation->amount, false);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            return $locked->fresh(['allocations', 'person']);
        });
    }

    public function cancel(PaymentDocument $document): PaymentDocument
    {
        return DB::transaction(function () use ($document) {
            $locked = PaymentDocument::query()->lockForUpdate()->with('allocations')->findOrFail($document->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Already cancelled.');
            }
            if ($locked->status === DocumentStatus::Posted) {
                $this->closingLock->assertOpen($locked->payment_date->toDateString(), (string) $locked->method);
            }

            $ref = (string) $locked->id;
            if ($locked->status === DocumentStatus::Posted) {
                KhataEntry::query()
                    ->where('reference_type', 'payment_doc')
                    ->where('reference_id', $ref)
                    ->delete();
                foreach ($locked->allocations as $allocation) {
                    $this->applyAllocation($allocation->target_type, (string) $allocation->target_id, (float) $allocation->amount, true);
                }
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked;
        });
    }

    private function applyAllocation(string $targetType, string $targetId, float $amount, bool $reverse): void
    {
        $delta = $reverse ? -$amount : $amount;

        if ($targetType === 'sales_invoice') {
            $invoice = SalesInvoice::query()->lockForUpdate()->find($targetId);
            if (! $invoice || ($invoice->status !== DocumentStatus::Posted && ! $reverse)) {
                return;
            }
            $received = (float) MisMath::roundMoney(max((float) $invoice->received_amount + $delta, 0));
            $invoice->received_amount = MisMath::roundMoney($received);
            $invoice->outstanding_amount = MisMath::outstanding((float) $invoice->total_amount, $received);
            $invoice->payment_status = SalesMoney::paymentStatus((float) $invoice->total_amount, $received);
            $invoice->save();

            return;
        }

        if ($targetType === 'plastic_receipt') {
            $receipt = PlasticReceipt::query()->lockForUpdate()->find($targetId);
            if (! $receipt || ($receipt->status !== DocumentStatus::Posted && ! $reverse)) {
                return;
            }
            $paid = (float) MisMath::roundMoney(max((float) $receipt->paid_amount + $delta, 0));
            $receipt->paid_amount = MisMath::roundMoney($paid);
            $receipt->outstanding_amount = MisMath::outstanding((float) $receipt->total_amount, $paid);
            $receipt->save();

            return;
        }

        if ($targetType === 'dana_purchase') {
            $purchase = DanaPurchase::query()->lockForUpdate()->find($targetId);
            if (! $purchase || ($purchase->status !== DocumentStatus::Posted && ! $reverse)) {
                return;
            }
            $paid = (float) MisMath::roundMoney(max((float) $purchase->paid_amount + $delta, 0));
            $purchase->paid_amount = MisMath::roundMoney($paid);
            $purchase->outstanding_amount = MisMath::outstanding((float) $purchase->total_amount, $paid);
            $purchase->save();
        }
    }
}
