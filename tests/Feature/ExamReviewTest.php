<?php

use App\Models\ExamParticipant;
use App\Models\ExamParticipantQuestion;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

const REVIEW_CHOICE_KEY_MARKER = 'CHOICE-KEY-TEXT-MARKER';
const REVIEW_ESSAY_KEY_MARKER = 'ESSAY-KEY-MARKER';
const REVIEW_FEEDBACK_MARKER = 'FEEDBACK-MARKER';

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $this->form = Form::create(['title' => 'Exam', 'owner_id' => $this->teacher->id]);
    $this->exam = ExamSession::create([
        'title' => 'Exam',
        'form_id' => $this->form->id,
        'teacher_id' => $this->teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);

    $this->choiceQuestion = $this->form->questions()->create([
        'question_type' => 'choice',
        'question_text' => 'Choice question',
        'is_required' => true,
        'point' => 2,
        'order' => 1,
    ]);
    $this->rightChoice = $this->choiceQuestion->choices()->create(['choice_text' => REVIEW_CHOICE_KEY_MARKER, 'is_correct' => true]);
    $this->wrongChoice = $this->choiceQuestion->choices()->create(['choice_text' => 'Wrong choice', 'is_correct' => false]);

    $this->essayQuestion = $this->form->questions()->create([
        'question_type' => 'answer',
        'question_text' => 'Essay question',
        'question_answer' => REVIEW_ESSAY_KEY_MARKER,
        'is_required' => true,
        'point' => 5,
        'order' => 2,
    ]);

    $this->student = reviewStudent($this->exam, 'finished');
    ExamParticipantQuestion::forceCreate([
        'participant_id' => $this->student->id,
        'question_id' => $this->choiceQuestion->id,
        'question_choice_id' => $this->wrongChoice->id,
        'order' => 1,
    ]);
    ExamParticipantQuestion::forceCreate([
        'participant_id' => $this->student->id,
        'question_id' => $this->essayQuestion->id,
        'question_answer' => 'My essay',
        'feedback' => REVIEW_FEEDBACK_MARKER,
        'order' => 2,
    ]);
});

function reviewStudent(ExamSession $exam, string $status): ExamParticipant
{
    $student = new ExamParticipant([
        'exam_session_id' => $exam->id,
        'name' => 'Student',
        'number' => (string) random_int(10000000000, 99999999999),
        'room' => 'A',
    ]);
    $student->status = $status;
    $student->started_at = now();
    $student->save();

    return $student;
}

function reviewResultPage($test)
{
    return $test->actingAs($test->student, 'student')->get('/exams/'.$test->exam->id.'/result');
}

function reviewProps($test): array
{
    $props = null;
    reviewResultPage($test)->assertOk()->assertInertia(function (AssertableInertia $page) use (&$props) {
        $props = $page->toArray()['props'];
    });

    return $props;
}

test('a finished student sees their questions and answers right away', function () {
    $review = reviewProps($this)['examReview'];

    expect($review)->toHaveCount(2)
        ->and($review[0]['text'])->toBe('Choice question')
        ->and(collect($review[0]['choices'])->firstWhere('id', $this->wrongChoice->id)['selected'])->toBeTrue()
        ->and(collect($review[0]['choices'])->firstWhere('id', $this->rightChoice->id)['selected'])->toBeFalse()
        ->and($review[1]['student_answer'])->toBe('My essay');
});

test('the review never reveals the answer key or grading', function () {
    $review = reviewProps($this)['examReview'];

    expect(array_keys($review[0]))->toEqualCanonicalizing(['order', 'text', 'description', 'image_url', 'type', 'point', 'choices'])
        ->and(array_keys($review[0]['choices'][0]))->toEqualCanonicalizing(['id', 'text', 'selected'])
        ->and(array_keys($review[1]))->toEqualCanonicalizing(['order', 'text', 'description', 'image_url', 'type', 'point', 'student_answer']);

    reviewResultPage($this)
        ->assertDontSee(REVIEW_ESSAY_KEY_MARKER)
        ->assertDontSee(REVIEW_FEEDBACK_MARKER)
        ->assertDontSee('is_correct');
});

