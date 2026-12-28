<?php

namespace App\Services\Mis\Search;

use App\Models\Mis\BagProduct;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\Expense;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesCustomerOrder;
use App\Models\Mis\SalesInvoice;
use App\Services\Mis\People\KhataTransactionService;
use Illuminate\Database\Eloquent\Builder;

final class GlobalSearchService
{
    private const LIMIT = 8;

    /**
     * @return list<array{type: string, items: list<array<string, mixed>>}>
     */
    public function search(string $query): array
    {
        $q = trim(mb_substr($query, 0, 80));
        if ($q === '') {
            return [];
        }

        $groups = [];
        $this->push($groups, 'people', $this->people($q));
        $this->push($groups, 'invoices', $this->documents(SalesInvoice::query(), 'invoice_date', $q, '/sales/invoices/'));
        $this->push($groups, 'purchases', array_merge(
            $this->documents(PlasticReceipt::query(), 'receipt_date', $q, '/raw-material/receiving/'),
            $this->documents(DanaPurchase::query(), 'purchase_date', $q, '/dana/purchases/'),
        ));
        $this->push($groups, 'orders', $this->documents(SalesCustomerOrder::query(), 'order_date', $q, '/sales/orders/'));
        $this->push($groups, 'payments', $this->payments($q));
        $this->push($groups, 'expenses', $this->expenses($q));
        $this->push($groups, 'products', $this->products($q));

        return $groups;
    }

    /**
     * @param  list<array{type: string, items: list<array<string, mixed>>}>  $groups
     * @param  list<array<string, mixed>>  $items
     */
    private function push(array &$groups, string $type, array $items): void
    {
        if ($items === []) {
            return;
        }
        $groups[] = ['type' => $type, 'items' => array_slice($items, 0, self::LIMIT)];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function people(string $q): array
    {
        $like = $this->like($q);
        $people = Person::query()
            ->where(function (Builder $inner) use ($like) {
                $inner->where('name', 'like', $like)
                    ->orWhere('phone', 'like', $like);
            })
            ->orderBy('name')
            ->limit(self::LIMIT)
            ->get(['id', 'name', 'phone']);

        if ($people->isEmpty()) {
            return [];
        }

        $balances = KhataEntry::query()
            ->whereIn('person_id', $people->pluck('id'))
            ->select('person_id')
            ->selectRaw(KhataTransactionService::ReceivableRemainingSql.' as receivable_remaining')
            ->selectRaw(KhataTransactionService::PayableRemainingSql.' as payable_remaining')
            ->groupBy('person_id')
            ->get()
            ->keyBy('person_id');

        return $people->map(function (Person $person) use ($balances) {
            $row = $balances->get($person->id);
            $receive = round(max((float) ($row?->getAttribute('receivable_remaining') ?? 0), 0), 2);
            $pay = round(max((float) ($row?->getAttribute('payable_remaining') ?? 0), 0), 2);
            $net = round($receive - $pay, 2);

            return [
                'id' => $person->id,
                'label' => $person->name,
                'detail' => $person->phone !== '' ? $person->phone : null,
                'amount' => $net,
                'tone' => $this->tone($net),
                'href' => '/people/khata?person='.$person->id,
            ];
        })->all();
    }

    /**
     * @param  Builder<\Illuminate\Database\Eloquent\Model>  $query
     * @return list<array<string, mixed>>
     */
    private function documents(Builder $query, string $dateColumn, string $q, string $hrefPrefix): array
    {
        $this->whereNumberOrName($query, $q);

        return $query
            ->with('person:id,name')
            ->orderByDesc($dateColumn)
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get(['id', 'number', 'person_id', 'total_amount'])
            ->map(fn ($row) => [
                'id' => $row->id,
                'label' => (string) $row->number,
                'detail' => $row->person?->name,
                'amount' => round((float) $row->total_amount, 2),
                'tone' => 'neutral',
                'href' => $hrefPrefix.$row->id,
            ])
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function payments(string $q): array
    {
        $query = PaymentDocument::query();
        $this->whereNumberOrName($query, $q);

        return $query
            ->with('person:id,name')
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get(['id', 'number', 'person_id', 'amount', 'direction'])
            ->map(fn (PaymentDocument $row) => [
                'id' => $row->id,
                'label' => (string) $row->number,
                'detail' => $row->person?->name,
                'amount' => round((float) $row->amount, 2),
                'tone' => $row->direction === 'in' ? 'receive' : 'pay',
                'href' => '/sales/payments/'.$row->id,
            ])
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function expenses(string $q): array
    {
        $like = $this->like($q);
        $query = Expense::query()->where(function (Builder $inner) use ($q, $like) {
            $this->whereCompactNumber($inner, 'number', $q);
            $inner->orWhereHas('person', fn (Builder $person) => $person->where('name', 'like', $like));
        });

        return $query
            ->with('person:id,name')
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get(['id', 'number', 'person_id', 'amount'])
            ->map(fn (Expense $row) => [
                'id' => $row->id,
                'label' => (string) $row->number,
                'detail' => $row->person?->name,
                'amount' => round((float) $row->amount, 2),
                'tone' => 'pay',
                'href' => '/people/expenses?q='.rawurlencode((string) $row->number),
            ])
            ->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function products(string $q): array
    {
        return BagProduct::query()
            ->where('name', 'like', $this->like($q))
            ->orderBy('name')
            ->limit(self::LIMIT)
            ->get(['id', 'name'])
            ->map(fn (BagProduct $row) => [
                'id' => $row->id,
                'label' => $row->name,
                'detail' => null,
                'amount' => null,
                'tone' => null,
                'href' => '/bags/production?q='.rawurlencode($row->name),
            ])
            ->all();
    }

    /**
     * @param  Builder<\Illuminate\Database\Eloquent\Model>  $query
     */
    private function whereNumberOrName(Builder $query, string $q): void
    {
        $like = $this->like($q);
        $query->where(function (Builder $inner) use ($q, $like) {
            $this->whereCompactNumber($inner, 'number', $q);
            $inner->orWhereHas('person', fn (Builder $person) => $person->where('name', 'like', $like));
        });
    }

    /**
     * @param  Builder<\Illuminate\Database\Eloquent\Model>  $query
     */
    private function whereCompactNumber(Builder $query, string $column, string $q): void
    {
        $query->where($column, 'like', $this->like($q));
        $compact = preg_replace('/[^A-Za-z0-9]/', '', $q) ?? '';
        if ($compact !== '') {
            $query->orWhereRaw(
                "REPLACE(REPLACE({$column}, '-', ''), ' ', '') LIKE ?",
                ['%'.$compact.'%'],
            );
        }
    }

    private function like(string $q): string
    {
        return '%'.addcslashes($q, '%_\\').'%';
    }

    private function tone(float $net): string
    {
        if ($net > 0.009) {
            return 'receive';
        }
        if ($net < -0.009) {
            return 'pay';
        }

        return 'neutral';
    }
}
