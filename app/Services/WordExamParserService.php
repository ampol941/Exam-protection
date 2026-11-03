<?php

namespace App\Services;

use Illuminate\Support\Str;
use ZipArchive;

class WordExamParserService
{
    /**
     * แปลงไฟล์ Word (.docx) เป็นโครงสร้างข้อสอบของระบบพร้อมรูปภาพประกอบ
     */
    public function parse(string $filePath): array
    {
        if (!file_exists($filePath)) {
            throw new \Exception('ไม่พบไฟล์ที่ระบุ');
        }

        $zip = new ZipArchive();
        if ($zip->open($filePath) !== true) {
            throw new \Exception('ไม่สามารถเปิดไฟล์ Word (.docx) ได้ กรุณาตรวจสอบว่าเป็นไฟล์ .docx ที่ถูกต้อง');
        }

        // 1. ดึงความสัมพันธ์ของไฟล์เพื่อแมปรูปภาพ (Relationships ทั้ง DrawingML และ VML)
        $relationships = $this->extractRelationships($zip);

        // 2. ดึงเนื้อหา document.xml
        $xmlContent = $zip->getFromName('word/document.xml');
        if (!$xmlContent) {
            $zip->close();
            throw new \Exception('ไม่พบเนื้อหาเอกสารในไฟล์ Word (word/document.xml)');
        }

        // 3. สกัด Paragraphs ทั้งหมดพร้อมคุณสมบัติตัวหนา, ไฮไลต์ และรูปภาพประกอบ
        $paragraphs = $this->extractParagraphs($xmlContent, $zip, $relationships);
        $zip->close();

        if (empty($paragraphs)) {
            throw new \Exception('ไม่พบข้อความในไฟล์เอกสาร Word นี้');
        }

        // 4. แปลง Paragraphs เป็นข้อสอบ (โจทย์, ตัวเลือก, เฉลย, คะแนน, รูปภาพ)
        return $this->parseParagraphsToExam($paragraphs);
    }

    private function extractRelationships(ZipArchive $zip): array
    {
        $rels = [];
        $relsContent = $zip->getFromName('word/_rels/document.xml.rels');
        if (!$relsContent) {
            return $rels;
        }

        // ดึง Relationships ด้วย Regex เพื่อความครอบคลุมทั้ง DrawingML และ VML
        if (preg_match_all('/<Relationship\s+[^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"/i', $relsContent, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $id = $m[1];
                $target = str_replace('\\', '/', $m[2]);
                $rels[$id] = $target;
            }
        }

        return $rels;
    }

    private function extractParagraphs(string $xmlContent, ZipArchive $zip, array $relationships): array
    {
        $paragraphs = [];
        $uploadDir = public_path('uploads/questions');
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }

        $dom = new \DOMDocument();
        libxml_use_internal_errors(true);
        $dom->loadXML($xmlContent, LIBXML_NOBLANKS);
        libxml_clear_errors();

        $xpath = new \DOMXPath($dom);
        $xpath->registerNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
        $xpath->registerNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
        $xpath->registerNamespace('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships');

        $pNodes = $xpath->query('//w:body//w:p');

        foreach ($pNodes as $p) {
            $pText = '';
            $isBold = false;
            $imageUrl = null;

            // ตรวจสอบ Runs (<w:r>)
            $rNodes = $xpath->query('.//w:r', $p);
            foreach ($rNodes as $r) {
                // เช็คตัวหนา (<w:b/> หรือ <w:b w:val="true"/>)
                $bNode = $xpath->query('.//w:rPr/w:b', $r);
                if ($bNode && $bNode->length > 0) {
                    $val = $bNode->item(0)->getAttribute('w:val');
                    if ($val === '' || $val === 'true' || $val === '1') {
                        $isBold = true;
                    }
                }

                // เช็คไฮไลต์ (<w:highlight/>)
                $hlNode = $xpath->query('.//w:rPr/w:highlight', $r);
                if ($hlNode && $hlNode->length > 0) {
                    $isBold = true;
                }

                // เช็คขีดเส้นใต้ (<w:u/>)
                $uNode = $xpath->query('.//w:rPr/w:u', $r);
                if ($uNode && $uNode->length > 0) {
                    $val = $uNode->item(0)->getAttribute('w:val');
                    if ($val !== 'none') {
                        $isBold = true;
                    }
                }

                // ดึงข้อความ <w:t>
                $tNodes = $xpath->query('.//w:t', $r);
                foreach ($tNodes as $t) {
                    $pText .= $t->nodeValue;
                }
            }

            // ตรวจสอบรูปภาพใน Paragraph ทั้งหมด (รองรับทั้ง DrawingML, VML ที่ก๊อปปี้มาวาง, และ Shape ทุกรูปแบบ)
            $pXml = $dom->saveXML($p);
            if (preg_match_all('/(?:embed|id|link)="([^"]+)"/i', $pXml, $matches)) {
                foreach ($matches[1] as $candidateId) {
                    if (!empty($relationships[$candidateId])) {
                        $target = $relationships[$candidateId];
                        $ext = strtolower(pathinfo($target, PATHINFO_EXTENSION));

                        if (in_array($ext, ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'])) {
                            $mediaPath = 'word/' . ltrim($target, '/');
                            if (!str_starts_with($mediaPath, 'word/media/')) {
                                $mediaPath = 'word/media/' . basename($target);
                            }

                            $imageContent = $zip->getFromName($mediaPath);
                            if (!$imageContent) {
                                $imageContent = $zip->getFromName($target) ?: $zip->getFromName('word/' . $target);
                            }

                            if ($imageContent) {
                                $filename = Str::uuid()->toString() . '.' . ($ext === 'jpeg' ? 'jpg' : $ext);
                                file_put_contents($uploadDir . '/' . $filename, $imageContent);
                                $imageUrl = '/uploads/questions/' . $filename;
                                break;
                            }
                        }
                    }
                }
            }

            $trimmedText = trim($pText);
            if ($trimmedText !== '' || $imageUrl !== null) {
                $paragraphs[] = [
                    'text' => $trimmedText,
                    'is_bold' => $isBold,
                    'image_url' => $imageUrl,
                ];
            }
        }

        return $paragraphs;
    }

