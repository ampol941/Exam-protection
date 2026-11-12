<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\CourseGradeOverride;
use App\Models\Grade;
use App\Models\GradeItem;
use App\Models\Student;
use App\Services\AttendanceService;
use App\Services\GradebookService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Spatie\SimpleExcel\SimpleExcelWriter;

/**
 * สมุดคะแนนของครู: ตั้งน้ำหนักคอลัมน์ เพิ่มช่องกรอกเอง กรอกคะแนน กำหนดผลการเรียนพิเศษ เผยแพร่เกรด และส่งออก Excel
 */
class GradebookController extends Controller
{
    public function __construct(private GradebookService $gradebook) {}

    public function index(Course $course)
    {
        CourseController::ensureOwner($course);
        [$columns, $students, $scores, $overrides] = $this->load($course);
        $attendance = app(AttendanceService::class)->summaries($course, $students->pluck('id'));

        return Inertia::render('courses/grades', [
            'course' => [
                'id' => $course->id,
                'title' => $course->title,
                'subject_code' => $course->subject->code,
                'term' => $course->term->label,
                'released' => $course->gradesReleased(),
            ],
            'columns' => $columns->map(fn ($c) => collect($c)->except('item', 'exam')->all()),
            'students' => $students->map(fn (Student $s) => [
                'id' => $s->id,
                'student_number' => $s->student_number,
                'name' => $s->full_name,
                'classroom' => $s->classroom?->label,
                'scores' => (object) ($scores[$s->id] ?? []),
                'summary' => $this->gradebook->summary($columns, $scores[$s->id] ?? [], $overrides[$s->id] ?? null),
                'attendance' => $attendance[$s->id],
            ]),
            'minPercent' => AttendanceService::MIN_PERCENT,
            'categories' => GradeItem::CATEGORIES,
            'overrideGrades' => CourseGradeOverride::GRADES,
            'scale' => GradebookService::SCALE,
        ]);
    }

    public function storeItem(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateItem($request, true);

        $course->gradeItems()->create($data + [
            'source_type' => 'manual',
            'order' => (int) $course->gradeItems()->max('order') + 1,
        ]);

        return back()->with('success', 'เพิ่มช่องคะแนนแล้ว');
    }

    public function updateItem(Request $request, Course $course, GradeItem $gradeItem)
    {
        CourseController::ensureOwner($course);
        $data = $this->validateItem($request, $gradeItem->isManual());
        $gradeItem->update($data);

        return back()->with('success', 'บันทึกช่องคะแนนแล้ว');
    }

    public function destroyItem(Course $course, GradeItem $gradeItem)
    {
        CourseController::ensureOwner($course);
        // คอลัมน์ของงานและข้อสอบหายเองเมื่อเอารายการออกจากรายวิชา
        abort_unless($gradeItem->isManual(), 422, 'ลบได้เฉพาะช่องที่เพิ่มเอง');
        $gradeItem->delete();

        return back()->with('success', 'ลบช่องคะแนนแล้ว');
    }

    /**
     * กรอกคะแนนช่อง manual ทีละช่อง score = null คือลบคะแนน
     */
    public function saveScore(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate([
            'grade_item_id' => ['required', 'integer', Rule::exists('grade_items', 'id')->where('course_id', $course->id)->where('source_type', 'manual')],
            'student_id' => ['required', 'integer'],
            'score' => ['nullable', 'numeric', 'min:0'],
        ]);
        $item = GradeItem::findOrFail($data['grade_item_id']);
        $student = Student::findOrFail($data['student_id']);
        abort_unless($course->hasActiveStudent($student), 404);

        if ($data['score'] !== null && $data['score'] > $item->max_score) {
            return back()->withErrors(['score' => 'คะแนนต้องไม่เกิน '.$item->max_score]);
        }

        if ($data['score'] === null) {
            Grade::where('grade_item_id', $item->id)->where('student_id', $student->id)->delete();
        } else {
            Grade::updateOrCreate(
                ['grade_item_id' => $item->id, 'student_id' => $student->id],
                ['score' => $data['score'], 'graded_by' => $request->user()->id],
            );
        }

        return back();
    }

