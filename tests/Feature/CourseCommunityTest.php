<?php

use App\Models\AcademicTerm;
use App\Models\Announcement;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\DiscussionThread;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create(['name' => 'ครูสมศรี']);
    $this->term = AcademicTerm::create(['year' => 2569, 'semester' => 2, 'is_current' => true]);
    $this->room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $this->alice = ccStudent($this->room, '40000000001', 'อลิส');
    $this->bob = ccStudent($this->room, '40000000002', 'บ็อบ');
    $this->actingAs($this->teacher, 'web')->post('/courses', [
        'academic_term_id' => $this->term->id, 'subject_code' => 'C-1', 'subject_name' => 'วิชาทดสอบ',
        'status' => 'published', 'classroom_ids' => [$this->room->id],
    ])->assertSessionHasNoErrors();
    $this->course = Course::first();
    auth('web')->logout();
});

function ccStudent(Classroom $room, string $number, string $first): Student
{
    return Student::create([
        'student_number' => $number, 'first_name' => $first, 'last_name' => 'ทดสอบ',
        'classroom_id' => $room->id, 'password' => 'student-pass-1',
    ]);
}

// ---------- attendance ----------

test('a new class session marks everyone present, and the teacher changes individuals or the whole room', function () {
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/attendance", ['date' => '2026-11-12', 'period' => 'คาบ 1-2'])
        ->assertSessionHasNoErrors();
    $session = AttendanceSession::first();
    expect(AttendanceRecord::where('status', 'present')->count())->toBe(2);

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/attendance/{$session->id}/mark", ['student_id' => $this->bob->id, 'status' => 'absent']);
    expect(AttendanceRecord::where('student_id', $this->bob->id)->value('status'))->toBe('absent');

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/attendance/{$session->id}/mark", ['status' => 'leave']);
    expect(AttendanceRecord::where('status', 'leave')->count())->toBe(2);

    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/attendance/{$session->id}/mark", ['student_id' => $this->bob->id, 'status' => 'sleeping'])
        ->assertSessionHasErrors('status');
});

test('attendance below 80 percent is flagged as at risk of มส.', function () {
    // 10 คาบ: อลิสขาด 2 (80% ไม่เสี่ยง), บ็อบขาด 2 ลา 1 (70% เสี่ยง)
    foreach (range(1, 10) as $i) {
        $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/attendance", ['date' => "2026-11-".str_pad((string) $i, 2, '0', STR_PAD_LEFT)]);
    }
    $sessions = AttendanceSession::orderBy('id')->get();
    $mark = fn ($student, $i, $status) => $this->actingAs($this->teacher, 'web')
        ->post("/courses/{$this->course->id}/attendance/{$sessions[$i]->id}/mark", ['student_id' => $student->id, 'status' => $status]);
    $mark($this->alice, 0, 'absent'); $mark($this->alice, 1, 'absent'); $mark($this->alice, 2, 'late');
    $mark($this->bob, 0, 'absent'); $mark($this->bob, 1, 'absent'); $mark($this->bob, 2, 'leave');

    $this->actingAs($this->teacher, 'web')->get("/courses/{$this->course->id}/attendance")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('courses/attendance')
            ->has('sessions', 10)
            ->where('students.0.summary.percent', 80)
            ->where('students.0.summary.late', 1)
            ->where('students.0.summary.at_risk', false)
            ->where('students.1.summary.percent', 70)
            ->where('students.1.summary.at_risk', true));

    $this->actingAs($this->teacher, 'web')->get("/courses/{$this->course->id}/grades")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('students.1.attendance.at_risk', true));

    auth('web')->logout();
    $this->actingAs($this->bob, 'student_account')->get("/student/courses/{$this->course->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->where('attendance.percent', 70)->where('attendance.at_risk', true));
});

test('attendance is the teacher\'s alone, and sessions belong to their course', function () {
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/attendance", ['date' => '2026-11-12']);
    $session = AttendanceSession::first();

    $this->actingAs(User::factory()->create(), 'web')->get("/courses/{$this->course->id}/attendance")->assertForbidden();
    auth('web')->logout();
    $this->actingAs($this->alice, 'student_account')->post("/courses/{$this->course->id}/attendance/{$session->id}/mark", ['status' => 'present'])
        ->assertRedirect();
    expect(AttendanceRecord::where('student_id', $this->alice->id)->value('status'))->toBe('present');

    $other = Course::create(['subject_id' => $this->course->subject_id, 'academic_term_id' => $this->term->id, 'owner_id' => $this->teacher->id, 'title' => 'อื่น']);
    $this->actingAs($this->teacher, 'web')->delete("/courses/{$other->id}/attendance/{$session->id}")->assertNotFound();
});

// ---------- announcements & notifications ----------

