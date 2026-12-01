<?php

namespace App\Support\Mis;

use Illuminate\Database\QueryException;
use RuntimeException;
use Throwable;

final class MisUserMessage
{
    public static function from(Throwable $e): string
    {
        if ($e instanceof \InvalidArgumentException || $e instanceof RuntimeException) {
            return self::polish($e->getMessage());
        }

        if ($e instanceof QueryException) {
            report($e);

            return 'Could not save because of a database error. Please try again.';
        }

        report($e);

        return 'Something went wrong. Please try again or contact an administrator.';
    }

    private static function polish(string $message): string
    {
        $trimmed = trim($message);
        if (str_contains($trimmed, 'SQLSTATE') || str_contains($trimmed, 'PDO')) {
            return 'Could not complete this operation. Please check your entries and try again.';
        }

        $map = [
            'Only draft' => 'This transaction has already been posted or cannot be edited.',
            'posting already recorded' => 'This transaction has already been posted.',
            'Insufficient' => 'There is not enough stock to complete this operation.',
            'not enough stock' => 'There is not enough stock to complete this operation.',
        ];

        foreach ($map as $needle => $friendly) {
            if (stripos($trimmed, $needle) !== false) {
                return $friendly;
            }
        }

        return $trimmed;
    }
}