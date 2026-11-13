<?php

namespace App\Services;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Course;
use App\Models\CourseGradeOverride;
use App\Models\ExamSession;
use App\Models\Grade;
use App\Models\GradeItem;
use Illuminate\Support\Collection;

/**
 * สมุดคะแนนของรายวิชา: รวมคะแนนจากงาน ข้อสอบ และช่องที่ครูกรอกเอง แล้วคิดเกรด
 *
 * คะแนนที่ได้ในแต่ละคอลัมน์ = score / คะแนนเต็ม × น้ำหนัก (points)
 * เกรดคิดจากร้อยละของคะแนนรวมเทียบกับน้ำหนักรวม ตามเกณฑ์อาชีวศึกษา (80 ขึ้นไป = 4 ... ต่ำกว่า 50 = 0)
 * ช่องที่ยังไม่มีคะแนนนับเป็น 0 ในคะแนนรวม
 */
class GradebookService
{
    /** [ร้อยละขั้นต่ำ, เกรด] เรียงจากสูงไปต่ำ */
    public const SCALE = [[80, '4'], [75, '3.5'], [70, '3'], [65, '2.5'], [60, '2'], [55, '1.5'], [50, '1'], [0, '0']];

    /**
     * คอลัมน์พร้อมชื่อและคะแนนเต็มจากต้นทาง (ต้นทางที่ถูกลบไปแล้วจะไม่แสดง)
     *
     * @return Collection<int, array{id: int, source_type: string, source_id: ?string, title: string, category: string, max_score: float, points: float, item: GradeItem, exam: ?ExamSession}>
     */
    public function columns(Course $course): Collection
    {
        $items = $course->gradeItems()->get();
        $assignments = Assignment::whereIn('id', $items->where('source_type', 'assignment')->pluck('source_id'))->get()->keyBy('id');
        $exams = ExamSession::with(['form' => fn ($q) => $q->withSum('questions', 'point')])
            ->whereIn('id', $items->where('source_type', 'exam')->pluck('source_id'))->get()->keyBy('id');

        return $items->map(function (GradeItem $item) use ($assignments, $exams) {
            [$title, $max, $exam] = match ($item->source_type) {
                'assignment' => [$assignments[(int) $item->source_id]->title ?? null, $assignments[(int) $item->source_id]->max_score ?? 0, null],
                'exam' => [
                    $exams[$item->source_id]?->form?->title ?? null,
                    (float) ($exams[$item->source_id]?->form?->questions_sum_point ?? 0),
                    $exams[$item->source_id] ?? null,
                ],
                default => [$item->title, (float) $item->max_score, null],
            };

            if ($title === null) {
                return null;
            }

            return [
                'id' => $item->id,
                'source_type' => $item->source_type,
                'source_id' => $item->source_id,
                'title' => $title,
                'category' => $item->category,
                'max_score' => (float) $max,
                'points' => (float) $item->points,
                'item' => $item,
                'exam' => $exam,
            ];
        })->filter()->values();
    }

    /**
     * คะแนนดิบ [student_id][grade_item_id] = score (ไม่มีคะแนน = ไม่มี key)
     *
     * @param  Collection<int, array>  $columns
     * @param  iterable<int>  $studentIds
     * @return array<int, array<int, float>>
     */
    public function rawScores(Collection $columns, iterable $studentIds): array
    {
        $studentIds = collect($studentIds)->all();
        $scores = [];

        $byAssignment = $columns->where('source_type', 'assignment')->pluck('id', 'source_id');
        if ($byAssignment->isNotEmpty()) {
            AssignmentSubmission::whereIn('assignment_id', $byAssignment->keys())->whereIn('student_id', $studentIds)->whereNotNull('score')
                ->get(['assignment_id', 'student_id', 'score'])
                ->each(function ($s) use (&$scores, $byAssignment) {
                    $scores[$s->student_id][$byAssignment[$s->assignment_id]] = (float) $s->score;
                });
        }

        $byExam = $columns->where('source_type', 'exam')->pluck('id', 'source_id');
        if ($byExam->isNotEmpty()) {
            // คะแนนที่ใช้รวมรอบสอบแก้ (จำกัดไม่เกินเกณฑ์ผ่าน) ดู ExamAttemptService
            foreach (app(ExamAttemptService::class)->summaries($byExam->keys(), $studentIds) as $examId => $students) {
                foreach ($students as $studentId => $summary) {
                    if ($summary['score'] !== null) {
                        $scores[$studentId][$byExam[$examId]] = $summary['score'];
                    }
                }
            }
        }

        $manual = $columns->where('source_type', 'manual')->pluck('id');
        if ($manual->isNotEmpty()) {
            Grade::whereIn('grade_item_id', $manual)->whereIn('student_id', $studentIds)
                ->get(['grade_item_id', 'student_id', 'score'])
                ->each(function ($g) use (&$scores) {
                    $scores[$g->student_id][$g->grade_item_id] = (float) $g->score;
                });
        }

        return $scores;
    }

    /**
     * คะแนนรวม ร้อยละ และเกรดของนักเรียนหนึ่งคน
     *
     * @param  Collection<int, array>  $columns
     * @param  array<int, float>  $scores  [grade_item_id => score]
     * @return array{total: float, points: float, percent: float, grade: string, computed_grade: string, override: ?string}
     */
    public function summary(Collection $columns, array $scores, ?string $override = null): array
    {
        $total = 0.0;
        foreach ($columns as $c) {
            if (isset($scores[$c['id']]) && $c['max_score'] > 0) {
                $total += min($scores[$c['id']], $c['max_score']) / $c['max_score'] * $c['points'];
            }
        }
        $points = (float) $columns->sum('points');
        $percent = $points > 0 ? $total * 100 / $points : 0.0;
        $computed = self::letter($percent);

        return [
            'total' => round($total, 2),
            'points' => round($points, 2),
            'percent' => round($percent, 2),
            'grade' => $override ?? $computed,
            'computed_grade' => $computed,
            'override' => $override,
        ];
    }

    public static function letter(float $percent): string
    {
        // ปัดทศนิยมก่อนเทียบ 79.995 นับเป็น 80
        $percent = round($percent, 2);
        foreach (self::SCALE as [$min, $grade]) {
            if ($percent >= $min) {
                return $grade;
            }
        }

        return '0';
    }

    /**
     * @return array<int, string>  [student_id => grade]
     */
    public function overrides(Course $course): array
    {
        return CourseGradeOverride::where('course_id', $course->id)->pluck('grade', 'student_id')->all();
    }
}