test('an announcement notifies enrolled students, who see it on the course page', function () {
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/announcements", ['title' => 'งดเรียนวันศุกร์', 'body' => 'ไปทัศนศึกษา', 'pinned' => true])
        ->assertSessionHasNoErrors();
    auth('web')->logout();

    expect($this->alice->notifications()->count())->toBe(1)
        ->and($this->alice->notifications()->first()->data['title'])->toBe('ประกาศ: งดเรียนวันศุกร์')
        ->and($this->teacher->notifications()->count())->toBe(0);

    $this->actingAs($this->alice, 'student_account')->get("/student/courses/{$this->course->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p
            ->where('announcements.0.title', 'งดเรียนวันศุกร์')
            ->where('announcements.0.pinned', true)
            ->where('notifications.unread', 1));
});

test('draft courses do not notify students', function () {
    $this->course->update(['status' => 'draft']);
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/announcements", ['title' => 'x']);

    expect(\Illuminate\Notifications\DatabaseNotification::count())->toBe(0);
});

test('publishing course items notifies students once', function () {
    $section = $this->course->sections()->first();
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/lessons", ['section_id' => $section->id, 'title' => 'บทที่ 1', 'is_published' => false]);
    expect($this->alice->notifications()->count())->toBe(0);

    $item = $this->course->items()->first();
    $this->actingAs($this->teacher, 'web')->patch("/courses/{$this->course->id}/items/{$item->id}", ['is_published' => true]);
    $this->actingAs($this->teacher, 'web')->patch("/courses/{$this->course->id}/items/{$item->id}", ['direction' => 'down']);

    expect($this->alice->notifications()->count())->toBe(1)
        ->and($this->alice->notifications()->first()->data['url'])->toBe("/student/courses/{$this->course->id}/lessons/{$item->itemable_id}");
});

test('opening a notification marks it read and only follows internal links', function () {
    $this->alice->notify(new \App\Notifications\CourseActivity('x', 'ทดสอบ', '', '/student'));
    $this->alice->notify(new \App\Notifications\CourseActivity('x', 'อันตราย', '', '//evil.example'));
    [$safe, $evil] = [$this->alice->notifications()->where('data->title', 'ทดสอบ')->first(), $this->alice->notifications()->where('data->title', 'อันตราย')->first()];

    $this->actingAs($this->alice, 'student_account')->post("/notifications/{$safe->id}/open")->assertRedirect('/student');
    $this->actingAs($this->alice, 'student_account')->post("/notifications/{$evil->id}/open")->assertRedirect('/');
    expect($safe->fresh()->read_at)->not->toBeNull();

    // ของคนอื่นเปิดไม่ได้
    $this->actingAs($this->bob, 'student_account')->post("/notifications/{$safe->id}/open")->assertNotFound();

    $this->actingAs($this->alice, 'student_account')->post('/notifications/read-all');
    expect($this->alice->unreadNotifications()->count())->toBe(0);
});

test('grading and releasing grades notify students', function () {
    $section = $this->course->sections()->first();
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/assignments", ['section_id' => $section->id, 'title' => 'ใบงาน', 'max_score' => 10]);
    $assignment = \App\Models\Assignment::first();
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/assignments/{$assignment->id}/grade", ['student_id' => $this->alice->id, 'score' => 7]);
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/release", ['released' => true]);
    $this->actingAs($this->teacher, 'web')->post("/courses/{$this->course->id}/grades/release", ['released' => true]);

    $titles = $this->alice->notifications()->get()->pluck('data.title')->all();
    expect($titles)->toContain('ตรวจงานแล้ว: ใบงาน')
        ->and(collect($titles)->filter(fn ($t) => str_starts_with($t, 'ประกาศเกรด'))->count())->toBe(1)
        ->and($this->bob->notifications()->get()->pluck('data.title')->all())->not->toContain('ตรวจงานแล้ว: ใบงาน');
});

// ---------- discussions ----------

test('students ask, the teacher answers, and each side is notified', function () {
    $this->actingAs($this->alice, 'student_account')->post("/discuss/{$this->course->id}", ['title' => 'ส่งงานช้าได้ไหม', 'body' => 'ป่วยครับ'])
        ->assertRedirect();
    $thread = DiscussionThread::first();
    expect($thread->author_type)->toBe('student')
        ->and($this->teacher->notifications()->first()->data['title'])->toBe('คำถามใหม่: ส่งงานช้าได้ไหม');

    auth('student_account')->logout();
    $this->actingAs($this->teacher, 'web')->post("/discuss/{$this->course->id}/{$thread->id}/reply", ['body' => 'ได้ ส่งภายในวันจันทร์'])
        ->assertSessionHasNoErrors();
    expect($thread->fresh()->posts_count)->toBe(1)
        ->and($this->alice->notifications()->first()->data['title'])->toBe('มีคนตอบ: ส่งงานช้าได้ไหม');

    auth('web')->logout();
    // บ็อบตอบ: แจ้งอลิส (เจ้าของกระทู้) และครู ไม่แจ้งบ็อบเอง
    $this->actingAs($this->bob, 'student_account')->post("/discuss/{$this->course->id}/{$thread->id}/reply", ['body' => 'ผมก็เหมือนกัน']);
    expect($this->alice->notifications()->count())->toBe(2)
        ->and($this->teacher->notifications()->count())->toBe(2)
        ->and($this->bob->notifications()->count())->toBe(0);

    $this->actingAs($this->bob, 'student_account')->get("/discuss/{$this->course->id}/{$thread->id}")
        ->assertInertia(fn (AssertableInertia $p) => $p->component('discussions/show')
            ->has('posts', 2)
            ->where('posts.0.author.role', 'teacher')
            ->where('posts.0.can_delete', false)
            ->where('posts.1.can_delete', true)
            ->where('thread.can_delete', false));
});

