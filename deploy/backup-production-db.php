<?php

/**
 * Dump the configured MySQL database to a file outside the web root.
 * Does not print credentials. Does not restore. Does not modify data.
 */

declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$c = config('database.connections.'.config('database.default'));
$target = $argv[1] ?? '';
if ($target === '' || ! str_starts_with($target, '/home/shopoqze/backups/')) {
    fwrite(STDERR, "Refusing to write backup outside /home/shopoqze/backups/\n");
    exit(1);
}

putenv('MYSQL_PWD='.(string) $c['password']);
$cmd = sprintf(
    'mysqldump --single-transaction --routines --triggers --no-tablespaces -h%s -P%s -u%s %s',
    escapeshellarg((string) $c['host']),
    escapeshellarg((string) ($c['port'] ?: '3306')),
    escapeshellarg((string) $c['username']),
    escapeshellarg((string) $c['database']),
);

$descriptor = [1 => ['file', $target, 'w'], 2 => ['pipe', 'w']];
$proc = proc_open($cmd, $descriptor, $pipes, null, null);
if (! is_resource($proc)) {
    putenv('MYSQL_PWD');
    fwrite(STDERR, "Failed to start mysqldump\n");
    exit(1);
}
$stderr = stream_get_contents($pipes[2]);
fclose($pipes[2]);
$code = proc_close($proc);
putenv('MYSQL_PWD');

if ($code !== 0) {
    @unlink($target);
    fwrite(STDERR, $stderr !== false ? $stderr : "mysqldump failed\n");
    exit($code);
}

$size = filesize($target);
fwrite(STDERR, "Wrote {$size} bytes to {$target}\n");
