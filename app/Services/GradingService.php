<?php

namespace App\Services;

use App\Models\ExamParticipant;
use App\Models\ExamParticipantQuestion;
use App\Models\Question;

/**
 * ตัดสินผลรายข้อและคะแนนรวม (ใช้ที่เดียวทั้งระบบ: ส่งข้อสอบ, หน้าผล/เฉลย, หน้าตรวจ, Excel)
 *
 * ปรนัย: เลือกตัวเลือกที่ถูก = เต็ม, เลือกผิด/ไม่ตอบ = 0 (นับเป็นผิด)
 * อัตนัย: ครูให้คะแนนแล้ว → ใช้คะแนนที่ครูให้ (ทับผลอัตโนมัติ)
 *         ยังไม่ตรวจ → ตรงเฉลยทุกตัวอักษร (ไม่สนตัวพิมพ์/ช่องว่างหัวท้าย) = เต็ม, ไม่ตรง = 0 และรอครูตรวจ
 */
class GradingService
{
    public const CORRECT = 'correct';
    public const WRONG = 'wrong';
    public const PARTIAL = 'partial';
    public const PENDING = 'pending';
    public const UNANSWERED = 'unanswered';

    public static function questionType(Question $question): string
    {
        return $question->question_type instanceof \BackedEnum
            ? $question->question_type->value
            : (string) $question->question_type;
    }

    public static function isExactMatch(?string $studentAnswer, ?string $correctAnswer): bool
    {
        if ($studentAnswer === null || $correctAnswer === null || trim($correctAnswer) === '') {
            return false;
        }

        return mb_strtolower(trim($studentAnswer)) === mb_strtolower(trim($correctAnswer));
    }

    /**
     * @return array{status: string, points: float, max: float, graded: bool, auto_correct: bool}
     */
    public function grade(ExamParticipantQuestion $pq, Question $question): array
    {
        $max = (float) $question->point;

        if (self::questionType($question) === 'choice') {
            if (!$pq->question_choice_id) {
                return $this->result(self::UNANSWERED, 0, $max);
            }

            $choice = $question->relationLoaded('choices')
                ? $question->choices->firstWhere('id', $pq->question_choice_id)
                : $question->choices()->find($pq->question_choice_id);

            return $choice && $choice->is_correct
                ? $this->result(self::CORRECT, $max, $max)
                : $this->result(self::WRONG, 0, $max);
        }

        $answer = $pq->question_answer;
        $autoCorrect = self::isExactMatch($answer, $question->question_answer);

        if ($pq->awarded_points !== null) {
            $points = min($max, max(0, (float) $pq->awarded_points));
            $status = $points >= $max ? self::CORRECT : ($points <= 0 ? self::WRONG : self::PARTIAL);

            return $this->result($status, $points, $max, graded: true, autoCorrect: $autoCorrect);
        }

        if ($answer === null || trim($answer) === '') {
            return $this->result(self::UNANSWERED, 0, $max);
        }

        return $autoCorrect
            ? $this->result(self::CORRECT, $max, $max, autoCorrect: true)
            : $this->result(self::PENDING, 0, $max);
    }

    /**
     * คะแนนรวมของผู้เข้าสอบ
     *
     * @return array{score: float, total: float, correct: int, wrong: int, partial: int, pending: int}
     */
    public function score(ExamParticipant $participant): array
    {
        $items = $participant->questions()->with('question.choices')->get();

        $summary = ['score' => 0.0, 'total' => 0.0, 'correct' => 0, 'wrong' => 0, 'partial' => 0, 'pending' => 0];

        foreach ($items as $pq) {
            if (!$pq->question) {
                continue;
            }

            $g = $this->grade($pq, $pq->question);
            $summary['score'] += $g['points'];
            $summary['total'] += $g['max'];

            match ($g['status']) {
                self::CORRECT => $summary['correct']++,
                self::PARTIAL => $summary['partial']++,
                self::PENDING => $summary['pending']++,
                default => $summary['wrong']++, // ผิด หรือ ไม่ตอบ
            };
        }

        $summary['score'] = round($summary['score'], 2);
        $summary['total'] = round($summary['total'], 2);

        return $summary;
    }

    /**
     * จำนวนคำตอบอัตนัยที่ยังรอครูตรวจในรอบสอบ (เฉพาะคนที่ส่งแล้ว, ไม่ตรงเฉลย, ยังไม่ให้คะแนน)
     */
    public function pendingCountForExam(string $examId): int
    {
        return \Illuminate\Support\Facades\DB::table('exam_participant_questions as epq')
            ->join('exam_participants as p', 'p.id', '=', 'epq.participant_id')
            ->join('questions as q', 'q.id', '=', 'epq.question_id')
            ->where('p.exam_session_id', $examId)
            ->where('p.status', 'finished')
            ->where('q.question_type', 'answer')
            ->whereNull('epq.awarded_points')
            ->whereNotNull('epq.question_answer')
            ->whereRaw("TRIM(epq.question_answer) <> ''")
            ->where(function ($w) {
                $w->whereNull('q.question_answer')
                    ->orWhereRaw('LOWER(TRIM(epq.question_answer)) <> LOWER(TRIM(q.question_answer))');
            })
            ->count();
    }

    private function result(string $status, float $points, float $max, bool $graded = false, bool $autoCorrect = false): array
    {
        return [
            'status' => $status,
            'points' => round($points, 2),
            'max' => $max,
            'graded' => $graded,
            'auto_correct' => $autoCorrect,
        ];
    }
}
