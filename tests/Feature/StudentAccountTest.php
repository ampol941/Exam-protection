<?php

use App\Filament\Resources\Classrooms\Pages\ManageClassrooms;
use App\Filament\Resources\Students\Pages\ManageStudents;
use App\Models\Classroom;
use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\Student;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia;
use Livewire\Livewire;

uses(RefreshDatabase::class);

const STUDENT_PASSWORD = 'student-pass-1';

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $this->classA = Classroom::create(['name' => 'ม.6/1']);
    $this->classB = Classroom::create(['name' => 'ม.6/2']);
});

function accountExam($test, array $classrooms, string $title = 'Exam'): ExamSession
{
    $form = Form::create(['title' => $title, 'owner_id' => $test->teacher->id]);
    $form->questions()->create(['question_type' => 'answer', 'question_text' => 'Q1', 'is_required' => true, 'point' => 1, 'order' => 1]);
    $form->classrooms()->sync(collect($classrooms)->pluck('id'));

    return ExamSession::create([
        'title' => $title,
        'form_id' => $form->id,
        'teacher_id' => $test->teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
}

function makeStudent(Classroom $classroom, string $number = '10000000001', string $first = 'สมชาย', string $last = 'ใจดี'): Student
{
    return Student::create([
        'student_number' => $number,
        'first_name' => $first,
        'last_name' => $last,
        'classroom_id' => $classroom->id,
        'password' => STUDENT_PASSWORD,
    ]);
}

function registration(array $overrides = []): array
{
    return array_merge([
        'student_number' => '10000000001',
        'first_name' => 'สมชาย',
        'last_name' => 'ใจดี',
        'classroom_id' => Classroom::first()->id,
        'password' => STUDENT_PASSWORD,
        'password_confirmation' => STUDENT_PASSWORD,
    ], $overrides);
}

// ---------- registering ----------

test('a student can register and lands on their dashboard', function () {
    $this->post('/student/register', registration())->assertRedirect(route('student.dashboard'));

    $student = Student::where('student_number', '10000000001')->first();

    expect($student->full_name)->toBe('สมชาย ใจดี')
        ->and($student->classroom_id)->toBe($this->classA->id)
        ->and(Hash::check(STUDENT_PASSWORD, $student->password))->toBeTrue();
    expect(Auth::guard('student_account')->id())->toBe($student->id);
});

test('the register page lists the classrooms', function () {
    $this->get('/student/register')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->component('student/register')
        ->where('classrooms.0.name', 'ม.6/1')
        ->where('classrooms.1.name', 'ม.6/2'));
});

test('registration rejects bad input', function (array $overrides, string $field) {
    $this->post('/student/register', registration($overrides))->assertSessionHasErrors($field);

    expect(Student::count())->toBe(0);
})->with([
    'short number' => [['student_number' => '1234567890'], 'student_number'],
    'letters in number' => [['student_number' => '1000000000a'], 'student_number'],
    'digits in name' => [['first_name' => 'สมชาย1'], 'first_name'],
    'missing class' => [['classroom_id' => null], 'classroom_id'],
    'unknown class' => [['classroom_id' => 999], 'classroom_id'],
    'short password' => [['password' => 'short', 'password_confirmation' => 'short'], 'password'],
    'passwords differ' => [['password_confirmation' => 'something-else'], 'password'],
]);

test('a student number can only register once', function () {
    makeStudent($this->classA);

    $this->post('/student/register', registration(['first_name' => 'คนอื่น']))->assertSessionHasErrors('student_number');

    expect(Student::count())->toBe(1);
});

test('registering from an in-app browser is refused', function () {
    $this->withHeaders(['User-Agent' => 'Mozilla/5.0 [FBAN/FBIOS;FBAV/400.0]'])
        ->post('/student/register', registration())
        ->assertSessionHasErrors('student_number');

    expect(Student::count())->toBe(0);
});

// ---------- logging in ----------

test('a student logs in with their number and password', function () {
    $student = makeStudent($this->classA);

    $this->post('/student/login', ['student_number' => '10000000001', 'password' => STUDENT_PASSWORD])
        ->assertRedirect(route('student.dashboard'));

    expect(Auth::guard('student_account')->id())->toBe($student->id);
});

test('a wrong password is refused with a generic message', function () {
    makeStudent($this->classA);

    $wrong = $this->from('/student/login')->post('/student/login', ['student_number' => '10000000001', 'password' => 'nope']);
    $unknown = $this->from('/student/login')->post('/student/login', ['student_number' => '19999999999', 'password' => 'nope']);

    expect($wrong->getSession()->get('errors')->first('password'))
        ->toBe($unknown->getSession()->get('errors')->first('password'));
    expect(Auth::guard('student_account')->check())->toBeFalse();
});

test('repeated wrong passwords lock the account for a while', function () {
    makeStudent($this->classA);

    foreach (range(1, 5) as $i) {
        $this->post('/student/login', ['student_number' => '10000000001', 'password' => 'nope']);
    }

    $this->post('/student/login', ['student_number' => '10000000001', 'password' => STUDENT_PASSWORD])
        ->assertSessionHasErrors('password');

    expect(Auth::guard('student_account')->check())->toBeFalse();
});

test('guests are sent to the student login, not the teacher login', function (string $uri) {
    $this->get($uri)->assertRedirect(route('student.login'));
})->with(['/student']);

test('logging out ends both the account and the exam session', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    $this->actingAs($student, 'student_account')->get("/exams/{$exam->id}/join");

    $this->post('/student/logout')->assertRedirect(route('student.login'));

    expect(Auth::guard('student_account')->check())->toBeFalse()
        ->and(Auth::guard('student')->check())->toBeFalse();
});

