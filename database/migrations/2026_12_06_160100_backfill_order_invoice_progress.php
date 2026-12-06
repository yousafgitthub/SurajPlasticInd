<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $invoiceLines = DB::table('mis_sales_invoice_lines as l')
            ->join('mis_sales_invoices as i', 'i.id', '=', 'l.invoice_id')
            ->whereNull('l.order_line_id')
            ->whereNotNull('i.order_id')
            ->select('l.id', 'l.product_id', 'i.order_id')
            ->get();

        foreach ($invoiceLines as $line) {
            $orderLineId = DB::table('mis_sales_customer_order_lines')
                ->where('order_id', $line->order_id)
                ->where('product_id', $line->product_id)
                ->value('id');
            if ($orderLineId) {
                DB::table('mis_sales_invoice_lines')->where('id', $line->id)->update([
                    'order_line_id' => $orderLineId,
                ]);
            }
        }

        $orderLines = DB::table('mis_sales_customer_order_lines')->get(['id', 'order_id', 'product_id']);
        foreach ($orderLines as $line) {
            $qty = (float) DB::table('mis_sales_invoice_lines as l')
                ->join('mis_sales_invoices as i', 'i.id', '=', 'l.invoice_id')
                ->where('i.status', 'posted')
                ->where('i.order_id', $line->order_id)
                ->where(function ($query) use ($line) {
                    $query->where('l.order_line_id', $line->id)
                        ->orWhere(function ($inner) use ($line) {
                            $inner->whereNull('l.order_line_id')->where('l.product_id', $line->product_id);
                        });
                })
                ->sum('l.qty_kg');

            DB::table('mis_sales_customer_order_lines')->where('id', $line->id)->update([
                'invoiced_kg' => round($qty, 3),
            ]);
        }

        $orders = DB::table('mis_sales_customer_orders')->get(['id', 'status', 'total_kg', 'fulfilment_status']);
        foreach ($orders as $order) {
            if ($order->status === 'cancelled' || $order->fulfilment_status === 'cancelled') {
                DB::table('mis_sales_customer_orders')->where('id', $order->id)->update([
                    'fulfilment_status' => 'cancelled',
                ]);

                continue;
            }

            $ordered = (float) $order->total_kg;
            $invoiced = (float) DB::table('mis_sales_customer_order_lines')->where('order_id', $order->id)->sum('invoiced_kg');
            $status = 'pending';
            if ($invoiced > 0.001 && ($ordered - $invoiced) > 0.001) {
                $status = 'partial';
            } elseif ($invoiced > 0.001) {
                $status = 'invoiced';
            }

            DB::table('mis_sales_customer_orders')->where('id', $order->id)->update([
                'fulfilment_status' => $status,
            ]);
        }
    }

    public function down(): void
    {
        // Keep backfilled progress; it reflects posted invoices.
    }
};
