<?php

use App\Filament\Pages\ImportData;
use App\Models\AcademicTerm;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Services\Import\StudentImport;
use App\Services\Import\SubjectImport;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Spatie\SimpleExcel\SimpleExcelWriter;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->dir = sys_get_temp_dir().'/import-test-'.uniqid();
    mkdir($this->dir);
});

afterEach(function () {
    array_map('unlink', glob($this->dir.'/*'));
    rmdir($this->dir);
});

/**
 * ไฟล์ xlsx ที่มีชื่อรายงาน 2 แถวอยู่เหนือหัวตาราง เหมือนไฟล์จากระบบทะเบียน
 */
function xlsx(string $dir, array $header, array $rows, array $titleRows = []): string
{
    $path = $dir.'/'.uniqid().'.xlsx';
    $writer = SimpleExcelWriter::create($path)->noHeaderRow();
    foreach ([...$titleRows, $header, ...$rows] as $row) {
        $writer->addRow($row);
    }
    $writer->close();

    return $path;
}

test('reads an xlsx with title rows, Thai headers, prefixes, and a combined name column', function () {
    $path = xlsx($this->dir, ['ลำดับ', 'รหัสนักศึกษา', 'ชื่อ - นามสกุล', 'กลุ่มเรียน'], [
        [1, 66209010001, 'นาย สมชาย ใจดี', 'ชอธ.3/1'],
        [2, '66209010002', 'นางสาวสมหญิง  เรียน ดี', 'ชอธ. 3/2'],
        ['', '', '', ''],
    ], [['รายชื่อนักศึกษา ภาคเรียนที่ 2/2569'], ['']]);

    $analysis = StudentImport::analyze(StudentImport::read($path));

    expect($analysis['counts']['create'])->toBe(2)
        ->and($analysis['rows'][0])->toMatchArray(['line' => 4, 'student_number' => '66209010001', 'first_name' => 'สมชาย', 'last_name' => 'ใจดี', 'classroom' => 'ชอธ. 3/1'])
        ->and($analysis['rows'][1])->toMatchArray(['first_name' => 'สมหญิง', 'last_name' => 'เรียน ดี', 'class_name' => 'ชอธ.', 'room' => '3/2'])
        ->and($analysis['new_classrooms'])->toBe(['ชอธ. 3/1', 'ชอธ. 3/2']);
});

test('reads a Thai Windows-874 CSV with semicolons and separate class and room columns', function () {
    $csv = "เลขประจำตัว;คำนำหน้า;ชื่อ;นามสกุล;ชั้น;ห้อง\n66209010001;นาย;สมชาย;ใจดี;ปวส.1;2\n";
    $path = $this->dir.'/students.csv';
    file_put_contents($path, iconv('UTF-8', 'WINDOWS-874', $csv));

    $rows = StudentImport::read($path);

    expect($rows[0]['values'])->toMatchArray(['student_number' => '66209010001', 'prefix' => 'นาย', 'first_name' => 'สมชาย', 'last_name' => 'ใจดี', 'level' => 'ปวส.1', 'room' => '2'])
        ->and(StudentImport::analyze($rows)['rows'][0]['classroom'])->toBe('ปวส.1 2');
});

test('files without the key column, old .xls files, and unknown types are refused clearly', function () {
    $path = xlsx($this->dir, ['ชื่อ', 'นามสกุล'], [['ก', 'ข']]);
    expect(fn () => StudentImport::read($path))->toThrow(RuntimeException::class, 'ไม่พบหัวตาราง');
    expect(fn () => StudentImport::read($this->dir.'/x.xls'))->toThrow(RuntimeException::class, '.xls');
    expect(fn () => StudentImport::read($this->dir.'/x.pdf'))->toThrow(RuntimeException::class, 'รองรับเฉพาะ');
});

test('row validation reports every problem without saving', function () {
    Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $path = xlsx($this->dir, ['เลขประจำตัว', 'ชื่อ', 'นามสกุล', 'ชั้น/ห้อง'], [
        ['123', 'ก', 'ข', 'ชอธ. 3/1'],
        ['66209010001', 'สมชาย', 'ใจดี', 'ชอธ. 3/1'],
        ['66209010001', 'ซ้ำ', 'ซ้ำ', 'ชอธ. 3/1'],
        ['66209010002', 'สม2', 'ใจดี', 'ชอธ. 3/1'],
        ['66209010003', 'มานี', '', 'ชอธ. 3/1'],
        ['66209010004', 'ชูใจ', 'ใจงาม', 'ใหม่ 1/1'],
        ['66209010005', 'ปิติ', 'ยินดี', ''],
    ]);

    $analysis = StudentImport::analyze(StudentImport::read($path), true, false);
    $messages = collect($analysis['rows'])->pluck('messages', 'line')->map(fn ($m) => implode(' ', $m));

    expect($analysis['counts'])->toMatchArray(['create' => 1, 'error' => 6])
        ->and($messages[2])->toContain('11-20 หลัก')
        ->and($messages[4])->toContain('ซ้ำกับแถว 3')
        ->and($messages[5])->toContain('มีตัวเลข')
        ->and($messages[6])->toContain('ไม่มีชื่อหรือนามสกุล')
        ->and($messages[7])->toContain('ยังไม่มีชั้น "ใหม่ 1/1"')
        ->and($messages[8])->toContain('ไม่มีชั้นเรียน')
        ->and(Student::count())->toBe(0);
});

