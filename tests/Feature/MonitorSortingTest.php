<?php

use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\User;
use App\Services\ParticipantSorter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $form = Form::create(['title' => 'Exam', 'owner_id' => $this->teacher->id]);
    $this->exam = ExamSession::create([
        'title' => 'Exam',
        'form_id' => $form->id,
        'teacher_id' => $this->teacher->id,
        'start_date' => now(),
        'end_date' => now()->addYear(),
    ]);
});

function sortingStudent(ExamSession $exam, string $number, string $name, string $room = 'A', ?float $score = null): ExamParticipant
{
    $participant = new ExamParticipant([
        'exam_session_id' => $exam->id,
        'name' => $name,
        'number' => $number,
        'room' => $room,
    ]);
    $participant->status = 'finished';
    $participant->score = $score;
    $participant->save();

    return $participant;
}

function monitorColumn($test, string $column, array $query = []): array
{
    $result = null;
    $test->actingAs($test->teacher)
        ->get('/exams/'.$test->exam->id.'/monitor?'.http_build_query($query))
        ->assertOk()
        ->assertInertia(function (AssertableInertia $page) use (&$result, $column) {
            $result = array_column($page->toArray()['props']['participants']['data'], $column);
        });

    return $result;
}

test('students are listed by number ascending by default', function () {
    sortingStudent($this->exam, '30000000000', 'ก');
    sortingStudent($this->exam, '10000000000', 'ข');
    sortingStudent($this->exam, '20000000000', 'ค');

    expect(monitorColumn($this, 'number'))->toBe(['10000000000', '20000000000', '30000000000']);
});

test('numbers compare by value, not as text', function () {
    sortingStudent($this->exam, '100000000000', 'ก');
    sortingStudent($this->exam, '20000000000', 'ข');

    expect(monitorColumn($this, 'number'))->toBe(['20000000000', '100000000000']);
});

test('numbers can be sorted descending', function () {
    sortingStudent($this->exam, '10000000000', 'ก');
    sortingStudent($this->exam, '20000000000', 'ข');

    expect(monitorColumn($this, 'number', ['sort' => 'number', 'direction' => 'desc']))
        ->toBe(['20000000000', '10000000000']);
});

test('names sort ก to ฮ ignoring title prefixes and counting leading vowels by consonant', function () {
    sortingStudent($this->exam, '10000000001', 'นายสมชาย ใจดี');
    sortingStudent($this->exam, '10000000002', 'นางสาวกมล ดีงาม');
    sortingStudent($this->exam, '10000000003', 'เอก มั่นคง');
    sortingStudent($this->exam, '10000000004', 'เด็กหญิงขวัญ ใจงาม');
    sortingStudent($this->exam, '10000000005', 'ไพศาล รักดี');

    expect(monitorColumn($this, 'name', ['sort' => 'name']))->toBe([
        'นางสาวกมล ดีงาม',
        'เด็กหญิงขวัญ ใจงาม',
        'ไพศาล รักดี',
        'นายสมชาย ใจดี',
        'เอก มั่นคง',
    ]);
});

test('names can be sorted ฮ to ก', function () {
    sortingStudent($this->exam, '10000000001', 'กมล');
    sortingStudent($this->exam, '10000000002', 'สมชาย');

    expect(monitorColumn($this, 'name', ['sort' => 'name', 'direction' => 'desc']))->toBe(['สมชาย', 'กมล']);
});

test('sorting covers the whole room, not only the current page', function () {
    foreach (['ง', 'ค', 'ข', 'ก'] as $i => $name) {
        sortingStudent($this->exam, '1000000000'.$i, $name);
    }

    expect(monitorColumn($this, 'name', ['sort' => 'name', 'perPage' => 2, 'page' => 1]))->toBe(['ก', 'ข'])
        ->and(monitorColumn($this, 'name', ['sort' => 'name', 'perPage' => 2, 'page' => 2]))->toBe(['ค', 'ง']);
});

test('pagination totals stay correct when sorting', function () {
    foreach (['ง', 'ค', 'ข'] as $i => $name) {
        sortingStudent($this->exam, '1000000000'.$i, $name);
    }

    $this->actingAs($this->teacher)
        ->get('/exams/'.$this->exam->id.'/monitor?sort=name&perPage=2')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('participants.total', 3)
            ->where('participants.last_page', 2)
            ->where('participants.current_page', 1)
            ->where('participants.per_page', 2)
            ->where('filters.sort', 'name')
            ->where('filters.direction', 'asc'));
});

test('sorting applies to search results', function () {
    sortingStudent($this->exam, '10000000001', 'สมชาย', 'B');
    sortingStudent($this->exam, '10000000002', 'กมล', 'B');
    sortingStudent($this->exam, '10000000003', 'ขวัญ', 'C');

    expect(monitorColumn($this, 'name', ['sort' => 'name', 'search' => 'B']))->toBe(['กมล', 'สมชาย']);
});

test('students without a score stay last in both directions', function () {
    sortingStudent($this->exam, '10000000001', 'ก', 'A', null);
    sortingStudent($this->exam, '10000000002', 'ข', 'A', 5);
    sortingStudent($this->exam, '10000000003', 'ค', 'A', 9);

    expect(monitorColumn($this, 'name', ['sort' => 'score', 'direction' => 'asc']))->toBe(['ข', 'ค', 'ก'])
        ->and(monitorColumn($this, 'name', ['sort' => 'score', 'direction' => 'desc']))->toBe(['ค', 'ข', 'ก']);
});

test('rooms sort naturally', function () {
    sortingStudent($this->exam, '10000000001', 'ก', 'ม.6/10');
    sortingStudent($this->exam, '10000000002', 'ข', 'ม.6/2');

    expect(monitorColumn($this, 'room', ['sort' => 'room']))->toBe(['ม.6/2', 'ม.6/10']);
});

test('an unknown sort field falls back to the default', function () {
    sortingStudent($this->exam, '20000000000', 'ก');
    sortingStudent($this->exam, '10000000000', 'ข');

    expect(monitorColumn($this, 'number', ['sort' => 'password; drop table users', 'direction' => 'sideways']))
        ->toBe(['10000000000', '20000000000']);
});

test('row counts are still sent with each row', function () {
    $student = sortingStudent($this->exam, '10000000001', 'ก');
    $student->cheats()->create(['type' => 'tab_switch']);

    expect(monitorColumn($this, 'cheat_count'))->toBe([1])
        ->and(monitorColumn($this, 'answered_count'))->toBe([0]);
});

test('name keys ignore prefixes and tone marks', function (string $name, string $key) {
    expect(ParticipantSorter::nameKey($name))->toBe($key);
})->with([
    ['นายกมล', 'กมล'],
    ['นางสาว กมล', 'กมล'],
    ['น.ส.กมล', 'กมล'],
    ['ด.ช. กมล', 'กมล'],
    ['เอก', 'อเก'],
    ['ไก่', 'กไ'],
    ['Mr. John', 'john'],
    ['Mrs Ann', 'ann'],
    ['Miriam', 'miriam'],
    ['นาย', 'นาย'],
]);
