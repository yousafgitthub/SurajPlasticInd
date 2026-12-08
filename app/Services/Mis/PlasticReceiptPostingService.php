<?php

namespace App\Services\Mis;

use App\Enums\DocumentStatus;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentAllocation;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SortingBatch;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Services\Mis\DailyClosing\DailyClosingLock;
use App\Support\Mis\MisMath;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class PlasticReceiptPostingService
{
    public function __construct(private readonly DailyClosingLock $closingLock) {}

    /**
     * @throws RuntimeException
     */
    public function post(PlasticReceipt $receipt): PlasticReceipt
    {
        return DB::transaction(function () use ($receipt) {
            $locked = PlasticReceipt::query()->lockForUpdate()->with('lines.category')->findOrFail($receipt->id);

            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft receipts can be posted.');
            }
            if ((float) $locked->paid_amount > 0) {
                $this->closingLock->assertOpen($locked->receipt_date->toDateString(), 'cash');
            }

            if (StockMovement::query()
                ->where('reference_type', 'receipt')
                ->where('reference_id', (string) $locked->id)
                ->exists()) {
                throw new RuntimeException('Receipt posting already recorded.');
            }

            $postedAt = now();
            $receiptRef = (string) $locked->id;

            foreach ($locked->lines as $line) {
                $sortedState = $line->sorted_state;
                $lot = StockLot::query()->lockForUpdate()->firstOrCreate(
                    [
                        'stock_kind' => 'raw_plastic',
                        'person_id' => $locked->person_id,
                        'source_receipt_id' => $receiptRef,
                        'category_id' => $line->category_id,
                        'color' => $line->color,
                        'sorted_state' => $sortedState,
                    ],
                    [
                        'available_kg' => 0,
                        'avg_rate' => 0,
                        'last_movement_at' => $postedAt,
                    ],
                );

                $before = (float) $lot->available_kg;
                $qty = (float) $line->qty_kg;
                $nextQty = (float) MisMath::roundKg($before + $qty);
                if ($nextQty > 0) {
                    $lot->avg_rate = MisMath::roundMoney(($before * (float) $lot->avg_rate + $qty * (float) $line->rate_per_kg) / $nextQty);
                }
                $lot->available_kg = MisMath::roundKg($nextQty);
                $lot->last_movement_at = $postedAt;
                $lot->save();

                StockMovement::query()->create([
                    'lot_id' => $lot->id,
                    'movement_type' => 'receipt_in',
                    'qty_kg' => MisMath::roundKg($qty),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'receipt',
                    'reference_id' => $receiptRef,
                    'note' => "{$locked->number} received",
                ]);
            }

            if ((float) $locked->total_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->receipt_date,
                    'entry_type' => 'payable',
                    'amount' => $locked->total_amount,
                    'reference_type' => 'plastic_receipt',
                    'reference_id' => $receiptRef,
                    'note' => "Payable for {$locked->number}",
                ]);
            }

            if ((float) $locked->paid_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->receipt_date,
                    'entry_type' => 'payment',
                    'amount' => $locked->paid_amount,
                    'reference_type' => 'plastic_receipt',
                    'reference_id' => $receiptRef,
                    'note' => "Payment on {$locked->number}",
                ]);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            return $locked->fresh(['lines.category', 'person']);
        });
    }

    /**
     * @throws RuntimeException
     */
    public function cancel(PlasticReceipt $receipt): PlasticReceipt
    {
        return DB::transaction(function () use ($receipt) {
            $locked = PlasticReceipt::query()->lockForUpdate()->findOrFail($receipt->id);

            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Receipt is already cancelled.');
            }

            $receiptRef = (string) $locked->id;

            $linkedPayment = PaymentAllocation::query()
                ->where('target_type', 'plastic_receipt')
                ->where('target_id', $receiptRef)
                ->whereHas('paymentDocument', fn ($q) => $q->where('status', '!=', DocumentStatus::Cancelled->value))
                ->exists();
            if ($linkedPayment) {
                throw new RuntimeException('Cancel related payment documents before cancelling this receipt.');
            }

            if ($locked->status === DocumentStatus::Posted) {
                if ((float) $locked->paid_amount > 0) {
                    $this->closingLock->assertOpen($locked->receipt_date->toDateString(), 'cash');
                }
                $linkedSort = SortingBatch::query()
                    ->where('source_receipt_id', $receiptRef)
                    ->where('status', '!=', DocumentStatus::Cancelled)
                    ->exists();
                if ($linkedSort) {
                    throw new RuntimeException('Cancel related sorting batches before cancelling this receipt.');
                }

                $lotIds = StockLot::query()
                    ->where('source_receipt_id', $receiptRef)
                    ->pluck('id');

                $consumed = StockMovement::query()
                    ->whereIn('lot_id', $lotIds)
                    ->where('movement_type', '!=', 'receipt_in')
                    ->exists();
                if ($consumed) {
                    throw new RuntimeException('Stock from this receipt has already been used. Cancel downstream documents first.');
                }

                KhataEntry::query()
                    ->where('reference_type', 'plastic_receipt')
                    ->where('reference_id', $receiptRef)
                    ->delete();

                $moves = StockMovement::query()
                    ->where('reference_type', 'receipt')
                    ->where('reference_id', $receiptRef)
                    ->lockForUpdate()
                    ->get();

                foreach ($moves as $move) {
                    $lot = StockLot::query()->lockForUpdate()->find($move->lot_id);
                    if ($lot) {
                        $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $move->qty_kg);
                        $lot->last_movement_at = now();
                        $lot->save();
                    }
                }

                StockMovement::query()
                    ->where('reference_type', 'receipt')
                    ->where('reference_id', $receiptRef)
                    ->delete();

                StockLot::query()
                    ->where('source_receipt_id', $receiptRef)
                    ->where('available_kg', '<=', MisMath::KG_EPS)
                    ->whereDoesntHave('movements')
                    ->delete();
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked->fresh(['lines.category', 'person']);
        });
    }
}