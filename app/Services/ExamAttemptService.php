<?php

namespace App\Services;

use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Form;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * สอบแก้: นักเรียนหนึ่งคนมีได้หลายรอบ (exam_participants.attempt) ในข้อสอบเดียว
 *
 * คะแนนที่ใช้ = ค่าที่มากกว่าระหว่าง คะแนนรอบแรก กับ คะแนนสอบแก้ที่ถูกจำกัดไม่เกินเกณฑ์ผ่าน
 *   รอบแรก 5, สอบแก้ 9, เกณฑ์ 6 → 6 / รอบแรก 5, สอบแก้ 4 → 5 (ไม่ลดลง)
 * ข้อสอบที่ไม่ได้ตั้งเกณฑ์ผ่าน (pass_score = null) ไม่มีสอบแก้ และใช้คะแนนรอบแรก
 */
class ExamAttemptService
{
    public function __construct(private GradingService $grading) {}

    /**
     * @param  iterable<object{attempt: int, status: string, score: mixed}>  $attempts
     */
    public static function effectiveScore(iterable $attempts, ?float $passScore): ?float
    {
        $best = null;
        foreach ($attempts as $a) {
            if ($a->status !== 'finished' || $a->score === null) {
                continue;
            }
            $score = (float) $a->score;
            if ((int) $a->attempt > 1) {
                if ($passScore === null) {
                    continue;
                }
                $score = min($score, $passScore);
            }
            $best = $best === null ? $score : max($best, $score);
        }

        return $best === null ? null : round($best, 2);
    }

    public static function passed(?float $effective, ?float $passScore): ?bool
    {
        if ($effective === null || $passScore === null) {
            return null;
        }

        return $effective >= $passScore;
    }

    /**
     * ทุกรอบของนักเรียนหนึ่งคน เรียงรอบแรกก่อน
     *
     * @return Collection<int, ExamParticipant>
     */
    public function attempts(ExamSession $exam, int $studentId): Collection
    {
        return $exam->participants()->where('student_id', $studentId)->orderBy('attempt')->get();
    }

    /**
     * สอบแก้ได้ไหม คืนเหตุผลถ้าไม่ได้ (null = สอบแก้ได้)
     *
     * @param  Collection<int, ExamParticipant>  $attempts
     */
    public function retakeBlocker(ExamSession $exam, Collection $attempts): ?string
    {
        $form = $exam->form;
        $latest = $attempts->last();

        if (! $form || $form->pass_score === null) {
            return 'ข้อสอบนี้ไม่มีสอบแก้';
        }
        if (! $latest || $latest->student_id === null) {
            return 'สอบแก้ได้เฉพาะผู้ที่เข้าสอบด้วยบัญชีนักเรียน';
        }
        if ($latest->status !== 'finished') {
            return 'ต้องส่งข้อสอบรอบล่าสุดก่อน';
        }
        if (! $exam->retakeOpen()) {
            return 'อาจารย์ยังไม่เปิดสอบแก้';
        }
        // ข้อเขียนที่ยังไม่ได้ตรวจ ทำให้ยังไม่รู้ว่าผ่านหรือไม่
        if ($attempts->contains(fn (ExamParticipant $p) => $p->status === 'finished' && $this->grading->score($p)['pending'] > 0)) {
            return 'รออาจารย์ตรวจข้อเขียนให้ครบก่อน';
        }
        if (self::passed(self::effectiveScore($attempts, $form->pass_score), $form->pass_score)) {
            return 'คุณสอบผ่านแล้ว';
        }
        if ($attempts->count() - 1 >= (int) $form->max_retakes) {
            return 'ใช้สิทธิ์สอบแก้ครบแล้ว';
        }

        return null;
    }

    /**
     * คะแนนที่ใช้ของหลายข้อสอบและหลายคนพร้อมกัน (สมุดคะแนน หน้าหลักนักเรียน)
     *
     * @param  iterable<string>  $examIds
     * @param  iterable<int>  $studentIds
     * @return array<string, array<int, array{score: ?float, passed: ?bool, latest_status: string, attempts: int}>>
     */
    public function summaries(iterable $examIds, iterable $studentIds): array
    {
        $examIds = collect($examIds)->filter()->values();
        $studentIds = collect($studentIds)->values();
        if ($examIds->isEmpty() || $studentIds->isEmpty()) {
            return [];
        }

        $passScores = DB::table('exam_sessions')->join('forms', 'forms.id', '=', 'exam_sessions.form_id')
            ->whereIn('exam_sessions.id', $examIds)->pluck('forms.pass_score', 'exam_sessions.id');

        $result = [];
        ExamParticipant::query()
            ->whereIn('exam_session_id', $examIds)
            ->whereIn('student_id', $studentIds)
            ->orderBy('attempt')
            ->get(['exam_session_id', 'student_id', 'attempt', 'status', 'score'])
            ->groupBy(fn ($p) => $p->exam_session_id.'|'.$p->student_id)
            ->each(function (Collection $attempts) use (&$result, $passScores) {
                $first = $attempts->first();
                $pass = $passScores[$first->exam_session_id] ?? null;
                $pass = $pass === null ? null : (float) $pass;
                $score = self::effectiveScore($attempts, $pass);

                $result[$first->exam_session_id][$first->student_id] = [
                    'score' => $score,
                    'passed' => self::passed($score, $pass),
                    'latest_status' => $attempts->last()->status,
                    'attempts' => $attempts->count(),
                ];
            });

        return $result;
    }

    /**
     * ข้อสอบที่นักเรียนคนนี้กดสอบแก้ได้ตอนนี้ (ตรวจเงื่อนไขเดียวกับตอนกดจริง)
     *
     * @param  iterable<string>  $examIds
     * @return array<string, true>
     */
    public function retakeAvailable(int $studentId, iterable $examIds): array
    {
        $exams = ExamSession::with('form')
            ->whereIn('id', collect($examIds)->all())
            ->whereNotNull('retake_opened_at')
            ->whereHas('form', fn ($q) => $q->whereNotNull('pass_score'))
            ->get();

        $available = [];
        foreach ($exams as $exam) {
            $attempts = $this->attempts($exam, $studentId);
            if ($attempts->isNotEmpty() && $this->retakeBlocker($exam, $attempts) === null) {
                $available[$exam->id] = true;
            }
        }

        return $available;
    }

    public static function attemptLabel(int $attempt): string
    {
        return $attempt <= 1 ? 'รอบแรก' : 'สอบแก้ครั้งที่ '.($attempt - 1);
    }

    /**
     * ฟอร์มนี้มีสอบแก้ไหม
     */
    public static function enabled(?Form $form): bool
    {
        return $form !== null && $form->pass_score !== null && (int) $form->max_retakes > 0;
    }
}