test('a student can change their password', function () {
    $student = makeStudent($this->classA);

    $this->actingAs($student, 'student_account')
        ->put('/student/password', ['current_password' => STUDENT_PASSWORD, 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123'])
        ->assertSessionHasNoErrors();

    expect(Hash::check('new-pass-123', $student->fresh()->password))->toBeTrue();
});

test('changing the password needs the current one', function () {
    $student = makeStudent($this->classA);

    $this->actingAs($student, 'student_account')
        ->put('/student/password', ['current_password' => 'wrong', 'password' => 'new-pass-123', 'password_confirmation' => 'new-pass-123'])
        ->assertSessionHasErrors('current_password');

    expect(Hash::check(STUDENT_PASSWORD, $student->fresh()->password))->toBeTrue();
});

// ---------- dashboard ----------

test('the dashboard shows the student and only their class exams', function () {
    $student = makeStudent($this->classA);
    accountExam($this, [$this->classA], 'Mine');
    accountExam($this, [$this->classB], 'Other class');
    accountExam($this, [$this->classA, $this->classB], 'Shared');
    accountExam($this, [], 'Unassigned');

    $this->actingAs($student, 'student_account')->get('/student')->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('student/dashboard')
            ->where('student.student_number', '10000000001')
            ->where('student.first_name', 'สมชาย')
            ->where('student.classroom', 'ม.6/1')
            ->has('pending', 2)
            ->has('done', 0));

    $titles = collect($this->get('/student')->viewData('page')['props']['pending'])->pluck('title');
    expect($titles->sort()->values()->all())->toBe(['Mine', 'Shared']);
});

test('finished exams move to the done list with their score', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    ExamParticipant::forceCreate(['exam_session_id' => $exam->id, 'student_id' => $student->id, 'name' => 'x', 'number' => '10000000001', 'room' => 'A', 'status' => 'finished', 'score' => 7]);

    $this->actingAs($student, 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('pending', 0)
            ->where('done.0.status', 'finished')
            ->where('done.0.score', 7));
});

test('an exam with released results is closed to students who never started', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    $exam->update(['results_released_at' => now()]);

    $this->actingAs($student, 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $page) => $page->where('pending.0.closed', true));

    $this->get("/exams/{$exam->id}/join")->assertRedirect(route('student.dashboard'));
    expect($exam->participants()->count())->toBe(0);
});

// ---------- entering an exam ----------

test('entering an exam creates a participant from the account', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);

    $this->actingAs($student, 'student_account')
        ->get("/exams/{$exam->id}/join")
        ->assertRedirect(route('exams.show', $exam));

    $participant = $exam->participants()->first();

    expect($participant->student_id)->toBe($student->id)
        ->and($participant->name)->toBe('สมชาย ใจดี')
        ->and($participant->number)->toBe('10000000001')
        ->and($participant->room)->toBe('ม.6/1')
        ->and(Auth::guard('student')->id())->toBe($participant->id);
});

test('entering again reuses the same participant', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    $this->actingAs($student, 'student_account');

    $this->get("/exams/{$exam->id}/join");
    $this->get("/exams/{$exam->id}/join");

    expect($exam->participants()->count())->toBe(1);
});

