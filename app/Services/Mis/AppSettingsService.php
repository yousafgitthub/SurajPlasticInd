<?php

namespace App\Services\Mis;

use App\Models\Mis\AppSetting;

final class AppSettingsService
{
    public const COMPANY_NAME = 'company_name';

    public const COMPANY_ADDRESS = 'company_address';

    public const COMPANY_PHONE = 'company_phone';

    public const COMPANY_EMAIL = 'company_email';

    public const COMPANY_WHATSAPP = 'company_whatsapp';

    public const COMPANY_HOURS = 'company_hours';

    public const RECEIPT_LANGUAGE = 'receipt_language';

    public const DEFAULT_COMPANY_NAME = 'New Suraj Plastic Industry';

    public const DEFAULT_RECEIPT_LANGUAGE = 'en';

    /**
     * @return array{name: string, address: string, phone: string, email: string, whatsapp: string, hours: string, receiptLanguage: string}
     */
    public function company(): array
    {
        return [
            'name' => $this->get(self::COMPANY_NAME, self::DEFAULT_COMPANY_NAME),
            'address' => $this->get(self::COMPANY_ADDRESS),
            'phone' => $this->get(self::COMPANY_PHONE),
            'email' => $this->get(self::COMPANY_EMAIL),
            'whatsapp' => $this->get(self::COMPANY_WHATSAPP),
            'hours' => $this->get(self::COMPANY_HOURS),
            'receiptLanguage' => $this->receiptLanguage(),
        ];
    }

    public function receiptLanguage(): string
    {
        return $this->normalizeReceiptLanguage($this->get(self::RECEIPT_LANGUAGE, self::DEFAULT_RECEIPT_LANGUAGE));
    }

    /**
     * @param  array{
     *     company_name?: string,
     *     company_address?: string|null,
     *     company_phone?: string|null,
     *     company_email?: string|null,
     *     company_whatsapp?: string|null,
     *     company_hours?: string|null,
     *     receipt_language?: string|null
     * }  $data
     */
    public function updateCompany(array $data): void
    {
        $this->put(self::COMPANY_NAME, $data['company_name'] ?? self::DEFAULT_COMPANY_NAME);
        $this->put(self::COMPANY_ADDRESS, $data['company_address'] ?? '');
        $this->put(self::COMPANY_PHONE, $data['company_phone'] ?? '');
        $this->put(self::COMPANY_EMAIL, $data['company_email'] ?? '');
        $this->put(self::COMPANY_WHATSAPP, $data['company_whatsapp'] ?? '');
        $this->put(self::COMPANY_HOURS, $data['company_hours'] ?? '');
        $this->put(self::RECEIPT_LANGUAGE, $this->normalizeReceiptLanguage($data['receipt_language'] ?? self::DEFAULT_RECEIPT_LANGUAGE));
    }

    public function normalizeReceiptLanguage(mixed $value): string
    {
        return trim((string) $value) === 'ur' ? 'ur' : self::DEFAULT_RECEIPT_LANGUAGE;
    }

    public function get(string $key, string $default = ''): string
    {
        $value = AppSetting::query()->where('setting_key', $key)->value('setting_value');
        if ($value === null) {
            return $default;
        }

        $trimmed = trim((string) $value);

        return $trimmed === '' ? $default : $trimmed;
    }

    public function put(string $key, mixed $value): void
    {
        AppSetting::query()->updateOrCreate(
            ['setting_key' => $key],
            ['setting_value' => trim((string) ($value ?? ''))],
        );
    }
}
