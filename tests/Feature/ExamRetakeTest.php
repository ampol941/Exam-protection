<?php

use App\Models\Classroom;
use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\Student;
use App\Models\User;
use App\Services\ExamAttemptService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $this->room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $this->form = Form::create(['title' => 'สอบย่อย', 'owner_id' => $this->teacher->id, 'pass_score' => 6, 'max_retakes' => 1, 'allow_answer_review' => true]);
    foreach (range(1, 10) as $i) {
        $q = $this->form->questions()->create(['question_type' => 'choice', 'question_text' => "ข้อ {$i}", 'is_required' => true, 'point' => 1, 'order' => $i]);
        $q->choices()->create(['choice_text' => 'ถูก', 'is_correct' => true]);
        $q->choices()->create(['choice_text' => 'ผิด', 'is_correct' => false]);
    }
    $this->form->classrooms()->sync([$this->room->id]);
    $this->exam = $this->form->defaultExamSession();
    $this->student = rtStudent($this->room, '50000000001');
});

function rtStudent(Classroom $room, string $number): Student
{
    return Student::create(['student_number' => $number, 'first_name' => 'นักเรียน', 'last_name' => $number, 'classroom_id' => $room->id, 'password' => 'student-pass-1']);
}

/**
 * เข้าสอบด้วยบัญชีนักเรียน แล้วจบรอบนั้นด้วยคะแนนที่กำหนด
 */
function sitAndScore($test, Student $student, float $score): ExamParticipant
{
    $test->actingAs($student, 'student_account')->get("/exams/{$test->exam->id}/join");
    $participant = auth('student')->user();
    $test->post("/exams/{$test->exam->id}/start");
    $participant->refresh()->update(['status' => 'finished', 'finished_at' => now(), 'score' => $score]);

    return $participant->refresh();
}

function retakeAs($test, Student $student)
{
    // เข้าข้อสอบก่อน (เหมือนนักเรียนกดจากหน้าหลัก) แล้วจึงกดสอบแก้
    $test->actingAs($student, 'student_account')->get("/exams/{$test->exam->id}/join");

    return $test->post("/exams/{$test->exam->id}/retake");
}

// ---------- scoring rule ----------

test('the counted score caps retakes at the pass mark and never drops below the first attempt', function (array $attempts, ?float $pass, ?float $expected) {
    $rows = collect($attempts)->map(fn ($score, $i) => (object) ['attempt' => $i + 1, 'status' => $score === null ? 'started' : 'finished', 'score' => $score]);
    expect(ExamAttemptService::effectiveScore($rows, $pass))->toBe($expected);
})->with([
    'retake above pass is capped' => [[5, 9], 6, 6.0],
    'retake exactly at pass' => [[5, 6], 6, 6.0],
    'worse retake keeps first' => [[5, 4], 6, 5.0],
    'passed first time' => [[7], 6, 7.0],
    'retake in progress' => [[5, null], 6, 5.0],
    'second retake' => [[3, 4, 8], 6, 6.0],
    'no pass mark uses first' => [[5, 9], null, 5.0],
    'nothing finished' => [[null], 6, null],
]);

// ---------- the retake flow ----------

test('a failed student retakes after the teacher opens retakes, and the score is capped at the pass mark', function () {
    $first = sitAndScore($this, $this->student, 5);

    retakeAs($this, $this->student)->assertSessionHasErrors(['retake' => 'อาจารย์ยังไม่เปิดสอบแก้']);

    // ครูเผยแพร่ผลแล้วจึงเปิดสอบแก้
    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/release-results", ['show_answers' => true]);
    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/retake/open")->assertSessionHas('success');
    expect($this->form->fresh()->allow_answer_review)->toBeFalse()
        ->and($this->student->notifications()->first()->data['title'])->toBe('เปิดสอบแก้: สอบย่อย');
    auth('web')->logout();

    $this->actingAs($this->student, 'student_account')->get("/exams/{$this->exam->id}/result")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('retake.can_retake', true)->where('retake.passed', false)->where('review', null));

    retakeAs($this, $this->student)->assertRedirect(route('exams.show', $this->exam));
    $second = auth('student')->user();
    expect($second->attempt)->toBe(2)->and($second->id)->not->toBe($first->id);

    // เริ่มสอบแก้ได้แม้เผยแพร่ผลไปแล้ว
    $this->post("/exams/{$this->exam->id}/start")->assertRedirect(route('exams.show', $this->exam));
    expect($second->fresh()->status)->toBe('started')->and($second->fresh()->questions()->count())->toBe(10);
    $second->update(['status' => 'finished', 'finished_at' => now(), 'score' => 9]);

    $this->get("/exams/{$this->exam->id}/result")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where('retake.effective_score', 6)
            ->where('retake.passed', true)
            ->where('retake.attempts.1.capped', true)
            ->where('retake.can_retake', false)
            ->where('score', 0)); // คะแนนของรอบนี้คำนวณจากคำตอบจริง (ยังไม่ได้ตอบ)

    $this->actingAs($this->student, 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $p) => $p->where('done.0.score', 6));

    // เข้าข้อสอบอีกครั้งไปที่รอบล่าสุด
    $this->actingAs($this->student, 'student_account')->get("/exams/{$this->exam->id}/join")->assertRedirect(route('exams.result', $this->exam));
    expect(auth('student')->id())->toBe($second->id);
});

