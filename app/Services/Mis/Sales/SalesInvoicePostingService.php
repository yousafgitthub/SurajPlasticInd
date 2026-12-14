<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentAllocation;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Models\Mis\StockLot;
use App\Models\Mis\StockMovement;
use App\Services\Mis\DailyClosing\DailyClosingLock;
use App\Support\Mis\MisMath;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class SalesInvoicePostingService
{
    public function __construct(
        private readonly OrderInvoiceProgress $progress,
        private readonly DailyClosingLock $closingLock,
    ) {}

    public function post(SalesInvoice $invoice): SalesInvoice
    {
        return DB::transaction(function () use ($invoice) {
            $locked = SalesInvoice::query()
                ->lockForUpdate()
                ->with(['lines.product', 'lines.danaCategory', 'person'])
                ->findOrFail($invoice->id);

            if ($locked->status !== DocumentStatus::Draft) {
                throw new RuntimeException('Only draft invoices can be posted.');
            }
            if ((float) $locked->received_amount > 0) {
                $this->closingLock->assertOpen($locked->invoice_date->toDateString(), 'cash');
            }

            if ($locked->order_id) {
                $order = SalesCustomerOrder::query()->lockForUpdate()->with('lines')->find($locked->order_id);
                if (! $order || $order->status !== DocumentStatus::Posted) {
                    throw new RuntimeException('Linked order is not available.');
                }
                $this->progress->assertWithinRemaining(
                    $order,
                    $locked->lines->map(fn ($line) => [
                        'order_line_id' => $line->order_line_id,
                        'line_type' => $line->line_type ?? 'bag',
                        'product_id' => $line->product_id,
                        'dana_category_id' => $line->dana_category_id,
                        'color' => $line->color,
                        'qty_kg' => $line->qty_kg,
                    ])->all(),
                    $locked->id,
                );
            }

            $ref = (string) $locked->id;
            if (StockMovement::query()->where('reference_type', 'sale')->where('reference_id', $ref)->exists()) {
                throw new RuntimeException('Sales invoice already posted.');
            }

            $postedAt = now();
            foreach ($locked->lines as $line) {
                $need = (float) $line->qty_kg;
                if (($line->line_type ?? 'bag') === 'dana') {
                    $this->deductDanaLine($line, $need, $ref, $locked->number, $postedAt);
                } else {
                    $this->deductBagLine($line, $need, $ref, $locked->number, $postedAt);
                }
            }

            if ((float) $locked->total_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->invoice_date,
                    'entry_type' => 'receivable',
                    'amount' => $locked->total_amount,
                    'reference_type' => 'sales_invoice',
                    'reference_id' => $ref,
                    'note' => "Receivable for {$locked->number}",
                ]);
            }
            if ((float) $locked->received_amount > 0) {
                KhataEntry::query()->create([
                    'person_id' => $locked->person_id,
                    'entry_date' => $locked->invoice_date,
                    'entry_type' => 'receipt',
                    'amount' => $locked->received_amount,
                    'reference_type' => 'sales_invoice',
                    'reference_id' => $ref,
                    'note' => "Receipt on {$locked->number}",
                ]);
            }

            $locked->status = DocumentStatus::Posted;
            $locked->posted_at = $postedAt;
            $locked->save();

            if ($locked->order_id) {
                $order = SalesCustomerOrder::query()->lockForUpdate()->find($locked->order_id);
                if ($order && $order->status !== DocumentStatus::Cancelled) {
                    $this->progress->sync($order);
                }
            }

            return $locked->fresh(['lines.product', 'lines.danaCategory', 'person']);
        });
    }

    public function cancel(SalesInvoice $invoice): SalesInvoice
    {
        return DB::transaction(function () use ($invoice) {
            $locked = SalesInvoice::query()->lockForUpdate()->findOrFail($invoice->id);
            if ($locked->status === DocumentStatus::Cancelled) {
                throw new RuntimeException('Already cancelled.');
            }

            $ref = (string) $locked->id;
            $linked = PaymentAllocation::query()
                ->where('target_type', 'sales_invoice')
                ->where('target_id', $ref)
                ->whereHas('paymentDocument', fn ($q) => $q->where('status', '!=', DocumentStatus::Cancelled->value))
                ->exists();
            if ($linked) {
                throw new RuntimeException('Cancel related payment documents before cancelling this invoice.');
            }

            if ($locked->status === DocumentStatus::Posted) {
                if ((float) $locked->received_amount > 0) {
                    $this->closingLock->assertOpen($locked->invoice_date->toDateString(), 'cash');
                }
                $this->undoStock($ref);
                KhataEntry::query()
                    ->where('reference_type', 'sales_invoice')
                    ->where('reference_id', $ref)
                    ->delete();
            }

            $locked->status = DocumentStatus::Cancelled;
            $locked->posted_at = null;
            $locked->save();

            if ($locked->order_id) {
                $order = SalesCustomerOrder::query()->lockForUpdate()->find($locked->order_id);
                if ($order && $order->status !== DocumentStatus::Cancelled) {
                    $this->progress->sync($order);
                }
            }

            return $locked;
        });
    }

    private function deductBagLine(object $line, float $need, string $ref, string $number, $postedAt): void
    {
        $lot = StockLot::query()
            ->where('stock_kind', 'finished')
            ->where('product_id', $line->product_id)
            ->lockForUpdate()
            ->first();
        if (! $lot || (float) $lot->available_kg + MisMath::KG_EPS < $need) {
            $name = $line->product?->name ?? 'product';
            throw new RuntimeException("Insufficient finished stock for {$name}.");
        }
        $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - $need);
        $lot->sold_kg = MisMath::roundKg((float) $lot->sold_kg + $need);
        $lot->last_movement_at = $postedAt;
        $lot->save();

        StockMovement::query()->create([
            'lot_id' => $lot->id,
            'movement_type' => 'sale_out',
            'qty_kg' => MisMath::roundKg(-$need),
            'occurred_at' => $postedAt,
            'reference_type' => 'sale',
            'reference_id' => $ref,
            'note' => "{$number} sold ".($line->product?->name ?? 'bags'),
        ]);
    }

    private function deductDanaLine(object $line, float $need, string $ref, string $number, $postedAt): void
    {
        $categoryId = (int) $line->dana_category_id;
        $color = trim((string) ($line->color ?? ''));
        $label = $line->danaCategory?->name
            ? trim(($line->danaCategory->name).($color !== '' ? " — {$color}" : ''))
            : 'Dana';

        $lots = StockLot::query()
            ->where('stock_kind', 'dana')
            ->where('category_id', $categoryId)
            ->whereRaw('LOWER(TRIM(color)) = ?', [mb_strtolower($color)])
            ->where('available_kg', '>', MisMath::KG_EPS)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $available = (float) $lots->sum(fn (StockLot $lot) => (float) $lot->available_kg);
        if ($need - $available > MisMath::KG_EPS) {
            throw new RuntimeException(
                "Insufficient Dana stock for {$label}: need ".MisMath::roundKg($need).' KG, available '.MisMath::roundKg($available).' KG.'
            );
        }

        $remaining = $need;
        foreach ($lots as $lot) {
            if ($remaining <= MisMath::KG_EPS) {
                break;
            }
            $take = min($remaining, (float) $lot->available_kg);
            if ($take <= MisMath::KG_EPS) {
                continue;
            }
            $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - $take);
            $lot->sold_kg = MisMath::roundKg((float) $lot->sold_kg + $take);
            $lot->last_movement_at = $postedAt;
            $lot->save();

            StockMovement::query()->create([
                'lot_id' => $lot->id,
                'movement_type' => 'sale_out',
                'qty_kg' => MisMath::roundKg(-$take),
                'occurred_at' => $postedAt,
                'reference_type' => 'sale',
                'reference_id' => $ref,
                'note' => "{$number} sold Dana {$label}",
            ]);
            $remaining -= $take;
        }

        if ($remaining > MisMath::KG_EPS) {
            throw new RuntimeException("Insufficient Dana stock for {$label}.");
        }
    }

    private function undoStock(string $ref): void
    {
        $moves = StockMovement::query()
            ->where('reference_type', 'sale')
            ->where('reference_id', $ref)
            ->lockForUpdate()
            ->get();

        foreach ($moves as $move) {
            $lot = StockLot::query()->lockForUpdate()->find($move->lot_id);
            if (! $lot) {
                continue;
            }
            $lot->available_kg = MisMath::roundKg((float) $lot->available_kg - (float) $move->qty_kg);
            if ($move->movement_type === 'sale_out') {
                $lot->sold_kg = MisMath::roundKg(max((float) $lot->sold_kg + (float) $move->qty_kg, 0));
            }
            $lot->last_movement_at = now();
            $lot->save();
        }

        StockMovement::query()->where('reference_type', 'sale')->where('reference_id', $ref)->delete();
    }
}