    public function saveOverride(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate([
            'student_id' => ['required', 'integer'],
            'grade' => ['nullable', Rule::in(array_keys(CourseGradeOverride::GRADES))],
        ]);
        $student = Student::findOrFail($data['student_id']);
        abort_unless($course->hasActiveStudent($student), 404);

        if ($data['grade'] === null) {
            CourseGradeOverride::where('course_id', $course->id)->where('student_id', $student->id)->delete();
        } else {
            CourseGradeOverride::updateOrCreate(['course_id' => $course->id, 'student_id' => $student->id], ['grade' => $data['grade']]);
        }

        return back();
    }

    public function release(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $released = $request->validate(['released' => ['required', 'boolean']])['released'];
        $wasReleased = $course->gradesReleased();
        $course->update(['grades_released_at' => $released ? now() : null]);
        if ($released && ! $wasReleased) {
            app(\App\Services\CourseNotifier::class)->toStudents($course, 'grades', "ประกาศเกรด: {$course->title}", 'ดูคะแนนรวมและเกรดของคุณได้แล้ว', route('student.courses.grades', $course, false));
        }

        return back()->with('success', $released ? 'เผยแพร่คะแนนรวมและเกรดให้นักเรียนแล้ว' : 'ซ่อนคะแนนรวมและเกรดจากนักเรียนแล้ว');
    }

    /**
     * หมายเหตุ: toBrowser() เรียก exit จึงทดสอบ route นี้ในเทสต์แบบ in-process ไม่ได้
     */
    public function export(Course $course)
    {
        CourseController::ensureOwner($course);
        [$columns, $students, $scores, $overrides] = $this->load($course);

        $attendance = app(AttendanceService::class)->summaries($course, $students->pluck('id'));
        $writer = SimpleExcelWriter::streamDownload("grades_{$course->subject->code}_{$course->id}.xlsx");
        foreach ($students as $s) {
            $summary = $this->gradebook->summary($columns, $scores[$s->id] ?? [], $overrides[$s->id] ?? null);
            $row = [
                'เลขประจำตัว' => $s->student_number,
                'ชื่อ-นามสกุล' => $s->full_name,
                'ชั้น/ห้อง' => $s->classroom?->label,
            ];
            foreach ($columns->values() as $i => $c) {
                $row[$this->columnLabel($c, $i + 1)] = $scores[$s->id][$c['id']] ?? '';
            }
            $row['เวลาเรียน (%)'] = $attendance[$s->id]['percent'] ?? '';
            $row['คะแนนรวม ('.$summary['points'].')'] = $summary['total'];
            $row['ร้อยละ'] = $summary['percent'];
            $row['เกรด'] = $summary['grade'];
            $writer->addRow($row);
        }

        return $writer->toBrowser();
    }

    /**
     * @return array{0: Collection, 1: Collection<int, Student>, 2: array, 3: array}
     */
    private function load(Course $course): array
    {
        $course->loadMissing('subject', 'term');
        $columns = $this->gradebook->columns($course);
        $students = $course->enrollments()->where('status', 'active')->with('student.classroom')->get()
            ->pluck('student')->filter()->sortBy('student_number', SORT_NATURAL)->values();

        return [$columns, $students, $this->gradebook->rawScores($columns, $students->pluck('id')), $this->gradebook->overrides($course)];
    }

    /**
     * มีเลขลำดับนำหน้า เพราะชื่อคอลัมน์ Excel ซ้ำกันไม่ได้
     */
    private function columnLabel(array $c, int $position): string
    {
        $max = rtrim(rtrim(number_format($c['max_score'], 2, '.', ''), '0'), '.');

        return "{$position}. {$c['title']} ({$max})";
    }

    private function validateItem(Request $request, bool $manual): array
    {
        $rules = [
            'category' => ['required', Rule::in(array_keys(GradeItem::CATEGORIES))],
            'points' => ['required', 'numeric', 'min:0', 'max:1000'],
        ];
        if ($manual) {
            $rules += [
                'title' => ['required', 'string', 'max:255'],
                'max_score' => ['required', 'numeric', 'min:0.5', 'max:1000'],
            ];
        }

        return $request->validate($rules, [
            'title.required' => 'กรุณาระบุชื่อช่องคะแนน',
            'max_score.required' => 'กรุณาระบุคะแนนเต็ม',
            'points.required' => 'กรุณาระบุน้ำหนัก',
        ]);
    }
}