test('applying creates accounts without passwords, updates others, and enrolls movers in their new class\'s courses', function () {
    $old = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $existing = Student::create(['student_number' => '66209010001', 'first_name' => 'เก่า', 'last_name' => 'ชื่อเก่า', 'classroom_id' => $old->id, 'password' => 'student-pass-1']);
    $unchanged = Student::create(['student_number' => '66209010003', 'first_name' => 'คงเดิม', 'last_name' => 'เหมือนเดิม', 'classroom_id' => $old->id, 'password' => 'student-pass-1']);
    $newRoom = Classroom::create(['name' => 'ชอธ.', 'room' => '3/2']);
    $teacher = User::factory()->create();
    $course = Course::create([
        'subject_id' => Subject::create(['code' => 'S-1', 'name' => 'วิชา'])->id,
        'academic_term_id' => AcademicTerm::create(['year' => 2569, 'semester' => 2])->id,
        'owner_id' => $teacher->id, 'title' => 'วิชา', 'status' => 'published',
    ]);
    $course->classrooms()->sync([$newRoom->id]);

    $path = xlsx($this->dir, ['เลขประจำตัว', 'ชื่อ', 'นามสกุล', 'ชั้น/ห้อง'], [
        ['66209010001', 'ใหม่', 'ชื่อใหม่', 'ชอธ. 3/2'],
        ['66209010002', 'สมหญิง', 'เรียนดี', 'ชอธ. 3/3'],
        ['66209010003', 'คงเดิม', 'เหมือนเดิม', 'ชอธ. 3/1'],
    ]);
    $analysis = StudentImport::analyze(StudentImport::read($path));
    expect($analysis['counts'])->toMatchArray(['update' => 1, 'create' => 1, 'same' => 1]);

    expect(StudentImport::apply($analysis))->toBe(['created' => 1, 'updated' => 1, 'classrooms' => 1]);

    $existing->refresh();
    expect($existing->full_name)->toBe('ใหม่ ชื่อใหม่')
        ->and($existing->classroom_id)->toBe($newRoom->id)
        ->and(Hash::check('student-pass-1', $existing->password))->toBeTrue()
        ->and($course->hasActiveStudent($existing))->toBeTrue()
        ->and(Student::where('student_number', '66209010002')->first()->password)->toBeNull()
        ->and($unchanged->fresh()->updated_at->equalTo($unchanged->updated_at))->toBeTrue();

    // นำเข้าไฟล์เดิมซ้ำ: ไม่มีอะไรเปลี่ยน
    expect(StudentImport::analyze(StudentImport::read($path))['counts'])->toMatchArray(['create' => 0, 'update' => 0, 'same' => 3]);
});

test('turning off updates leaves existing students alone', function () {
    $room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    Student::create(['student_number' => '66209010001', 'first_name' => 'เดิม', 'last_name' => 'เดิม', 'classroom_id' => $room->id, 'password' => 'x-password']);
    $path = xlsx($this->dir, ['เลขประจำตัว', 'ชื่อ', 'นามสกุล', 'ชั้น/ห้อง'], [['66209010001', 'ใหม่', 'ใหม่', 'ชอธ. 3/1']]);

    $analysis = StudentImport::analyze(StudentImport::read($path), false);
    StudentImport::apply($analysis);

    expect($analysis['counts']['skip'])->toBe(1)->and(Student::first()->first_name)->toBe('เดิม');
});

// ---------- claiming imported accounts ----------

function importedStudent(): Student
{
    $room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);

    return Student::create(['student_number' => '66209010001', 'first_name' => 'สมชาย', 'last_name' => 'ใจ ดี', 'classroom_id' => $room->id, 'password' => null]);
}

test('an imported student sets a password by entering a matching name, ignoring prefix and spaces', function () {
    $student = importedStudent();
    $other = Classroom::create(['name' => 'อื่น']);

    $this->post('/student/register', [
        'student_number' => '66209010001', 'first_name' => 'นาย สมชาย', 'last_name' => 'ใจดี', 'classroom_id' => $other->id,
        'password' => 'my-new-pass', 'password_confirmation' => 'my-new-pass',
    ])->assertRedirect('/student');

    $student->refresh();
    expect(Hash::check('my-new-pass', $student->password))->toBeTrue()
        ->and($student->classroom->label)->toBe('ชอธ. 3/1')
        ->and(auth('student_account')->id())->toBe($student->id)
        ->and(Student::count())->toBe(1);
});

