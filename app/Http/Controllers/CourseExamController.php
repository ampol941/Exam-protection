<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\CourseItem;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\Student;
use App\Services\ExamAttemptService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Spatie\SimpleExcel\SimpleExcelWriter;

/**
 * ข้อสอบในรายวิชา: นำแบบทดสอบเข้า/ออก ซ่อน/แสดง เรียงลำดับ และสรุปคะแนนสอบของทั้งวิชา
 * ทุก action ตรวจว่าเป็นเจ้าของรายวิชา และ route ใช้ scopeBindings ให้รายการต้องอยู่ในรายวิชานั้น
 */
class CourseExamController extends Controller
{
    public function attach(Request $request, Course $course)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate(['form_id' => ['required', 'string']]);

        $form = Form::whereKey($data['form_id'])->where('owner_id', $course->owner_id)->first();
        if (! $form) {
            throw ValidationException::withMessages(['form_id' => 'ไม่พบแบบทดสอบนี้ในบัญชีของคุณ']);
        }
        self::attachForm($course, $form);

        return back()->with('success', 'เพิ่มข้อสอบเข้ารายวิชาแล้ว');
    }

    /**
     * ใช้ทั้งปุ่ม "เพิ่มข้อสอบเข้ารายวิชา" และตอนสร้างแบบทดสอบใหม่จากหน้ารายวิชา
     */
    public static function attachForm(Course $course, Form $form): CourseItem
    {
        $exam = $form->defaultExamSession();

        if (CourseItem::where('itemable_type', CourseItem::EXAM)->where('itemable_id', $exam->id)->exists()) {
            throw ValidationException::withMessages(['form_id' => 'แบบทดสอบนี้อยู่ในรายวิชาอื่นแล้ว']);
        }

        return $course->items()->create([
            'itemable_type' => CourseItem::EXAM,
            'itemable_id' => $exam->id,
            'order' => (int) $course->items()->max('order') + 1,
        ]);
    }

    public function update(Request $request, Course $course, CourseItem $item)
    {
        CourseController::ensureOwner($course);
        $data = $request->validate([
            'is_published' => ['sometimes', 'boolean'],
            'direction' => ['sometimes', Rule::in(['up', 'down'])],
        ]);

        if (array_key_exists('is_published', $data)) {
            $item->update(['is_published' => $data['is_published']]);
        }
        if (isset($data['direction'])) {
            $this->swapWithNeighbour($course->items()->get(), $item, $data['direction']);
        }

        return back();
    }

    public function destroy(Course $course, CourseItem $item)
    {
        CourseController::ensureOwner($course);
        $item->delete();

        return back()->with('success', 'นำข้อสอบออกจากรายวิชาแล้ว ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบ');
    }

    /**
     * สรุปคะแนนสอบ: นักเรียนทุกคนในรายวิชา × ข้อสอบทุกชุด ใช้คะแนนที่นับจริงรวมสอบแก้ (ExamAttemptService)
     */
    public function scores(Course $course)
    {
        CourseController::ensureOwner($course);
        [$exams, $students, $summaries] = $this->load($course);
        $total = $exams->sum('max_score');

        return Inertia::render('courses/scores', [
            'course' => [
                'id' => $course->id,
                'title' => $course->title,
                'subject_code' => $course->subject->code,
                'term' => $course->term->label,
            ],
            'exams' => $exams,
            'students' => $students->map(function (Student $s) use ($exams, $summaries) {
                $scores = $exams->mapWithKeys(fn ($e) => [$e['id'] => $summaries[$e['id']][$s->id] ?? null]);

                return [
                    'id' => $s->id,
                    'student_number' => $s->student_number,
                    'name' => $s->full_name,
                    'classroom' => $s->classroom?->label,
                    'scores' => $scores->map(fn ($x) => $x ? [
                        'score' => $x['score'],
                        'passed' => $x['passed'],
                        'attempts' => $x['attempts'],
                        'status' => $x['latest_status'],
                    ] : null),
                    'total' => round($scores->sum(fn ($x) => (float) ($x['score'] ?? 0)), 2),
                ];
            }),
            'totalMax' => round($total, 2),
        ]);
    }

    /**
     * หมายเหตุ: toBrowser() เรียก exit จึงทดสอบ route นี้ในเทสต์แบบ in-process ไม่ได้
     */
    public function export(Course $course)
    {
        CourseController::ensureOwner($course);
        [$exams, $students, $summaries] = $this->load($course);

        $writer = SimpleExcelWriter::streamDownload("scores_{$course->subject->code}_{$course->id}.xlsx");
        foreach ($students as $s) {
            $row = [
                'เลขประจำตัว' => $s->student_number,
                'ชื่อ-นามสกุล' => $s->full_name,
                'ชั้น/ห้อง' => $s->classroom?->label,
            ];
            $sum = 0.0;
            foreach ($exams->values() as $i => $e) {
                $score = $summaries[$e['id']][$s->id]['score'] ?? null;
                $sum += (float) $score;
                // มีเลขลำดับนำหน้า เพราะชื่อคอลัมน์ Excel ซ้ำกันไม่ได้
                $row[($i + 1).". {$e['title']} (".self::number($e['max_score']).')'] = $score ?? '';
            }
            $row['รวม ('.self::number($exams->sum('max_score')).')'] = round($sum, 2);
            $writer->addRow($row);
        }

        return $writer->toBrowser();
    }

    /**
     * @return array{0: Collection<int, array>, 1: Collection<int, Student>, 2: array}
     */
    private function load(Course $course): array
    {
        $course->loadMissing('subject', 'term');
        $examIds = $course->items()->pluck('itemable_id');
        $exams = ExamSession::whereIn('id', $examIds)
            ->with(['form' => fn ($q) => $q->withSum('questions', 'point')])
            ->get()
            ->filter(fn (ExamSession $e) => $e->form)
            ->sortBy(fn (ExamSession $e) => $examIds->search($e->id))
            ->values()
            ->map(fn (ExamSession $e) => [
                'id' => $e->id,
                'title' => $e->form->title,
                'max_score' => (float) ($e->form->questions_sum_point ?? 0),
                'pass_score' => $e->form->pass_score === null ? null : (float) $e->form->pass_score,
            ]);
        $students = $course->activeStudents();

        return [$exams, $students, app(ExamAttemptService::class)->summaries($exams->pluck('id'), $students->pluck('id'))];
    }

    private static function number(float $n): string
    {
        return rtrim(rtrim(number_format($n, 2, '.', ''), '0'), '.');
    }

    /**
     * สลับลำดับกับรายการข้างเคียง และเรียงเลขใหม่ทั้งชุด (กันเลขซ้ำจากข้อมูลเก่า)
     */
    private function swapWithNeighbour(Collection $siblings, CourseItem $target, string $direction): void
    {
        $list = $siblings->values();
        $index = $list->search(fn ($m) => $m->is($target));
        $other = $direction === 'up' ? $index - 1 : $index + 1;
        if ($index === false || $other < 0 || $other >= $list->count()) {
            return;
        }

        $ordered = $list->all();
        [$ordered[$index], $ordered[$other]] = [$ordered[$other], $ordered[$index]];

        DB::transaction(function () use ($ordered) {
            foreach (array_values($ordered) as $i => $model) {
                if ((int) $model->order !== $i + 1) {
                    $model->update(['order' => $i + 1]);
                }
            }
        });
    }
}
