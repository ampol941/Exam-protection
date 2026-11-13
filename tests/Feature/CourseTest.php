<?php

use App\Models\AcademicTerm;
use App\Models\Attachment;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\Enrollment;
use App\Models\ExamParticipant;
use App\Models\Form;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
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

function addLesson($test, Course $course, array $overrides = []): Lesson
{
    $test->actingAs($test->teacher)->post("/courses/{$course->id}/lessons", array_merge([
        'section_id' => $course->sections()->first()->id,
        'title' => 'บทที่ 1',
        'content' => 'เนื้อหา',
        'video_url' => 'https://youtu.be/dQw4w9WgXcQ',
    ], $overrides))->assertSessionHasNoErrors();

    return Lesson::latest('id')->first();
}

// ---------- teachers ----------

test('a teacher creates a course; the subject is created and the classroom enrolled', function () {
    $a = courseStudent($this->room1, '20000000001');
    $b = courseStudent($this->room1, '20000000002');
    $other = courseStudent($this->room2, '20000000003');

    $course = makeCourse($this);

    expect($course->title)->toBe('คอมพิวเตอร์และสารสนเทศเพื่องานอาชีพ')
        ->and($course->subject->code)->toBe('20204-2001')
        ->and($course->sections()->count())->toBe(1)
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
    $section = $course->sections()->first();
    $other = User::factory()->create();

    $this->actingAs($other)->get("/courses/{$course->id}")->assertForbidden();
    $this->actingAs($other)->put("/courses/{$course->id}", coursePayload($this))->assertForbidden();
    $this->actingAs($other)->post("/courses/{$course->id}/lessons", ['section_id' => $section->id, 'title' => 'x'])->assertForbidden();
    $this->actingAs($other)->delete("/courses/{$course->id}")->assertForbidden();
    $this->actingAs($other)->get('/courses')->assertInertia(fn (AssertableInertia $p) => $p->has('courses', 0));
});

test('sections, items, and lessons in the URL must belong to the course', function () {
    $course = makeCourse($this);
    $mine = makeCourse($this, ['subject_code' => 'X-1']);
    $lesson = addLesson($this, $mine);

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/lessons/{$lesson->id}", ['section_id' => $course->sections()->first()->id, 'title' => 'x'])->assertNotFound();
    $this->actingAs($this->teacher)->delete("/courses/{$course->id}/items/{$lesson->item->id}")->assertNotFound();
    $this->actingAs($this->teacher)->post("/courses/{$course->id}/lessons", ['section_id' => $mine->sections()->first()->id, 'title' => 'x'])
        ->assertSessionHasErrors('section_id');
});

test('a teacher manages lessons, sections, and order', function () {
    $course = makeCourse($this);
    $first = addLesson($this, $course, ['title' => 'A']);
    $second = addLesson($this, $course, ['title' => 'B']);

    $this->actingAs($this->teacher)->patch("/courses/{$course->id}/items/{$second->item->id}", ['direction' => 'up']);
    expect($course->sections()->first()->items()->get()->map(fn ($i) => $i->itemable->title)->all())->toBe(['B', 'A']);

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/sections", ['title' => 'หน่วยที่ 2'])->assertSessionHasNoErrors();
    $unit2 = $course->sections()->get()->last();
    $this->actingAs($this->teacher)->post("/courses/{$course->id}/lessons/{$first->id}", ['section_id' => $unit2->id, 'title' => 'A2', 'is_published' => false])
        ->assertSessionHasNoErrors();
    $first->refresh();
    expect($first->title)->toBe('A2')->and($first->item->course_section_id)->toBe($unit2->id)->and($first->item->is_published)->toBeFalse();

    // ลบหน่วย: บทเรียนในหน่วยหายไปด้วย
    $this->actingAs($this->teacher)->delete("/courses/{$course->id}/sections/{$unit2->id}");
    expect(Lesson::find($first->id))->toBeNull()->and(Lesson::find($second->id))->not->toBeNull();

    // หน่วยสุดท้ายลบไม่ได้
    $this->actingAs($this->teacher)->delete("/courses/{$course->id}/sections/{$course->sections()->first()->id}")
        ->assertSessionHas('error');
});

test('lesson video links must be http(s)', function () {
    $course = makeCourse($this);
    $this->actingAs($this->teacher)->post("/courses/{$course->id}/lessons", [
        'section_id' => $course->sections()->first()->id, 'title' => 'x', 'video_url' => 'javascript:alert(1)',
    ])->assertSessionHasErrors('video_url');
});

