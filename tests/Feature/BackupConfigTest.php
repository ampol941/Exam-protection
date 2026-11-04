<?php

use Spatie\Backup\Tasks\Backup\FileSelection;

function backupSelection(string $root): array
{
    $paths = [
        '.env', '.env.prod', '.env.local', 'auth.json',
        'storage/oauth-private.key', 'storage/logs/laravel.log', 'storage/framework/sessions/abc',
        '.git/config',
        'public/uploads/questions/image.png', 'app/Models/Form.php', 'storage/app/public/file.txt',
    ];
    foreach ($paths as $path) {
        @mkdir(dirname("$root/$path"), 0777, true);
        file_put_contents("$root/$path", 'x');
    }

    app()->setBasePath($root);
    app()->useStoragePath("$root/storage");

    $config = require dirname(__DIR__, 2).'/config/backup.php';
    $selection = (new FileSelection($root))->excludeFilesFrom($config['backup']['source']['files']['exclude']);

    return array_map(
        fn (string $file) => substr($file, strlen($root) + 1),
        iterator_to_array($selection->selectedFiles(), false)
    );
}

beforeEach(function () {
    $this->root = sys_get_temp_dir().'/backup-test-'.uniqid();
    mkdir($this->root);
    $this->root = realpath($this->root);
    $this->originalBase = base_path();
    $this->originalStorage = storage_path();
});

afterEach(function () {
    app()->setBasePath($this->originalBase);
    app()->useStoragePath($this->originalStorage);
    exec('rm -rf '.escapeshellarg($this->root));
});

test('secret files, logs, sessions and git history stay out of backups', function () {
    $selected = backupSelection($this->root);

    expect($selected)
        ->not->toContain('.env')
        ->not->toContain('.env.prod')
        ->not->toContain('.env.local')
        ->not->toContain('auth.json')
        ->not->toContain('storage/oauth-private.key')
        ->not->toContain('storage/logs/laravel.log')
        ->not->toContain('storage/framework/sessions/abc')
        ->not->toContain('.git/config');
});

test('question images and application files stay in backups', function () {
    expect(backupSelection($this->root))
        ->toContain('public/uploads/questions/image.png')
        ->toContain('app/Models/Form.php')
        ->toContain('storage/app/public/file.txt');
});

test('backups take their password from the environment', function () {
    $source = file_get_contents(dirname(__DIR__, 2).'/config/backup.php');

    expect($source)->toContain("'password' => env('BACKUP_ARCHIVE_PASSWORD')")
        ->and($source)->toContain("'encryption' => 'default'");
});
