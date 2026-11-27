<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class ImportFactoryStoreCommand extends Command
{
    protected $signature = 'suraj:import-factory
        {file : Path to exported suraj-plastic.factory.v6 JSON}
        {--dry-run : Validate only; do not write}
        {--include-demo : Allow importing bundled demo records}';

    protected $description = 'Import legacy browser FactoryStore JSON into MySQL (module-by-module; not yet implemented)';

    public function handle(): int
    {
        $this->warn('Import is not implemented yet. Use this command after Raw Plastic and Khata posting exist on the server.');
        $this->line('Planned: validate schema v6, map legacy_id fields, skip demo unless --include-demo, transactional import per module.');
        $this->line('File: '.$this->argument('file'));
        $this->line('Dry run: '.($this->option('dry-run') ? 'yes' : 'no'));

        return self::FAILURE;
    }
}