<?php

namespace App\Services;

use App\Models\ExamParticipant;
use App\Models\ExamSession;
use Carbon\CarbonInterface;

/**
 * คำนวณเวลาสอบของผู้เข้าสอบแต่ละคน
 *
 * เส้นตาย = started_at + เวลาสอบของฟอร์ม + เวลาที่ครูเพิ่ม (ทั้งรอบ + รายคน รวมไม่เกิน MAX_EXTRA_MINUTES)
 * ค่าทั้งหมดคำนวณสดทุกครั้ง: ครูแก้เวลาสอบหรือเพิ่มเวลาแล้วมีผลทันที
 */
class ExamTimeService
{
    public const DEFAULT_LIMIT_MINUTES = 60;
    public const MAX_EXTRA_MINUTES = 30;
    public const MIN_LIMIT_MINUTES = 1;
    public const MAX_LIMIT_MINUTES = 600;

    /** ลดเวลาสอบระหว่างสอบได้ ถ้าผู้เข้าสอบทุกคนยังเหลือเวลาอย่างน้อยเท่านี้ */
    public const MIN_MINUTES_LEFT_AFTER_REDUCTION = 5;

    /**
     * เวลาผ่อนผันหลังหมดเวลา: คำตอบที่ค้างอยู่ในเครื่องตอนเน็ตหลุด (เก็บใน localStorage)
     * ยังส่งเข้ามาบันทึกได้ภายในช่วงนี้ หลังจากนั้น server ปิดการสอบและไม่รับคำตอบเพิ่ม
     */
    public const GRACE_SECONDS = 180;

    public function limitMinutes(ExamSession $exam): int
    {
        $exam->loadMissing('form');

        return (int) ($exam->form->time_limit_minutes ?? self::DEFAULT_LIMIT_MINUTES);
    }

    /**
     * จำนวนผู้เข้าสอบที่จะเหลือเวลาน้อยเกินไปถ้าลดเวลาสอบเป็น $newLimit นาที
     * ไม่นับคนที่เลยเส้นตายเดิมไปแล้ว (เช่น ปิดหน้าจอหนีไป) เพราะการลดเวลาไม่กระทบคนกลุ่มนี้
     */
    public function studentsCutShortBy(ExamSession $exam, int $newLimit): int
    {
        if ($newLimit >= $this->limitMinutes($exam)) {
            return 0;
        }

        $earliestAllowed = now()->addMinutes(self::MIN_MINUTES_LEFT_AFTER_REDUCTION);

        return $exam->participants()
            ->whereIn('status', ['started', 'paused'])
            ->whereNotNull('started_at')
            ->get()
            ->filter(function (ExamParticipant $participant) use ($exam, $newLimit, $earliestAllowed) {
                $minutes = $newLimit + $this->effectiveExtraMinutes($participant, $exam);

                return !$this->isOverdue($participant, $exam)
                    && $participant->started_at->copy()->addMinutes($minutes)->lessThan($earliestAllowed);
            })
            ->count();
    }

    public function cutShortMessage(int $count): string
    {
        return "ลดเวลาไม่ได้: ผู้เข้าสอบ {$count} คนจะเหลือเวลาไม่ถึง " . self::MIN_MINUTES_LEFT_AFTER_REDUCTION . ' นาที';
    }

    /**
     * เวลาที่ได้เพิ่มจริงของผู้เข้าสอบคนนี้ (ทั้งรอบ + รายคน แต่ไม่เกิน 30 นาที)
     */
    public function effectiveExtraMinutes(ExamParticipant $participant, ExamSession $exam): int
    {
        return min(
            self::MAX_EXTRA_MINUTES,
            (int) $exam->extra_minutes + (int) $participant->extra_minutes
        );
    }

    /**
     * เพิ่มเวลาให้ผู้เข้าสอบคนนี้ได้อีกกี่นาที
     */
    public function remainingExtensionMinutes(ExamParticipant $participant, ExamSession $exam): int
    {
        return max(0, self::MAX_EXTRA_MINUTES - $this->effectiveExtraMinutes($participant, $exam));
    }

    /**
     * เพิ่มเวลาให้ทั้งรอบสอบได้อีกกี่นาที
     */
    public function remainingExamExtensionMinutes(ExamSession $exam): int
    {
        return max(0, self::MAX_EXTRA_MINUTES - (int) $exam->extra_minutes);
    }

    public function deadline(ExamParticipant $participant, ExamSession $exam): ?CarbonInterface
    {
        if (!$participant->started_at) {
            return null;
        }

        $minutes = $this->limitMinutes($exam) + $this->effectiveExtraMinutes($participant, $exam);

        return $participant->started_at->copy()->addMinutes($minutes);
    }

    /**
     * หมดเวลาแล้วหรือยัง ($graceSeconds = เวลาผ่อนผันหลังเส้นตาย)
     */
    public function isOverdue(ExamParticipant $participant, ExamSession $exam, int $graceSeconds = 0): bool
    {
        $deadline = $this->deadline($participant, $exam);

        return $deadline !== null && now()->greaterThan($deadline->copy()->addSeconds($graceSeconds));
    }

    /**
     * สถานะที่ยังนับเวลาอยู่ (กำลังสอบ / ถูกพักเพราะสงสัยว่าโกง)
     */
    public function isInProgress(ExamParticipant $participant): bool
    {
        return in_array($participant->status, ['started', 'paused'], true);
    }
}
