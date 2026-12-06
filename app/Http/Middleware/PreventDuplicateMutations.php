<?php

namespace App\Http\Middleware;

use App\Models\Mis\IdempotencyKey;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

final class PreventDuplicateMutations
{
    /** @var list<string> */
    private array $except = [
        'login',
        'logout',
        'setup.show',
        'setup.store',
        'password.request',
        'password.email',
        'password.reset',
        'password.update',
        'contact.store',
        'quote.store',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->shouldGuard($request)) {
            return $next($request);
        }

        $key = $this->key($request);
        if ($key === null) {
            return $next($request);
        }

        $userId = (int) $request->user()->id;
        $hash = hash('sha256', $request->method().'|'.$request->path().'|'.json_encode($request->except(['_token', '_method'])));

        try {
            $record = IdempotencyKey::query()->create([
                'user_id' => $userId,
                'key' => $key,
                'method' => $request->method(),
                'path' => '/'.$request->path(),
                'payload_hash' => $hash,
                'status' => 'processing',
            ]);
        } catch (UniqueConstraintViolationException|QueryException $exception) {
            if ($exception instanceof QueryException && ! $this->isUniqueViolation($exception)) {
                throw $exception;
            }

            return $this->replayOrReject($userId, $key, $hash);
        }

        try {
            $response = $next($request);
        } catch (Throwable $exception) {
            $record->delete();
            throw $exception;
        }

        if ($response->getStatusCode() >= 400) {
            $record->delete();

            return $response;
        }

        $record->update([
            'status' => 'completed',
            'redirect_to' => $response instanceof RedirectResponse ? $response->getTargetUrl() : null,
        ]);

        return $response;
    }

    private function shouldGuard(Request $request): bool
    {
        if (! $request->user()) {
            return false;
        }

        if (! $request->isMethod('POST') && ! $request->isMethod('PUT') && ! $request->isMethod('PATCH') && ! $request->isMethod('DELETE')) {
            return false;
        }

        return ! $request->routeIs($this->except);
    }

    private function key(Request $request): ?string
    {
        $key = $request->headers->get('Idempotency-Key') ?: $request->headers->get('X-Idempotency-Key');
        if (! is_string($key) || ! Str::isUuid($key)) {
            return null;
        }

        return $key;
    }

    private function replayOrReject(int $userId, string $key, string $hash): Response
    {
        $existing = IdempotencyKey::query()
            ->where('user_id', $userId)
            ->where('key', $key)
            ->first();

        if (! $existing) {
            abort(409, 'Duplicate submission was rejected.');
        }

        if ($existing->payload_hash !== $hash) {
            abort(409, 'This submission key was already used for a different request.');
        }

        if ($existing->status === 'completed' && $existing->redirect_to) {
            return redirect()->to($existing->redirect_to);
        }

        abort(409, 'This request is already being processed.');
    }

    private function isUniqueViolation(QueryException $exception): bool
    {
        return $exception->getCode() === '23000'
            || str_contains($exception->getMessage(), 'UNIQUE constraint failed')
            || str_contains($exception->getMessage(), 'Duplicate entry');
    }
}