test('youtube links become privacy-friendly embeds', function (string $url, ?string $id) {
    expect(Lesson::youtubeEmbedUrl($url))->toBe($id ? "https://www.youtube-nocookie.com/embed/{$id}" : null);
})->with([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?t=5', 'dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?feature=share&v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://vimeo.com/123', null],
    ['https://evil.example/?youtube.com/watch?v=dQw4w9WgXcQ', null],
]);

test('the teacher page lists items, students, and progress', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $lesson = addLesson($this, $course);
    LessonProgress::create(['lesson_id' => $lesson->id, 'student_id' => $student->id, 'completed_at' => now()]);

    $this->actingAs($this->teacher)->get("/courses/{$course->id}")->assertOk()
        ->assertInertia(fn (AssertableInertia $p) => $p->component('courses/show')
            ->where('sections.0.items.0.title', 'บทที่ 1')
            ->where('students.0.done', 1)
            ->where('totalItems', 1));
});

// ---------- attachments ----------

test('lesson files are private and served only to the owner and enrolled students', function () {
    $enrolled = courseStudent($this->room1, '20000000001');
    $outsider = courseStudent($this->room2, '20000000002');
    $course = makeCourse($this);
    $lesson = addLesson($this, $course, ['files' => [UploadedFile::fake()->create('ชีท บทที่ 1.pdf', 100, 'application/pdf')]]);

    $file = $lesson->attachments()->first();
    expect($file->original_name)->toBe('ชีท บทที่ 1.pdf')
        ->and($file->path)->toStartWith("lessons/{$lesson->id}/")
        ->and($file->path)->toEndWith('.pdf');
    Storage::disk('local')->assertExists($file->path);

    auth('web')->logout();
    $this->get("/attachments/{$file->id}")->assertUnauthorized();
    $this->actingAs($this->teacher)->get("/attachments/{$file->id}")->assertOk();
    $this->actingAs(User::factory()->create())->get("/attachments/{$file->id}")->assertForbidden();

    auth('web')->logout();
    $this->actingAs($enrolled, 'student_account')->get("/attachments/{$file->id}")->assertOk();
    $this->actingAs($outsider, 'student_account')->get("/attachments/{$file->id}")->assertForbidden();

    // บทเรียนที่ซ่อนอยู่ นักเรียนเปิดไฟล์ไม่ได้
    $lesson->item->update(['is_published' => false]);
    $this->actingAs($enrolled, 'student_account')->get("/attachments/{$file->id}")->assertForbidden();
});

test('disallowed file types are refused and deleting a lesson removes its files', function () {
    $course = makeCourse($this);
    $section = $course->sections()->first()->id;

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/lessons", [
        'section_id' => $section, 'title' => 'x', 'files' => [UploadedFile::fake()->create('run.php', 1, 'text/x-php')],
    ])->assertSessionHasErrors('files.0');

    $lesson = addLesson($this, $course, ['files' => [UploadedFile::fake()->image('slide.png')]]);
    $path = $lesson->attachments()->first()->path;

    $this->actingAs($this->teacher)->delete("/courses/{$course->id}/items/{$lesson->item->id}");
    Storage::disk('local')->assertMissing($path);
    expect(Attachment::count())->toBe(0);
});

test('a teacher removes one attachment while editing a lesson', function () {
    $course = makeCourse($this);
    $lesson = addLesson($this, $course, ['files' => [UploadedFile::fake()->image('a.png'), UploadedFile::fake()->image('b.png')]]);
    $remove = $lesson->attachments()->first();

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/lessons/{$lesson->id}", [
        'section_id' => $lesson->item->course_section_id, 'title' => 'บทที่ 1', 'remove_attachment_ids' => [$remove->id],
    ])->assertSessionHasNoErrors();

    expect($lesson->attachments()->count())->toBe(1);
    Storage::disk('local')->assertMissing($remove->path);
});

// ---------- students ----------

test('enrolled students see published courses with their progress on the dashboard', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    makeCourse($this, ['subject_code' => 'DRAFT-1', 'status' => 'draft']);
    $lesson = addLesson($this, $course);
    addLesson($this, $course, ['title' => 'บทที่ 2']);
    LessonProgress::create(['lesson_id' => $lesson->id, 'student_id' => $student->id, 'completed_at' => now()]);

    $this->actingAs($student, 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->has('courses', 1)
            ->where('courses.0.id', $course->id)
            ->where('courses.0.progress.done', 1)
            ->where('courses.0.progress.total', 2)
            ->where('courses.0.progress.percent', 50));
});

