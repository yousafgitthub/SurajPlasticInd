<?php

namespace App\Services\Mis;

use App\Models\Mis\WebsiteEnquiry;
use App\Support\Website\WebsiteContact;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

final class WebsiteEnquiryService
{
    /** @var array<string, string> */
    public const PRODUCT_TYPES = [
        'shopping_bags' => 'Plastic shopping bags',
        'printed_bags' => 'Printed bags',
        'customized_bags' => 'Customized bags',
        'packaging' => 'Plastic packaging',
        'dana' => 'Dana / granules',
        'other' => 'Other / describe below',
    ];

    public function __construct(private readonly WebsiteContact $contact) {}

    /**
     * @param  array{
     *     customer_name: string,
     *     company_name?: ?string,
     *     phone: string,
     *     email?: ?string,
     *     product_type?: ?string,
     *     product_requirement?: ?string,
     *     quantity?: ?string,
     *     message?: ?string
     * }  $data
     * @return array{enquiry: WebsiteEnquiry, duplicate: bool, mailed: bool}
     */
    public function record(string $type, array $data, Request $request): array
    {
        $fingerprint = $this->fingerprint($type, $data);
        $existing = WebsiteEnquiry::query()
            ->where('fingerprint', $fingerprint)
            ->where('created_at', '>=', now()->subDay())
            ->orderByDesc('id')
            ->first();

        if ($existing) {
            return ['enquiry' => $existing, 'duplicate' => true, 'mailed' => false];
        }

        $enquiry = WebsiteEnquiry::query()->create([
            'type' => $type,
            'customer_name' => $data['customer_name'],
            'company_name' => $this->nullable($data['company_name'] ?? null),
            'phone' => $data['phone'],
            'email' => $this->nullable($data['email'] ?? null),
            'product_type' => $this->nullable($data['product_type'] ?? null),
            'product_requirement' => $this->nullable($data['product_requirement'] ?? null),
            'quantity' => $this->nullable($data['quantity'] ?? null),
            'message' => $this->nullable($data['message'] ?? null),
            'fingerprint' => $fingerprint,
            'ip_hash' => $request->ip() ? hash('sha256', $request->ip()) : null,
        ]);

        Log::info('Website enquiry stored', [
            'type' => $enquiry->type,
            'enquiry_id' => $enquiry->id,
        ]);

        return [
            'enquiry' => $enquiry,
            'duplicate' => false,
            'mailed' => $this->notify($enquiry),
        ];
    }

    public function isHoneypot(Request $request): bool
    {
        return filled($request->input('website'));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function fingerprint(string $type, array $data): string
    {
        $parts = [
            $type,
            mb_strtolower(trim((string) ($data['customer_name'] ?? ''))),
            mb_strtolower(trim((string) ($data['phone'] ?? ''))),
            mb_strtolower(trim((string) ($data['email'] ?? ''))),
            mb_strtolower(trim((string) ($data['product_type'] ?? ''))),
            mb_strtolower(trim((string) ($data['product_requirement'] ?? ''))),
            mb_strtolower(trim((string) ($data['quantity'] ?? ''))),
            mb_strtolower(trim((string) ($data['message'] ?? ''))),
        ];

        return hash('sha256', implode('|', $parts));
    }

    private function notify(WebsiteEnquiry $enquiry): bool
    {
        $inbox = $this->contact->notifyEmail();
        $mailer = (string) config('mail.default');
        if ($inbox === null || in_array($mailer, ['log', 'array', 'failover'], true)) {
            return false;
        }

        $lines = [
            'Type: '.$enquiry->type,
            'Name: '.$enquiry->customer_name,
            'Company: '.($enquiry->company_name ?: '—'),
            'Phone: '.$enquiry->phone,
            'Email: '.($enquiry->email ?: '—'),
            'Product type: '.($enquiry->product_type ?: '—'),
            'Requirement: '.($enquiry->product_requirement ?: '—'),
            'Quantity: '.($enquiry->quantity ?: '—'),
            'Message: '.($enquiry->message ?: '—'),
        ];

        try {
            Mail::raw(implode("\n", $lines), function ($message) use ($inbox, $enquiry): void {
                $subject = $enquiry->type === WebsiteEnquiry::TYPE_QUOTE
                    ? 'Quote request — '.config('website.name')
                    : 'Contact enquiry — '.config('website.name');
                $message->to($inbox)->subject($subject);
            });
        } catch (Throwable) {
            return false;
        }

        return true;
    }

    private function nullable(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
