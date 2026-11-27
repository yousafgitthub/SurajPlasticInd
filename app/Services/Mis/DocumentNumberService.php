<?php

namespace App\Services\Mis;

use Illuminate\Support\Facades\DB;

final class DocumentNumberService
{
    public function next(string $counter, string $prefix, int $year): string
    {
        return DB::transaction(function () use ($counter, $prefix, $year) {
            $row = DB::table('mis_document_counters')->lockForUpdate()->where('name', $counter)->first();
            if (! $row) {
                DB::table('mis_document_counters')->insert(['name' => $counter, 'next_value' => 2]);

                return sprintf('%s-%d-%04d', $prefix, $year, 1);
            }
            $seq = (int) $row->next_value;
            DB::table('mis_document_counters')->where('name', $counter)->update(['next_value' => $seq + 1]);

            return sprintf('%s-%d-%04d', $prefix, $year, $seq);
        });
    }
}