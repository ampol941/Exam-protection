<?php

use App\Models\AcademicTerm;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attachment;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\ExamParticipant;
use App\Models\Form;
use App\Models\GradeItem;
use App\Models\Student;
use App\Models\User;
use App\Services\GradebookService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    Storage::fake('local');
    $this->teacher = User::factory()->create();
    $this->term = AcademicTerm::create(['year' => 2569, 'semester' => 2, 'is_current' => true]);
    $this->room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $this->student = gbStudent($this->room, '30000000001');
    $this->actingAs($this->teacher, 'web')->post('/courses', [
        'academic_term_id' => $this->term->id,
        'subject_code' => '20204-2001',
        'subject_name' => 'คอมพิวเตอร์',
        'status' => 'published',
        'classroom_ids' => [$this->room->id],
    ])->assertSessionHasNoErrors();
    $this->course = Course::first();
    $this->section = $this->course->sections()->first();
    auth('web')->logout();
});

function gbStudent(Classroom $room, string $number): Student
{
    return Student::create([
        'student_number' => $number, 'first_name' => 'นักเรียน', 'last_name' => $number,
        'classroom_id' => $room->id, 'password' => 'student-pass-1',
    ]);
}

function gbAssignment($test, array $overrides = []): Assignment
{
    $test->actingAs($test->teacher, 'web')->post("/courses/{$test->course->id}/assignments", array_merge([
        'section_id' => $test->section->id,
        'title' => 'ใบงานที่ 1',
        'instructions' => 'ทำตามใบงาน',
        'max_score' => 10,
    ], $overrides))->assertSessionHasNoErrors();
    auth('web')->logout();

    return Assignment::latest('id')->first();
}

function gbExam($test, float $points = 20): \App\Models\ExamSession
{
    $form = Form::create(['title' => 'สอบกลางภาค', 'owner_id' => $test->teacher->id, 'show_score_immediately' => true]);
    $form->questions()->create(['question_type' => 'answer', 'question_text' => 'Q1', 'is_required' => true, 'point' => $points, 'order' => 1]);
    $test->actingAs($test->teacher, 'web')->post("/courses/{$test->course->id}/exams", ['section_id' => $test->section->id, 'form_id' => $form->id])
        ->assertSessionHasNoErrors();
    auth('web')->logout();

    return $form->defaultExamSession();
}

function submitWork($test, Assignment $assignment, array $data, ?Student $student = null)
{
    return $test->actingAs($student ?? $test->student, 'student_account')
        ->post("/student/courses/{$test->course->id}/assignments/{$assignment->id}", $data);
}

// ---------- assignments ----------

test('a teacher adds an assignment; it gets a gradebook column weighted by its full score', function () {
    $assignment = gbAssignment($this, ['due_at' => '2026-12-01T23:59', 'files' => [UploadedFile::fake()->create('โจทย์.pdf', 10, 'application/pdf')]]);

    expect($assignment->max_score)->toBe(10.0)
        ->and($assignment->due_at->format('Y-m-d H:i'))->toBe('2026-12-01 23:59')
        ->and($assignment->attachments()->count())->toBe(1)
        ->and(GradeItem::where('source_type', 'assignment')->where('source_id', $assignment->id)->value('points'))->toBe(10.0);
});

test('deleting an assignment removes its column, submissions, and files', function () {
    $assignment = gbAssignment($this, ['files' => [UploadedFile::fake()->image('q.png')]]);
    submitWork($this, $assignment, ['files' => [UploadedFile::fake()->image('a.png')]])->assertSessionHasNoErrors();
    $paths = Attachment::pluck('path');

    $this->actingAs($this->teacher, 'web')->delete("/courses/{$this->course->id}/items/{$assignment->item->id}");

    expect(Assignment::count())->toBe(0)->and(AssignmentSubmission::count())->toBe(0)
        ->and(GradeItem::count())->toBe(0)->and(Attachment::count())->toBe(0);
    $paths->each(fn ($p) => Storage::disk('local')->assertMissing($p));
});

test('a student submits, resubmits, and is locked once graded until the teacher returns the work', function () {
    $assignment = gbAssignment($this);

    submitWork($this, $assignment, ['content' => 'ครั้งแรก', 'files' => [UploadedFile::fake()->create('งาน.docx', 20)]])->assertSessionHasNoErrors();
    $submission = AssignmentSubmission::first();
    $file = $submission->attachments()->first();

    submitWork($this, $assignment, ['content' => 'แก้แล้ว', 'remove_attachment_ids' => [$file->id]])->assertSessionHasNoErrors();
    expect($submission->fresh()->content)->toBe('แก้แล้ว')->and($submission->attachments()->count())->toBe(0);
    Storage::disk('local')->assertMissing($file->path);

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/assignments/{$assignment->id}/grade", [
        'student_id' => $this->student->id, 'score' => 8.5, 'feedback' => 'ดีมาก',
    ])->assertSessionHasNoErrors();
    auth('web')->logout();
    expect($submission->fresh()->score)->toBe(8.5);

    submitWork($this, $assignment, ['content' => 'แก้อีก'])->assertSessionHasErrors('content');
    expect($submission->fresh()->content)->toBe('แก้แล้ว');

    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}/assignments/{$assignment->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('student/assignment')
            ->where('canSubmit', false)->where('submission.score', 8.5)->where('submission.feedback', 'ดีมาก'));

    // คืนงาน: ลบคะแนน นักเรียนแก้ได้อีก
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/assignments/{$assignment->id}/grade", ['student_id' => $this->student->id, 'score' => null]);
    auth('web')->logout();
    submitWork($this, $assignment, ['content' => 'แก้อีก'])->assertSessionHasNoErrors();
});