    private function parseParagraphsToExam(array $paragraphs): array
    {
        $title = '';
        $description = '';
        $questions = [];
        $currentQuestion = null;
        $answerSheetMap = []; // สำหรับเฉลยที่อยู่ท้ายเอกสาร เช่น 1. ก  2. ข
        $pendingImage = null; // เก็บรูปภาพที่อาจถูกวางไว้ก่อนบรรทัดข้อคำถาม

        // ตรวจสอบหาท่อนเฉลยท้ายเอกสารก่อน (ถ้ามี)
        $answerSectionIndex = $this->findAnswerSectionIndex($paragraphs);
        if ($answerSectionIndex !== null) {
            $answerSheetMap = $this->parseAnswerSheet(array_slice($paragraphs, $answerSectionIndex));
            $paragraphs = array_slice($paragraphs, 0, $answerSectionIndex);
        }

        foreach ($paragraphs as $p) {
            $text = $p['text'];
            $isBold = $p['is_bold'];
            $imageUrl = $p['image_url'];

            // 1. ตรวจสอบว่าขึ้นต้นเป็นข้อคำถามใหม่หรือไม่ (เช่น "1. ", "ข้อ 1. ", "1) ", "1: ")
            if ($this->isQuestionLine($text)) {
                if ($currentQuestion !== null) {
                    $questions[] = $this->finalizeQuestion($currentQuestion, $answerSheetMap);
                }

                $parsedQ = $this->extractQuestionData($text);
                $assignedImage = $imageUrl ?: $pendingImage;
                $pendingImage = null;

                $currentQuestion = [
                    'order' => count($questions) + 1,
                    'text' => $parsedQ['text'],
                    'point' => $parsedQ['point'],
                    'description' => '',
                    'image_url' => $assignedImage,
                    'choices' => [],
                    'question_answer' => '',
                    'raw_q_num' => $parsedQ['num'],
                ];
                continue;
            }

            // ถ้ามีรูปโผล่มาในย่อหน้าที่ยังไม่ได้เริ่มคำถามข้อแรก เก็บไว้สำหรับคำถามข้อถัดไป
            if ($currentQuestion === null) {
                if ($imageUrl) {
                    $pendingImage = $imageUrl;
                } elseif ($title === '') {
                    $title = $text;
                } else {
                    $description .= ($description !== '' ? "\n" : '') . $text;
                }
                continue;
            }

            // ถ้ามีรูปภาพโผล่มาในคำถามปัจจุบัน (เช่น รูปคั่นระหว่างโจทย์และตัวเลือก)
            if ($imageUrl && empty($currentQuestion['image_url'])) {
                $currentQuestion['image_url'] = $imageUrl;
            }

            // 2. ตรวจสอบว่าเป็นบรรทัดเฉลยสำหรับข้อนี้หรือไม่ (เช่น "เฉลย: ข", "ตอบ ก", "Ans: C", "Answer: A")
            if ($this->isInlineAnswerLine($text)) {
                $answerVal = $this->extractInlineAnswer($text);
                $choiceIndex = $this->choiceLetterToIndex($answerVal);
                if ($choiceIndex !== null && isset($currentQuestion['choices'][$choiceIndex])) {
                    foreach ($currentQuestion['choices'] as &$c) {
                        $c['is_correct'] = false;
                    }
                    $currentQuestion['choices'][$choiceIndex]['is_correct'] = true;
                } else {
                    $currentQuestion['question_answer'] = $answerVal;
                }
                continue;
            }

            // 3. ตรวจสอบว่าเป็นตัวเลือกหรือไม่ (ทั้งแบบ 1 บรรทัด 1 ตัวเลือก และ 1 บรรทัดหลายตัวเลือก)
            $extractedChoices = $this->extractChoicesFromLine($text, $isBold);
            if (!empty($extractedChoices)) {
                foreach ($extractedChoices as $ch) {
                    $currentQuestion['choices'][] = $ch;
                }
                continue;
            }

            // 4. หากไม่ใช่ตัวเลือกและไม่ใช่ข้อใหม่ ให้ถือว่าเป็นข้อความโจทย์ต่อ หรือคำอธิบายเพิ่มเติม
            if (empty($currentQuestion['choices'])) {
                if ($text !== '') {
                    $currentQuestion['text'] .= ($currentQuestion['text'] !== '' ? "\n" : '') . $text;
                }
            } else {
                if ($text !== '') {
                    $currentQuestion['description'] .= ($currentQuestion['description'] !== '' ? "\n" : '') . $text;
                }
            }
        }

        if ($currentQuestion !== null) {
            $questions[] = $this->finalizeQuestion($currentQuestion, $answerSheetMap);
        }

        // สรุปสถิติ
        $choiceCount = 0;
        $answerCount = 0;
        $missingAnswerKeyCount = 0;
        $withImageCount = 0;

        foreach ($questions as $q) {
            if (!empty($q['image_url'])) {
                $withImageCount++;
            }
            if ($q['type'] === 'choice') {
                $choiceCount++;
                $hasCorrect = collect($q['choices'])->contains('is_correct', true);
                if (!$hasCorrect) {
                    $missingAnswerKeyCount++;
                }
            } else {
                $answerCount++;
            }
        }

        return [
            'title' => trim($title) ?: 'แบบทดสอบจากไฟล์ Word',
            'description' => trim($description),
            'questions' => $questions,
            'stats' => [
                'total' => count($questions),
                'choice_count' => $choiceCount,
                'answer_count' => $answerCount,
                'with_image_count' => $withImageCount,
                'missing_answer_key_count' => $missingAnswerKeyCount,
            ],
        ];
    }

