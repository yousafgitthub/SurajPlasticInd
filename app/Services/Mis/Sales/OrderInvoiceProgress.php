<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Support\Mis\MisMath;
use App\Support\Mis\OrderFulfilment;
use InvalidArgumentException;

final class OrderInvoiceProgress
{
    /**
     * Posted KG billed against each order line, excluding one invoice (for edits).
     *
     * @return array<int, float>
     */
    public function postedKgByOrderLine(SalesCustomerOrder $order, ?int $exceptInvoiceId = null): array
    {
        $order->loadMissing('lines');
        $posted = SalesInvoice::query()
            ->where('order_id', $order->id)
            ->where('status', DocumentStatus::Posted)
            ->when($exceptInvoiceId, fn ($q) => $q->where('id', '!=', $exceptInvoiceId))
            ->with('lines')
            ->get();

        $byLine = [];
        $byBagProduct = [];
        $byDana = [];
        foreach ($posted as $invoice) {
            foreach ($invoice->lines as $line) {
                $qty = (float) $line->qty_kg;
                if ($line->order_line_id) {
                    $id = (int) $line->order_line_id;
                    $byLine[$id] = ($byLine[$id] ?? 0) + $qty;
                } elseif (($line->line_type ?? 'bag') === 'dana') {
                    $key = SalesInvoiceValidation::danaKey((int) $line->dana_category_id, (string) $line->color);
                    $byDana[$key] = ($byDana[$key] ?? 0) + $qty;
                } else {
                    $productId = (int) $line->product_id;
                    $byBagProduct[$productId] = ($byBagProduct[$productId] ?? 0) + $qty;
                }
            }
        }

        $out = [];
        foreach ($order->lines as $line) {
            $id = (int) $line->id;
            $qty = (float) ($byLine[$id] ?? 0);
            if ($qty <= MisMath::KG_EPS) {
                if (($line->line_type ?? 'bag') === 'dana') {
                    $key = SalesInvoiceValidation::danaKey((int) $line->dana_category_id, (string) $line->color);
                    $qty = (float) ($byDana[$key] ?? 0);
                    unset($byDana[$key]);
                } else {
                    $productId = (int) $line->product_id;
                    $qty = (float) ($byBagProduct[$productId] ?? 0);
                    unset($byBagProduct[$productId]);
                }
            }
            $out[$id] = $qty;
        }

        return $out;
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     */
    public function assertWithinRemaining(SalesCustomerOrder $order, array $lines, ?int $exceptInvoiceId = null): void
    {
        $posted = $this->postedKgByOrderLine($order, $exceptInvoiceId);
        $orderLines = $order->lines->keyBy('id');

        foreach ($lines as $index => $line) {
            $n = $index + 1;
            $orderLineId = (int) ($line['order_line_id'] ?? 0);
            $qty = (float) ($line['qty_kg'] ?? 0);
            if ($orderLineId <= 0) {
                throw new InvalidArgumentException("Line {$n}: invoice lines from an order must reference the order line.");
            }
            $orderLine = $orderLines->get($orderLineId);
            if (! $orderLine || (int) $orderLine->order_id !== (int) $order->id) {
                throw new InvalidArgumentException("Line {$n}: order line does not belong to this order.");
            }

            $lineType = (string) ($line['line_type'] ?? 'bag');
            $orderType = (string) ($orderLine->line_type ?? 'bag');
            if ($lineType !== $orderType) {
                throw new InvalidArgumentException("Line {$n}: product type does not match the order line.");
            }
            if ($lineType === 'dana') {
                $sameCategory = (int) $orderLine->dana_category_id === (int) ($line['dana_category_id'] ?? 0);
                $sameColor = mb_strtolower(trim((string) $orderLine->color)) === mb_strtolower(trim((string) ($line['color'] ?? '')));
                if (! $sameCategory || ! $sameColor) {
                    throw new InvalidArgumentException("Line {$n}: Dana identity does not match the order line.");
                }
            } elseif ((int) $orderLine->product_id !== (int) ($line['product_id'] ?? 0)) {
                throw new InvalidArgumentException("Line {$n}: product does not match the order line.");
            }

            $remaining = max((float) $orderLine->qty_kg - (float) ($posted[$orderLineId] ?? 0), 0);
            if ($qty - $remaining > MisMath::KG_EPS) {
                throw new InvalidArgumentException(
                    "Line {$n}: invoiced quantity ".MisMath::roundKg($qty).' KG exceeds remaining '.MisMath::roundKg($remaining).' KG.',
                );
            }
            $posted[$orderLineId] = ($posted[$orderLineId] ?? 0) + $qty;
        }
    }

    public function sync(SalesCustomerOrder $order): void
    {
        $order->loadMissing('lines');
        $posted = $this->postedKgByOrderLine($order);
        $ordered = 0.0;
        $invoiced = 0.0;

        foreach ($order->lines as $line) {
            $qty = (float) ($posted[(int) $line->id] ?? 0);
            $line->invoiced_kg = MisMath::roundKg($qty);
            $line->save();
            $ordered += (float) $line->qty_kg;
            $invoiced += $qty;
        }

        $cancelled = $order->status === DocumentStatus::Cancelled;
        $order->fulfilment_status = OrderFulfilment::fromQuantities($ordered, $invoiced, $cancelled);
        $order->save();
    }
}