test('a finished student is taken to their result', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    ExamParticipant::forceCreate(['exam_session_id' => $exam->id, 'student_id' => $student->id, 'name' => 'x', 'number' => '10000000001', 'room' => 'A', 'status' => 'finished']);

    $this->actingAs($student, 'student_account')
        ->get("/exams/{$exam->id}/join")
        ->assertRedirect(route('exams.result', $exam));
});

test('a student cannot enter an exam for another class', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classB]);

    $this->actingAs($student, 'student_account')
        ->get("/exams/{$exam->id}/join")
        ->assertRedirect(route('student.dashboard'))
        ->assertSessionHas('error');

    expect($exam->participants()->count())->toBe(0);
});

test('a guest opening a shared exam link logs in first and comes back to it', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);

    $this->get("/exams/{$exam->id}/join")->assertRedirect(route('student.login'));

    $this->post('/student/login', ['student_number' => '10000000001', 'password' => STUDENT_PASSWORD])
        ->assertRedirect("/exams/{$exam->id}/join");
});

test('the exam page sends an unauthenticated student back through the join link', function () {
    $exam = accountExam($this, [$this->classA]);

    $this->get("/exams/{$exam->id}")->assertRedirect(route('exams.join', $exam));
});

test('a participant who joined by link before accounts existed is linked to the account', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    $old = ExamParticipant::create(['exam_session_id' => $exam->id, 'name' => 'Old name', 'number' => '10000000001', 'room' => 'X']);

    $this->actingAs($student, 'student_account')->get("/exams/{$exam->id}/join");

    expect($exam->participants()->count())->toBe(1)
        ->and($old->fresh()->student_id)->toBe($student->id);
});

test('entering from an in-app browser is refused', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);

    $this->actingAs($student, 'student_account')
        ->withHeaders(['User-Agent' => 'Mozilla/5.0 Line/13.0'])
        ->get("/exams/{$exam->id}/join")
        ->assertRedirect(route('student.dashboard'));

    expect($exam->participants()->count())->toBe(0);
});

test('two students with the same name can both sit an exam', function () {
    $exam = accountExam($this, [$this->classA]);

    foreach (['10000000001', '10000000002'] as $number) {
        $this->actingAs(makeStudent($this->classA, $number), 'student_account')->get("/exams/{$exam->id}/join");
    }

    expect($exam->participants()->count())->toBe(2);
});

test('the database allows one participant per student per exam', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);

    foreach (['10000000001', '10000000009'] as $number) {
        ExamParticipant::create(['exam_session_id' => $exam->id, 'student_id' => $student->id, 'name' => 'x', 'number' => $number, 'room' => 'A']);
    }
})->throws(UniqueConstraintViolationException::class);

test('deleting a student keeps their exam results', function () {
    $student = makeStudent($this->classA);
    $exam = accountExam($this, [$this->classA]);
    $this->actingAs($student, 'student_account')->get("/exams/{$exam->id}/join");

    $student->delete();

    expect($exam->participants()->count())->toBe(1)
        ->and($exam->participants()->first()->student_id)->toBeNull();
});

// ---------- teachers ----------

test('a teacher can add a classroom from the form editor', function () {
    $this->actingAs($this->teacher)
        ->postJson('/forms/classrooms', ['name' => '  ม.5/3  '])
        ->assertCreated()
        ->assertJsonPath('name', 'ม.5/3');

    $this->actingAs($this->teacher)->postJson('/forms/classrooms', ['name' => 'ม.5/3'])->assertOk();

    expect(Classroom::where('name', 'ม.5/3')->count())->toBe(1);
});

test('a classroom can have a room, and the same name can have many rooms', function () {
    $this->actingAs($this->teacher)
        ->postJson('/forms/classrooms', ['name' => ' ชอธ. ', 'room' => ' 3/1 '])
        ->assertCreated()
        ->assertJsonPath('name', 'ชอธ.')
        ->assertJsonPath('room', '3/1')
        ->assertJsonPath('label', 'ชอธ. 3/1');

    $this->actingAs($this->teacher)->postJson('/forms/classrooms', ['name' => 'ชอธ.', 'room' => '3/2'])->assertCreated();
    $this->actingAs($this->teacher)->postJson('/forms/classrooms', ['name' => 'ชอธ.', 'room' => '3/1'])->assertOk();
    $this->actingAs($this->teacher)->postJson('/forms/classrooms', ['name' => 'ชอธ.', 'room' => str_repeat('1', 21)])
        ->assertUnprocessable()->assertJsonValidationErrors('room');

    expect(Classroom::where('name', 'ชอธ.')->pluck('room')->sort()->values()->all())->toBe(['3/1', '3/2']);
});

