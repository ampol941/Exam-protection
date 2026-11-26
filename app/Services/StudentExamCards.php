<?php

namespace App\Services;

use App\Models\CourseItem;
use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Student;
use Illuminate\Support\Collection;

/**
 * การ์ดข้อสอบของนักเรียน (หน้าหลักและหน้ารายวิชา): สถานะรอบล่าสุด คะแนนที่ใช้ และวิชาของข้อสอบ
 */
class StudentExamCards
{
    public const PENDING = ['not_started', 'started', 'paused', 'retake'];

    public const DONE = ['finished', 'banned'];

    public function __construct(private ExamTimeService $timer, private ExamAttemptService $attempts) {}

    /**
     * @param  Collection<int, ExamSession>  $exams  โหลด form พร้อม questions_count มาแล้ว
     * @return Collection<int, array<string, mixed>>
     */
    public function build(Student $student, Collection $exams): Collection
    {
        $ids = $exams->pluck('id');

        // รอบล่าสุดของแต่ละข้อสอบ (keyBy เก็บแถวหลังสุด) และคะแนนที่ใช้รวมรอบสอบแก้
        $participants = ExamParticipant::query()
            ->where('student_id', $student->id)
            ->whereIn('exam_session_id', $ids)
            ->orderBy('attempt')
            ->get()
            ->keyBy('exam_session_id');
        $summaries = $this->attempts->summaries($ids, [$student->id]);
        $retakeable = $this->attempts->retakeAvailable($student->id, $ids);
        $subjects = CourseItem::query()
            ->where('itemable_type', CourseItem::EXAM)
            ->whereIn('itemable_id', $ids)
            ->with('course.subject:id,code,name')
            ->get()
            ->keyBy('itemable_id');

        return $exams->map(function (ExamSession $exam) use ($participants, $summaries, $retakeable, $student, $subjects) {
            $participant = $participants->get($exam->id);
            $status = isset($retakeable[$exam->id]) ? 'retake' : ($participant?->status ?? 'not_started');
            $summary = $summaries[$exam->id][$student->id] ?? null;
            $showScore = $exam->form->show_score_immediately || $exam->resultsReleased();
            $course = $subjects->get($exam->id)?->course;

            return [
                'id' => $exam->id,
                'title' => $exam->form->title,
                'description' => $exam->form->description,
                'questions_count' => (int) $exam->form->questions_count,
                'time_limit_minutes' => $this->timer->limitMinutes($exam),
                'status' => $status,
                // เผยแพร่ผลแล้ว: คนที่ยังไม่เริ่มสอบเข้าไม่ได้ เพราะเห็นเฉลยของเพื่อนได้แล้ว
                'closed' => $exam->resultsReleased() && $status === 'not_started',
                'score' => $summary && $summary['score'] !== null && $showScore ? $summary['score'] : null,
                'passed' => $summary && $showScore ? $summary['passed'] : null,
                'pass_score' => $exam->form->pass_score,
                'subject' => $course ? ['code' => $course->subject->code, 'course_id' => $course->id] : null,
            ];
        })->values();
    }
}
