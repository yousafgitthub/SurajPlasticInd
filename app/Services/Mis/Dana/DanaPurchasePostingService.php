<?php

namespace App\Services\Mis\Dana;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentAllocation;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Services\Mis\DailyClosing\DailyClosingLock;
use App\Support\Mis\DanaLotService;
use App\Support\Mis\MisMath;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class DanaPurchasePostingService
{
    public function __construct(
        private readonly DanaLotService $danaLots,
        private readonly DailyClosingLock $closingLock,
    ) {}

    public function post(DanaPurchase $purchase): DanaPurchase
    {
        return DB::transaction(function () use ($purchase) {
            $locked = DanaPurchase::query()->lockForUpdate()->with('lines.category')->findOrFail($purchase->id);

            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft purchases can be posted.');
            }
            if ((float) $locked->paid_amount > 0) {
                $this->closingLock->assertOpen($locked->purchase_date->toDateString(), 'cash');
            }

            $ref = (string) $locked->id;
            if (StockMovement::query()->where('reference_type', 'dana_purchase')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Purchase already posted.');
            }

            $postedAt = now();
            foreach ($locked->lines as $line) {
                $lot = $this->danaLots->findOrCreate(
                    (int) $line->category_id,
                    $line->color,
                    'purchased',
                    $ref,
                    (int) $locked->person_id,
                    null,
                    (float) $line->rate_per_kg,
                    $postedAt,
                );
                $before = (float) $lot->available_kg;
                $qty = (float) $line->qty_kg;
                $next = MisMath::roundKg($before + $qty);
                if ($next > 0) {
                    $lot->avg_rate = MisMath::roundMoney(($before * (float) $lot->avg_rate + $qty * (float) $line->rate_per_kg) / $next);
                }
                $lot->available_kg = $next;
                $lot->last_movement_at = $postedAt;
                $lot->save();

                StockMovement::query()->create([
                    'lot_id' => $lot->id,
                    'movement_type' => 'purchase_in',
                    'qty_kg' => MisMath::roundKg($qty),
                    'occurred_at' => $postedAt,
                    'reference_type' => 'dana_purchase',
                    'reference_id' => $ref,
                    'note' => "{$locked->number} purchased @ {$line->rate_per_kg}/KG",
                ]);
            }

            if ((float) $locked->total_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->purchase_date,
                    'entry_type' => 'payable',
                    'amount' => $locked->total_amount,
                    'reference_type' => 'dana_purchase',
                    'reference_id' => $ref,
                    'note' => "Payable for {$locked->number}",
                ]);
            }
            if ((float) $locked->paid_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->purchase_date,
                    'entry_type' => 'payment',
                    'amount' => $locked->paid_amount,
                    'reference_type' => 'dana_purchase',
                    'reference_id' => $ref,
                    'note' => "Payment on {$locked->number}",
                ]);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            return $locked->fresh('lines');
        });
    }

    public function cancel(DanaPurchase $purchase): DanaPurchase
    {
        return DB::transaction(function () use ($purchase) {
            $locked = DanaPurchase::query()->lockForUpdate()->findOrFail($purchase->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Already cancelled.');
            }

            $ref = (string) $locked->id;

            $linkedPayment = PaymentAllocation::query()
                ->where('target_type', 'dana_purchase')
                ->where('target_id', $ref)
                ->whereHas('paymentDocument', fn ($q) => $q->where('status', '!=', DocumentStatus::Cancelled->value))
                ->exists();
            if ($linkedPayment) {
                throw new RuntimeException('Cancel related payment documents before cancelling this Dana purchase.');
            }

            if ($locked->status === DocumentStatus::Posted) {
                if ((float) $locked->paid_amount > 0) {
                    $this->closingLock->assertOpen($locked->purchase_date->toDateString(), 'cash');
                }
                $lotIds = StockMovement::query()
                    ->where('reference_type', 'dana_purchase')
                    ->where('reference_id', $ref)
                    ->pluck('lot_id');

                $consumed = $lotIds->isNotEmpty() && StockMovement::query()
                    ->whereIn('lot_id', $lotIds)
                    ->where(function ($q) use ($ref) {
                        $q->where('reference_type', '!=', 'dana_purchase')
                            ->orWhere('reference_id', '!=', $ref);
                    })
                    ->exists();
                if ($consumed) {
                    throw new RuntimeException('Dana from this purchase has already been used. Cancel downstream documents first.');
                }

                KhataEntry::query()
                    ->where('reference_type', 'dana_purchase')
                    ->where('reference_id', $ref)
                    ->delete();

                $moves = StockMovement::query()
                    ->where('reference_type', 'dana_purchase')
                    ->where('reference_id', $ref)
                    ->lockForUpdate()
                    ->get();

                foreach ($moves as $move) {
                    $lot = StockLot::query()->lockForUpdate()->find($move->lot_id);
                    if (! $lot) {
                        continue;
                    }
                    $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $move->qty_kg);
                    $lot->last_movement_at = now();
                    $lot->save();
                }

                StockMovement::query()->where('reference_type', 'dana_purchase')->where('reference_id', $ref)->delete();
                StockLot::deleteEmptyOrphansTouchedBy($lotIds);
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked;
        });
    }
}