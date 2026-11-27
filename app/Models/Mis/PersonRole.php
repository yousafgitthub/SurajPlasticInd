<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PersonRole extends Model
{
    protected $table = 'mis_person_roles';

    public $timestamps = false;

    protected $fillable = ['person_id', 'role'];

    public function person(): BelongsTo
    {
        return $this->belongsTo(Person::class);
    }
}