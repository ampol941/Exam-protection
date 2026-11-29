<?php

use App\Filament\Resources\AcademicTerms\AcademicTermResource;
use App\Filament\Resources\AcademicTerms\Pages\ManageAcademicTerms;
use App\Filament\Resources\Subjects\Pages\ManageSubjects;
use App\Filament\Resources\Subjects\SubjectResource;
use App\Models\AcademicTerm;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\Enrollment;
use App\Models\ExamParticipant;
use App\Models\Form;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Livewire\Livewire;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $this->term = AcademicTerm::create(['year' => 2569, 'semester' => 2, 'is_current' => true]);
    $this->room1 = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $this->room2 = Classroom::create(['name' => 'ชอธ.', 'room' => '3/2']);
});

function courseStudent(Classroom $classroom, string $number = '20000000001'): Student
{
    return Student::create([
        'student_number' => $number,
        'first_name' => 'สมหญิง',
        'last_name' => 'เรียนดี',
        'classroom_id' => $classroom->id,
        'password' => 'student-pass-1',
    ]);
}

function coursePayload($test, array $overrides = []): array
{
    return array_merge([
        'academic_term_id' => $test->term->id,
        'subject_code' => '20204-2001',
        'subject_name' => 'คอมพิวเตอร์และสารสนเทศเพื่องานอาชีพ',
        'title' => '',
        'description' => 'เรียนพื้นฐานคอมพิวเตอร์',
        'status' => 'published',
        'classroom_ids' => [$test->room1->id],
    ], $overrides);
}

function makeCourse($test, array $overrides = []): Course
{
    $test->actingAs($test->teacher)->post('/courses', coursePayload($test, $overrides))->assertSessionHasNoErrors();

    return Course::latest('id')->first();
}

function makeForm($test, string $title = 'สอบกลางภาค', ?User $owner = null): Form
{
    $form = Form::create(['title' => $title, 'owner_id' => ($owner ?? $test->teacher)->id]);
    $form->questions()->create(['question_type' => 'answer', 'question_text' => 'Q1', 'is_required' => true, 'point' => 2, 'order' => 1]);

    return $form;
}

function attachExam($test, Course $course, Form $form): CourseItem
{
    $test->actingAs($test->teacher, 'web')->post("/courses/{$course->id}/exams", ['form_id' => $form->id])->assertSessionHasNoErrors();

    return CourseItem::where('itemable_id', $form->defaultExamSession()->id)->firstOrFail();
}

// ---------- teachers ----------

test('a teacher creates a course; the subject is created and the classroom enrolled', function () {
    $a = courseStudent($this->room1, '20000000001');
    $b = courseStudent($this->room1, '20000000002');
    $other = courseStudent($this->room2, '20000000003');

    $course = makeCourse($this);

    expect($course->title)->toBe('คอมพิวเตอร์และสารสนเทศเพื่องานอาชีพ')
        ->and($course->subject->code)->toBe('20204-2001')
        ->and($course->items()->count())->toBe(0)
        ->and($course->enrollments()->pluck('student_id')->sort()->values()->all())->toBe([$a->id, $b->id])
        ->and($course->enrollments()->first()->classroom_id)->toBe($this->room1->id)
        ->and($course->hasActiveStudent($other))->toBeFalse();
});

test('an existing subject code keeps its name', function () {
    Subject::create(['code' => '20204-2001', 'name' => 'ชื่อเดิม']);
    $course = makeCourse($this, ['subject_code' => ' 20204-2001 ', 'subject_name' => 'ชื่อใหม่']);

    expect(Subject::count())->toBe(1)->and($course->subject->name)->toBe('ชื่อเดิม');
});

test('course validation', function (array $overrides, string $field) {
    $this->actingAs($this->teacher)->post('/courses', coursePayload($this, $overrides))->assertSessionHasErrors($field);
})->with([
    'no term' => [['academic_term_id' => null], 'academic_term_id'],
    'bad code' => [['subject_code' => 'วิชา'], 'subject_code'],
    'no name' => [['subject_name' => ''], 'subject_name'],
    'bad status' => [['status' => 'open'], 'status'],
]);

