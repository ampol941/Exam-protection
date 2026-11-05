<?php

namespace App\Services;

use App\Models\ExamSession;
use Illuminate\Support\Facades\DB;

/**
 * วิเคราะห์ความเหมือนของคำตอบระหว่างผู้เข้าสอบ (หาคู่ที่อาจลอกกัน) หลังสอบ
 *
 * สัญญาณที่ใช้ (ยิ่งหลายสัญญาณยิ่งน่าสงสัย):
 *  1. ตอบผิดเหมือนกัน (ปรนัย) มากกว่าที่ควรเป็นโดยบังเอิญ
 *     - โอกาสบังเอิญของแต่ละข้อคิดจาก "การเลือกตัวเลือกผิดของคนอื่นในห้อง" (ไม่นับคู่ที่กำลังตรวจ)
 *       ข้อที่มีตัวลวงยอดนิยม (ทั้งห้องผิดเหมือนกัน) จึงไม่ถูกนับว่าน่าสงสัย
 *     - ตัดสินด้วยความน่าจะเป็นจริงที่จะผิดเหมือนกันได้มากขนาดนี้โดยบังเอิญ (Poisson-binomial)
 *       แล้วคูณจำนวนคู่ที่เปรียบเทียบ (Bonferroni) ห้องใหญ่ = เกณฑ์เข้มขึ้นเอง ไม่แจ้งผิดเพราะสุ่มเจอ
 *  2. ข้อเขียนเหมือนกันทุกตัวอักษร (ที่ไม่ใช่เฉลย และยาวพอ) — ยิ่งไม่ค่อยมีคนตอบแบบนี้ ยิ่งหนัก
 *  3. ตอบ "ผิดเหมือนกัน/ข้อเขียนเหมือนกัน" ในเวลาไล่เลี่ยกัน (ภายใน NEAR_TIME_SECONDS)
 *     (คำตอบที่ถูกตรงกันในเวลาใกล้กันเป็นเรื่องปกติ จึงไม่นับ)
 *     ฟอร์มที่ปิดการสลับข้อ ทุกคนทำข้อเดียวกันในเวลาใกล้กันอยู่แล้ว สัญญาณนี้จึงแจ้งเตือนเองไม่ได้
 *
 * ข้อจำกัด: ถ้าลอกคนละเวลา (เช่น จากรูปแคปหน้าจอ) และลอกข้อผิดไม่มาก จะแยกจากความบังเอิญได้ยาก
 * การไม่ถูกแจ้งเตือนจึงไม่ได้แปลว่าไม่ได้ลอก
 *
 * ผลลัพธ์เป็นเพียง "ข้อสังเกต" ให้ครูตรวจสอบต่อ ไม่ใช่หลักฐานการทุจริต
 */
class AnswerSimilarityService
{
    public const NEAR_TIME_SECONDS = 20;
    public const MIN_TEXT_LENGTH = 8;
    /** น้ำหนักข้อเขียนขั้นต่ำที่จะแจ้งเตือน: 0.5 = ข้อความที่มีคนตอบเหมือนกันไม่เกิน 4 คน (คำตอบที่หลายคนตอบตรงกันไม่นับ) */
    public const MIN_TEXT_WEIGHT = 0.5;
    public const MAX_PAIRS = 100;

