<?php

use App\Filament\Resources\Users\Pages\CreateUser;
use App\Filament\Resources\Users\Pages\EditUser;
use App\Models\ExamParticipant;
use App\Models\ExamParticipantQuestion;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\User;
use App\Providers\AppServiceProvider;
use Filament\Facades\Filament;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Livewire\Livewire;

uses(RefreshDatabase::class);

function readyExam(?User $teacher = null): ExamSession
{
    $teacher ??= User::factory()->create();
    $form = Form::create(['title' => 'Exam', 'owner_id' => $teacher->id, 'shuffle_questions' => false]);

    return ExamSession::create([
        'title' => 'Exam',
        'form_id' => $form->id,
        'teacher_id' => $teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
}

function readyStudent(ExamSession $exam, string $number = '10000000001', string $name = 'Student'): ExamParticipant
{
    return ExamParticipant::create(['exam_session_id' => $exam->id, 'name' => $name, 'number' => $number, 'room' => 'A']);
}

// ---------- HTTP and HTTPS ----------

test('a plain http address keeps http links, so the site works without a certificate', function () {
    config(['app.url' => 'http://exam.college.test']);
    (new AppServiceProvider(app()))->boot();

    $this->get('http://exam.college.test/auth/login');

    expect(url('/x'))->toBe('http://exam.college.test/x');
});

test('an https APP_URL forces https links', function () {
    config(['app.url' => 'https://exam.college.test']);
    (new AppServiceProvider(app()))->boot();

    expect(url('/x'))->toStartWith('https://');

    URL::forceScheme(null);
});

test('session cookies follow the scheme of APP_URL', function (string $url, bool $secure) {
    $previous = $_ENV['APP_URL'] ?? null;
    $_ENV['APP_URL'] = $url;
    $_SERVER['APP_URL'] = $url;
    $config = require base_path('config/session.php');
    $_ENV['APP_URL'] = $previous;
    $_SERVER['APP_URL'] = $previous;

    expect($config['secure'])->toBe($secure);
})->with([
    ['https://exam.college.test', true],
    ['http://exam.college.test', false],
]);

// ---------- proxies ----------

test('a proxy on this machine can report https', function () {
    $this->withHeaders(['X-Forwarded-Proto' => 'https'])
        ->get('http://exam.college.test/privacy-policy')
        ->assertHeader('Strict-Transport-Security');
});

test('an outside client cannot pretend to be behind https', function () {
    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])
        ->withHeaders(['X-Forwarded-Proto' => 'https'])
        ->get('http://exam.college.test/privacy-policy')
        ->assertHeaderMissing('Strict-Transport-Security');
});