    private function isQuestionLine(string $text): bool
    {
        return (bool) preg_match('/^\s*(?:ข้อที่|ข้อ)?\s*\d+[\.\:\)\s\-]+/iu', $text);
    }

    private function extractQuestionData(string $text): array
    {
        $num = null;
        $point = 1.0;

        if (preg_match('/^\s*(?:ข้อที่|ข้อ)?\s*(\d+)[\.\:\)\s\-]+(.*)$/ius', $text, $matches)) {
            $num = (int) $matches[1];
            $cleanText = trim($matches[2]);
        } else {
            $cleanText = $text;
        }

        // ตรวจหาคะแนนในโจทย์ เช่น (2 คะแนน), [1.5 คะแนน], (3 points)
        if (preg_match('/[\(\[]\s*(\d+(?:\.\d+)?)\s*(?:คะแนน|แต้ม|points?|pts?)\s*[\)\]]/iu', $cleanText, $pm)) {
            $point = (float) $pm[1];
        }

        return [
            'num' => $num,
            'text' => $cleanText,
            'point' => $point > 0 ? $point : 1.0,
        ];
    }

    private function extractChoicesFromLine(string $text, bool $isLineBold): array
    {
        $pattern = '/(?<=[^\s\w]|^|\s)([ก-ฮa-dA-D1-9]|\([ก-ฮa-dA-D1-9]\))[\.\:\)\s\-]+(.*?)(?=(?:\s{2,}|[\t]+|\s+)(?:[ก-ฮa-dA-D1-9]|\([ก-ฮa-dA-D1-9]\))[\.\:\)\s\-]+|$)/ius';

        if (!preg_match_all($pattern, $text, $matches, PREG_SET_ORDER)) {
            if (preg_match('/^\s*([ก-ฮa-dA-D1-9]|\([ก-ฮa-dA-D1-9]\))[\.\:\)\s\-]+(.*)$/ius', $text, $m)) {
                $rawChoice = trim($m[2]);
                $isCorrect = $isLineBold || $this->hasCorrectMarker($rawChoice);
                $cleanChoice = $this->stripCorrectMarker($rawChoice);

                return [[
                    'text' => $cleanChoice,
                    'is_correct' => $isCorrect,
                ]];
            }

            return [];
        }

        $choices = [];
        foreach ($matches as $m) {
            $rawChoice = trim($m[2]);
            if ($rawChoice === '') {
                continue;
            }
            $isCorrect = $isLineBold || $this->hasCorrectMarker($rawChoice);
            $cleanChoice = $this->stripCorrectMarker($rawChoice);

            $choices[] = [
                'text' => $cleanChoice,
                'is_correct' => $isCorrect,
            ];
        }

        return $choices;
    }

