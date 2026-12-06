<?php

namespace App\Services\Mis\Payroll;

use App\Enums\DocumentStatus;
use App\Models\Mis\PayrollDocument;
use App\Models\Mis\Person;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use RuntimeException;

final class PayrollService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly PayrollPostingService $posting,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = PayrollDocument::query()
            ->with('person:id,name')
            ->orderByDesc('period_end')
            ->orderByDesc('id');

        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('period_end', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('period_end', '<=', $filters['to']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($inner) use ($needle) {
                $inner->where('number', 'like', $needle)
                    ->orWhereHas('person', fn ($person) => $person->where('name', 'like', $needle));
            });
        }

        return $query
            ->paginate(15)
            ->withQueryString()
            ->through(fn (PayrollDocument $doc) => $this->listRow($doc));
    }

    /**
     * @return array{postedCount: int, postedAmount: float, outstanding: float}
     */
    public function postedSummaries(): array
    {
        $row = PayrollDocument::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw('COUNT(*) as posted_count, COALESCE(SUM(net_payable), 0) as posted_amount, COALESCE(SUM(outstanding_amount), 0) as outstanding')
            ->first();

        return [
            'postedCount' => (int) ($row->posted_count ?? 0),
            'postedAmount' => (float) ($row->posted_amount ?? 0),
            'outstanding' => (float) ($row->outstanding ?? 0),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?PayrollDocument $existing, array $payload, int $userId): PayrollDocument
    {
        $personId = (int) ($payload['person_id'] ?? 0);
        $person = Person::query()->with('roles')->find($personId);
        if (! $person) {
            throw new InvalidArgumentException('Please select a worker.');
        }

        $amount = (float) MisMath::roundMoney((float) ($payload['amount'] ?? 0));
        $paid = (float) MisMath::roundMoney((float) ($payload['paid_amount'] ?? 0));
        if ($amount <= 0) {
            throw new InvalidArgumentException('Enter a payroll amount greater than zero.');
        }
        if ($paid < 0) {
            throw new InvalidArgumentException('Paid amount cannot be negative.');
        }
        if ($paid > $amount) {
            throw new InvalidArgumentException('Paid amount cannot be more than the payroll amount.');
        }

        $date = (string) ($payload['payroll_date'] ?? '');
        if ($date === '') {
            throw new InvalidArgumentException('Enter the payroll date.');
        }

        return DB::transaction(function () use ($existing, $payload, $person, $amount, $paid, $date, $userId) {
            if ($existing) {
                $locked = PayrollDocument::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new RuntimeException('Only draft payroll can be edited.');
                }
            }

            $doc = $existing ?? new PayrollDocument;
            if (! $doc->exists) {
                $year = (int) date('Y', strtotime($date));
                $doc->number = $this->numbers->next('payroll', 'PR', $year);
                $doc->created_by = $userId;
            }

            $doc->fill([
                'person_id' => $person->id,
                'period_type' => 'daily',
                'period_start' => $date,
                'period_end' => $date,
                'gross_earning' => $amount,
                'advance_amount' => 0,
                'deduction_amount' => 0,
                'net_payable' => $amount,
                'paid_amount' => $paid,
                'outstanding_amount' => MisMath::outstanding($amount, $paid),
                'payment_method' => $payload['payment_method'] ?? 'cash',
                'status' => DocumentStatus::Draft,
            ]);
            $doc->save();

            if (! $person->hasRole('worker')) {
                $person->roles()->firstOrCreate(['role' => 'worker']);
            }

            return $doc->fresh('person');
        });
    }

    public function post(int $id): PayrollDocument
    {
        return $this->posting->post(PayrollDocument::query()->findOrFail($id));
    }

    public function cancel(int $id): PayrollDocument
    {
        return $this->posting->cancel(PayrollDocument::query()->findOrFail($id));
    }

    /**
     * @return array<string, mixed>
     */
    public function transform(PayrollDocument $doc): array
    {
        $doc->loadMissing('person');

        return [
            'id' => $doc->id,
            'number' => $doc->number,
            'date' => $doc->period_end?->format('Y-m-d'),
            'personId' => $doc->person_id,
            'personName' => $doc->person?->name,
            'amount' => (float) $doc->net_payable,
            'paidAmount' => (float) $doc->paid_amount,
            'outstandingAmount' => (float) $doc->outstanding_amount,
            'paymentMethod' => $doc->payment_method,
            'status' => $doc->status->value,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function listRow(PayrollDocument $doc): array
    {
        return [
            'id' => $doc->id,
            'number' => $doc->number,
            'date' => $doc->period_end?->format('Y-m-d'),
            'person_id' => $doc->person_id,
            'person' => $doc->person ? ['id' => $doc->person->id, 'name' => $doc->person->name] : null,
            'amount' => (float) $doc->net_payable,
            'paid_amount' => (float) $doc->paid_amount,
            'outstanding_amount' => (float) $doc->outstanding_amount,
            'status' => $doc->status->value,
        ];
    }
}