test('students who passed, used all retakes, are still in progress, or await essay grading cannot retake', function () {
    $this->exam->update(['retake_opened_at' => now()]);

    $passer = rtStudent($this->room, '50000000002');
    sitAndScore($this, $passer, 6);
    retakeAs($this, $passer)->assertSessionHasErrors(['retake' => 'คุณสอบผ่านแล้ว']);

    sitAndScore($this, $this->student, 2);
    retakeAs($this, $this->student)->assertRedirect();
    retakeAs($this, $this->student)->assertSessionHasErrors(['retake' => 'ต้องส่งข้อสอบรอบล่าสุดก่อน']);
    auth('student')->user()->update(['status' => 'finished', 'score' => 4]);
    retakeAs($this, $this->student)->assertSessionHasErrors(['retake' => 'ใช้สิทธิ์สอบแก้ครบแล้ว']);
    expect(ExamParticipant::where('student_id', $this->student->id)->count())->toBe(2);

    // ข้อเขียนที่ยังไม่ตรวจ
    $essayForm = Form::create(['title' => 'ข้อเขียน', 'owner_id' => $this->teacher->id, 'pass_score' => 5]);
    $essayForm->questions()->create(['question_type' => 'answer', 'question_text' => 'อธิบาย', 'question_answer' => 'x', 'is_required' => true, 'point' => 10, 'order' => 1]);
    $essayForm->classrooms()->sync([$this->room->id]);
    $this->exam = $essayForm->defaultExamSession();
    $this->exam->update(['retake_opened_at' => now()]);
    $writer = rtStudent($this->room, '50000000003');
    $p = sitAndScore($this, $writer, 0);
    $p->questions()->update(['question_answer' => 'คำตอบยาว ๆ']);
    retakeAs($this, $writer)->assertSessionHasErrors(['retake' => 'รออาจารย์ตรวจข้อเขียนให้ครบก่อน']);
});

test('a retake must belong to the logged-in student account', function () {
    $this->exam->update(['retake_opened_at' => now()]);
    $other = rtStudent($this->room, '50000000002');
    sitAndScore($this, $this->student, 3);

    // เซสชันสอบยังเป็นของ $this->student แต่บัญชีที่ล็อกอินเป็นอีกคน
    $this->actingAs($other, 'student_account')->post("/exams/{$this->exam->id}/retake")
        ->assertSessionHasErrors(['retake' => 'กรุณาเข้าข้อสอบใหม่จากหน้าหลักของคุณ']);
    expect(ExamParticipant::count())->toBe(1);
});

test('closing retakes stops not-yet-started retakes from starting', function () {
    $this->exam->update(['retake_opened_at' => now()]);
    sitAndScore($this, $this->student, 3);
    retakeAs($this, $this->student)->assertRedirect();

    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/retake/close");
    auth('web')->logout();

    $this->actingAs($this->student, 'student_account')->post("/exams/{$this->exam->id}/start")
        ->assertSessionHasErrors(['exam' => 'อาจารย์ปิดสอบแก้แล้ว']);
});