    public function analyze(ExamSession $exam): array
    {
        $exam->loadMissing('form');

        $questions = $exam->form->questions()->with('choices')->orderBy('order')->get()->keyBy('id');
        $choiceText = [];
        $correctChoice = [];
        foreach ($questions as $q) {
            foreach ($q->choices as $c) {
                $choiceText[$c->id] = $c->choice_text;
                if ($c->is_correct) {
                    $correctChoice[$q->id] = $c->id;
                }
            }
        }

        $participants = $exam->participants()
            ->whereIn('status', ['started', 'paused', 'finished', 'banned'])
            ->get(['id', 'name', 'number', 'room', 'status', 'score'])
            ->keyBy('id');

        // คำตอบทั้งหมดของรอบสอบ: [participant][question] = [choice, text, at]
        $rows = DB::table('exam_participant_questions')
            ->whereIn('participant_id', $participants->keys())
            ->select('participant_id', 'question_id', 'question_choice_id', 'question_answer', 'answered_at')
            ->get();

        $answers = [];
        $wrongChoiceCounts = []; // [question][choice] = จำนวนคนที่เลือกตัวเลือกผิดนี้
        $textCounts = [];        // [question][normalized text] = จำนวนคนที่ตอบข้อความนี้

        foreach ($rows as $r) {
            $q = $questions->get($r->question_id);
            if (!$q) {
                continue;
            }
            $type = GradingService::questionType($q);
            $at = $r->answered_at ? strtotime((string) $r->answered_at) : null;

            if ($type === 'choice') {
                if (!$r->question_choice_id) {
                    continue;
                }
                $wrong = ($correctChoice[$q->id] ?? null) !== $r->question_choice_id;
                $answers[$r->participant_id][$q->id] = ['type' => 'choice', 'value' => $r->question_choice_id, 'wrong' => $wrong, 'at' => $at];
                if ($wrong) {
                    $wrongChoiceCounts[$q->id][$r->question_choice_id] = ($wrongChoiceCounts[$q->id][$r->question_choice_id] ?? 0) + 1;
                }
            } else {
                $norm = $this->normalizeText($r->question_answer);
                if ($norm === '') {
                    continue;
                }
                $isKey = GradingService::isExactMatch($r->question_answer, $q->question_answer);
                $answers[$r->participant_id][$q->id] = ['type' => 'answer', 'value' => $norm, 'raw' => $r->question_answer, 'key' => $isKey, 'at' => $at];
                $textCounts[$q->id][$norm] = ($textCounts[$q->id][$norm] ?? 0) + 1;
            }
        }

        $optionCount = [];
        foreach ($questions as $q) {
            $optionCount[$q->id] = max(2, $q->choices->count());
        }

        $ids = array_keys($answers);
        $pairs = [];
        $pairCount = max(1, intdiv(count($ids) * (count($ids) - 1), 2));
        $questionsShuffled = (bool) $exam->form->shuffle_questions;

        for ($i = 0; $i < count($ids); $i++) {
            for ($j = $i + 1; $j < count($ids); $j++) {
                $a = $ids[$i];
                $b = $ids[$j];
                $pair = $this->comparePair($answers[$a], $answers[$b], $wrongChoiceCounts, $optionCount, $textCounts, $pairCount, $questionsShuffled);
                if (!$pair['level']) {
                    continue;
                }

                $pa = $participants->get($a);
                $pb = $participants->get($b);
                $pairs[] = [
                    'a' => $pa->only(['id', 'name', 'number', 'room', 'status']) + ['score' => $pa->score !== null ? (float) $pa->score : null],
                    'b' => $pb->only(['id', 'name', 'number', 'room', 'status']) + ['score' => $pb->score !== null ? (float) $pb->score : null],
                    'same_room' => trim((string) $pa->room) !== '' && trim((string) $pa->room) === trim((string) $pb->room),
                ] + $pair + [
                    'evidence' => $this->evidence($pair['evidence_keys'], $answers[$a], $answers[$b], $questions, $choiceText),
                ];
            }
        }

        usort($pairs, fn ($x, $y) => $y['score'] <=> $x['score']);
        $pairs = array_slice($pairs, 0, self::MAX_PAIRS);
        foreach ($pairs as &$p) {
            unset($p['evidence_keys']);
        }
        unset($p);

        return [
            'participants_analyzed' => count($ids),
            'questions' => $questions->count(),
            'has_timing' => $rows->contains(fn ($r) => $r->answered_at !== null),
            'pairs' => $pairs,
        ];
    }

