<?php

namespace App\Services\Mis\Payroll;

use App\Enums\DocumentStatus;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PayrollDocument;
use App\Services\Mis\DailyClosing\DailyClosingLock;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class PayrollPostingService
{
    public function __construct(private readonly DailyClosingLock $closingLock) {}

    public function post(PayrollDocument $document): PayrollDocument
    {
        return DB::transaction(function () use ($document) {
            $locked = PayrollDocument::query()->lockForUpdate()->findOrFail($document->id);
            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft payroll can be posted.');
            }
            if ((float) $locked->paid_amount > 0) {
                $this->closingLock->assertOpen($locked->period_end->toDateString(), (string) $locked->payment_method);
            }

            $ref = (string) $locked->id;
            if (KhataEntry::query()->where('reference_type', 'payroll')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Payroll already posted.');
            }

            if ((float) $locked->net_payable > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->period_end,
                    'entry_type' => 'payable',
                    'amount' => $locked->net_payable,
                    'reference_type' => 'payroll',
                    'reference_id' => $ref,
                    'note' => "Payable for {$locked->number}",
                ]);
            }

            if ((float) $locked->paid_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->period_end,
                    'entry_type' => 'payment',
                    'amount' => $locked->paid_amount,
                    'reference_type' => 'payroll',
                    'reference_id' => $ref,
                    'note' => "Payment on {$locked->number}",
                ]);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = now();
            $locked->save();

            return $locked->fresh('person');
        });
    }

    public function cancel(PayrollDocument $document): PayrollDocument
    {
        return DB::transaction(function () use ($document) {
            $locked = PayrollDocument::query()->lockForUpdate()->findOrFail($document->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Payroll is already cancelled.');
            }

            if ($locked->status === DocumentStatus::Posted) {
                if ((float) $locked->paid_amount > 0) {
                    $this->closingLock->assertOpen($locked->period_end->toDateString(), (string) $locked->payment_method);
                }
                KhataEntry::query()
                    ->where('reference_type', 'payroll')
                    ->where('reference_id', (string) $locked->id)
                    ->delete();
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            return $locked;
        });
    }
}
