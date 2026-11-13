<?php

namespace App\Http\Controllers;

use App\Models\AcademicTerm;
use App\Models\Assignment;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\Lesson;
use App\Models\Subject;
use App\Services\CourseEnrollmentService;
use App\Services\CourseProgressService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * รายวิชาของครู: สร้าง ตั้งค่า มอบให้ชั้นเรียน และหน้าจัดการเนื้อหา
 * เนื้อหาในรายวิชา (หน่วย บทเรียน ข้อสอบ) อยู่ใน CourseContentController
 */
class CourseController extends Controller
{
    public function __construct(private CourseEnrollmentService $enrollment) {}

    public static function ensureOwner(Course $course): void
    {
        abort_unless($course->isOwnedBy(auth('web')->user()), 403);
    }

    public function index(Request $request)
    {
        $courses = Course::query()
            ->where('owner_id', $request->user()->id)
            ->with(['subject:id,code,name', 'term', 'classrooms:id,name,room'])
            ->withCount(['enrollments' => fn ($q) => $q->where('status', 'active'), 'items'])
            ->join('academic_terms', 'academic_terms.id', '=', 'courses.academic_term_id')
            ->orderByDesc('academic_terms.year')
            ->orderByDesc('academic_terms.semester')
            ->orderBy('courses.title')
            ->select('courses.*')
            ->get();

        return Inertia::render('courses/index', [
            'courses' => $courses->map(fn (Course $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'status' => $c->status,
                'subject_code' => $c->subject->code,
                'term' => $c->term->label,
                'classrooms' => $c->classrooms->pluck('label'),
                'students_count' => $c->enrollments_count,
                'items_count' => $c->items_count,
            ]),
            'hasTerms' => AcademicTerm::exists(),
        ]);
    }

    public function create()
    {
        return Inertia::render('courses/form', $this->formOptions() + ['course' => null]);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);

        $course = DB::transaction(function () use ($request, $data) {
            $course = Course::create([
                'subject_id' => $this->subjectFor($data)->id,
                'academic_term_id' => $data['academic_term_id'],
                'owner_id' => $request->user()->id,
                'title' => $data['title'] ?: $data['subject_name'],
                'description' => $data['description'] ?? null,
                'status' => $data['status'],
            ]);
            // เริ่มต้นด้วยหน่วยแรกให้เพิ่มบทเรียนได้ทันที
            $course->sections()->create(['title' => 'หน่วยที่ 1', 'order' => 1]);
            $this->enrollment->syncClassrooms($course, $data['classroom_ids'] ?? []);

            return $course;
        });

