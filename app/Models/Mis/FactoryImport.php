<?php

namespace App\Models\Mis;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FactoryImport extends Model
{
    protected $table = 'mis_factory_imports';

    protected $fillable = ['checksum', 'source_filename', 'imported_at', 'user_id', 'notes'];

    protected function casts(): array
    {
        return [
            'imported_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}