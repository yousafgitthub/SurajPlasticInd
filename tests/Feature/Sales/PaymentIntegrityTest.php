<?php

namespace Tests\Feature\Sales;

use App\Enums\DocumentStatus;
use App\Models\Mis\DanaCategory;
use App\Models\Mis\DanaPurchase;
use App\Models\Mis\KhataEntry;
use App\Models\Mis\MaterialCategory;
use App\Models\Mis\PaymentDocument;
use App\Models\Mis\Person;
use App\Models\Mis\PlasticReceipt;
use App\Models\Mis\SalesInvoice;
use App\Models\User;
use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\UsesMaterialColors;
use Tests\TestCase;

class PaymentIntegrityTest extends TestCase
{
    use RefreshDatabase;
    use UsesMaterialColors;

    private User $admin;

    private Person $customer;

    private Person $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MisMasterDataSeeder::class);
        $this->admin = User::factory()->admin()->create();
        $this->customer = Person::query()->create(['name' => 'Buyer', 'phone' => '0311']);
        $this->customer->roles()->create(['role' => 'customer']);
        $this->supplier = Person::query()->create(['name' => 'Ali Supplier', 'phone' => '0300']);
        $this->supplier->roles()->create(['role' => 'raw_supplier']);
        $this->supplier->roles()->create(['role' => 'dana_supplier']);
    }

    public function test_payment_cannot_be_posted_above_current_outstanding(): void
    {
        $invoice = $this->postedInvoice(5000);

        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->inPayment($invoice, 5001, true))
            ->assertSessionHasErrors();

        $this->assertSame(0, PaymentDocument::query()->count());
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'payment_doc')->count());
        $this->assertEqualsWithDelta(5000.0, (float) $invoice->fresh()->outstanding_amount, 0.01);
    }

    public function test_two_payment_drafts_cannot_both_consume_the_same_outstanding(): void
    {
        $invoice = $this->postedInvoice(5000);
        $payload = $this->inPayment($invoice, 5000, false);

        $this->actingAs($this->admin)->post(route('sales.payments.store'), $payload)->assertRedirect();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), $payload)->assertRedirect();

        $drafts = PaymentDocument::query()->orderBy('id')->get();
        $this->assertCount(2, $drafts);

        $this->actingAs($this->admin)->post(route('sales.payments.post', $drafts[0]))->assertRedirect();
        $this->actingAs($this->admin)->post(route('sales.payments.post', $drafts[1]))
            ->assertSessionHasErrors('payment');

        $this->assertSame(DocumentStatus::Posted, $drafts[0]->fresh()->status);
        $this->assertSame(DocumentStatus::Draft, $drafts[1]->fresh()->status);
        $this->assertEqualsWithDelta(0.0, (float) $invoice->fresh()->outstanding_amount, 0.01);
        $this->assertEqualsWithDelta(5000.0, (float) $invoice->fresh()->received_amount, 0.01);
        $this->assertSame(1, KhataEntry::query()->where('reference_type', 'payment_doc')->count());
    }

    public function test_fully_allocated_payment_posts_successfully(): void
    {
        $invoice = $this->postedInvoice(5000);

        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->inPayment($invoice, 5000, true))
            ->assertRedirect();

        $invoice->refresh();
        $this->assertEqualsWithDelta(0.0, (float) $invoice->outstanding_amount, 0.01);
        $this->assertEqualsWithDelta(5000.0, (float) $invoice->received_amount, 0.01);
        $this->assertSame('paid', $invoice->payment_status);

        $payment = PaymentDocument::query()->firstOrFail();
        $this->assertSame(DocumentStatus::Posted, $payment->status);
        $this->assertEqualsWithDelta(0.0, (float) $payment->unallocated_amount, 0.01);
        $this->assertSame(1, KhataEntry::query()->where('reference_type', 'payment_doc')->where('entry_type', 'receipt')->count());
    }

    public function test_partial_payment_posts_successfully(): void
    {
        $invoice = $this->postedInvoice(10000);

        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->inPayment($invoice, 4000, true))
            ->assertRedirect();

        $invoice->refresh();
        $this->assertEqualsWithDelta(6000.0, (float) $invoice->outstanding_amount, 0.01);
        $this->assertEqualsWithDelta(4000.0, (float) $invoice->received_amount, 0.01);
        $this->assertSame('partial', $invoice->payment_status);
        $this->assertSame(DocumentStatus::Posted, PaymentDocument::query()->firstOrFail()->status);
    }

    public function test_payment_with_unallocated_amount_is_rejected(): void
    {
        $invoice = $this->postedInvoice(5000);

        $this->actingAs($this->admin)->post(route('sales.payments.store'), [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => 2000,
            'method' => 'cash',
            'post' => true,
        ])->assertSessionHasErrors('form');

        $this->assertSame(0, PaymentDocument::query()->count());
        $this->assertSame(0, KhataEntry::query()->where('reference_type', 'payment_doc')->count());
        $this->assertEqualsWithDelta(5000.0, (float) $invoice->fresh()->outstanding_amount, 0.01);
    }

    public function test_khata_record_payment_rejects_unallocated_amount(): void
    {
        KhataEntry::query()->create([
            'person_id' => $this->customer->id,
            'entry_date' => '2026-12-01',
            'entry_type' => 'receivable',
            'amount' => 5000,
            'reference_type' => 'sales_invoice',
            'reference_id' => 'missing',
            'note' => 'orphan khata',
        ]);

        $this->actingAs($this->admin)->post(route('people.khata.payments.store', $this->customer), [
            'payment_date' => '2026-12-04',
            'amount' => 1500,
        ])->assertSessionHasErrors('form');

        $this->assertSame(0, PaymentDocument::query()->count());
        $this->assertSame(0, KhataEntry::query()->where('entry_type', 'receipt')->count());
    }

    public function test_plastic_receipt_cannot_be_cancelled_while_payment_is_allocated(): void
    {
        $receipt = $this->postedWastePurchase();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->outPayment(
            'plastic_receipt',
            (string) $receipt->id,
            2000,
            true,
        ))->assertRedirect();

        $this->actingAs($this->admin)->post(route('receipts.cancel', $receipt))
            ->assertSessionHasErrors('receipt');
        $this->assertSame(DocumentStatus::Posted, $receipt->fresh()->status);
        $this->assertSame(DocumentStatus::Posted, PaymentDocument::query()->firstOrFail()->status);
    }

    public function test_dana_purchase_cannot_be_cancelled_while_payment_is_allocated(): void
    {
        $purchase = $this->postedDanaPurchase();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->outPayment(
            'dana_purchase',
            (string) $purchase->id,
            800,
            true,
        ))->assertRedirect();

        $this->actingAs($this->admin)->post(route('dana.purchases.cancel', $purchase))
            ->assertSessionHasErrors('purchase');
        $this->assertSame(DocumentStatus::Posted, $purchase->fresh()->status);
        $this->assertSame(DocumentStatus::Posted, PaymentDocument::query()->firstOrFail()->status);
    }

    public function test_cancellation_succeeds_after_related_payments_are_cancelled(): void
    {
        $receipt = $this->postedWastePurchase();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->outPayment(
            'plastic_receipt',
            (string) $receipt->id,
            2000,
            true,
        ))->assertRedirect();
        $receiptPayment = PaymentDocument::query()->firstOrFail();

        $this->actingAs($this->admin)->post(route('sales.payments.cancel', $receiptPayment))->assertRedirect();
        $this->actingAs($this->admin)->post(route('receipts.cancel', $receipt))->assertRedirect();
        $this->assertSame(DocumentStatus::Cancelled, $receipt->fresh()->status);

        $purchase = $this->postedDanaPurchase();
        $this->actingAs($this->admin)->post(route('sales.payments.store'), $this->outPayment(
            'dana_purchase',
            (string) $purchase->id,
            800,
            true,
        ))->assertRedirect();
        $purchasePayment = PaymentDocument::query()->where('id', '!=', $receiptPayment->id)->firstOrFail();

        $this->actingAs($this->admin)->post(route('dana.purchases.cancel', $purchase))
            ->assertSessionHasErrors('purchase');

        $this->actingAs($this->admin)->post(route('sales.payments.cancel', $purchasePayment))->assertRedirect();
        $this->actingAs($this->admin)->post(route('dana.purchases.cancel', $purchase))->assertRedirect();
        $this->assertSame(DocumentStatus::Cancelled, $purchase->fresh()->status);
        $this->assertSame(DocumentStatus::Cancelled, $receiptPayment->fresh()->status);
        $this->assertSame(DocumentStatus::Cancelled, $purchasePayment->fresh()->status);
    }

    private function postedInvoice(float $amount): SalesInvoice
    {
        return SalesInvoice::query()->create([
            'number' => 'INV-PAY-'.(SalesInvoice::query()->count() + 1),
            'invoice_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'total_amount' => $amount,
            'received_amount' => 0,
            'outstanding_amount' => $amount,
            'payment_status' => 'unpaid',
            'status' => DocumentStatus::Posted,
            'posted_at' => now(),
        ]);
    }

    private function postedWastePurchase(): PlasticReceipt
    {
        $category = MaterialCategory::query()->where('name', 'Colorful')->firstOrFail();
        $this->actingAs($this->admin)->post(route('receipts.store'), [
            'receipt_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'vehicle_ref' => 'ABC-123',
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $category->id,
                'color_id' => $this->materialColorId('Green'),
                'qty_kg' => 100,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ])->assertRedirect();

        return PlasticReceipt::query()->latest('id')->firstOrFail();
    }

    private function postedDanaPurchase(): DanaPurchase
    {
        $whiteDana = DanaCategory::query()->where('legacy_id', 'dana_washing_white')->firstOrFail();
        $this->actingAs($this->admin)->post(route('dana.purchases.store'), [
            'purchase_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'paid_amount' => 0,
            'lines' => [[
                'category_id' => $whiteDana->id,
                'color' => 'White',
                'qty_bags' => 2,
                'qty_kg' => 40,
                'rate_per_kg' => 50,
            ]],
            'post' => true,
        ])->assertRedirect();

        return DanaPurchase::query()->latest('id')->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function inPayment(SalesInvoice $invoice, float $amount, bool $post): array
    {
        return [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->customer->id,
            'direction' => 'in',
            'amount' => $amount,
            'method' => 'cash',
            'allocations' => [[
                'target_type' => 'sales_invoice',
                'target_id' => (string) $invoice->id,
                'amount' => $amount,
            ]],
            'post' => $post,
        ];
    }

    /** @return array<string, mixed> */
    private function outPayment(string $targetType, string $targetId, float $amount, bool $post): array
    {
        return [
            'payment_date' => now('Asia/Karachi')->toDateString(),
            'person_id' => $this->supplier->id,
            'direction' => 'out',
            'amount' => $amount,
            'method' => 'cash',
            'allocations' => [[
                'target_type' => $targetType,
                'target_id' => $targetId,
                'amount' => $amount,
            ]],
            'post' => $post,
        ];
    }
}