    private function hasCorrectMarker(string $text): bool
    {
        return (bool) preg_match('/(?:[\*✓✔]|[\(\[]\s*(?:ถูก|เฉลย|correct|ans)\s*[\)\]])$/iu', $text)
            || (bool) preg_match('/^[\*✓✔]/u', $text);
    }

    private function stripCorrectMarker(string $text): string
    {
        $text = preg_replace('/^[\*✓✔]\s*/u', '', $text);
        $text = preg_replace('/\s*(?:[\*✓✔]|[\(\[]\s*(?:ถูก|เฉลย|correct|ans)\s*[\)\]])$/iu', '', $text);

        return trim($text);
    }

    private function isInlineAnswerLine(string $text): bool
    {
        return (bool) preg_match('/^\s*(?:เฉลย|ตอบ|คำตอบ|answer|ans)[\s\:\.\=]+/iu', $text);
    }

    private function extractInlineAnswer(string $text): string
    {
        $ans = preg_replace('/^\s*(?:เฉลย|ตอบ|คำตอบ|answer|ans)[\s\:\.\=]+/iu', '', $text);

        return trim($ans);
    }

    private function choiceLetterToIndex(string $letter): ?int
    {
        $clean = trim(mb_strtolower($letter, 'UTF-8'));
        $clean = trim($clean, '().:- ');

        $map = [
            'ก' => 0, '1' => 0, 'a' => 0,
            'ข' => 1, '2' => 1, 'b' => 1,
            'ค' => 2, '3' => 2, 'c' => 2,
            'ง' => 3, '4' => 3, 'd' => 3,
            'จ' => 4, '5' => 4, 'e' => 4,
            'ฉ' => 5, '6' => 5, 'f' => 5,
        ];

        return $map[$clean] ?? null;
    }

    private function findAnswerSectionIndex(array $paragraphs): ?int
    {
        $count = count($paragraphs);
        $startSearch = max(0, (int) ($count * 0.4));

        for ($i = $startSearch; $i < $count; $i++) {
            $t = $paragraphs[$i]['text'];
            if (preg_match('/^\s*(?:เฉลยข้อสอบ|เฉลย|ตารางเฉลย|answer\s*key|key)[\s\:]*$/iu', $t)) {
                return $i;
            }
        }

        return null;
    }

    private function parseAnswerSheet(array $paragraphs): array
    {
        $sheet = [];
        $fullText = '';
        foreach ($paragraphs as $p) {
            $fullText .= ' ' . $p['text'];
        }

        if (preg_match_all('/(\d+)[\.\:\)\s\-]+([ก-จa-eA-E1-5])/u', $fullText, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $qNum = (int) $m[1];
                $ans = $m[2];
                $sheet[$qNum] = $ans;
            }
        }

        return $sheet;
    }

    private function finalizeQuestion(array $q, array $answerSheetMap): array
    {
        $choices = $q['choices'];
        $type = count($choices) >= 2 ? 'choice' : 'answer';

        if ($type === 'choice' && !empty($q['raw_q_num']) && isset($answerSheetMap[$q['raw_q_num']])) {
            $ansLetter = $answerSheetMap[$q['raw_q_num']];
            $idx = $this->choiceLetterToIndex($ansLetter);
            if ($idx !== null && isset($choices[$idx])) {
                foreach ($choices as &$c) {
                    $c['is_correct'] = false;
                }
                $choices[$idx]['is_correct'] = true;
            }
        }

        if ($type === 'choice') {
            $correctCount = 0;
            foreach ($choices as &$c) {
                if ($c['is_correct']) {
                    $correctCount++;
                    if ($correctCount > 1) {
                        $c['is_correct'] = false;
                    }
                }
            }
        }

        return [
            'order' => $q['order'],
            'text' => trim($q['text']),
            'description' => trim($q['description']),
            'image_url' => $q['image_url'],
            'point' => $q['point'],
            'type' => $type,
            'question_type' => $type,
            'required' => true,
            'choices' => $type === 'choice' ? array_slice($choices, 0, 10) : [],
            'question_answer' => $type === 'answer' ? ($q['question_answer'] ?: null) : null,
        ];
    }
}
