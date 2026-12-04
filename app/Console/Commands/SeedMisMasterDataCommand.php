<?php

namespace App\Console\Commands;

use Database\Seeders\MisMasterDataSeeder;
use Illuminate\Console\Command;

class SeedMisMasterDataCommand extends Command
{
    protected $signature = 'suraj:seed-master-data';

    protected $description = 'Seed factory master data (material categories, colors, halls, machines, dana categories, bag products) using firstOrCreate — safe to re-run.';

    public function handle(): int
    {
        $this->info('Seeding MIS master data…');
        (new MisMasterDataSeeder)->run();
        $this->info('Done.');

        return self::SUCCESS;
    }
}