test('late submissions follow the assignment setting', function () {
    $strict = gbAssignment($this, ['title' => 'ห้ามช้า', 'due_at' => now()->subHour()->format('Y-m-d\TH:i'), 'allow_late' => false]);
    $lenient = gbAssignment($this, ['title' => 'ช้าได้', 'due_at' => now()->subHour()->format('Y-m-d\TH:i'), 'allow_late' => true]);

    submitWork($this, $strict, ['content' => 'x'])->assertSessionHasErrors('content');
    submitWork($this, $lenient, ['content' => 'x'])->assertSessionHasNoErrors();

    expect(AssignmentSubmission::where('assignment_id', $lenient->id)->first()->isLate())->toBeTrue();
});

test('submission validation', function () {
    $assignment = gbAssignment($this);

    submitWork($this, $assignment, ['content' => ''])->assertSessionHasErrors('content');
    submitWork($this, $assignment, ['files' => array_map(fn ($i) => UploadedFile::fake()->image("{$i}.png"), range(1, 6))])
        ->assertSessionHasErrors('files');
    submitWork($this, $assignment, ['files' => [UploadedFile::fake()->create('x.exe', 1, 'application/x-msdownload')]])
        ->assertSessionHasErrors('files.0');
    expect(AssignmentSubmission::count())->toBe(0);
});

test('only enrolled students see published assignments', function () {
    $assignment = gbAssignment($this, ['is_published' => false]);
    $outsider = gbStudent(Classroom::create(['name' => 'อื่น']), '30000000099');

    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}/assignments/{$assignment->id}")->assertNotFound();
    submitWork($this, $assignment, ['content' => 'x'])->assertNotFound();

    $assignment->item->update(['is_published' => true]);
    $this->actingAs($outsider, 'student_account')->get("/student/courses/{$this->course->id}/assignments/{$assignment->id}")->assertNotFound();
});

test('submitted files are visible only to their owner and the teacher', function () {
    $other = gbStudent($this->room, '30000000002');
    $assignment = gbAssignment($this);
    submitWork($this, $assignment, ['files' => [UploadedFile::fake()->create('mine.pdf', 5, 'application/pdf')]])->assertSessionHasNoErrors();
    $file = Attachment::first();

    $this->actingAs($this->student, 'student_account')->get("/attachments/{$file->id}")->assertOk();
    $this->actingAs($other, 'student_account')->get("/attachments/{$file->id}")->assertForbidden();
    $this->actingAs($this->teacher, 'web')->get("/attachments/{$file->id}")->assertOk();
    $this->actingAs(User::factory()->create(), 'web')->get("/attachments/{$file->id}")->assertForbidden();
});

test('teachers grade only within the full score, and see submission status', function () {
    $assignment = gbAssignment($this);
    $late = gbStudent($this->room, '30000000003');
    submitWork($this, $assignment, ['content' => 'งาน'])->assertSessionHasNoErrors();

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/assignments/{$assignment->id}/grade", ['student_id' => $this->student->id, 'score' => 11])
        ->assertSessionHasErrors('score');

    $this->actingAs($this->teacher, 'web')->get("/courses/{$this->course->id}/assignments/{$assignment->id}?student={$this->student->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('courses/assignment')
            ->where('students.0.status', 'submitted')
            ->where('students.1.status', 'missing')
            ->where('selected.submission.content', 'งาน'));

    $this->actingAs(User::factory()->create(), 'web')->get("/courses/{$this->course->id}/assignments/{$assignment->id}")->assertForbidden();
});

test('submitted assignments count toward course progress', function () {
    $assignment = gbAssignment($this);
    submitWork($this, $assignment, ['content' => 'ส่ง']);

    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where('progress.done', 1)
            ->where('sections.0.items.0.type', 'assignment')
            ->where('sections.0.items.0.status', 'submitted'));
});

// ---------- gradebook ----------

test('letter grades follow the vocational scale', function (float $percent, string $grade) {
    expect(GradebookService::letter($percent))->toBe($grade);
})->with([[100, '4'], [80, '4'], [79.99, '3.5'], [79.995, '4'], [75, '3.5'], [70, '3'], [65, '2.5'], [60, '2'], [55, '1.5'], [50, '1'], [49.99, '0'], [0, '0']]);

