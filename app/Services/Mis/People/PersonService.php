<?php

namespace App\Services\Mis\People;

use App\Models\Mis\Person;
use InvalidArgumentException;

final class PersonService
{
    public const ROLES = ['raw_supplier', 'dana_supplier', 'customer', 'worker'];

    /**
     * @param  list<string>  $roles
     */
    public function save(?Person $person, string $name, string $phone, array $roles, bool $replaceRoles = false): Person
    {
        $name = trim($name);
        $phone = trim($phone);
        $roles = array_values(array_unique(array_filter(
            $roles,
            fn ($role) => in_array($role, self::ROLES, true),
        )));
        if ($name === '') {
            throw new InvalidArgumentException('Please enter a person name.');
        }
        if ($roles === []) {
            throw new InvalidArgumentException('Select at least one role.');
        }

        $match = $this->findExisting($name, $phone, $person?->id);
        if ($match && $person === null) {
            $person = $match;
        } elseif ($match && $person !== null && $match->id !== $person->id) {
            throw new InvalidArgumentException('A person with this name or phone already exists.');
        }

        if ($person === null) {
            $person = new Person;
        }

        if ($replaceRoles || ! $person->exists) {
            $person->name = $name;
        }
        if ($replaceRoles || $person->phone === null || $person->phone === '') {
            $person->phone = $phone;
        }
        $person->save();

        if ($replaceRoles) {
            $person->roles()->whereNotIn('role', $roles)->delete();
        }
        foreach ($roles as $role) {
            $person->roles()->firstOrCreate(['role' => $role]);
        }

        return $person->fresh('roles');
    }

    public function findOrCreateWithRole(string $name, string $phone, string $role): Person
    {
        return $this->save(null, $name, $phone, [$role], false);
    }

    public function findExisting(string $name, string $phone = '', ?int $exceptId = null): ?Person
    {
        $name = trim($name);
        $phone = trim($phone);
        if ($name === '' && $phone === '') {
            return null;
        }

        $query = Person::query()->with('roles');
        if ($exceptId) {
            $query->where('id', '!=', $exceptId);
        }

        return $query->where(function ($inner) use ($name, $phone) {
            if ($name !== '') {
                $inner->whereRaw('LOWER(name) = ?', [mb_strtolower($name)]);
            }
            if ($phone !== '') {
                $method = $name !== '' ? 'orWhere' : 'where';
                $inner->{$method}('phone', $phone);
            }
        })->first();
    }
}