test('choices stay in the same order for the student on every visit', function () {
    $first = array_column(reviewProps($this)['examReview'][0]['choices'], 'id');
    $second = array_column(reviewProps($this)['examReview'][0]['choices'], 'id');

    expect($first)->toBe($second);
});

test('the teacher can turn the review off', function () {
    $this->form->update(['allow_exam_review' => false]);

    expect(reviewProps($this)['examReview'])->toBeNull();
});

test('a student still taking the exam cannot open the review', function () {
    $this->student->update(['status' => 'started']);

    reviewResultPage($this)->assertRedirect(route('exams.show', $this->exam));
});

test('a student from another exam cannot open this review', function () {
    $otherForm = Form::create(['title' => 'Other', 'owner_id' => $this->teacher->id]);
    $otherExam = ExamSession::create([
        'title' => 'Other',
        'form_id' => $otherForm->id,
        'teacher_id' => $this->teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
    $outsider = reviewStudent($otherExam, 'finished');

    $response = $this->actingAs($outsider, 'student')->get('/exams/'.$this->exam->id.'/result');

    expect($response->getStatusCode())->not->toBe(200);
});

test('the full review with the key replaces it after release', function () {
    $this->form->update(['allow_answer_review' => true]);
    $this->exam->update(['results_released_at' => now()]);

    $props = reviewProps($this);

    expect($props['examReview'])->toBeNull()
        ->and($props['review'][1]['correct_answer'])->toBe(REVIEW_ESSAY_KEY_MARKER);
});

test('the review stays available after release when the key is not shared', function () {
    $this->exam->update(['results_released_at' => now()]);

    $props = reviewProps($this);

    expect($props['review'])->toBeNull()
        ->and($props['examReview'])->toHaveCount(2);

    reviewResultPage($this)->assertDontSee(REVIEW_ESSAY_KEY_MARKER);
});

test('releasing with show answers gives students the key', function () {
    $this->actingAs($this->teacher)
        ->post('/exams/'.$this->exam->id.'/release-results', ['show_answers' => true])
        ->assertSessionHasNoErrors();

    $props = reviewProps($this);

    expect($this->form->fresh()->allow_answer_review)->toBeTrue()
        ->and($props['examReview'])->toBeNull()
        ->and($props['review'][1]['correct_answer'])->toBe(REVIEW_ESSAY_KEY_MARKER);
});

test('releasing without show answers keeps the key hidden', function () {
    $this->form->update(['allow_answer_review' => true]);

    $this->actingAs($this->teacher)
        ->post('/exams/'.$this->exam->id.'/release-results', ['show_answers' => false]);

    expect($this->form->fresh()->allow_answer_review)->toBeFalse()
        ->and(reviewProps($this)['review'])->toBeNull();

    reviewResultPage($this)->assertDontSee(REVIEW_ESSAY_KEY_MARKER);
});

test('releasing without the option leaves the form setting alone', function () {
    $this->form->update(['allow_answer_review' => true]);

    $this->actingAs($this->teacher)->post('/exams/'.$this->exam->id.'/release-results');

    expect($this->form->fresh()->allow_answer_review)->toBeTrue();
});

test('a refused release does not turn the key on', function () {
    reviewStudent($this->exam, 'started');

    $this->actingAs($this->teacher)
        ->post('/exams/'.$this->exam->id.'/release-results', ['show_answers' => true])
        ->assertSessionHasErrors('release');

    expect($this->form->fresh()->allow_answer_review)->toBeFalse()
        ->and($this->exam->fresh()->results_released_at)->toBeNull();
});

test('another teacher cannot release or turn the key on', function () {
    $this->actingAs(User::factory()->create())
        ->post('/exams/'.$this->exam->id.'/release-results', ['show_answers' => true])
        ->assertForbidden();

    expect($this->form->fresh()->allow_answer_review)->toBeFalse();
});

test('the setting is on for new forms and saves from the edit form', function () {
    $payload = [
        'title' => 'Exam',
        'allow_exam_review' => false,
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

    $fresh = Form::create(['title' => 'New', 'owner_id' => $this->teacher->id]);
    expect($fresh->fresh()->allow_exam_review)->toBeTrue();

    $this->actingAs($this->teacher)->put(route('forms.update', $fresh), $payload)->assertSessionHasNoErrors();

    expect($fresh->fresh()->allow_exam_review)->toBeFalse();
});
