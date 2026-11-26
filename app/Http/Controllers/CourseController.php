<?php

namespace App\Http\Controllers;

use App\Models\AcademicTerm;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\CourseItem;
use App\Models\Form;
use App\Models\Subject;
use App\Services\CourseEnrollmentService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * รายวิชาของครู: สร้าง ตั้งค่า มอบให้ชั้นเรียน และหน้ารายการข้อสอบของวิชา
 * การเพิ่ม/จัดลำดับข้อสอบและสรุปคะแนนอยู่ใน CourseExamController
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
     * หน้ารายวิชา: ข้อสอบของวิชา (เรียงตามที่จัด) และรายชื่อนักเรียนพร้อมจำนวนข้อสอบที่ส่งแล้ว
     */
    public function show(Course $course)
    {
        self::ensureOwner($course);
        $course->load([
            'subject', 'term', 'classrooms:id,name,room',
            'items.exam.form' => fn ($q) => $q->withCount('questions')->withSum('questions', 'point'),
        ]);

        $items = $course->items->filter(fn (CourseItem $i) => $i->exam?->form)->values();
        $examIds = $items->pluck('itemable_id');
        $publishedIds = $items->where('is_published', true)->pluck('itemable_id');

        // คนที่ส่งรอบแรกแล้ว และคนที่กำลังสอบอยู่ ของแต่ละข้อสอบ
        $counts = $examIds->isEmpty() ? collect() : DB::table('exam_participants')
            ->whereIn('exam_session_id', $examIds)
            ->selectRaw("exam_session_id, SUM(CASE WHEN status = 'finished' AND attempt = 1 THEN 1 ELSE 0 END) as finished, SUM(CASE WHEN status IN ('started', 'paused') THEN 1 ELSE 0 END) as in_progress")
            ->groupBy('exam_session_id')->get()->keyBy('exam_session_id');

        $students = $course->activeStudents();
        $done = $publishedIds->isEmpty() || $students->isEmpty() ? collect() : DB::table('exam_participants')
            ->whereIn('exam_session_id', $publishedIds)
            ->whereIn('student_id', $students->pluck('id'))
            ->where('status', 'finished')
            ->selectRaw('student_id, COUNT(DISTINCT exam_session_id) as n')
            ->groupBy('student_id')->pluck('n', 'student_id');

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
            'items' => $items->map(fn (CourseItem $item) => [
                'id' => $item->id,
                'is_published' => $item->is_published,
                'exam' => [
                    'id' => $item->exam->id,
                    'form_id' => $item->exam->form_id,
                    'title' => $item->exam->form->title,
                    'questions_count' => (int) $item->exam->form->questions_count,
                    'max_score' => (float) ($item->exam->form->questions_sum_point ?? 0),
                    'finished_count' => (int) ($counts[$item->exam->id]->finished ?? 0),
                    'in_progress_count' => (int) ($counts[$item->exam->id]->in_progress ?? 0),
                    'released' => $item->exam->resultsReleased(),
                    'retake_open' => $item->exam->retakeOpen(),
                ],
            ]),
            'students' => $students->map(fn ($s) => [
                'id' => $s->id,
                'student_number' => $s->student_number,
                'name' => $s->full_name,
                'classroom' => $s->classroom?->label,
                'done' => (int) ($done[$s->id] ?? 0),
            ]),
            'publishedCount' => $publishedIds->count(),
            // แบบทดสอบของครูที่ยังไม่ได้อยู่ในรายวิชาใด
            'forms' => Form::where('owner_id', $course->owner_id)->latest()->get(['id', 'title', 'owner_id'])
                ->map(fn (Form $f) => ['id' => $f->id, 'title' => $f->title, 'exam_id' => $f->defaultExamSession()->id])
                ->reject(fn ($f) => $usedExamIds->has($f['exam_id']))
                ->values(),
        ]);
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