test('students who register later, or move class, are enrolled in that class\'s courses', function () {
    $course = makeCourse($this);
    $newcomer = courseStudent($this->room1, '20000000009');
    expect($course->hasActiveStudent($newcomer))->toBeTrue();

    $mover = courseStudent($this->room2, '20000000010');
    expect($course->hasActiveStudent($mover))->toBeFalse();
    $mover->update(['classroom_id' => $this->room1->id]);
    expect($course->hasActiveStudent($mover))->toBeTrue();

    // ย้ายออก: รายวิชาเดิมยังอยู่เป็นประวัติ
    $mover->update(['classroom_id' => $this->room2->id]);
    expect($course->hasActiveStudent($mover))->toBeTrue();
});

test('archived courses do not pick up new students', function () {
    $course = makeCourse($this, ['status' => 'archived']);
    expect($course->hasActiveStudent(courseStudent($this->room1)))->toBeFalse();
});

test('removing a classroom withdraws only the students enrolled through it', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this, ['classroom_ids' => [$this->room1->id, $this->room2->id]]);

    $this->actingAs($this->teacher)->put("/courses/{$course->id}", coursePayload($this, ['classroom_ids' => [$this->room2->id]]))
        ->assertSessionHasNoErrors();

    expect($course->hasActiveStudent($student))->toBeFalse()
        ->and($course->classrooms()->pluck('classrooms.id')->all())->toBe([$this->room2->id]);
});

test('other teachers cannot see or change a course', function () {
    $course = makeCourse($this);
    $item = attachExam($this, $course, makeForm($this));
    $other = User::factory()->create();
    $otherForm = makeForm($this, 'ของครูอีกคน', $other);

    $this->actingAs($other)->get("/courses/{$course->id}")->assertForbidden();
    $this->actingAs($other)->put("/courses/{$course->id}", coursePayload($this))->assertForbidden();
    $this->actingAs($other)->post("/courses/{$course->id}/exams", ['form_id' => $otherForm->id])->assertForbidden();
    $this->actingAs($other)->patch("/courses/{$course->id}/items/{$item->id}", ['is_published' => false])->assertForbidden();
    $this->actingAs($other)->get("/courses/{$course->id}/scores")->assertForbidden();
    $this->actingAs($other)->delete("/courses/{$course->id}")->assertForbidden();
    $this->actingAs($other)->get('/courses')->assertInertia(fn (AssertableInertia $p) => $p->has('courses', 0));
});

test('items in the URL must belong to the course', function () {
    $course = makeCourse($this);
    $mine = makeCourse($this, ['subject_code' => 'X-1']);
    $item = attachExam($this, $mine, makeForm($this));

    $this->actingAs($this->teacher)->patch("/courses/{$course->id}/items/{$item->id}", ['is_published' => false])->assertNotFound();
    $this->actingAs($this->teacher)->delete("/courses/{$course->id}/items/{$item->id}")->assertNotFound();
});

test('the E-Learning pages are gone', function () {
    $course = makeCourse($this);

    foreach (['grades', 'attendance', 'lessons', 'assignments'] as $path) {
        $this->actingAs($this->teacher)->get("/courses/{$course->id}/{$path}")->assertNotFound();
    }
    $this->actingAs($this->teacher)->get("/discuss/{$course->id}")->assertNotFound();
});

test('the teacher page lists exams in order with counts, and students with how many they finished', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $first = attachExam($this, $course, makeForm($this, 'สอบย่อย 1'));
    $second = attachExam($this, $course, makeForm($this, 'สอบย่อย 2'));
    $other = makeForm($this, 'ยังไม่อยู่ในรายวิชา');
    ExamParticipant::create(['exam_session_id' => $first->itemable_id, 'student_id' => $student->id, 'name' => 'x', 'number' => $student->student_number, 'room' => 'ชอธ. 3/1', 'status' => 'finished', 'score' => 2]);

    $this->actingAs($this->teacher)->patch("/courses/{$course->id}/items/{$second->id}", ['direction' => 'up']);

    $this->actingAs($this->teacher)->get("/courses/{$course->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('courses/show')
            ->has('items', 2)
            ->where('items.0.exam.title', 'สอบย่อย 2')
            ->where('items.1.exam.finished_count', 1)
            ->where('items.1.exam.max_score', 2)
            ->where('students.0.done', 1)
            ->where('publishedCount', 2)
            ->has('forms', 1)
            ->where('forms.0.id', $other->id));
});

