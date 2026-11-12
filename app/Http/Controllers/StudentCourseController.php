<?php

namespace App\Http\Controllers;

use App\Models\AssignmentSubmission;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\ExamParticipant;
use App\Models\GradeItem;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Student;
use App\Services\AttendanceService;
use App\Services\CourseProgressService;
use App\Services\GradebookService;
use App\Services\StudentAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * รายวิชาฝั่งนักเรียน: ดูหน่วยการเรียน เรียนบทเรียน และกดเรียนจบ
 * ข้อสอบในรายวิชาเข้าผ่าน /exams/{exam}/join เหมือนเดิม
 */
class StudentCourseController extends Controller
{
    public function __construct(private StudentAccess $access, private CourseProgressService $progress) {}

    public function show(Course $course)
    {
        $student = $this->student();
        $this->ensureCanView($student, $course);

        $course->load(['subject', 'term', 'owner:id,name', 'sections.items' => fn ($q) => $q->where('is_published', true), 'sections.items.itemable']);
        $items = $this->visibleItems($course);
        $done = $this->progress->completedKeys($student->id, $items);
        // สถานะของรอบล่าสุด (เรียงรอบจากน้อยไปมาก ค่าหลังทับค่าก่อน)
        $examIds = $items->where('itemable_type', CourseItem::EXAM)->pluck('itemable_id');
        $participants = ExamParticipant::where('student_id', $student->id)
            ->whereIn('exam_session_id', $examIds)
            ->orderBy('attempt')
            ->pluck('status', 'exam_session_id');
        foreach (app(\App\Services\ExamAttemptService::class)->retakeAvailable($student->id, $examIds) as $examId => $_) {
            $participants[$examId] = 'retake';
        }
        $submissions = AssignmentSubmission::where('student_id', $student->id)
            ->whereIn('assignment_id', $items->where('itemable_type', CourseItem::ASSIGNMENT)->pluck('itemable_id'))
            ->get()->keyBy('assignment_id');

        return Inertia::render('student/course', [
            'course' => $this->courseHeader($course),
            'announcements' => AnnouncementController::forClient($course),
            'attendance' => app(AttendanceService::class)->summaries($course, [$student->id])[$student->id],
            'minPercent' => AttendanceService::MIN_PERCENT,
            'progress' => $this->progress->forStudent($student->id, [$course->id])[$course->id],
            'sections' => $course->sections->map(fn ($section) => [
                'id' => $section->id,
                'title' => $section->title,
                'description' => $section->description,
                'items' => $section->items->filter(fn (CourseItem $i) => $i->itemable)->values()
                    ->map(fn (CourseItem $item) => $this->itemForStudent($course, $item, $done, $participants, $submissions)),
            ])->filter(fn ($s) => $s['items']->isNotEmpty())->values(),
        ]);
    }

    public function lesson(Course $course, Lesson $lesson)
    {
        $student = $this->student();
        $this->ensureCanView($student, $course);
        abort_unless($lesson->item?->is_published, 404);

        $progress = LessonProgress::firstOrCreate(
            ['lesson_id' => $lesson->id, 'student_id' => $student->id],
            ['first_viewed_at' => now()],
        );

        // ก่อน/ถัดไป ตามลำดับหน่วยและรายการ เฉพาะบทเรียน (ข้อสอบเข้าจากหน้ารายวิชา)
        $course->load(['subject', 'term', 'owner:id,name', 'sections.items' => fn ($q) => $q->where('is_published', true)->where('itemable_type', CourseItem::LESSON), 'sections.items.itemable']);
        $sequence = $this->visibleItems($course)->values();
        $index = $sequence->search(fn (CourseItem $i) => (int) $i->itemable_id === $lesson->id);
        $link = fn (?CourseItem $i) => $i ? ['title' => $i->itemable->title, 'href' => route('student.lessons.show', [$course, $i->itemable_id])] : null;

        return Inertia::render('student/lesson', [
            'course' => $this->courseHeader($course),
            'lesson' => [
                'id' => $lesson->id,
                'title' => $lesson->title,
                'content' => $lesson->content,
                'video_url' => $lesson->video_url,
                'embed_url' => Lesson::youtubeEmbedUrl($lesson->video_url),
                'attachments' => $lesson->attachments()->get()->map->toClient(),
                'completed' => $progress->completed_at !== null,
            ],
            'previous' => $index > 0 ? $link($sequence[$index - 1]) : null,
            'next' => $index !== false ? $link($sequence[$index + 1] ?? null) : null,
        ]);
    }

