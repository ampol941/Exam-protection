<?php

use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $form = Form::create(['title' => 'Exam', 'owner_id' => $this->teacher->id, 'shuffle_questions' => false]);
    $this->exam = ExamSession::create([
        'title' => 'Exam',
        'form_id' => $form->id,
        'teacher_id' => $this->teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
    $this->question = $form->questions()->create([
        'question_type' => 'answer',
        'question_text' => 'Q1',
        'is_required' => true,
        'point' => 1,
        'order' => 1,
    ]);

    $this->student = ExamParticipant::create([
        'exam_session_id' => $this->exam->id,
        'name' => 'Student',
        'number' => '10000000001',
        'room' => 'A',
    ]);

    // The student starts, answers, then gets paused for cheating.
    $this->actingAs($this->student, 'student')->post("/exams/{$this->exam->id}/start");
    $this->row = $this->student->questions()->first();
    $this->postJson("/exams/{$this->exam->id}/autosave", ['answers' => [$this->row->id => 'My answer']])->assertOk();
    $this->student->update(['status' => 'paused']);
});

function allowStudent($test, array $payload = [])
{
    $response = $test->actingAs($test->teacher, 'web')
        ->post("/exams/{$test->exam->id}/cheat/allow/{$test->student->id}", $payload)
        ->assertRedirect();

    // actingAs reuses this object, while a real request reloads the student from the database.
    $test->student->refresh();

    return $response;
}

test('answers survive when the teacher allows without choosing a reset', function (array $payload) {
    allowStudent($this, $payload);

    $row = $this->student->questions()->first();

    expect($this->student->fresh()->status)->toBe('started')
        ->and($row->id)->toBe($this->row->id)
        ->and($row->question_answer)->toBe('My answer');
})->with([
    'no option sent' => [[]],
    'reset off' => [['reset_answers' => false]],
]);

test('the student sees their answers after refreshing the page', function () {
    allowStudent($this);

    $this->actingAs($this->student, 'student')
        ->get("/exams/{$this->exam->id}")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('questions.0.id', $this->row->id)
            ->where('questions.0.question_answer', 'My answer'));
});

test('answers saved after being allowed still count', function () {
    allowStudent($this);

    $this->actingAs($this->student, 'student')
        ->postJson("/exams/{$this->exam->id}/autosave", ['answers' => [$this->row->id => 'Changed']])
        ->assertOk();

    expect($this->student->questions()->first()->question_answer)->toBe('Changed');
});

test('answers are erased only when the teacher chooses a reset', function () {
    allowStudent($this, ['reset_answers' => true]);

    $rows = $this->student->questions()->get();

    expect($rows)->toHaveCount(1)
        ->and($rows->first()->id)->not->toBe($this->row->id)
        ->and($rows->first()->question_answer)->toBeNull();
});

test('a paused student cannot resume without the teacher', function () {
    $this->actingAs($this->student, 'student')
        ->post("/exams/{$this->exam->id}/start")
        ->assertRedirect(route('exams.show', $this->exam));

    expect($this->student->fresh()->status)->toBe('paused');
});

test('pressing start while paused keeps the answers and the clock', function () {
    $startedAt = $this->student->fresh()->started_at;

    $this->actingAs($this->student, 'student')->post("/exams/{$this->exam->id}/start");

    expect($this->student->questions()->first()->question_answer)->toBe('My answer')
        ->and($this->student->fresh()->started_at->equalTo($startedAt))->toBeTrue();
});

test('the student can resume after the teacher allows', function () {
    allowStudent($this);

    $this->actingAs($this->student, 'student')
        ->post("/exams/{$this->exam->id}/start")
        ->assertRedirect(route('exams.show', $this->exam));

    expect($this->student->fresh()->status)->toBe('started');
});

test('a paused student past the deadline is still finished', function () {
    $this->student->update(['started_at' => now()->subHours(5)]);

    $this->actingAs($this->student, 'student')
        ->post("/exams/{$this->exam->id}/start")
        ->assertRedirect(route('exams.result', $this->exam));

    expect($this->student->fresh()->status)->toBe('finished');
});

function reportCheat($test, int $secondsAgo): void
{
    $cheat = $test->student->cheats()->create(['type' => 'tab_switch']);
    $cheat->forceFill(['created_at' => now()->subSeconds($secondsAgo)])->save();
}

function saveAnswer($test, string $text)
{
    return $test->actingAs($test->student, 'student')
        ->postJson("/exams/{$test->exam->id}/autosave", ['answers' => [$test->row->id => $text]]);
}

test('answers queued just before the pause are still saved', function () {
    reportCheat($this, 10);

    saveAnswer($this, 'Queued')->assertOk()->assertJsonPath('saved', true);

    expect($this->student->questions()->first()->question_answer)->toBe('Queued');
});

test('a paused student cannot change answers after the grace period', function () {
    reportCheat($this, 120);

    saveAnswer($this, 'Changed while paused')
        ->assertForbidden()
        ->assertJsonPath('saved', false)
        ->assertJsonPath('status', 'paused');

    expect($this->student->questions()->first()->question_answer)->toBe('My answer');
});

test('the newest cheat report starts the grace period', function () {
    reportCheat($this, 500);
    reportCheat($this, 5);

    saveAnswer($this, 'Queued')->assertOk();
});

test('answers kept on the device are accepted once the teacher allows', function () {
    reportCheat($this, 120);
    saveAnswer($this, 'Kept on device')->assertForbidden();

    allowStudent($this);

    saveAnswer($this, 'Kept on device')->assertOk();

    expect($this->student->questions()->first()->question_answer)->toBe('Kept on device');
});

test('a paused student cannot submit to end the exam', function (string $route) {
    reportCheat($this, 120);

    $this->actingAs($this->student, 'student')
        ->post("/exams/{$this->exam->id}/{$route}", ['answers' => [$this->row->id => 'Changed']])
        ->assertRedirect(route('exams.show', $this->exam));

    expect($this->student->fresh()->status)->toBe('paused')
        ->and($this->student->questions()->first()->question_answer)->toBe('My answer');
})->with(['submit', 'force-submit']);

test('a paused student past the deadline is finished without new answers', function () {
    reportCheat($this, 120);
    $this->student->update(['started_at' => now()->subMinutes(61)]);

    $this->actingAs($this->student, 'student')
        ->post("/exams/{$this->exam->id}/force-submit", ['answers' => [$this->row->id => 'Changed']])
        ->assertRedirect(route('exams.result', $this->exam));

    expect($this->student->fresh()->status)->toBe('finished')
        ->and($this->student->questions()->first()->question_answer)->toBe('My answer');
});

test('questions are not sent to a student who cannot sit the exam', function (string $status) {
    $this->student->update(['status' => $status]);

    $response = $this->actingAs($this->student, 'student')->get("/exams/{$this->exam->id}");

    $response->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->where('questions', null));
    $response->assertDontSee('My answer');
})->with(['paused', 'banned']);

test('questions come back once the teacher allows', function () {
    allowStudent($this);

    $this->actingAs($this->student, 'student')
        ->get("/exams/{$this->exam->id}")
        ->assertInertia(fn (AssertableInertia $page) => $page->has('questions', 1));
});

test('another teacher cannot allow the student', function () {
    $this->actingAs(User::factory()->create(), 'web')
        ->post("/exams/{$this->exam->id}/cheat/allow/{$this->student->id}")
        ->assertForbidden();

    expect($this->student->fresh()->status)->toBe('paused');
});
