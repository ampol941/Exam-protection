<?php

use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\User;
use App\Services\ExamTimeService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function timeLimitExam(User $teacher, int $limit = 60): ExamSession
{
    $form = Form::create(['title' => 'Exam', 'owner_id' => $teacher->id, 'time_limit_minutes' => $limit]);

    return ExamSession::create([
        'title' => 'Exam',
        'form_id' => $form->id,
        'teacher_id' => $teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
}

function timeLimitStudent(ExamSession $exam, int $startedMinutesAgo, string $status = 'started'): ExamParticipant
{
    $participant = new ExamParticipant([
        'exam_session_id' => $exam->id,
        'name' => 'Student',
        'number' => (string) random_int(10000000000, 99999999999),
        'room' => 'A',
    ]);
    $participant->status = $status;
    $participant->started_at = now()->subMinutes($startedMinutesAgo);
    $participant->save();

    return $participant;
}

function timeLimitOf(ExamSession $exam): int
{
    return (int) $exam->form->fresh()->time_limit_minutes;
}

test('the teacher can set any time limit from the monitor page', function (int $minutes) {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => $minutes])
        ->assertSessionHasNoErrors();

    expect(timeLimitOf($exam))->toBe($minutes);
})->with([1, 45, 90, 600]);

test('a form with no answer key can still change its time limit', function () {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    $question = $exam->form->questions()->create([
        'question_type' => 'choice',
        'question_text' => 'Imported without a key',
        'is_required' => true,
        'point' => 1,
        'order' => 1,
    ]);
    $question->choices()->create(['choice_text' => 'a', 'is_correct' => false]);
    $question->choices()->create(['choice_text' => 'b', 'is_correct' => false]);

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => 90])
        ->assertSessionHasNoErrors();

    expect(timeLimitOf($exam))->toBe(90);
});

test('a new limit moves the deadline of a student already in the exam', function () {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    $student = timeLimitStudent($exam, 10);

    $this->actingAs($teacher)->post("/exams/{$exam->id}/time-limit", ['minutes' => 90]);

    $deadline = app(ExamTimeService::class)->deadline($student->fresh(), $exam->fresh());

    expect($deadline->timestamp)->toBe($student->started_at->copy()->addMinutes(90)->timestamp);
});

test('another teacher cannot change the time limit', function () {
    $exam = timeLimitExam(User::factory()->create());

    $this->actingAs(User::factory()->create())
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => 90])
        ->assertForbidden();

    expect(timeLimitOf($exam))->toBe(60);
});

test('a guest cannot change the time limit', function () {
    $exam = timeLimitExam(User::factory()->create());

    $this->post("/exams/{$exam->id}/time-limit", ['minutes' => 90])->assertRedirect();

    expect(timeLimitOf($exam))->toBe(60);
});

test('a time limit outside the allowed range is rejected', function (mixed $minutes) {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => $minutes])
        ->assertSessionHasErrors('minutes');

    expect(timeLimitOf($exam))->toBe(60);
})->with([0, 601, 'abc', null]);

test('a reduction that would leave a student under 5 minutes is refused', function (string $status) {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    timeLimitStudent($exam, 30, $status);

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => 34])
        ->assertSessionHasErrors('minutes');

    expect(timeLimitOf($exam))->toBe(60);
})->with(['started', 'paused']);

test('a reduction that leaves every student enough time is allowed', function () {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    timeLimitStudent($exam, 30);

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => 40])
        ->assertSessionHasNoErrors();

    expect(timeLimitOf($exam))->toBe(40);
});

test('an abandoned student past the deadline does not block a reduction', function () {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    timeLimitStudent($exam, 500);

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => 30])
        ->assertSessionHasNoErrors();

    expect(timeLimitOf($exam))->toBe(30);
});

test('a finished student does not block a reduction', function () {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    timeLimitStudent($exam, 30, 'finished');

    $this->actingAs($teacher)
        ->post("/exams/{$exam->id}/time-limit", ['minutes' => 10])
        ->assertSessionHasNoErrors();

    expect(timeLimitOf($exam))->toBe(10);
});

function timeLimitFormPayload(Form $form, int $minutes): array
{
    return [
        'title' => $form->title,
        'time_limit_minutes' => $minutes,
        'questions' => [[
            'type' => 'choice',
            'question_type' => 'choice',
            'text' => 'Q1',
            'required' => true,
            'point' => 1,
            'order' => 1,
            'choices' => [
                ['text' => 'a', 'is_correct' => true],
                ['text' => 'b', 'is_correct' => false],
            ],
        ]],
    ];
}

test('saving the edit form changes the time limit', function () {
    $teacher = User::factory()->create();
    $form = Form::create(['title' => 'Exam', 'owner_id' => $teacher->id]);

    $this->actingAs($teacher)
        ->put(route('forms.update', $form), timeLimitFormPayload($form, 75))
        ->assertSessionHasNoErrors();

    expect((int) $form->fresh()->time_limit_minutes)->toBe(75);
});

test('saving the edit form cannot cut a student short either', function () {
    $teacher = User::factory()->create();
    $exam = timeLimitExam($teacher);
    timeLimitStudent($exam, 30);

    $this->actingAs($teacher)
        ->put(route('forms.update', $exam->form), timeLimitFormPayload($exam->form, 31))
        ->assertSessionHasErrors('time_limit_minutes');

    expect(timeLimitOf($exam))->toBe(60);
});

test('creating a form saves the chosen time limit', function () {
    $teacher = User::factory()->create();
    $payload = timeLimitFormPayload(new Form(['title' => 'New exam']), 120);

    $this->actingAs($teacher)->post(route('forms.store'), $payload)->assertSessionHasNoErrors();

    expect((int) Form::where('title', 'New exam')->first()->time_limit_minutes)->toBe(120);
});