        return redirect()->route('courses.show', $course)->with('success', 'สร้างรายวิชาแล้ว');
    }

    public function edit(Course $course)
    {
        self::ensureOwner($course);
        $course->load(['subject', 'classrooms:id']);

        return Inertia::render('courses/form', $this->formOptions() + ['course' => [
            'id' => $course->id,
            'academic_term_id' => $course->academic_term_id,
            'subject_code' => $course->subject->code,
            'subject_name' => $course->subject->name,
            'title' => $course->title,
            'description' => $course->description,
            'status' => $course->status,
            'classroom_ids' => $course->classrooms->pluck('id'),
        ]]);
    }

    public function update(Request $request, Course $course)
    {
        self::ensureOwner($course);
        $data = $this->validated($request);

        DB::transaction(function () use ($course, $data) {
            $course->update([
                'subject_id' => $this->subjectFor($data)->id,
                'academic_term_id' => $data['academic_term_id'],
                'title' => $data['title'] ?: $data['subject_name'],
                'description' => $data['description'] ?? null,
                'status' => $data['status'],
            ]);
            $this->enrollment->syncClassrooms($course, $data['classroom_ids'] ?? []);
        });

        return redirect()->route('courses.show', $course)->with('success', 'บันทึกรายวิชาแล้ว');
    }

    public function destroy(Course $course)
    {
        self::ensureOwner($course);
        $course->delete();

        return redirect()->route('courses.index')->with('success', 'ลบรายวิชาแล้ว ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ');
    }

    /**
     * หน้าจัดการรายวิชา: หน่วย บทเรียน ข้อสอบ และรายชื่อนักเรียนพร้อมความคืบหน้า
     */
    public function show(Course $course, CourseProgressService $progress)
    {
        self::ensureOwner($course);
        $course->load([
            'subject', 'term', 'classrooms:id,name,room',
            'sections.items.itemable' => function ($morph) {
                $morph->morphWith([
                    Lesson::class => ['attachments'],
                    Assignment::class => ['attachments'],
                    ExamSession::class => ['form' => fn ($q) => $q->withCount('questions')],
                ]);
            },
        ]);

        $items = $course->sections->flatMap->items->filter(fn (CourseItem $i) => $i->itemable);
        $published = $items->where('is_published', true)->values();
        $examIds = $items->where('itemable_type', CourseItem::EXAM)->pluck('itemable_id');
        $finished = $examIds->isEmpty() ? collect() : DB::table('exam_participants')
            ->whereIn('exam_session_id', $examIds)->where('status', 'finished')->where('attempt', 1)
            ->selectRaw('exam_session_id, COUNT(*) as n')->groupBy('exam_session_id')->pluck('n', 'exam_session_id');

        $assignmentIds = $items->where('itemable_type', CourseItem::ASSIGNMENT)->pluck('itemable_id');
        $submitted = $assignmentIds->isEmpty() ? collect() : DB::table('assignment_submissions')
            ->whereIn('assignment_id', $assignmentIds)->whereNotNull('submitted_at')
            ->selectRaw('assignment_id, COUNT(*) as n, SUM(CASE WHEN score IS NULL THEN 1 ELSE 0 END) as ungraded')
            ->groupBy('assignment_id')->get()->keyBy('assignment_id');

        $enrollments = $course->enrollments()->where('status', 'active')
            ->with(['student:id,student_number,first_name,last_name,classroom_id', 'student.classroom'])
            ->get()
            ->filter(fn ($e) => $e->student)
            ->sortBy(fn ($e) => $e->student->student_number, SORT_NATURAL);
        $done = $progress->doneCountsForCourse($published, $enrollments->pluck('student_id'));

        $usedExamIds = CourseItem::where('itemable_type', CourseItem::EXAM)->pluck('itemable_id')->flip();

        return Inertia::render('courses/show', [
            'course' => [
                'id' => $course->id,
                'title' => $course->title,
                'description' => $course->description,
                'status' => $course->status,
                'subject' => $course->subject->only('code', 'name'),
                'term' => $course->term->label,
                'classrooms' => $course->classrooms->pluck('label'),
            ],
            'sections' => $course->sections->map(fn ($section) => [
                'id' => $section->id,
                'title' => $section->title,
                'description' => $section->description,
                'items' => $section->items->filter(fn (CourseItem $i) => $i->itemable)->values()
                    ->map(fn (CourseItem $item) => $this->itemForTeacher($item, $finished, $submitted)),
            ]),
            'students' => $enrollments->values()->map(fn ($e) => [
                'id' => $e->student->id,
                'student_number' => $e->student->student_number,
                'name' => $e->student->full_name,
                'classroom' => $e->student->classroom?->label,
                'done' => $done[$e->student_id] ?? 0,
            ]),
            'totalItems' => $published->count(),
            'announcements' => AnnouncementController::forClient($course),
            'counts' => [
                'attendance_sessions' => $course->attendanceSessions()->count(),
                'threads' => $course->threads()->count(),
            ],
            // แบบทดสอบของครูที่ยังไม่ได้อยู่ในรายวิชาใด
            'forms' => Form::where('owner_id', $course->owner_id)->latest()->get(['id', 'title'])
                ->map(fn (Form $f) => ['id' => $f->id, 'title' => $f->title, 'exam_id' => $f->defaultExamSession()->id])
                ->reject(fn ($f) => $usedExamIds->has($f['exam_id']))
                ->values(),
        ]);
    }

    private function itemForTeacher(CourseItem $item, $finished, $submitted): array
    {
        $base = ['id' => $item->id, 'type' => $item->itemable_type, 'is_published' => $item->is_published];

        if ($item->isLesson()) {
            $lesson = $item->itemable;

            return $base + [
                'title' => $lesson->title,
                'lesson' => [
                    'id' => $lesson->id,
                    'content' => $lesson->content,
                    'video_url' => $lesson->video_url,
                    'attachments' => $lesson->attachments->map->toClient(),
                ],
            ];
        }

        if ($item->itemable_type === CourseItem::ASSIGNMENT) {
            $assignment = $item->itemable;
            $counts = $submitted->get($assignment->id);

            return $base + [
                'title' => $assignment->title,
                'assignment' => AssignmentController::forClient($assignment) + [
                    'submitted_count' => (int) ($counts->n ?? 0),
                    'ungraded_count' => (int) ($counts->ungraded ?? 0),
                ],
            ];
        }

        $exam = $item->itemable;

        return $base + [
            'title' => $exam->form?->title ?? $exam->title,
            'exam' => [
                'id' => $exam->id,
                'form_id' => $exam->form_id,
                'questions_count' => (int) ($exam->form?->questions_count ?? 0),
                'finished_count' => (int) ($finished[$exam->id] ?? 0),
            ],
        ];
    }

    private function formOptions(): array
    {
        return [
            'terms' => AcademicTerm::options(),
            'classrooms' => Classroom::options(),
            'subjects' => Subject::orderBy('code')->get(['id', 'code', 'name']),
        ];
    }

    private function validated(Request $request): array
    {
        $request->merge([
            'subject_code' => Subject::normalizeCode((string) $request->input('subject_code')),
            'subject_name' => Classroom::normalizeName((string) $request->input('subject_name')),
            'title' => Classroom::normalizeName((string) $request->input('title')),
        ]);

        return $request->validate([
            'academic_term_id' => ['required', 'integer', 'exists:academic_terms,id'],
            'subject_code' => ['required', 'string', 'max:20', 'regex:/^[A-Z0-9][A-Z0-9.\-\/]*$/'],
            'subject_name' => ['required', 'string', 'max:255'],
            'title' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'status' => ['required', Rule::in(Course::STATUSES)],
            'classroom_ids' => ['sometimes', 'array'],
            'classroom_ids.*' => ['integer', 'exists:classrooms,id'],
        ], [
            'academic_term_id.required' => 'กรุณาเลือกภาคเรียน',
            'subject_code.required' => 'กรุณาระบุรหัสวิชา',
            'subject_code.regex' => 'รหัสวิชาใช้ได้เฉพาะตัวเลข ตัวอักษรอังกฤษ และ . - /',
            'subject_name.required' => 'กรุณาระบุชื่อวิชา',
        ]);
    }

    /**
     * วิชาใช้ร่วมกันทุกครู ถ้ามีรหัสนี้แล้วใช้ชื่อเดิม (แก้ชื่อวิชาได้ที่ /admin)
     */
    private function subjectFor(array $data): Subject
    {
        return Subject::firstOrCreate(['code' => $data['subject_code']], ['name' => $data['subject_name']]);
    }
}
