<?php

namespace App\Models\Mis;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Person extends Model
{
    protected $table = 'mis_people';

    protected $fillable = ['legacy_id', 'name', 'phone', 'notes'];

    public function roles(): HasMany
    {
        return $this->hasMany(PersonRole::class, 'person_id');
    }

    public function khataEntries(): HasMany
    {
        return $this->hasMany(KhataEntry::class, 'person_id');
    }

    public function hasRole(string $role): bool
    {
        return $this->roles->contains('role', $role);
    }
}