test('teachers pin, lock, and delete; students delete only their own', function () {
    $this->actingAs($this->alice, 'student_account')->post("/discuss/{$this->course->id}", ['title' => 'คำถาม', 'body' => 'x']);
    $thread = DiscussionThread::first();
    $this->actingAs($this->bob, 'student_account')->post("/discuss/{$this->course->id}/{$thread->id}/reply", ['body' => 'ตอบ']);
    $post = $thread->posts()->first();

    $this->actingAs($this->alice, 'student_account')->patch("/discuss/{$this->course->id}/{$thread->id}", ['locked' => true])->assertForbidden();
    $this->actingAs($this->alice, 'student_account')->delete("/discuss/{$this->course->id}/{$thread->id}/posts/{$post->id}")->assertForbidden();
    auth('student_account')->logout();

    $this->actingAs($this->teacher, 'web')->patch("/discuss/{$this->course->id}/{$thread->id}", ['locked' => true, 'pinned' => true]);
    expect($thread->fresh()->locked)->toBeTrue()->and($thread->fresh()->pinned)->toBeTrue();
    auth('web')->logout();

    $this->actingAs($this->bob, 'student_account')->post("/discuss/{$this->course->id}/{$thread->id}/reply", ['body' => 'อีก'])->assertForbidden();
    $this->actingAs($this->bob, 'student_account')->delete("/discuss/{$this->course->id}/{$thread->id}/posts/{$post->id}")->assertRedirect();
    $this->actingAs($this->alice, 'student_account')->delete("/discuss/{$this->course->id}/{$thread->id}")->assertRedirect("/discuss/{$this->course->id}");
    expect(DiscussionThread::count())->toBe(0);
});

test('outsiders and guests cannot use the board, and archived courses are read-only', function () {
    $outsider = ccStudent(Classroom::create(['name' => 'อื่น']), '40000000099', 'นอก');
    $this->get("/discuss/{$this->course->id}")->assertRedirect('/student/login');
    $this->actingAs($outsider, 'student_account')->get("/discuss/{$this->course->id}")->assertNotFound();
    auth('student_account')->logout();
    $this->actingAs(User::factory()->create(), 'web')->get("/discuss/{$this->course->id}")->assertNotFound();
    auth('web')->logout();

    $this->course->update(['status' => 'archived']);
    $this->actingAs($this->alice, 'student_account')->get("/discuss/{$this->course->id}")->assertOk();
    $this->actingAs($this->alice, 'student_account')->post("/discuss/{$this->course->id}", ['title' => 'x', 'body' => 'y'])->assertForbidden();
});

test('threads from another course cannot be reached through this course', function () {
    $other = Course::create(['subject_id' => $this->course->subject_id, 'academic_term_id' => $this->term->id, 'owner_id' => $this->teacher->id, 'title' => 'อื่น', 'status' => 'published']);
    $foreign = $other->threads()->create(['author_type' => 'user', 'author_id' => $this->teacher->id, 'title' => 'ลับ', 'body' => 'x']);

    $this->actingAs($this->alice, 'student_account')->get("/discuss/{$this->course->id}/{$foreign->id}")->assertNotFound();
});

test('read notifications older than 90 days are pruned daily, unread ones stay', function () {
    $this->alice->notify(new \App\Notifications\CourseActivity('x', 'เก่า', '', '/student'));
    $this->alice->notify(new \App\Notifications\CourseActivity('x', 'ยังไม่อ่าน', '', '/student'));
    $this->alice->notifications()->where('data->title', 'เก่า')->update(['read_at' => now()->subDays(91)]);
    $this->alice->notifications()->where('data->title', 'ยังไม่อ่าน')->update(['created_at' => now()->subDays(200)]);

    $event = collect(app(\Illuminate\Console\Scheduling\Schedule::class)->events())->first(fn ($e) => $e->description === 'prune-read-notifications');
    $event->run(app());

    expect($this->alice->notifications()->pluck('data')->pluck('title')->all())->toBe(['ยังไม่อ่าน']);
});
