<?php

namespace App\Models\Mis;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IdempotencyKey extends Model
{
    protected $table = 'mis_idempotency_keys';

    protected $fillable = [
        'user_id', 'key', 'method', 'path', 'payload_hash', 'status', 'redirect_to',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