test('a teacher creates a new exam straight into their course', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $payload = ['title' => 'สอบปลายภาค', 'course_id' => $course->id, 'questions' => [[
        'type' => 'answer', 'question_type' => 'answer', 'text' => 'Q1', 'required' => true, 'point' => 1, 'order' => 1,
    ]]];

    $this->actingAs($this->teacher)->get("/forms/create?course={$course->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('course.id', $course->id));
    $this->actingAs($this->teacher)->post('/forms', $payload)->assertRedirect("/courses/{$course->id}");

    $form = Form::where('title', 'สอบปลายภาค')->firstOrFail();
    expect(CourseItem::courseIdForExam($form->defaultExamSession()->id))->toBe($course->id)
        ->and($form->classrooms()->count())->toBe(0);

    // นักเรียนในรายวิชาเข้าสอบได้แม้แบบทดสอบไม่ได้เลือกชั้นเรียน
    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/exams/{$form->defaultExamSession()->id}/join")
        ->assertRedirect(route('exams.show', $form->defaultExamSession()));
});

test('a teacher picks or changes the course of an exam in the form editor', function () {
    $student = courseStudent($this->room1);
    $first = makeCourse($this);
    $second = makeCourse($this, ['subject_code' => 'X-2', 'subject_name' => 'วิชาที่สอง']);
    $form = makeForm($this, 'สอบย่อย');
    $exam = $form->defaultExamSession();
    $payload = fn (array $extra) => array_merge(['title' => 'สอบย่อย', 'questions' => [[
        'type' => 'answer', 'question_type' => 'answer', 'text' => 'Q1', 'required' => true, 'point' => 2, 'order' => 1,
    ]]], $extra);

    $this->actingAs($this->teacher)->get("/forms/{$form->id}/edit")
        ->assertInertia(fn (AssertableInertia $p) => $p->has('courses', 2)->where('formData.course_id', null));

    $this->actingAs($this->teacher)->put("/forms/{$form->id}", $payload(['course_id' => $first->id]))->assertSessionHasNoErrors();
    expect(CourseItem::courseIdForExam($exam->id))->toBe($first->id);

    // นักเรียนเห็นข้อสอบในหน้ารายวิชา
    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/student/courses/{$first->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('exams.0.title', 'สอบย่อย'));

    $this->actingAs($this->teacher, 'web')->put("/forms/{$form->id}", $payload(['course_id' => $second->id]))->assertSessionHasNoErrors();
    expect(CourseItem::courseIdForExam($exam->id))->toBe($second->id)
        ->and(CourseItem::count())->toBe(1);

    $this->actingAs($this->teacher, 'web')->put("/forms/{$form->id}", $payload(['course_id' => null]))->assertSessionHasNoErrors();
    expect(CourseItem::count())->toBe(0);

    // รายวิชาของครูคนอื่นเลือกไม่ได้
    $foreign = Course::create(['subject_id' => $first->subject_id, 'academic_term_id' => $this->term->id, 'owner_id' => User::factory()->create()->id, 'title' => 'ของคนอื่น']);
    $this->actingAs($this->teacher, 'web')->put("/forms/{$form->id}", $payload(['course_id' => $foreign->id]))->assertForbidden();
    expect(CourseItem::count())->toBe(0);
});

test('teachers cannot create exams into another teacher\'s course', function () {
    $course = makeCourse($this);
    $other = User::factory()->create();
    $payload = ['title' => 'แอบใส่', 'course_id' => $course->id, 'questions' => [[
        'type' => 'answer', 'question_type' => 'answer', 'text' => 'Q1', 'required' => true, 'point' => 1, 'order' => 1,
    ]]];

    $this->actingAs($other)->get("/forms/create?course={$course->id}")->assertInertia(fn (AssertableInertia $p) => $p->where('course', null));
    $this->actingAs($other)->post('/forms', $payload)->assertForbidden();
    expect(Form::where('title', 'แอบใส่')->exists())->toBeFalse();
});

test('the score summary uses the counted score of every exam', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $item = attachExam($this, $course, makeForm($this));
    ExamParticipant::create(['exam_session_id' => $item->itemable_id, 'student_id' => $student->id, 'name' => 'x', 'number' => $student->student_number, 'room' => 'ชอธ. 3/1', 'status' => 'finished', 'score' => 1.5]);

    $this->actingAs($this->teacher)->get("/courses/{$course->id}/scores")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('courses/scores')
            ->where('exams.0.max_score', 2)
            ->where("students.0.scores.{$item->itemable_id}.score", 1.5)
            ->where('students.0.total', 1.5)
            ->where('totalMax', 2));
});

