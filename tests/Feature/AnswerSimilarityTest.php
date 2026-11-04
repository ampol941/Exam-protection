<?php

use App\Models\ExamParticipant;
use App\Models\ExamParticipantQuestion;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\Question;
use App\Models\User;
use App\Services\AnswerSimilarityService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function similarityExam(bool $shuffleQuestions = true): ExamSession
{
    $teacher = User::factory()->create();
    $form = Form::create(['title' => 'Exam', 'owner_id' => $teacher->id, 'shuffle_questions' => $shuffleQuestions]);

    return ExamSession::create([
        'title' => 'Exam',
        'form_id' => $form->id,
        'teacher_id' => $teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
}

function similarityStudent(ExamSession $exam, int $i): ExamParticipant
{
    return ExamParticipant::create([
        'exam_session_id' => $exam->id,
        'name' => "Student $i",
        'number' => (string) (10000000000 + $i),
        'room' => 'A',
        'status' => 'finished',
    ]);
}

/** Choice question with one correct choice (index 3) and three wrong ones. */
function similarityChoiceQuestion(ExamSession $exam, int $order): Question
{
    $question = $exam->form->questions()->create([
        'question_type' => 'choice',
        'question_text' => "Q$order",
        'is_required' => true,
        'point' => 1,
        'order' => $order,
    ]);
    foreach ([0, 1, 2, 3] as $c) {
        $question->choices()->create(['choice_text' => "c$c", 'is_correct' => $c === 3]);
    }

    return $question->load('choices');
}

function similarityEssay(ExamSession $exam, string $key): Question
{
    return $exam->form->questions()->create([
        'question_type' => 'answer',
        'question_text' => 'Essay',
        'question_answer' => $key,
        'is_required' => true,
        'point' => 5,
        'order' => 100,
    ]);
}

function similarityAnswerChoice(ExamParticipant $p, Question $q, int $choice, ?string $at = null): void
{
    ExamParticipantQuestion::forceCreate([
        'participant_id' => $p->id,
        'question_id' => $q->id,
        'question_choice_id' => $q->choices[$choice]->id,
        'order' => $q->order,
        'answered_at' => $at,
    ]);
}

function similarityAnswerText(ExamParticipant $p, Question $q, string $text): void
{
    ExamParticipantQuestion::forceCreate([
        'participant_id' => $p->id,
        'question_id' => $q->id,
        'question_answer' => $text,
        'order' => $q->order,
    ]);
}

/**
 * Two students both wrong on 12 questions, matching on 4 of them within seconds of each other.
 * Matching 4 of 12 is what chance predicts, so only the timing rule can raise a flag.
 */
function similarityNearTimeOnly(ExamSession $exam): void
{
    $a = similarityStudent($exam, 1);
    $b = similarityStudent($exam, 2);
    for ($i = 0; $i < 12; $i++) {
        $q = similarityChoiceQuestion($exam, $i + 1);
        $at = now()->addMinutes($i)->format('Y-m-d H:i:s');
        similarityAnswerChoice($a, $q, 0, $at);
        similarityAnswerChoice($b, $q, $i < 4 ? 0 : 1, $at);
    }
}

test('an essay answer many students share is not flagged', function () {
    $exam = similarityExam();
    $essay = similarityEssay($exam, 'สังเคราะห์แสง');
    for ($i = 0; $i < 20; $i++) {
        similarityAnswerText(similarityStudent($exam, $i), $essay, 'การสังเคราะห์แสง');
    }

    expect(app(AnswerSimilarityService::class)->analyze($exam)['pairs'])->toBeEmpty();
});

test('a rare identical essay answer is flagged', function () {
    $exam = similarityExam();
    $essay = similarityEssay($exam, 'สังเคราะห์แสง');
    similarityAnswerText(similarityStudent($exam, 1), $essay, 'คำตอบแปลกๆ ที่ไม่น่าจะตรงกันเอง');
    similarityAnswerText(similarityStudent($exam, 2), $essay, 'คำตอบแปลกๆ ที่ไม่น่าจะตรงกันเอง');
    similarityAnswerText(similarityStudent($exam, 3), $essay, 'สังเคราะห์แสง');

    $pairs = app(AnswerSimilarityService::class)->analyze($exam)['pairs'];

    expect($pairs)->toHaveCount(1)
        ->and($pairs[0]['level'])->toBe('medium')
        ->and($pairs[0]['identical_text'])->toBe(1);
});

test('matching the answer key is never flagged as an identical essay', function () {
    $exam = similarityExam();
    $essay = similarityEssay($exam, 'สังเคราะห์แสงของพืช');
    similarityAnswerText(similarityStudent($exam, 1), $essay, 'สังเคราะห์แสงของพืช');
    similarityAnswerText(similarityStudent($exam, 2), $essay, 'สังเคราะห์แสงของพืช');

    expect(app(AnswerSimilarityService::class)->analyze($exam)['pairs'])->toBeEmpty();
});

test('timing alone flags a pair when questions are shuffled', function () {
    $exam = similarityExam(shuffleQuestions: true);
    similarityNearTimeOnly($exam);

    $pairs = app(AnswerSimilarityService::class)->analyze($exam)['pairs'];

    expect($pairs)->toHaveCount(1)
        ->and($pairs[0]['level'])->toBe('medium')
        ->and($pairs[0]['near_time'])->toBe(4);
});

test('timing alone does not flag a pair when questions are not shuffled', function () {
    $exam = similarityExam(shuffleQuestions: false);
    similarityNearTimeOnly($exam);

    expect(app(AnswerSimilarityService::class)->analyze($exam)['pairs'])->toBeEmpty();
});

test('statistically impossible matches are flagged even when questions are not shuffled', function () {
    $exam = similarityExam(shuffleQuestions: false);
    $a = similarityStudent($exam, 1);
    $b = similarityStudent($exam, 2);
    for ($i = 0; $i < 8; $i++) {
        $q = similarityChoiceQuestion($exam, $i + 1);
        similarityAnswerChoice($a, $q, 0);
        similarityAnswerChoice($b, $q, 0);
    }

    $pairs = app(AnswerSimilarityService::class)->analyze($exam)['pairs'];

    expect($pairs)->toHaveCount(1)
        ->and($pairs[0]['level'])->toBe('high')
        ->and($pairs[0]['same_wrong'])->toBe(8);
});

test('only the form owner can open the similarity page', function () {
    $exam = similarityExam();

    $this->actingAs(User::factory()->create())
        ->get("/exams/{$exam->id}/similarity")
        ->assertForbidden();
});
