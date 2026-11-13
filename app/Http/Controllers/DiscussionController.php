<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\DiscussionPost;
use App\Models\DiscussionThread;
use App\Models\Student;
use App\Models\User;
use App\Services\CourseNotifier;
use App\Services\StudentAccess;
use App\Support\CurrentActor;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * กระดานถามตอบของรายวิชา ใช้ร่วมกันระหว่างครูเจ้าของรายวิชาและนักเรียนที่ลงทะเบียน
 * ครูปักหมุด/ล็อก/ลบได้ทุกกระทู้ ผู้เขียนลบของตัวเองได้ รายวิชาที่จบภาคแล้วอ่านได้อย่างเดียว
 */
class DiscussionController extends Controller
{
    public function __construct(private StudentAccess $access, private CourseNotifier $notifier) {}

    public function index(Course $course)
    {
        $actor = $this->authorize($course);

        $threads = $course->threads()->with('author')
            ->orderByDesc('pinned')->orderByDesc('last_post_at')->orderByDesc('id')
            ->paginate(30)
            ->through(fn (DiscussionThread $t) => [
                'id' => $t->id,
                'title' => $t->title,
                'author' => $this->authorInfo($t->author),
                'posts_count' => $t->posts_count,
                'pinned' => $t->pinned,
                'locked' => $t->locked,
                'last_post_at' => ($t->last_post_at ?? $t->created_at)->toIso8601String(),
            ]);

        return Inertia::render('discussions/index', [
            'course' => $this->courseInfo($course, $actor),
            'threads' => $threads,
        ]);
    }

    public function show(Course $course, DiscussionThread $thread)
    {
        $actor = $this->authorize($course);
        $thread->load(['author', 'posts.author']);
        $teacher = $this->isTeacher($course, $actor);

        return Inertia::render('discussions/show', [
            'course' => $this->courseInfo($course, $actor),
            'thread' => [
                'id' => $thread->id,
                'title' => $thread->title,
                'body' => $thread->body,
                'author' => $this->authorInfo($thread->author),
                'created_at' => $thread->created_at->toIso8601String(),
                'pinned' => $thread->pinned,
                'locked' => $thread->locked,
                'can_delete' => $teacher || $thread->isAuthoredBy($actor),
            ],
            'posts' => $thread->posts->map(fn (DiscussionPost $p) => [
                'id' => $p->id,
                'body' => $p->body,
                'author' => $this->authorInfo($p->author),
                'created_at' => $p->created_at->toIso8601String(),
                'can_delete' => $teacher || $p->isAuthoredBy($actor),
            ]),
            'canReply' => $this->canWrite($course) && (! $thread->locked || $teacher),
        ]);
    }