    /**
     * โอกาสที่คนสองคนที่ผิดข้อนี้ทั้งคู่จะเลือกตัวเลือกผิดเดียวกันโดยบังเอิญ
     * = Σ n(n-1) / W(W-1) จากตัวเลือกผิดของ "คนอื่น" ในห้อง (ตัดคู่ที่ตรวจออก กันการลอกทำให้ตัวลวงดูยอดนิยมเอง)
     */
    private function chanceSameWrong(array $counts, string $choiceA, string $choiceB, int $options): float
    {
        $counts[$choiceA] = ($counts[$choiceA] ?? 0) - 1;
        $counts[$choiceB] = ($counts[$choiceB] ?? 0) - 1;
        $counts = array_filter($counts, fn ($n) => $n > 0);
        $total = array_sum($counts);

        if ($total < 3) {
            // ข้อมูลจากคนอื่นน้อย: สมมติว่าตัวเลือกผิดถูกเลือกเท่าๆ กัน
            return 1 / max(1, $options - 1);
        }

        // ตัวประมาณแบบไม่เอนเอียง: โอกาสที่สุ่มคนอื่น 2 คน (ไม่ซ้ำกัน) แล้วเลือกตัวเลือกผิดเดียวกัน
        // (สูตร Σ(สัดส่วน)^2 จะสูงเกินจริงเมื่อมีคนผิดข้อนั้นน้อย)
        $p = array_sum(array_map(fn ($n) => $n * ($n - 1), $counts)) / ($total * ($total - 1));
        // กันค่าสุดโต่ง (เช่น คนอื่นผิดข้อเดียวกันหมด) ไม่ให้ 0 หรือ 1 พอดี
        return min(0.95, max(0.05, $p));
    }

    /**
     * P(X >= k) เมื่อ X = จำนวนข้อที่ผิดเหมือนกัน และแต่ละข้อมีโอกาสบังเอิญ p_i ต่างกัน (Poisson-binomial)
     */
    private function tailProbability(array $ps, int $k): float
    {
        if ($k <= 0) {
            return 1.0;
        }
        $dp = [1.0];
        foreach ($ps as $p) {
            $next = array_fill(0, count($dp) + 1, 0.0);
            foreach ($dp as $j => $v) {
                $next[$j] += $v * (1 - $p);
                $next[$j + 1] += $v * $p;
            }
            $dp = $next;
        }

        return min(1.0, array_sum(array_slice($dp, $k)));
    }

