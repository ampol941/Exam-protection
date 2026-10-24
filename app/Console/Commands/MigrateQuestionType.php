<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use App\Models\Question;
use App\Enums\QuestionType;

class MigrateQuestionType extends Command
{
    protected $signature = 'app:migrate-question-type';
    protected $description = 'Migrate question_type to enum value';

    public function handle()
    {
        DB::transaction(function () {
            Question::chunkById(100, function ($questions) {
                foreach ($questions as $question) {
                    $question->update([
                        'question_type' => QuestionType::CHOICE,
                    ]);
                }
            });
        });

        $this->info('Migrate completed ✅');
    }
}
