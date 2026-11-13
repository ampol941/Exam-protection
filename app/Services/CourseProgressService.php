<?php

namespace App\Services;

use App\Models\AssignmentSubmission;
use App\Models\CourseItem;
use App\Models\ExamParticipant;
use App\Models\LessonProgress;
use Illuminate\Support\Collection;

/**
 * ความคืบหน้าในรายวิชา: บทเรียนที่กด "เรียนจบแล้ว" ข้อสอบที่ส่งแล้ว และงานที่ส่งแล้ว เทียบกับรายการที่เปิดให้เห็นทั้งหมด
 */
class CourseProgressService
{
    /**
     * @param  iterable<int>  $courseIds
     * @return Collection<int, array{done: int, total: int, percent: int}>  key = course_id
     */
    public function forStudent(int $studentId, iterable $courseIds): Collection
    {
        $items = CourseItem::query()
            ->whereIn('course_id', collect($courseIds)->all())
            ->where('is_published', true)
            ->get(['id', 'course_id', 'itemable_type', 'itemable_id']);

        $done = $this->completedKeys($studentId, $items);

        return collect($courseIds)->mapWithKeys(function ($courseId) use ($items, $done) {
            $mine = $items->where('course_id', $courseId);
            $count = $mine->filter(fn (CourseItem $i) => $done->has($i->itemable_type.':'.$i->itemable_id))->count();

            return [$courseId => [
                'done' => $count,
                'total' => $mine->count(),
                'percent' => $mine->count() ? (int) floor($count * 100 / $mine->count()) : 0,
            ]];
        });
    }

    /**
     * รายการที่นักเรียนทำเสร็จแล้ว ในรูป "lesson:12" / "exam:uuid"
     *
     * @param  Collection<int, CourseItem>  $items
     * @return Collection<string, true>
     */
    public function completedKeys(int $studentId, Collection $items): Collection
    {
        $lessonIds = $items->where('itemable_type', CourseItem::LESSON)->pluck('itemable_id');
        $examIds = $items->where('itemable_type', CourseItem::EXAM)->pluck('itemable_id');

        $lessons = $lessonIds->isEmpty() ? collect() : LessonProgress::query()
            ->where('student_id', $studentId)
            ->whereIn('lesson_id', $lessonIds)
            ->whereNotNull('completed_at')
            ->pluck('lesson_id')
            ->map(fn ($id) => CourseItem::LESSON.':'.$id);

        $exams = $examIds->isEmpty() ? collect() : ExamParticipant::query()
            ->where('student_id', $studentId)
            ->whereIn('exam_session_id', $examIds)
            ->where('status', 'finished')
            ->pluck('exam_session_id')
            ->map(fn ($id) => CourseItem::EXAM.':'.$id);

        $assignmentIds = $items->where('itemable_type', CourseItem::ASSIGNMENT)->pluck('itemable_id');
        $assignments = $assignmentIds->isEmpty() ? collect() : AssignmentSubmission::query()
            ->where('student_id', $studentId)
            ->whereIn('assignment_id', $assignmentIds)
            ->whereNotNull('submitted_at')
            ->pluck('assignment_id')
            ->map(fn ($id) => CourseItem::ASSIGNMENT.':'.$id);

        return $lessons->merge($exams)->merge($assignments)->mapWithKeys(fn ($key) => [$key => true]);
    }

    /**
     * ความคืบหน้าของนักเรียนทุกคนในรายวิชาเดียว (ใช้ในหน้าครู) คิวรีคงที่ไม่ว่านักเรียนกี่คน
     *
     * @param  Collection<int, CourseItem>  $items  รายการที่เปิดให้เห็นของรายวิชานี้
     * @param  iterable<int>  $studentIds
     * @return Collection<int, int>  key = student_id, value = จำนวนที่ทำเสร็จ
     */
    public function doneCountsForCourse(Collection $items, iterable $studentIds): Collection
    {
        $studentIds = collect($studentIds)->all();
        $lessonIds = $items->where('itemable_type', CourseItem::LESSON)->pluck('itemable_id');
        $examIds = $items->where('itemable_type', CourseItem::EXAM)->pluck('itemable_id');

        $lessons = $lessonIds->isEmpty() ? collect() : LessonProgress::query()
            ->whereIn('student_id', $studentIds)
            ->whereIn('lesson_id', $lessonIds)
            ->whereNotNull('completed_at')
            ->selectRaw('student_id, COUNT(*) as n')
            ->groupBy('student_id')
            ->pluck('n', 'student_id');

        $exams = $examIds->isEmpty() ? collect() : ExamParticipant::query()
            ->whereIn('student_id', $studentIds)
            ->whereIn('exam_session_id', $examIds)
            ->where('status', 'finished')
            ->selectRaw('student_id, COUNT(*) as n')
            ->groupBy('student_id')
            ->pluck('n', 'student_id');

        $assignmentIds = $items->where('itemable_type', CourseItem::ASSIGNMENT)->pluck('itemable_id');
        $assignments = $assignmentIds->isEmpty() ? collect() : AssignmentSubmission::query()
            ->whereIn('student_id', $studentIds)
            ->whereIn('assignment_id', $assignmentIds)
            ->whereNotNull('submitted_at')
            ->selectRaw('student_id, COUNT(*) as n')
            ->groupBy('student_id')
            ->pluck('n', 'student_id');

        return collect($studentIds)->mapWithKeys(fn ($id) => [$id => (int) ($lessons[$id] ?? 0) + (int) ($exams[$id] ?? 0) + (int) ($assignments[$id] ?? 0)]);
    }
}