    public function storeThread(Request $request, Course $course)
    {
        $actor = $this->authorize($course);
        abort_unless($this->canWrite($course), 403, 'รายวิชานี้จบภาคเรียนแล้ว');
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:10000'],
        ], ['title.required' => 'กรุณาระบุหัวข้อ', 'body.required' => 'กรุณาพิมพ์รายละเอียด']);

        $thread = $course->threads()->create($data + [
            'author_type' => $actor->getMorphClass(),
            'author_id' => $actor->getKey(),
            'last_post_at' => now(),
        ]);

        $url = route('discussions.show', [$course, $thread], false);
        if ($this->isTeacher($course, $actor)) {
            $this->notifier->toStudents($course, 'discussion', "กระทู้ใหม่จากครู: {$thread->title}", $course->title, $url);
        } else {
            $this->notifier->toTeacher($course, 'discussion', "คำถามใหม่: {$thread->title}", $actor->full_name.' • '.$course->title, $url);
        }

        return redirect($url)->with('success', 'ตั้งกระทู้แล้ว');
    }

    public function reply(Request $request, Course $course, DiscussionThread $thread)
    {
        $actor = $this->authorize($course);
        $teacher = $this->isTeacher($course, $actor);
        abort_unless($this->canWrite($course) && (! $thread->locked || $teacher), 403, 'กระทู้นี้ปิดการตอบแล้ว');
        $data = $request->validate(['body' => ['required', 'string', 'max:10000']], ['body.required' => 'กรุณาพิมพ์ข้อความ']);

        DB::transaction(function () use ($thread, $actor, $data) {
            $thread->posts()->create($data + ['author_type' => $actor->getMorphClass(), 'author_id' => $actor->getKey()]);
            $thread->update(['posts_count' => $thread->posts()->count(), 'last_post_at' => now()]);
        });

        // แจ้งเจ้าของกระทู้ และครู (ถ้าคนตอบเป็นนักเรียน) ไม่แจ้งตัวเอง
        $url = route('discussions.show', [$course, $thread], false).'#reply';
        $name = $actor instanceof Student ? $actor->full_name : $actor->name;
        $recipients = collect([$thread->author])->when(! $teacher, fn ($c) => $c->push($course->owner))
            ->filter()->reject(fn (Model $m) => $m->is($actor))->unique(fn (Model $m) => $m->getMorphClass().$m->getKey());
        foreach ($recipients as $recipient) {
            $recipient->notify(new \App\Notifications\CourseActivity('discussion', "มีคนตอบ: {$thread->title}", "{$name} • {$course->title}", $url));
        }

        return back()->with('success', 'ตอบกระทู้แล้ว');
    }

    public function update(Request $request, Course $course, DiscussionThread $thread)
    {
        $actor = $this->authorize($course);
        abort_unless($this->isTeacher($course, $actor), 403);
        $thread->update($request->validate([
            'pinned' => ['sometimes', 'boolean'],
            'locked' => ['sometimes', 'boolean'],
        ]));

        return back();
    }

    public function destroyThread(Course $course, DiscussionThread $thread)
    {
        $actor = $this->authorize($course);
        abort_unless($this->isTeacher($course, $actor) || $thread->isAuthoredBy($actor), 403);
        $thread->delete();

        return redirect()->route('discussions.index', $course)->with('success', 'ลบกระทู้แล้ว');
    }

    public function destroyPost(Course $course, DiscussionThread $thread, DiscussionPost $post)
    {
        $actor = $this->authorize($course);
        abort_unless($this->isTeacher($course, $actor) || $post->isAuthoredBy($actor), 403);
        $post->delete();
        $thread->update(['posts_count' => $thread->posts()->count()]);

        return back()->with('success', 'ลบข้อความแล้ว');
    }

    // ---------- ตัวช่วย ----------

    private function authorize(Course $course): User|Student
    {
        $actor = CurrentActor::get();
        if (! $actor) {
            abort(redirect()->guest(route('student.login')));
        }

        $allowed = $actor instanceof User
            ? $course->isOwnedBy($actor)
            : $this->access->canViewCourse($actor, $course);
        abort_unless($allowed, 404);

        return $actor;
    }

    private function isTeacher(Course $course, Model $actor): bool
    {
        return $actor instanceof User && $course->isOwnedBy($actor);
    }

    private function canWrite(Course $course): bool
    {
        return $course->status !== 'archived';
    }

    private function authorInfo(?Model $author): array
    {
        return match (true) {
            $author instanceof User => ['name' => $author->name, 'role' => 'teacher'],
            $author instanceof Student => ['name' => $author->full_name, 'role' => 'student'],
            default => ['name' => 'ผู้ใช้ที่ถูกลบ', 'role' => 'unknown'],
        };
    }

    private function courseInfo(Course $course, Model $actor): array
    {
        $teacher = $this->isTeacher($course, $actor);

        return [
            'id' => $course->id,
            'title' => $course->title,
            'archived' => $course->status === 'archived',
            'is_teacher' => $teacher,
            'back_url' => $teacher ? route('courses.show', $course, false) : route('student.courses.show', $course, false),
        ];
    }
}