    private function comparePair(array $a, array $b, array $wrongChoiceCounts, array $optionCount, array $textCounts, int $pairCount, bool $questionsShuffled): array
    {
        $common = array_intersect_key($a, $b);

        $agree = 0;
        $bothWrong = 0;
        $sameWrong = 0;
        $expectedSameWrong = 0.0;
        $variance = 0.0;
        $chances = [];
        $identicalText = 0;
        $identicalTextWeight = 0.0;
        $nearTime = 0;
        $keys = ['same_wrong' => [], 'identical_text' => [], 'near_time' => []];

        foreach ($common as $qid => $x) {
            $y = $b[$qid];
            $same = $x['value'] === $y['value'];
            $suspiciousMatch = false;
            if ($same) {
                $agree++;
            }

            if ($x['type'] === 'choice') {
                if ($x['wrong'] && $y['wrong']) {
                    $bothWrong++;
                    $p = $this->chanceSameWrong($wrongChoiceCounts[$qid] ?? [], $x['value'], $y['value'], $optionCount[$qid] ?? 4);
                    $expectedSameWrong += $p;
                    $variance += $p * (1 - $p);
                    $chances[] = $p;
                    if ($same) {
                        $sameWrong++;
                        // ตัวลวงยอดนิยม (โอกาสบังเอิญ >= 50%) ไม่นับเป็นสัญญาณเรื่องเวลา
                        $suspiciousMatch = $p < 0.5;
                        $keys['same_wrong'][] = $qid;
                    }
                }
            } elseif ($same && !$x['key'] && mb_strlen($x['value']) >= self::MIN_TEXT_LENGTH) {
                $identicalText++;
                $suspiciousMatch = true;
                // ข้อความที่หลายคนตอบเหมือนกัน (เช่น วลีทั่วไป) มีน้ำหนักน้อยลง
                $sharedBy = $textCounts[$qid][$x['value']] ?? 2;
                $identicalTextWeight += $sharedBy <= 2 ? 1.0 : 2.0 / $sharedBy;
                $keys['identical_text'][] = $qid;
            }

            // นับเวลาไล่เลี่ยกันเฉพาะคำตอบที่เหมือนกันแบบน่าสงสัย (ผิดเหมือนกัน / ข้อเขียนเหมือนกัน)
            if ($suspiciousMatch && $x['at'] && $y['at'] && abs($x['at'] - $y['at']) <= self::NEAR_TIME_SECONDS) {
                $nearTime++;
                $keys['near_time'][] = $qid;
            }
        }

        $z = ($sameWrong - $expectedSameWrong) / sqrt(max($variance, 0.25));

        // คำนวณความน่าจะเป็นจริงเฉพาะคู่ที่ผิดเหมือนกันเกินคาดพอสมควร (ประหยัดเวลาเมื่อห้องใหญ่)
        $chance = ($sameWrong >= 3 && $z >= 1.5) ? $this->tailProbability($chances, $sameWrong) : 1.0;
        // ปรับตามจำนวนคู่ที่เปรียบเทียบทั้งห้อง = จำนวนคู่ที่คาดว่าจะผิดเหมือนกันได้ขนาดนี้โดยบังเอิญ
        // (ไม่ clamp ที่ 1 เพราะใช้เกณฑ์ <= 1; คู่ที่ไม่ผ่านการคัดกรองถือว่าไม่น่าสงสัย = INF)
        $adjusted = $chance < 1 ? $chance * $pairCount : INF;

        $score = max(0, -log10(max(min($adjusted, 1.0), 1e-12))) + 2 * $identicalTextWeight + 0.5 * $nearTime;

        // adjusted = จำนวนคู่ที่คาดว่าจะผิดเหมือนกันได้ขนาดนี้โดยบังเอิญทั้งห้อง
        //   <= 0.01 : แทบเป็นไปไม่ได้โดยบังเอิญ → น่าสงสัยมาก
        //   <= 1    : ทั้งห้องคาดว่าจะเจอแบบนี้โดยบังเอิญไม่ถึง 1 คู่ → ควรตรวจสอบ
        $level = null;
        if (
            ($sameWrong >= 4 && $adjusted <= 0.01)
            || $identicalTextWeight >= 2
            || ($sameWrong >= 3 && $adjusted <= 1 && $identicalTextWeight >= self::MIN_TEXT_WEIGHT)
        ) {
            $level = 'high';
        } elseif (
            ($sameWrong >= 3 && $adjusted <= 1)
            || $identicalTextWeight >= self::MIN_TEXT_WEIGHT
            || ($questionsShuffled && $nearTime >= 3)
        ) {
            $level = 'medium';
        }

        return [
            'level' => $level,
            'score' => round($score, 2),
            'z' => round($z, 2),
            // โอกาสที่คู่ "ใดๆ" ในห้องจะผิดเหมือนกันได้ขนาดนี้โดยบังเอิญ (ยิ่งน้อยยิ่งน่าสงสัย)
            'chance' => $chance < 1 ? (float) sprintf('%.3g', $chance) : null,
            'chance_adjusted' => $chance < 1 ? (float) sprintf('%.3g', min($adjusted, 1e6)) : null,
            'common_answered' => count($common),
            'agree' => $agree,
            'agree_ratio' => count($common) > 0 ? round($agree / count($common), 2) : 0,
            'both_wrong' => $bothWrong,
            'same_wrong' => $sameWrong,
            'expected_same_wrong' => round($expectedSameWrong, 1),
            'identical_text' => $identicalText,
            'near_time' => $nearTime,
            'evidence_keys' => $keys,
        ];
    }

    private function evidence(array $keys, array $a, array $b, $questions, array $choiceText): array
    {
        $byQuestion = [];
        foreach ($keys as $kind => $qids) {
            foreach ($qids as $qid) {
                $byQuestion[$qid][] = $kind;
            }
        }

        $items = [];
        foreach ($byQuestion as $qid => $kinds) {
            $q = $questions->get($qid);
            $x = $a[$qid];
            $y = $b[$qid];
            $label = fn ($ans) => $ans['type'] === 'choice' ? ($choiceText[$ans['value']] ?? '-') : $ans['raw'];

            $items[] = [
                'order' => (int) $q->order,
                'question' => mb_strimwidth(strip_tags((string) $q->question_text), 0, 160, '…'),
                'type' => $x['type'],
                'kinds' => $kinds,
                'a_answer' => $label($x),
                'b_answer' => $label($y),
                'time_diff' => $x['at'] && $y['at'] ? abs($x['at'] - $y['at']) : null,
            ];
        }

        usort($items, fn ($p, $q) => $p['order'] <=> $q['order']);

        return $items;
    }

    private function normalizeText(?string $text): string
    {
        if ($text === null) {
            return '';
        }

        return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $text)));
    }
}