// ---------- students ----------

test('enrolled students see published courses with their pending exams on the dashboard', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    makeCourse($this, ['subject_code' => 'DRAFT-1', 'status' => 'draft']);
    $done = attachExam($this, $course, makeForm($this, 'สอบแล้ว'));
    attachExam($this, $course, makeForm($this, 'ยังไม่สอบ'));
    ExamParticipant::create(['exam_session_id' => $done->itemable_id, 'student_id' => $student->id, 'name' => 'x', 'number' => $student->student_number, 'room' => 'ชอธ. 3/1', 'status' => 'finished', 'score' => 2]);

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->has('courses', 1)
            ->where('courses.0.id', $course->id)
            ->where('courses.0.exams_count', 2)
            ->where('courses.0.pending_count', 1)
            ->where('pending.0.subject.code', '20204-2001')
            ->where('done.0.id', $done->itemable_id));
});

test('students cannot open draft courses or courses they are not enrolled in', function () {
    $student = courseStudent($this->room1);
    $draft = makeCourse($this, ['status' => 'draft']);
    $notMine = makeCourse($this, ['subject_code' => 'Y-1', 'classroom_ids' => [$this->room2->id]]);

    $this->actingAs($student, 'student_account')->get("/student/courses/{$draft->id}")->assertNotFound();
    $this->actingAs($student, 'student_account')->get("/student/courses/{$notMine->id}")->assertNotFound();
});

test('the student course page lists published exams in the teacher\'s order', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    attachExam($this, $course, makeForm($this, 'ชุดที่ 1'));
    $hidden = attachExam($this, $course, makeForm($this, 'ซ่อน'));
    attachExam($this, $course, makeForm($this, 'ชุดที่ 2'));
    $this->actingAs($this->teacher)->patch("/courses/{$course->id}/items/{$hidden->id}", ['is_published' => false]);

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}")->assertOk()
        ->assertInertia(fn (AssertableInertia $p) => $p->component('student/course')
            ->has('exams', 2)
            ->where('exams.0.title', 'ชุดที่ 1')
            ->where('exams.1.title', 'ชุดที่ 2')
            ->where('exams.0.status', 'not_started'));
});

test('student pages never share the student as the teacher user', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where('auth.user', null)
            ->where('auth.studentAccount.student_number', $student->student_number));
});

// ---------- exams in courses ----------

test('teachers are told when no student can reach an exam', function () {
    $form = makeForm($this, 'ยังไม่มีใครสอบได้');
    $exam = $form->defaultExamSession();

    expect($exam->audience())->toMatchArray(['classrooms' => [], 'course' => null, 'reachable' => false]);
    $this->actingAs($this->teacher)->get("/exams/{$exam->id}/monitor")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('audience.reachable', false));
    $this->actingAs($this->teacher)->get('/forms')
        ->assertInertia(fn (AssertableInertia $p) => $p->where('forms.data.0.audience.reachable', false));
    $this->actingAs($this->teacher)->get("/forms/{$form->id}/edit")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('audience.reachable', false));

    // อยู่ในรายวิชาฉบับร่าง: ยังสอบไม่ได้ และบอกสาเหตุ
    $draft = makeCourse($this, ['status' => 'draft']);
    attachExam($this, $draft, $form);
    expect($exam->audience()['reachable'])->toBeFalse()
        ->and($exam->audience()['course']['problem'])->toBe('รายวิชายังเป็นฉบับร่าง');

    $draft->update(['status' => 'published']);
    expect($exam->audience()['reachable'])->toBeTrue();

    // เลือกชั้นเรียนให้แบบทดสอบโดยตรงก็สอบได้
    $other = makeForm($this, 'มอบให้ชั้น');
    $other->classrooms()->sync([$this->room2->id]);
    expect($other->defaultExamSession()->audience())->toMatchArray(['classrooms' => ['ชอธ. 3/2'], 'reachable' => true]);
});