test('a wrong name cannot claim an imported account, and a claimed account cannot be claimed again', function () {
    $student = importedStudent();
    $data = ['student_number' => '66209010001', 'first_name' => 'สมศักดิ์', 'last_name' => 'ใจดี', 'password' => 'my-new-pass', 'password_confirmation' => 'my-new-pass'];

    $this->post('/student/register', $data)->assertSessionHasErrors('first_name');
    expect($student->fresh()->password)->toBeNull();

    $this->post('/student/register', [...$data, 'first_name' => 'สมชาย'])->assertRedirect('/student');
    auth('student_account')->logout();

    $this->post('/student/register', [...$data, 'first_name' => 'สมชาย', 'password' => 'hijack-pass', 'password_confirmation' => 'hijack-pass'])
        ->assertSessionHasErrors('student_number');
    expect(Hash::check('my-new-pass', $student->fresh()->password))->toBeTrue();
});

test('logging in to an imported account without a password explains how to set one', function () {
    importedStudent();

    $this->post('/student/login', ['student_number' => '66209010001', 'password' => 'anything1'])
        ->assertSessionHasErrors(['password' => 'เลขประจำตัวนี้ยังไม่ได้ตั้งรหัสผ่าน ให้กด "สมัครสมาชิก" แล้วกรอกชื่อ-นามสกุลเพื่อตั้งรหัสผ่านครั้งแรก']);
});

// ---------- subjects ----------

test('subjects import with ท-ป-น, update by code, and keep values left blank', function () {
    Subject::create(['code' => '20204-2001', 'name' => 'ชื่อเก่า', 'credits' => 2]);
    $path = xlsx($this->dir, ['รหัสวิชา', 'ชื่อวิชา', 'ท-ป-น'], [
        ['20204-2001', 'คอมพิวเตอร์และสารสนเทศเพื่องานอาชีพ', '1-2-2'],
        ['20204 2002', 'การเขียนโปรแกรม', '2-2-3'],
        ['20204-2003', 'ไม่มีหน่วยกิต', ''],
        ['วิชา', 'รหัสผิด', '1-1-1'],
        ['20204-2005', 'ท-ป-น ผิด', 'สาม'],
    ]);

    $analysis = SubjectImport::analyze(SubjectImport::read($path));
    expect($analysis['counts'])->toMatchArray(['update' => 1, 'create' => 2, 'error' => 2]);
    SubjectImport::apply($analysis);

    expect(Subject::where('code', '20204-2001')->first()->only('name', 'theory_hours', 'practice_hours', 'credits'))
        ->toBe(['name' => 'คอมพิวเตอร์และสารสนเทศเพื่องานอาชีพ', 'theory_hours' => 1, 'practice_hours' => 2, 'credits' => 2.0])
        ->and(Subject::where('code', '202042002')->first()->credits)->toBe(3.0)
        ->and(Subject::where('code', '20204-2003')->first()->credits)->toBeNull()
        ->and(Subject::count())->toBe(3);
});

// ---------- admin page & command ----------

test('admins check and then import a file on the admin page', function () {
    Storage::fake('local');
    $this->actingAs(User::factory()->create(['role' => 'admin']));
    Filament::setCurrentPanel(Filament::getPanel('admin'));
    $source = xlsx($this->dir, ['เลขประจำตัว', 'ชื่อ', 'นามสกุล', 'ชั้น/ห้อง'], [
        ['66209010001', 'สมชาย', 'ใจดี', 'ชอธ. 3/1'],
        ['1', 'ผิด', 'ผิด', 'ชอธ. 3/1'],
    ]);
    $upload = UploadedFile::fake()->createWithContent('รายชื่อ.xlsx', file_get_contents($source));

    $page = Livewire::test(ImportData::class)
        ->fillForm(['type' => 'students', 'file' => $upload])
        ->call('check')
        ->assertHasNoFormErrors()
        ->assertSet('preview.counts.create', 1)
        ->assertSet('preview.counts.error', 1)
        ->assertSee('ชอธ. 3/1');
    expect(Student::count())->toBe(0);

    // แก้ path ฝั่ง client ให้ชี้ไฟล์อื่นไม่ได้
    $stored = $page->get('storedPath');
    $page->set('storedPath', '../.env')->call('import')->assertNotified('อ่านไฟล์ไม่ได้');
    expect(Student::count())->toBe(0);

    $page->set('storedPath', $stored)->call('import')->assertNotified('นำเข้าเรียบร้อย');
    expect(Student::count())->toBe(1)->and(Classroom::count())->toBe(1);
    Storage::disk('local')->assertMissing($stored);
});

test('teachers cannot open the import page', function () {
    $this->actingAs(User::factory()->create(['role' => 'teacher']))->get('/admin/import-data')->assertForbidden();
});

test('the command can dry-run and then import', function () {
    $path = xlsx($this->dir, ['รหัสวิชา', 'ชื่อวิชา'], [['30204-1001', 'วิชาทดสอบ']]);

    $this->artisan('import:data', ['type' => 'subjects', 'file' => $path, '--dry-run' => true])
        ->expectsOutputToContain('เพิ่มใหม่ 1')
        ->assertSuccessful();
    expect(Subject::count())->toBe(0);

    $this->artisan('import:data', ['type' => 'subjects', 'file' => $path])->assertSuccessful();
    expect(Subject::first()->name)->toBe('วิชาทดสอบ');

    $this->artisan('import:data', ['type' => 'teachers', 'file' => $path])->assertExitCode(2);
});