test('the gradebook combines assignments, exams, and manual columns by weight', function () {
    $assignment = gbAssignment($this);          // เต็ม 10 น้ำหนัก 10
    $exam = gbExam($this, 20);                   // เต็ม 20 น้ำหนัก 20
    $examColumn = GradeItem::where('source_type', 'exam')->first();
    expect($examColumn->points)->toBe(20.0);

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/items", [
        'title' => 'จิตพิสัย', 'category' => 'affective', 'max_score' => 10, 'points' => 20,
    ])->assertSessionHasNoErrors();
    $manual = GradeItem::where('source_type', 'manual')->first();
    // ข้อสอบเต็ม 20 แต่ให้น้ำหนัก 50
    $this->actingAs($this->teacher, 'web')->put("/courses/{$this->course->id}/grades/items/{$examColumn->id}", ['category' => 'midterm', 'points' => 50])
        ->assertSessionHasNoErrors();

    AssignmentSubmission::create(['assignment_id' => $assignment->id, 'student_id' => $this->student->id, 'submitted_at' => now(), 'score' => 8]);
    ExamParticipant::forceCreate(['exam_session_id' => $exam->id, 'student_id' => $this->student->id, 'name' => 'x', 'number' => '30000000001', 'room' => 'x', 'status' => 'finished', 'score' => 15]);
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/scores", ['grade_item_id' => $manual->id, 'student_id' => $this->student->id, 'score' => 9])
        ->assertSessionHasNoErrors();

    // 8/10×10 + 15/20×50 + 9/10×20 = 8 + 37.5 + 18 = 63.5 จาก 80 = 79.375% → 3.5
    $this->actingAs($this->teacher, 'web')->get("/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('courses/grades')
            ->has('columns', 3)
            ->where('students.0.summary.total', 63.5)
            ->where('students.0.summary.points', 80)
            ->where('students.0.summary.percent', 79.38)
            ->where('students.0.summary.grade', '3.5'));

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/overrides", ['student_id' => $this->student->id, 'grade' => 'มส.']);
    $this->actingAs($this->teacher, 'web')->get("/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('students.0.summary.grade', 'มส.')->where('students.0.summary.computed_grade', '3.5'));
});

test('gradebook validation and ownership', function () {
    gbAssignment($this);
    $auto = GradeItem::first();
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/items", ['title' => 'งานพิเศษ', 'category' => 'collect', 'max_score' => 5, 'points' => 5]);
    $manual = GradeItem::where('source_type', 'manual')->first();

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/scores", ['grade_item_id' => $manual->id, 'student_id' => $this->student->id, 'score' => 6])
        ->assertSessionHasErrors('score');
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/scores", ['grade_item_id' => $auto->id, 'student_id' => $this->student->id, 'score' => 1])
        ->assertSessionHasErrors('grade_item_id');
    $this->actingAs($this->teacher, 'web')->delete("/courses/{$this->course->id}/grades/items/{$auto->id}")->assertStatus(422);
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/overrides", ['student_id' => $this->student->id, 'grade' => 'A'])
        ->assertSessionHasErrors('grade');

    $other = User::factory()->create();
    $this->actingAs($other, 'web')->get("/courses/{$this->course->id}/grades")->assertForbidden();
    $this->actingAs($other, 'web')->post("/courses/{$this->course->id}/grades/release", ['released' => true])->assertForbidden();
});

test('students see item scores, but the total and grade only after release', function () {
    $assignment = gbAssignment($this);
    AssignmentSubmission::create(['assignment_id' => $assignment->id, 'student_id' => $this->student->id, 'submitted_at' => now(), 'score' => 9]);

    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('student/grades')
            ->where('columns.0.score', 9)
            ->where('summary', null));

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/release", ['released' => true]);
    auth('web')->logout();

    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('summary.total', 9)->where('summary.grade', '4'));
});

test('exam scores stay hidden from students when the form hides them until release', function () {
    $exam = gbExam($this);
    $exam->form->update(['show_score_immediately' => false]);
    ExamParticipant::forceCreate(['exam_session_id' => $exam->id, 'student_id' => $this->student->id, 'name' => 'x', 'number' => '30000000001', 'room' => 'x', 'status' => 'finished', 'score' => 12]);

    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('columns.0.score', null)->where('columns.0.hidden', true));

    $exam->update(['results_released_at' => now()]);
    $this->actingAs($this->student, 'student_account')->get("/student/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('columns.0.score', 12));
});

test('removing an exam from the course removes its column but keeps the exam', function () {
    $exam = gbExam($this);
    $item = CourseItem::where('itemable_type', 'exam')->first();

    $this->actingAs($this->teacher, 'web')->delete("/courses/{$this->course->id}/items/{$item->id}");

    expect(GradeItem::count())->toBe(0)->and($exam->fresh())->not->toBeNull();
});
