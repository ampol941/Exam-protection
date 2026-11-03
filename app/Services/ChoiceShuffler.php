<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Random\Engine\Mt19937;
use Random\Randomizer;

/**
 * สลับลำดับตัวเลือกของข้อสอบแยกตามผู้เข้าสอบ เพื่อกันการลอกคำตอบจากคนที่นั่งข้างกัน
 *
 * - ใช้ seed จาก (participant id + question id) จึงได้ลำดับเดิมทุกครั้งที่รีเฟรช
 *   และไม่ต้องเก็บลำดับลงฐานข้อมูล
 * - การตรวจคำตอบใช้ choice id เสมอ ลำดับที่แสดงจึงไม่มีผลต่อคะแนน
 */
class ChoiceShuffler
{
    /**
     * ตัวเลือกที่ต้องอยู่ท้ายสุดเสมอ เช่น "ถูกทุกข้อ", "ไม่มีข้อใดถูก", "All of the above"
     */
    private const PINNED_PATTERNS = [
        '/(ถูก|ผิด)\s*(ทุก\s*ข้อ|ทั้ง\s*หมด)/u',
        '/ทุก\s*ข้อ\s*(ที่)?\s*กล่าว\s*มา/u',
        '/^\s*(ไม่มี\s*ข้อ\s*ใด|ไม่มี\s*ข้อ\s*ถูก|ไม่มี\s*คำตอบ\s*ที่\s*ถูก)/u',
        '/^\s*(ทั้ง\s*หมด|ทุก\s*ข้อ)\s*$/u',
        '/\b(all|none|neither)\s+of\s+(the\s+)?(above|these)\b/i',
    ];

    /**
     * ตัวเลือกที่อ้างถึงตัวเลือกอื่นตามตำแหน่ง เช่น "ก และ ข ถูก", "ข้อ 1 และ 3", "Both A and B"
     * ถ้าเจอในข้อใด จะไม่สลับข้อนั้นเลย เพราะความหมายจะเพี้ยน
     */
    private const POSITIONAL_REFERENCE_PATTERNS = [
        '/(^|\s|ข้อ\s*)[ก-ง]\s*(,|และ|หรือ|กับ|&)\s*(ข้อ\s*)?[ก-ง](\s|$|\.|,)/u',
        '/ข้อ\s*[1-9]\s*(,|และ|หรือ|กับ|&)\s*(ข้อ\s*)?[1-9]/u',
        '/\bboth\s+[a-d]\s+and\s+[a-d]\b/i',
        '/(^|\s)[a-d]\s*(,|and|or|&)\s*[a-d](\s|$|\.|,)/i',
    ];

    /**
     * @param  Collection  $choices  collection ของ QuestionChoice (ลำดับต้นฉบับ)
     */
    public function shuffle(Collection $choices, string $participantId, string $questionId): Collection
    {
        if ($choices->count() < 2 || $this->hasPositionalReference($choices)) {
            return $choices->values();
        }

        [$pinned, $movable] = $choices->partition(fn ($c) => $this->isPinned((string) $c->choice_text));

        if ($movable->count() < 2) {
            return $choices->values();
        }

        $randomizer = new Randomizer(new Mt19937(crc32($participantId . '|' . $questionId)));
        $shuffled = $randomizer->shuffleArray($movable->values()->all());

        return collect($shuffled)->concat($pinned->values())->values();
    }

    private function isPinned(string $text): bool
    {
        foreach (self::PINNED_PATTERNS as $pattern) {
            if (preg_match($pattern, $text)) {
                return true;
            }
        }

        return false;
    }

    private function hasPositionalReference(Collection $choices): bool
    {
        return $choices->contains(function ($c) {
            foreach (self::POSITIONAL_REFERENCE_PATTERNS as $pattern) {
                if (preg_match($pattern, (string) $c->choice_text)) {
                    return true;
                }
            }

            return false;
        });
    }
}
