<?php

namespace App\Support\Website;

use App\Services\Mis\AppSettingsService;

final class WebsiteContact
{
    public function __construct(private readonly AppSettingsService $settings) {}

    /**
     * Public contact values from Settings, with optional env fallbacks. Empty keys are omitted.
     *
     * @return array{phone?: string, email?: string, whatsapp?: string, address?: string, hours?: string}
     */
    public function details(): array
    {
        $env = config('website.contact', []);

        $details = array_filter([
            'phone' => $this->first($this->settings->get(AppSettingsService::COMPANY_PHONE), $env['phone'] ?? null),
            'email' => $this->first($this->settings->get(AppSettingsService::COMPANY_EMAIL), $env['email'] ?? null),
            'whatsapp' => $this->first($this->settings->get(AppSettingsService::COMPANY_WHATSAPP), $env['whatsapp'] ?? null),
            'address' => $this->first($this->settings->get(AppSettingsService::COMPANY_ADDRESS), $env['address'] ?? null),
            'hours' => $this->first($this->settings->get(AppSettingsService::COMPANY_HOURS), $env['hours'] ?? null),
        ], fn ($value) => filled($value));

        return $details;
    }

    public function telHref(?string $phone): ?string
    {
        $digits = preg_replace('/[^\d+]/', '', (string) $phone) ?? '';

        return $digits !== '' ? 'tel:'.$digits : null;
    }

    public function mailtoHref(?string $email): ?string
    {
        $email = trim((string) $email);

        return $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) ? 'mailto:'.$email : null;
    }

    public function whatsappHref(?string $whatsapp): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $whatsapp) ?? '';

        return strlen($digits) >= 10 ? 'https://wa.me/'.$digits : null;
    }

    public function notifyEmail(): ?string
    {
        $inbox = trim((string) config('website.quote_inbox'));
        if ($inbox !== '' && filter_var($inbox, FILTER_VALIDATE_EMAIL)) {
            return $inbox;
        }

        $email = $this->details()['email'] ?? '';

        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
    }

    private function first(mixed ...$values): string
    {
        foreach ($values as $value) {
            if (is_string($value) && trim($value) !== '') {
                return trim($value);
            }
        }

        return '';
    }
}