test('students cannot open draft courses or courses they are not enrolled in', function () {
    $student = courseStudent($this->room1);
    $draft = makeCourse($this, ['status' => 'draft']);
    $notMine = makeCourse($this, ['subject_code' => 'Y-1', 'classroom_ids' => [$this->room2->id]]);

    $this->actingAs($student, 'student_account')->get("/student/courses/{$draft->id}")->assertNotFound();
    $this->actingAs($student, 'student_account')->get("/student/courses/{$notMine->id}")->assertNotFound();
});

test('a student reads a lesson, marks it done, and hidden lessons stay hidden', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $first = addLesson($this, $course, ['title' => 'บทที่ 1']);
    $hidden = addLesson($this, $course, ['title' => 'ซ่อน', 'is_published' => false]);
    $second = addLesson($this, $course, ['title' => 'บทที่ 2']);

    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}")->assertOk()
        ->assertInertia(fn (AssertableInertia $p) => $p->component('student/course')
            ->has('sections.0.items', 2)
            ->where('sections.0.items.1.title', 'บทที่ 2'));

    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}/lessons/{$first->id}")->assertOk()
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where('lesson.embed_url', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
            ->where('lesson.completed', false)
            ->where('previous', null)
            ->where('next.title', 'บทที่ 2'));
    expect(LessonProgress::where('student_id', $student->id)->where('lesson_id', $first->id)->exists())->toBeTrue();

    $this->actingAs($student, 'student_account')->post("/student/courses/{$course->id}/lessons/{$first->id}/complete", ['completed' => true]);
    expect(LessonProgress::where('lesson_id', $first->id)->first()->completed_at)->not->toBeNull();

    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}/lessons/{$hidden->id}")->assertNotFound();
    // บทเรียนของรายวิชาอื่นผ่าน URL ของรายวิชานี้ไม่ได้
    $other = makeCourse($this, ['subject_code' => 'Z-1']);
    $foreign = addLesson($this, $other);
    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}/lessons/{$foreign->id}")->assertNotFound();
});

test('archived courses are read-only for students', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $lesson = addLesson($this, $course);
    $course->update(['status' => 'archived']);

    $this->actingAs($student, 'student_account')->get("/student/courses/{$course->id}/lessons/{$lesson->id}")->assertOk();
    $this->actingAs($student, 'student_account')->post("/student/courses/{$course->id}/lessons/{$lesson->id}/complete", ['completed' => true])
        ->assertForbidden();
});

// ---------- exams in courses ----------

test('an exam in a course can be sat by enrolled students even if the form has no classrooms', function () {
    $student = courseStudent($this->room1);
    $outsider = courseStudent($this->room2, '20000000002');
    $course = makeCourse($this);
    $form = Form::create(['title' => 'สอบกลางภาค', 'owner_id' => $this->teacher->id]);
    $form->questions()->create(['question_type' => 'answer', 'question_text' => 'Q1', 'is_required' => true, 'point' => 1, 'order' => 1]);

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/exams", ['section_id' => $course->sections()->first()->id, 'form_id' => $form->id])
        ->assertSessionHasNoErrors();
    $exam = $form->defaultExamSession();

    // ข้อสอบเดียวอยู่ได้รายวิชาเดียว
    $other = makeCourse($this, ['subject_code' => 'Q-1']);
    $this->actingAs($this->teacher)->post("/courses/{$other->id}/exams", ['section_id' => $other->sections()->first()->id, 'form_id' => $form->id])
        ->assertSessionHasErrors('form_id');

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/exams/{$exam->id}/join")->assertRedirect(route('exams.show', $exam));
    $this->actingAs($outsider, 'student_account')->get("/exams/{$exam->id}/join")->assertRedirect(route('student.dashboard'));

    // ข้อสอบในรายวิชาขึ้นในหน้าหลักนักเรียน และนับในความคืบหน้าเมื่อส่งแล้ว
    ExamParticipant::where('student_id', $student->id)->update(['status' => 'finished']);
    $this->actingAs($student, 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where('done.0.id', $exam->id)
            ->where('courses.0.progress.done', 1));
});