    public function complete(Request $request, Course $course, Lesson $lesson)
    {
        $student = $this->student();
        $this->ensureCanView($student, $course);
        abort_unless($lesson->item?->is_published, 404);
        abort_if($course->status === 'archived', 403, 'รายวิชานี้จบภาคเรียนแล้ว');

        $completed = $request->validate(['completed' => ['required', 'boolean']])['completed'];
        LessonProgress::updateOrCreate(
            ['lesson_id' => $lesson->id, 'student_id' => $student->id],
            ['completed_at' => $completed ? now() : null],
        );

        return back();
    }

    /**
     * คะแนนของนักเรียนในรายวิชา
     * ข้อสอบแสดงคะแนนตามการตั้งค่าของแบบทดสอบ (แสดงทันที หรือหลังเผยแพร่ผล) คะแนนรวมและเกรดแสดงเมื่อครูเผยแพร่
     */
    public function grades(Course $course, GradebookService $gradebook)
    {
        $student = $this->student();
        $this->ensureCanView($student, $course);
        $course->loadMissing(['subject', 'term', 'owner:id,name']);

        $published = $course->items()->where('is_published', true)->get(['itemable_type', 'itemable_id'])
            ->map(fn ($i) => $i->itemable_type.':'.$i->itemable_id)->flip();
        $columns = $gradebook->columns($course)
            ->filter(fn ($c) => $c['source_type'] === 'manual' || $published->has($c['source_type'].':'.$c['source_id']))
            ->values();
        $allColumns = $gradebook->columns($course);
        $scores = $gradebook->rawScores($allColumns, [$student->id])[$student->id] ?? [];
        $released = $course->gradesReleased();

        $visible = fn (array $c) => $c['source_type'] !== 'exam'
            || ($c['exam']?->form?->show_score_immediately || $c['exam']?->resultsReleased());

        return Inertia::render('student/grades', [
            'course' => $this->courseHeader($course),
            'columns' => $columns->map(fn ($c) => [
                'id' => $c['id'],
                'title' => $c['title'],
                'type' => $c['source_type'],
                'category' => GradeItem::CATEGORIES[$c['category']] ?? $c['category'],
                'max_score' => $c['max_score'],
                'points' => $c['points'],
                'score' => $visible($c) ? ($scores[$c['id']] ?? null) : null,
                'hidden' => ! $visible($c) && isset($scores[$c['id']]),
            ]),
            'summary' => $released
                // คิดจากทุกคอลัมน์ ให้ตรงกับสมุดคะแนนของครู
                ? $gradebook->summary($allColumns, $scores, $gradebook->overrides($course)[$student->id] ?? null)
                : null,
        ]);
    }

    private function itemForStudent(Course $course, CourseItem $item, $done, $participants, $submissions): array
    {
        $id = $item->itemable_id;
        $base = [
            'id' => $item->id,
            'type' => $item->itemable_type,
            'done' => $done->has($item->itemable_type.':'.$id),
            'status' => null,
            'due_at' => null,
        ];

        return array_merge($base, match ($item->itemable_type) {
            CourseItem::LESSON => [
                'title' => $item->itemable->title,
                'href' => route('student.lessons.show', [$course, $id]),
            ],
            CourseItem::ASSIGNMENT => [
                'title' => $item->itemable->title,
                'href' => route('student.assignments.show', [$course, $id]),
                'status' => AssignmentController::status($submissions->get((int) $id)),
                'due_at' => $item->itemable->due_at?->toIso8601String(),
            ],
            default => [
                'title' => $item->itemable->form?->title ?? $item->itemable->title,
                'href' => route('exams.join', $id),
                'status' => $participants[$id] ?? 'not_started',
            ],
        });
    }

    private function student(): Student
    {
        return Auth::guard('student_account')->user();
    }

    private function ensureCanView(Student $student, Course $course): void
    {
        abort_unless($this->access->canViewCourse($student, $course), 404);
    }

    /**
     * @return Collection<int, CourseItem>
     */
    private function visibleItems(Course $course): Collection
    {
        return $course->sections->flatMap->items->filter(fn (CourseItem $i) => $i->itemable)->values();
    }

    private function courseHeader(Course $course): array
    {
        return [
            'id' => $course->id,
            'title' => $course->title,
            'description' => $course->description,
            'subject_code' => $course->subject->code,
            'term' => $course->term->label,
            'teacher' => $course->owner->name,
            'archived' => $course->status === 'archived',
        ];
    }
}