test('answers stay hidden while retakes are open, even if the teacher asks to show them', function () {
    sitAndScore($this, $this->student, 9);
    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/retake/open");
    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/release-results", ['show_answers' => true]);
    expect($this->form->fresh()->allow_answer_review)->toBeFalse();

    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/retake/close");
    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/release-results", ['show_answers' => true]);
    expect($this->form->fresh()->allow_answer_review)->toBeTrue();
});

test('the monitor shows rounds, results, and can list only students who have not passed', function () {
    $other = rtStudent($this->room, '50000000002');
    sitAndScore($this, $this->student, 4);
    sitAndScore($this, $other, 8);
    $this->exam->update(['retake_opened_at' => now()]);
    retakeAs($this, $this->student);

    $this->actingAs($this->teacher, 'web')->get("/exams/{$this->exam->id}/monitor")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->has('participants.data', 3)
            ->where('retakeSettings.open', true)
            ->where('retakeSettings.failed_count', 1)
            ->where('retakeSettings.passed_count', 1));

    $this->actingAs($this->teacher, 'web')->get("/exams/{$this->exam->id}/monitor?result=failed")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->has('participants.data', 1)
            ->where('participants.data.0.attempt', 2)
            ->where('participants.data.0.attempt_label', 'สอบแก้ครั้งที่ 1')
            ->where('participants.data.0.effective_score', 4));

    $this->actingAs(User::factory()->create(), 'web')->post("/exams/{$this->exam->id}/retake/open")->assertForbidden();
});

test('exams without a pass mark have no retakes', function () {
    $this->form->update(['pass_score' => null]);
    sitAndScore($this, $this->student, 1);

    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/retake/open")->assertSessionHasErrors('retake');
    expect($this->exam->fresh()->retake_opened_at)->toBeNull();
    auth('web')->logout();

    $this->actingAs($this->student, 'student_account')->get("/exams/{$this->exam->id}/result")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('retake', null));
});

test('the course score summary uses the counted score', function () {
    $term = \App\Models\AcademicTerm::create(['year' => 2569, 'semester' => 2]);
    $course = \App\Models\Course::create(['subject_id' => \App\Models\Subject::create(['code' => 'R-1', 'name' => 'x'])->id, 'academic_term_id' => $term->id, 'owner_id' => $this->teacher->id, 'title' => 'x', 'status' => 'published']);
    app(\App\Services\CourseEnrollmentService::class)->syncClassrooms($course, [$this->room->id]);
    $course->items()->create(['itemable_type' => 'exam', 'itemable_id' => $this->exam->id]);

    sitAndScore($this, $this->student, 5);
    $this->exam->update(['retake_opened_at' => now()]);
    retakeAs($this, $this->student);
    auth('student')->user()->update(['status' => 'finished', 'score' => 10]);

    $this->actingAs($this->teacher, 'web')->get("/courses/{$course->id}/scores")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where("students.0.scores.{$this->exam->id}.score", 6)
            ->where("students.0.scores.{$this->exam->id}.attempts", 2));
});

test('the pass mark cannot exceed the total score, and retakes are limited to 1-5', function () {
    $payload = ['title' => 'F', 'questions' => [[
        'type' => 'choice', 'question_type' => 'choice', 'text' => 'Q1', 'required' => true, 'point' => 2, 'order' => 1,
        'choices' => [['text' => 'a', 'is_correct' => true], ['text' => 'b', 'is_correct' => false]],
    ]]];

    $this->actingAs($this->teacher, 'web')->put(route('forms.update', $this->form), [...$payload, 'pass_score' => 3])->assertSessionHasErrors('pass_score');
    $this->actingAs($this->teacher, 'web')->put(route('forms.update', $this->form), [...$payload, 'pass_score' => 1, 'max_retakes' => 9])->assertSessionHasErrors('max_retakes');
    $this->actingAs($this->teacher, 'web')->put(route('forms.update', $this->form), [...$payload, 'pass_score' => 1.5, 'max_retakes' => 2])->assertSessionHasNoErrors();
    expect($this->form->fresh()->only('pass_score', 'max_retakes'))->toBe(['pass_score' => 1.5, 'max_retakes' => 2]);

    $this->actingAs($this->teacher, 'web')->put(route('forms.update', $this->form), [...$payload, 'pass_score' => null])->assertSessionHasNoErrors();
    expect($this->form->fresh()->pass_score)->toBeNull();
});