test('teachers cannot add another teacher\'s form to their course', function () {
    $course = makeCourse($this);
    $foreign = Form::create(['title' => 'ของคนอื่น', 'owner_id' => User::factory()->create()->id]);

    $this->actingAs($this->teacher)->post("/courses/{$course->id}/exams", ['section_id' => $course->sections()->first()->id, 'form_id' => $foreign->id])
        ->assertSessionHasErrors('form_id');
});

test('hidden exam items do not grant access', function () {
    $student = courseStudent($this->room1);
    $course = makeCourse($this);
    $form = Form::create(['title' => 'Quiz', 'owner_id' => $this->teacher->id]);
    $this->actingAs($this->teacher)->post("/courses/{$course->id}/exams", ['section_id' => $course->sections()->first()->id, 'form_id' => $form->id]);
    CourseItem::query()->update(['is_published' => false]);

    auth('web')->logout();
    $this->actingAs($student, 'student_account')->get("/exams/{$form->defaultExamSession()->id}/join")
        ->assertRedirect(route('student.dashboard'));
});

test('deleting a course keeps its exams and results', function () {
    $course = makeCourse($this);
    $form = Form::create(['title' => 'Quiz', 'owner_id' => $this->teacher->id]);
    $this->actingAs($this->teacher)->post("/courses/{$course->id}/exams", ['section_id' => $course->sections()->first()->id, 'form_id' => $form->id]);
    $lesson = addLesson($this, $course, ['files' => [UploadedFile::fake()->image('a.png')]]);
    $path = $lesson->attachments()->first()->path;

    $this->actingAs($this->teacher)->delete("/courses/{$course->id}")->assertRedirect('/courses');

    expect(Course::count())->toBe(0)
        ->and(CourseItem::count())->toBe(0)
        ->and(Enrollment::count())->toBe(0)
        ->and(Form::find($form->id))->not->toBeNull();
    Storage::disk('local')->assertMissing($path);
});

test('only one academic term is current', function () {
    $next = AcademicTerm::create(['year' => 2570, 'semester' => 1, 'is_current' => true]);

    expect($this->term->fresh()->is_current)->toBeFalse()
        ->and(AcademicTerm::current()->id)->toBe($next->id)
        ->and($next->label)->toBe('1/2570');
});

test('admins manage terms and subjects; terms and subjects in use cannot be deleted', function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
    \Filament\Facades\Filament::setCurrentPanel(\Filament\Facades\Filament::getPanel('admin'));

    \Livewire\Livewire::test(\App\Filament\Resources\AcademicTerms\Pages\ManageAcademicTerms::class)
        ->callAction('create', ['year' => 2570, 'semester' => 1, 'is_current' => true])
        ->assertHasNoActionErrors()
        ->callAction('create', ['year' => 2570, 'semester' => 1])
        ->assertHasActionErrors(['year' => 'unique']);
    expect(AcademicTerm::current()->label)->toBe('1/2570');

    \Livewire\Livewire::test(\App\Filament\Resources\Subjects\Pages\ManageSubjects::class)
        ->callAction('create', ['code' => ' 20204-2002 ', 'name' => 'การเขียนโปรแกรม', 'credits' => 3])
        ->assertHasNoActionErrors();
    foreach ([['code' => '20204-2002', 'name' => 'ซ้ำ'], ['code' => 'วิชา', 'name' => 'x']] as $bad) {
        \Livewire\Livewire::test(\App\Filament\Resources\Subjects\Pages\ManageSubjects::class)
            ->callAction('create', $bad)
            ->assertHasActionErrors(['code']);
    }
    expect(Subject::where('code', '20204-2002')->exists())->toBeTrue();

    $course = Course::create(['subject_id' => Subject::first()->id, 'academic_term_id' => $this->term->id, 'owner_id' => $this->teacher->id, 'title' => 'x']);
    expect(\App\Filament\Resources\AcademicTerms\AcademicTermResource::canDelete($this->term))->toBeFalse()
        ->and(\App\Filament\Resources\Subjects\SubjectResource::canDelete($course->subject))->toBeFalse();
});

test('teachers cannot open term or subject management', function () {
    $this->actingAs($this->teacher)->get('/admin/academic-terms')->assertForbidden();
    $this->actingAs($this->teacher)->get('/admin/subjects')->assertForbidden();
});