test('security headers are sent', function () {
    $this->get('/privacy-policy')
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// ---------- login ----------

test('login gives the same error for unknown email and wrong password', function () {
    $user = User::factory()->create(['password' => 'correct-password']);

    $unknown = $this->from('/auth/login')->post('/auth/login', ['email' => 'nobody@example.test', 'password' => 'x']);
    $wrong = $this->from('/auth/login')->post('/auth/login', ['email' => $user->email, 'password' => 'x']);

    expect($unknown->getSession()->get('errors')->first('password'))
        ->toBe($wrong->getSession()->get('errors')->first('password'))
        ->and($unknown->getSession()->get('errors')->has('email'))->toBeFalse();
});

test('rotating forged IP headers does not bypass the login limit', function (string $header) {
    $user = User::factory()->create(['password' => 'correct-password']);
    $client = ['REMOTE_ADDR' => '203.0.113.9'];

    foreach (range(1, 3) as $i) {
        $this->withServerVariables($client)->withHeaders([$header => "198.51.100.$i"])
            ->from('/auth/login')->post('/auth/login', ['email' => $user->email, 'password' => 'wrong']);
    }

    $this->withServerVariables($client)->withHeaders([$header => '198.51.100.99'])
        ->from('/auth/login')->post('/auth/login', ['email' => $user->email, 'password' => 'correct-password'])
        ->assertSessionHasErrors('password');

    $this->assertGuest();
})->with(['CF-Connecting-IP', 'X-Forwarded-For']);

test('logging in issues a new session id', function () {
    $user = User::factory()->create(['password' => 'correct-password']);
    $this->startSession();
    $before = session()->getId();

    $this->post('/auth/login', ['email' => $user->email, 'password' => 'correct-password'])
        ->assertRedirect(route('forms.index'));

    expect(session()->getId())->not->toBe($before);
});

test('logging out destroys the session', function () {
    $this->actingAs(User::factory()->create())
        ->withSession(['marker' => 'secret']);

    $this->post('/auth/logout')->assertRedirect(route('login'));

    expect(session('marker'))->toBeNull();
    $this->assertGuest();
});

// ---------- rate limit ----------

test('students on one IP get separate rate limits', function () {
    $exam = readyExam();
    $limiter = RateLimiter::limiter('exam');

    Auth::guard('student')->login(readyStudent($exam, '10000000001'));
    $first = $limiter(Request::create('/x'))->key;
    Auth::guard('student')->logout();

    Auth::guard('student')->login(readyStudent($exam, '10000000002'));
    $second = $limiter(Request::create('/x'))->key;
    Auth::guard('student')->logout();

    expect($first)->not->toBe($second);
});

test('a whole class can open the join page from one IP', function () {
    $exam = readyExam();
    $limit = RateLimiter::limiter('exam')(Request::create('/x'));

    expect($limit->maxAttempts)->toBeGreaterThanOrEqual(1000);
    $this->get("/exams/{$exam->id}/join")->assertOk();
});

// ---------- uploads ----------

test('uploaded images take their extension from the content, not the file name', function (string $name) {
    $public = sys_get_temp_dir().'/upload-test-'.uniqid();
    mkdir($public);
    app()->usePublicPath($public);

    $tmp = tempnam(sys_get_temp_dir(), 'img');
    file_put_contents($tmp, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='));

    $url = $this->actingAs(User::factory()->create())
        ->post('/forms/upload-image', ['image' => new UploadedFile($tmp, $name, 'image/png', null, true)], ['Accept' => 'application/json'])
        ->assertOk()
        ->json('url');

    expect(pathinfo($url, PATHINFO_EXTENSION))->toBe('png')
        ->and(glob("$public/uploads/questions/*"))->toHaveCount(1);

    exec('rm -rf '.escapeshellarg($public));
})->with(['photo.png', 'page.html', 'page.svg', 'shell.pht', 'x.htaccess']);

// ---------- real-time channel ----------

test('only the owner may listen to an exam', function () {
    $owner = User::factory()->create();
    $exam = readyExam($owner);

    expect($exam->isOwnedBy($owner))->toBeTrue()
        ->and($exam->isOwnedBy(User::factory()->create()))->toBeFalse()
        ->and($exam->isOwnedBy(null))->toBeFalse();
});

// ---------- joining and starting ----------

test('two students with the same name can both join', function () {
    $exam = readyExam();

    foreach (['10000000001', '10000000002'] as $number) {
        Auth::guard('student')->logout();
        $this->post("/exams/{$exam->id}/join", ['name' => 'สมชาย ใจดี', 'number' => $number, 'room' => 'A'])
            ->assertSessionHasNoErrors();
    }

    expect($exam->participants()->count())->toBe(2);
});

test('a student number cannot be used twice in an exam', function () {
    $exam = readyExam();
    readyStudent($exam, '10000000001');

    $this->post("/exams/{$exam->id}/join", ['name' => 'Other', 'number' => '10000000001', 'room' => 'A'])
        ->assertSessionHasErrors('number');

    readyStudent($exam, '10000000001');
})->throws(UniqueConstraintViolationException::class);

test('the same student number may join a different exam', function () {
    readyStudent(readyExam(), '10000000001');

    expect(readyStudent(readyExam(), '10000000001')->exists)->toBeTrue();
});

test('pressing start twice does not create a second set of questions', function () {
    $exam = readyExam();
    foreach ([1, 2, 3] as $order) {
        $exam->form->questions()->create(['question_type' => 'answer', 'question_text' => "Q$order", 'is_required' => true, 'point' => 1, 'order' => $order]);
    }
    $student = readyStudent($exam);
    $this->actingAs($student, 'student');

    $this->post("/exams/{$exam->id}/start")->assertRedirect();
    $this->post("/exams/{$exam->id}/start")->assertRedirect();

    expect($student->questions()->count())->toBe(3);
});

test('the database rejects a duplicated question row', function () {
    $exam = readyExam();
    $question = $exam->form->questions()->create(['question_type' => 'answer', 'question_text' => 'Q', 'is_required' => true, 'point' => 1, 'order' => 1]);
    $student = readyStudent($exam);

    foreach ([1, 2] as $order) {
        ExamParticipantQuestion::forceCreate(['participant_id' => $student->id, 'question_id' => $question->id, 'order' => $order]);
    }
})->throws(UniqueConstraintViolationException::class);

test('allowing a student to continue with reset answers rebuilds one set', function () {
    $teacher = User::factory()->create();
    $exam = readyExam($teacher);
    $exam->form->questions()->create(['question_type' => 'answer', 'question_text' => 'Q', 'is_required' => true, 'point' => 1, 'order' => 1]);
    $student = readyStudent($exam);
    $this->actingAs($student, 'student')->post("/exams/{$exam->id}/start");

    $this->actingAs($teacher)->post("/exams/{$exam->id}/cheat/allow/{$student->id}", ['reset_answers' => true]);

    expect($student->questions()->count())->toBe(1);
});

// ---------- accounts ----------

test('the seeder creates no accounts', function () {
    $this->seed();

    expect(User::count())->toBe(0);
});

test('user:save creates an admin who can open the admin panel', function () {
    $this->artisan('user:save', ['email' => 'Admin@Example.test', '--name' => 'Admin', '--role' => 'admin'])
        ->expectsQuestion('รหัสผ่าน (ปล่อยว่างเพื่อสุ่มให้)', 'a-long-password')
        ->assertSuccessful();

    $user = User::where('email', 'admin@example.test')->first();

    expect($user->role)->toBe('admin')
        ->and(Hash::check('a-long-password', $user->password))->toBeTrue();

    $this->actingAs($user)->get('/admin/users')->assertOk();
});

test('user:save resets the password and keeps the role of an existing account', function () {
    $user = User::factory()->create(['role' => 'admin', 'password' => 'old-password-1']);

    $this->artisan('user:save', ['email' => $user->email])
        ->expectsQuestion('รหัสผ่าน (ปล่อยว่างเพื่อสุ่มให้)', 'new-password-1')
        ->assertSuccessful();

    expect(Hash::check('new-password-1', $user->fresh()->password))->toBeTrue()
        ->and($user->fresh()->role)->toBe('admin');
});

test('user:save refuses bad input', function (array $args, string $password) {
    $command = $this->artisan('user:save', $args);
    if ($password !== '') {
        $command->expectsQuestion('รหัสผ่าน (ปล่อยว่างเพื่อสุ่มให้)', $password);
    }
    $command->assertFailed();

    expect(User::count())->toBe(0);
})->with([
    'bad email' => [['email' => 'nope', '--name' => 'A'], ''],
    'bad role' => [['email' => 'a@example.test', '--name' => 'A', '--role' => 'root'], ''],
    'no name' => [['email' => 'a@example.test'], ''],
    'short password' => [['email' => 'a@example.test', '--name' => 'A'], 'short'],
]);

test('teachers and guests cannot open user management', function () {
    $this->get('/admin/users')->assertRedirect();

    $this->actingAs(User::factory()->create(['role' => 'teacher']))->get('/admin/users')->assertForbidden();
});

test('an admin can create a teacher and the password is hashed', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $this->actingAs($admin);
    Filament::setCurrentPanel(Filament::getPanel('admin'));

    Livewire::test(CreateUser::class)
        ->fillForm(['name' => 'New Teacher', 'email' => 'new@example.test', 'role' => 'teacher', 'password' => 'a-long-password'])
        ->call('create')
        ->assertHasNoFormErrors();

    $user = User::where('email', 'new@example.test')->first();

    expect($user->role)->toBe('teacher')
        ->and(Hash::check('a-long-password', $user->password))->toBeTrue();
});

test('editing without a new password keeps the old one', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $teacher = User::factory()->create(['role' => 'teacher', 'password' => 'keep-this-password']);
    $this->actingAs($admin);
    Filament::setCurrentPanel(Filament::getPanel('admin'));

    Livewire::test(EditUser::class, ['record' => $teacher->getRouteKey()])
        ->fillForm(['name' => 'Renamed', 'password' => ''])
        ->call('save')
        ->assertHasNoFormErrors();

    expect($teacher->fresh()->name)->toBe('Renamed')
        ->and(Hash::check('keep-this-password', $teacher->fresh()->password))->toBeTrue();
});

test('an admin cannot demote themselves', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $this->actingAs($admin);
    Filament::setCurrentPanel(Filament::getPanel('admin'));

    Livewire::test(EditUser::class, ['record' => $admin->getRouteKey()])
        ->fillForm(['role' => 'teacher'])
        ->call('save');

    expect($admin->fresh()->role)->toBe('admin');
});
