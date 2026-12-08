<?php

namespace App\Services\Mis\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Services\Mis\DocumentNumberService;
use App\Support\Mis\MisMath;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

final class PaymentService
{
    public function __construct(
        private readonly DocumentNumberService $numbers,
        private readonly PaymentPostingService $posting,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = PaymentDocument::query()
            ->select([
                'id', 'number', 'payment_date', 'person_id', 'direction', 'amount',
                'method', 'unallocated_amount', 'status',
            ])
            ->with(['person:id,name']);

        if (! empty($filters['person_id'])) {
            $query->where('person_id', $filters['person_id']);
        }
        if (! empty($filters['direction'])) {
            $query->where('direction', $filters['direction']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['from'])) {
            $query->whereDate('payment_date', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('payment_date', '<=', $filters['to']);
        }
        if (! empty($filters['q'])) {
            $needle = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($needle) {
                $q->where('number', 'like', $needle)
                    ->orWhere('reference', 'like', $needle)
                    ->orWhereHas('person', fn ($p) => $p->where('name', 'like', $needle));
            });
        }

        return $query
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (PaymentDocument $doc) => [
                'id' => $doc->id,
                'number' => $doc->number,
                'payment_date' => $doc->payment_date->format('Y-m-d'),
                'direction' => $doc->direction,
                'amount' => (float) $doc->amount,
                'method' => $doc->method,
                'unallocated_amount' => (float) $doc->unallocated_amount,
                'status' => $doc->status->value,
                'person' => $doc->person ? ['id' => $doc->person->id, 'name' => $doc->person->name] : null,
            ]);
    }

    /**
     * @return array{postedCount: int, postedIn: float, postedOut: float}
     */
    public function postedSummaries(): array
    {
        $row = PaymentDocument::query()
            ->where('status', DocumentStatus::Posted)
            ->selectRaw("
                COUNT(*) as posted_count,
                COALESCE(SUM(CASE WHEN direction = 'in' THEN amount ELSE 0 END), 0) as posted_in,
                COALESCE(SUM(CASE WHEN direction = 'out' THEN amount ELSE 0 END), 0) as posted_out
            ")
            ->first();

        return [
            'postedCount' => (int) ($row?->posted_count ?? 0),
            'postedIn' => round((float) ($row?->posted_in ?? 0), 2),
            'postedOut' => round((float) ($row?->posted_out ?? 0), 2),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function saveDraft(?PaymentDocument $existing, array $payload, int $userId): PaymentDocument
    {
        $allocations = $this->normalizeAllocations($payload['allocations'] ?? []);
        $amount = (float) MisMath::roundMoney((float) ($payload['amount'] ?? 0));
        $errors = $this->validate($payload, $allocations, $amount);
        if ($errors !== []) {
            throw new \InvalidArgumentException(implode(' ', $errors));
        }

        $allocated = (float) MisMath::roundMoney(array_sum(array_map(fn ($line) => (float) $line['amount'], $allocations)));
        $unallocated = (float) MisMath::roundMoney(max($amount - $allocated, 0));

        return DB::transaction(function () use ($existing, $payload, $allocations, $amount, $unallocated, $userId) {
            if ($existing) {
                $locked = PaymentDocument::query()->lockForUpdate()->findOrFail($existing->id);
                if ($locked->status !== DocumentStatus::Draft) {
                    throw new \RuntimeException('Only draft payments can be edited.');
                }
            }

            $doc = $existing ?? new PaymentDocument;
            if (! $doc->exists) {
                $year = (int) date('Y', strtotime((string) $payload['payment_date']));
                $prefix = ($payload['direction'] ?? 'in') === 'in' ? 'RC' : 'PV';
                $doc->number = $this->numbers->next('payment_doc', $prefix, $year);
                $doc->created_by = $userId;
            }

            $doc->fill([
                'payment_date' => $payload['payment_date'],
                'person_id' => $payload['person_id'],
                'direction' => $payload['direction'],
                'amount' => MisMath::roundMoney($amount),
                'method' => $payload['method'] ?? 'cash',
                'reference' => trim((string) ($payload['reference'] ?? '')),
                'unallocated_amount' => MisMath::roundMoney($unallocated),
                'status' => DocumentStatus::Draft,
                'posted_at' => null,
            ]);
            $doc->save();

            $doc->allocations()->delete();
            foreach ($allocations as $index => $line) {
                $doc->allocations()->create([...$line, 'line_order' => $index]);
            }

            return $doc->fresh(['allocations', 'person']);
        });
    }

    public function recordForPerson(int $personId, string $date, float $amount, int $userId): PaymentDocument
    {
        $direction = $this->suggestDirection($personId);
        $allocations = $this->allocateFifo($personId, $direction, $amount);

        $saved = $this->saveDraft(null, [
            'payment_date' => $date,
            'person_id' => $personId,
            'direction' => $direction,
            'amount' => $amount,
            'method' => 'cash',
            'allocations' => $allocations,
        ], $userId);

        return $this->post($saved->id);
    }

    public function suggestDirection(int $personId): string
    {
        $receivable = (float) KhataEntry::query()
            ->where('person_id', $personId)
            ->selectRaw("COALESCE(SUM(CASE
                WHEN entry_type = 'receivable' THEN amount
                WHEN entry_type = 'receipt' THEN -amount
                ELSE 0 END), 0) as net")
            ->value('net');
        $payable = (float) KhataEntry::query()
            ->where('person_id', $personId)
            ->selectRaw("COALESCE(SUM(CASE
                WHEN entry_type = 'payable' THEN amount
                WHEN entry_type = 'payment' THEN -amount
                ELSE 0 END), 0) as net")
            ->value('net');

        if ($receivable > 0.001 && $receivable + 0.001 >= $payable) {
            return 'in';
        }
        if ($payable > 0.001) {
            return 'out';
        }

        $person = Person::query()->with('roles')->find($personId);

        return $person?->hasRole('customer') ? 'in' : 'out';
    }

    /**
     * @return list<array{target_type: string, target_id: string, amount: string}>
     */
    public function allocateFifo(int $personId, string $direction, float $amount): array
    {
        $left = (float) MisMath::roundMoney($amount);
        $lines = [];
        foreach ($this->openTargets($personId, $direction) as $target) {
            if ($left <= 0.001) {
                break;
            }
            $take = min($left, (float) $target['outstanding']);
            if ($take <= 0.001) {
                continue;
            }
            $lines[] = [
                'target_type' => $target['targetType'],
                'target_id' => (string) $target['id'],
                'amount' => MisMath::roundMoney($take),
            ];
            $left = (float) MisMath::roundMoney($left - $take);
        }

        return $lines;
    }

    public function post(int $id): PaymentDocument
    {
        return $this->posting->post(PaymentDocument::query()->findOrFail($id));
    }

    public function cancel(int $id): PaymentDocument
    {
        return $this->posting->cancel(PaymentDocument::query()->findOrFail($id));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function openTargets(int $personId, string $direction): array
    {
        if ($direction === 'in') {
            return SalesInvoice::query()
                ->where('status', DocumentStatus::Posted)
                ->where('person_id', $personId)
                ->where('outstanding_amount', '>', 0.001)
                ->orderBy('invoice_date')
                ->get(['id', 'number', 'outstanding_amount'])
                ->map(fn (SalesInvoice $invoice) => [
                    'id' => $invoice->id,
                    'targetType' => 'sales_invoice',
                    'label' => $invoice->number,
                    'outstanding' => (float) $invoice->outstanding_amount,
                ])
                ->all();
        }

        $receipts = PlasticReceipt::query()
            ->where('status', DocumentStatus::Posted)
            ->where('person_id', $personId)
            ->where('outstanding_amount', '>', 0.001)
            ->orderBy('receipt_date')
            ->get(['id', 'number', 'outstanding_amount'])
            ->map(fn (PlasticReceipt $receipt) => [
                'id' => $receipt->id,
                'targetType' => 'plastic_receipt',
                'label' => $receipt->number.' (plastic)',
                'outstanding' => (float) $receipt->outstanding_amount,
            ]);

        $purchases = DanaPurchase::query()
            ->where('status', DocumentStatus::Posted)
            ->where('person_id', $personId)
            ->where('outstanding_amount', '>', 0.001)
            ->orderBy('purchase_date')
            ->get(['id', 'number', 'outstanding_amount'])
            ->map(fn (DanaPurchase $purchase) => [
                'id' => $purchase->id,
                'targetType' => 'dana_purchase',
                'label' => $purchase->number.' (dana)',
                'outstanding' => (float) $purchase->outstanding_amount,
            ]);

        return $receipts->concat($purchases)->values()->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function transform(PaymentDocument $doc): array
    {
        $doc->loadMissing(['allocations', 'person']);

        return [
            'id' => $doc->id,
            'number' => $doc->number,
            'date' => $doc->payment_date->format('Y-m-d'),
            'personId' => $doc->person_id,
            'personName' => $doc->person?->name,
            'direction' => $doc->direction,
            'amount' => (float) $doc->amount,
            'method' => $doc->method,
            'reference' => $doc->reference,
            'notes' => $doc->notes,
            'unallocatedAmount' => (float) $doc->unallocated_amount,
            'status' => $doc->status->value,
            'postedAt' => $doc->posted_at?->toIso8601String(),
            'allocations' => $doc->allocations->map(fn ($line) => [
                'id' => $line->id,
                'targetType' => $line->target_type,
                'targetId' => $line->target_id,
                'amount' => (float) $line->amount,
            ])->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $allocations
     * @return list<string>
     */
    private function validate(array $header, array $allocations, float $amount): array
    {
        $errors = [];
        if (empty($header['payment_date'])) {
            $errors[] = 'Payment date is required.';
        }
        if (empty($header['person_id'])) {
            $errors[] = 'Select a person.';
        }
        if (! ($amount > 0)) {
            $errors[] = 'Amount must be greater than 0.';
        }
        $allocated = (float) MisMath::roundMoney(array_sum(array_map(fn ($line) => (float) $line['amount'], $allocations)));
        if ($allocated - $amount > PaymentPostingService::MONEY_EPS) {
            $errors[] = "Allocations ({$allocated}) exceed payment amount ({$amount}).";
        }
        $unallocated = (float) MisMath::roundMoney(max($amount - $allocated, 0));
        if ($unallocated > PaymentPostingService::MONEY_EPS) {
            $errors[] = 'Allocate the full payment to open invoices or purchases. Unallocated amount is not allowed.';
        }

        $direction = (string) ($header['direction'] ?? '');
        $usage = [];
        foreach ($allocations as $index => $line) {
            $n = $index + 1;
            if (empty($line['target_id'])) {
                $errors[] = "Allocation {$n}: select a document.";
            }
            if ((float) ($line['amount'] ?? 0) <= 0) {
                $errors[] = "Allocation {$n}: amount must be greater than 0.";
            }
            $key = $line['target_type'].':'.$line['target_id'];
            $usage[$key] = ($usage[$key] ?? 0) + (float) $line['amount'];
            $errors = array_merge($errors, $this->validateTarget($line, (int) ($header['person_id'] ?? 0), $direction));
        }

        return array_values(array_unique($errors));
    }

    /**
     * @param  array<string, mixed>  $line
     * @return list<string>
     */
    private function validateTarget(array $line, int $personId, string $direction): array
    {
        $errors = [];
        $type = (string) ($line['target_type'] ?? '');
        $id = (string) ($line['target_id'] ?? '');
        $amount = (float) ($line['amount'] ?? 0);

        if ($type === 'sales_invoice') {
            $invoice = SalesInvoice::query()->find($id);
            if (! $invoice || $invoice->status !== DocumentStatus::Posted) {
                $errors[] = 'Allocate only to posted sales invoices.';
            } else {
                if ((int) $invoice->person_id !== $personId) {
                    $errors[] = 'Invoice belongs to another person.';
                }
                if ($direction !== 'in') {
                    $errors[] = 'Customer invoice allocations require an incoming receipt.';
                }
                if ($amount - (float) $invoice->outstanding_amount > PaymentPostingService::MONEY_EPS) {
                    $errors[] = "Allocation exceeds outstanding on {$invoice->number}.";
                }
            }
        } elseif ($type === 'plastic_receipt') {
            $receipt = PlasticReceipt::query()->find($id);
            if (! $receipt || $receipt->status !== DocumentStatus::Posted) {
                $errors[] = 'Allocate only to posted plastic receipts.';
            } else {
                if ((int) $receipt->person_id !== $personId) {
                    $errors[] = 'Receipt belongs to another person.';
                }
                if ($direction !== 'out') {
                    $errors[] = 'Supplier receipt allocations require an outgoing payment.';
                }
                if ($amount - (float) $receipt->outstanding_amount > PaymentPostingService::MONEY_EPS) {
                    $errors[] = "Allocation exceeds outstanding on {$receipt->number}.";
                }
            }
        } elseif ($type === 'dana_purchase') {
            $purchase = DanaPurchase::query()->find($id);
            if (! $purchase || $purchase->status !== DocumentStatus::Posted) {
                $errors[] = 'Allocate only to posted Dana purchases.';
            } else {
                if ((int) $purchase->person_id !== $personId) {
                    $errors[] = 'Purchase belongs to another person.';
                }
                if ($direction !== 'out') {
                    $errors[] = 'Dana purchase allocations require an outgoing payment.';
                }
                if ($amount - (float) $purchase->outstanding_amount > PaymentPostingService::MONEY_EPS) {
                    $errors[] = "Allocation exceeds outstanding on {$purchase->number}.";
                }
            }
        }

        return $errors;
    }

    /**
     * @param  mixed  $lines
     * @return list<array<string, mixed>>
     */
    private function normalizeAllocations(mixed $lines): array
    {
        $out = [];
        foreach (is_array($lines) ? $lines : [] as $line) {
            $amount = (float) ($line['amount'] ?? 0);
            if ($amount <= 0 && empty($line['target_id'])) {
                continue;
            }
            $out[] = [
                'target_type' => (string) ($line['target_type'] ?? ''),
                'target_id' => (string) ($line['target_id'] ?? ''),
                'amount' => MisMath::roundMoney($amount),
            ];
        }

        return $out;
    }
}