test('classroom lists sort rooms by number', function () {
    foreach (['3/10', '3/2', '3/1'] as $room) {
        Classroom::create(['name' => 'ชอธ.', 'room' => $room]);
    }

    $this->get('/student/register')->assertInertia(fn (AssertableInertia $page) => $page
        ->where('classrooms.0.label', 'ชอธ. 3/1')
        ->where('classrooms.1.label', 'ชอธ. 3/2')
        ->where('classrooms.2.label', 'ชอธ. 3/10'));
});

test('the class and room are copied to the exam result', function () {
    $classroom = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $student = makeStudent($classroom);
    $exam = accountExam($this, [$classroom]);

    $this->actingAs($student, 'student_account')->get("/exams/{$exam->id}/join")->assertRedirect();
    expect($exam->participants()->first()->room)->toBe('ชอธ. 3/1');

    $this->actingAs($student->refresh(), 'student_account')->get('/student')
        ->assertInertia(fn (AssertableInertia $page) => $page->where('student.classroom', 'ชอธ. 3/1'));
});

test('guests and students cannot add classrooms', function () {
    $this->postJson('/forms/classrooms', ['name' => 'x'])->assertUnauthorized();

    $this->actingAs(makeStudent($this->classA), 'student_account')
        ->postJson('/forms/classrooms', ['name' => 'x'])
        ->assertUnauthorized();
});

test('a teacher assigns classrooms when saving a form', function () {
    $form = Form::create(['title' => 'F', 'owner_id' => $this->teacher->id]);
    $payload = ['title' => 'F', 'classroom_ids' => [$this->classA->id, $this->classB->id], 'questions' => [[
        'type' => 'choice', 'question_type' => 'choice', 'text' => 'Q1', 'required' => true, 'point' => 1, 'order' => 1,
        'choices' => [['text' => 'a', 'is_correct' => true], ['text' => 'b', 'is_correct' => false]],
    ]]];

    $this->actingAs($this->teacher)->put(route('forms.update', $form), $payload)->assertSessionHasNoErrors();
    expect($form->classrooms()->pluck('classrooms.id')->sort()->values()->all())->toBe([$this->classA->id, $this->classB->id]);

    $this->actingAs($this->teacher)->put(route('forms.update', $form), [...$payload, 'classroom_ids' => []]);
    expect($form->classrooms()->count())->toBe(0);
});

test('the form editor receives the classrooms', function () {
    $form = Form::create(['title' => 'F', 'owner_id' => $this->teacher->id]);
    $form->classrooms()->sync([$this->classB->id]);

    $this->actingAs($this->teacher)->get("/forms/{$form->id}/edit")->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('classrooms', 2)
            ->where('formData.classrooms.0.name', 'ม.6/2'));
});

test('an admin can reset a student password', function () {
    $student = makeStudent($this->classA);
    $this->actingAs(User::factory()->create(['role' => 'admin']));
    Filament::setCurrentPanel(Filament::getPanel('admin'));

    Livewire::test(ManageStudents::class)
        ->callTableAction('edit', $student, ['password' => 'reset-pass-1'])
        ->assertHasNoTableActionErrors();

    expect(Hash::check('reset-pass-1', $student->fresh()->password))->toBeTrue();
});

test('an admin adds rooms to a classroom and duplicates are refused', function () {
    $this->actingAs(User::factory()->create(['role' => 'admin']));
    Filament::setCurrentPanel(Filament::getPanel('admin'));

    Livewire::test(ManageClassrooms::class)
        ->callAction('create', ['name' => 'ชอธ.', 'room' => '3/1'])
        ->assertHasNoActionErrors()
        ->callAction('create', ['name' => 'ชอธ.', 'room' => '3/2'])
        ->assertHasNoActionErrors()
        ->callAction('create', ['name' => 'ชอธ.', 'room' => ' 3/1 '])
        ->assertHasActionErrors(['name' => 'unique']);

    Livewire::test(ManageClassrooms::class)
        ->callAction('create', ['name' => 'ปวส.1', 'room' => null])
        ->assertHasNoActionErrors();

    expect(Classroom::where('name', 'ชอธ.')->count())->toBe(2)
        ->and(Classroom::where('name', 'ปวส.1')->value('room'))->toBe('');
});

test('teachers cannot open student management', function () {
    $this->actingAs($this->teacher)->get('/admin/students')->assertForbidden();
});

test('a logged-in student opening the home page goes to their dashboard', function () {
    $this->actingAs(makeStudent($this->classA), 'student_account')
        ->get('/')
        ->assertRedirect(route('student.dashboard'));
});