test('an exam in a course can be sat by enrolled students even if the form has no classrooms', function () {
    $student = courseStudent($this->room1);
    $outsider = courseStudent($this->room2, '20000000002');
    $course = makeCourse($this);
    $form = makeForm($this);
    attachExam($this, $course, $form);
    $exam = $form->defaultExamSession();

    // ข้อสอบเดียวอยู่ได้รายวิชาเดียว
    $other = makeCourse($this, ['subject_code' => 'Q-1']);
    $this->actingAs($this->teacher)->post("/courses/{$other->id}/exams", ['form_id' => $form->id])
        ->assertSessionHasErrors('form_id');

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/exams/{$exam->id}/join")->assertRedirect(route('exams.show', $exam));
    $this->actingAs($outsider, 'student_account')->get("/exams/{$exam->id}/join")->assertRedirect(route('student.dashboard'));
});

test('teachers cannot add another teacher\'s form to their course', function () {
    $course = makeCourse($this);
    $foreign = makeForm($this, 'ของคนอื่น', User::factory()->create());

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/exams", ['form_id' => $foreign->id])
        ->assertSessionHasErrors('form_id');
});

test('hidden exam items do not grant access', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $form = makeForm($this);
    attachExam($this, $course, $form);
    CourseItem::query()->update(['is_published' => false]);

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/exams/{$form->defaultExamSession()->id}/join")
        ->assertRedirect(route('student.dashboard'));
});

test('new exams notify enrolled students', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    attachExam($this, $course, makeForm($this, 'สอบย่อย'));

    expect($student->notifications()->first()?->data['title'])->toBe('ข้อสอบใหม่: สอบย่อย');
});

test('deleting a course keeps its exams and results; deleting a form removes it from the course', function () {
    $course = makeCourse($this);
    $kept = makeForm($this, 'เก็บไว้');
    attachExam($this, $course, $kept);
    $gone = makeForm($this, 'ลบทิ้ง');
    attachExam($this, $course, $gone);

    $this->actingAs($this->teacher)->delete("/forms/{$gone->id}");
    expect($course->items()->count())->toBe(1);

    $this->actingAs($this->teacher)->delete("/courses/{$course->id}")->assertRedirect('/courses');

    expect(Course::count())->toBe(0)
        ->and(CourseItem::count())->toBe(0)
        ->and(Enrollment::count())->toBe(0)
        ->and(Form::find($kept->id))->not->toBeNull();
});

test('only one academic term is current', function () {
    $next = AcademicTerm::create(['year' => 2570, 'semester' => 1, 'is_current' => true]);

    expect($this->term->fresh()->is_current)->toBeFalse()
        ->and(AcademicTerm::current()->id)->toBe($next->id)
        ->and($next->label)->toBe('1/2570');
});

test('admins manage terms and subjects; terms and subjects in use cannot be deleted', function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
    Filament::setCurrentPanel(Filament::getPanel('admin'));

    Livewire::test(ManageAcademicTerms::class)
        ->callAction('create', ['year' => 2570, 'semester' => 1, 'is_current' => true])
        ->assertHasNoActionErrors()
        ->callAction('create', ['year' => 2570, 'semester' => 1])
        ->assertHasActionErrors(['year' => 'unique']);
    expect(AcademicTerm::current()->label)->toBe('1/2570');

    Livewire::test(ManageSubjects::class)
        ->callAction('create', ['code' => ' 20204-2002 ', 'name' => 'การเขียนโปรแกรม', 'credits' => 3])
        ->assertHasNoActionErrors();
    foreach ([['code' => '20204-2002', 'name' => 'ซ้ำ'], ['code' => 'วิชา', 'name' => 'x']] as $bad) {
        Livewire::test(ManageSubjects::class)
            ->callAction('create', $bad)
            ->assertHasActionErrors(['code']);
    }
    expect(Subject::where('code', '20204-2002')->exists())->toBeTrue();

    $course = Course::create(['subject_id' => Subject::first()->id, 'academic_term_id' => $this->term->id, 'owner_id' => $this->teacher->id, 'title' => 'x']);
    expect(AcademicTermResource::canDelete($this->term))->toBeFalse()
        ->and(SubjectResource::canDelete($course->subject))->toBeFalse();
});

test('teachers cannot open term or subject management', function () {
    $this->actingAs($this->teacher)->get('/admin/academic-terms')->assertForbidden();
    $this->actingAs($this->teacher)->get('/admin/subjects')->assertForbidden();
});
