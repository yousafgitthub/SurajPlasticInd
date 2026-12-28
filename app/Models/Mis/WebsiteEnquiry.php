<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;

class WebsiteEnquiry extends Model
{
    public const TYPE_QUOTE = 'quote';

    public const TYPE_CONTACT = 'contact';

    protected $table = 'mis_website_enquiries';

    protected $fillable = [
        'type',
        'customer_name',
        'company_name',
        'phone',
        'email',
        'product_type',
        'product_requirement',
        'quantity',
        'message',
        'fingerprint',
        'ip_hash',
        'is_spam',
        'hidden_at',
    ];

    protected function casts(): array
    {
        return [
            'is_spam' => 'boolean',
            'hidden_at' => 'datetime',
        ];
    }

    public function isVisibleOnReviewList(): bool
    {
        return ! $this->is_spam && $this->hidden_at === null;
    }
}
