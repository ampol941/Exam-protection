<?php

namespace App\Http\Controllers;

use App\Events\ParticipantUpdated;
use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Services\GradingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * หน้าตรวจข้อสอบอัตนัย: ครูอ่านคำตอบทีละคน ให้คะแนน (รวมคะแนนบางส่วน) และใส่ความเห็น
 */
class GradingController extends Controller
{
    public function __construct(private GradingService $grading)
    {
    }

    private function ensureExamOwner(ExamSession $exam): void
    {
        $exam->loadMissing('form');

        if (!$exam->form || $exam->form->owner_id != Auth::guard('web')->id()) {
            abort(403, 'Unauthorized');
        }
    }

    public function index(Request $request, ExamSession $exam)
    {
        $this->ensureExamOwner($exam);

        $answerQuestionIds = $exam->form->questions()->where('question_type', 'answer')->pluck('id');

        $participants = $exam->participants()
            ->where('status', 'finished')
            ->with(['questions' => fn ($q) => $q->whereIn('question_id', $answerQuestionIds)->with('question')])
            ->orderBy('number')
            ->orderBy('attempt')
            ->get();

        $list = $participants->map(function (ExamParticipant $p) {
            $statuses = $p->questions
                ->filter(fn ($pq) => $pq->question)
                ->map(fn ($pq) => $this->grading->grade($pq, $pq->question)['status']);

            return [
                'id' => $p->id,
                'name' => $p->name,
                'number' => $p->number,
                'room' => $p->room,
                'attempt' => (int) $p->attempt,
                'attempt_label' => \App\Services\ExamAttemptService::attemptLabel((int) $p->attempt),
                'score' => $p->score !== null ? (float) $p->score : null,
                'pending' => $statuses->filter(fn ($s) => $s === GradingService::PENDING)->count(),
                'graded' => $p->questions->whereNotNull('awarded_points')->count(),
                'total' => $statuses->count(),
            ];
        })->values();

        // คนที่เลือก: ตาม query > คนแรกที่ยังมีข้อรอตรวจ > คนแรก
        $selectedId = $request->query('participant');
        if (!$selectedId || !$participants->contains('id', $selectedId)) {
            $selectedId = $list->firstWhere('pending', '>', 0)['id'] ?? $list->first()['id'] ?? null;
        }

        $selected = null;
        if ($selectedId) {
            $p = $participants->firstWhere('id', $selectedId);
            $graderNames = \App\Models\User::whereIn('id', $p->questions->pluck('graded_by')->filter()->unique())->pluck('name', 'id');

            $selected = [
                'id' => $p->id,
                'attempt' => (int) $p->attempt,
                'attempt_label' => \App\Services\ExamAttemptService::attemptLabel((int) $p->attempt),
                'name' => $p->name,
                'number' => $p->number,
                'room' => $p->room,
                'score' => $p->score !== null ? (float) $p->score : null,
                'items' => $p->questions
                    ->filter(fn ($pq) => $pq->question)
                    ->sortBy('order')
                    ->map(function ($pq) use ($graderNames) {
                        $g = $this->grading->grade($pq, $pq->question);

                        return [
                            'id' => $pq->id,
                            'order' => (int) $pq->order,
                            'question_text' => $pq->question->question_text,
                            'description' => $pq->question->description,
                            'image_url' => $pq->question->image_url,
                            'model_answer' => $pq->question->question_answer,
                            'max_points' => (float) $pq->question->point,
                            'student_answer' => $pq->question_answer,
                            'awarded_points' => $pq->awarded_points,
                            'effective_points' => $g['points'],
                            'status' => $g['status'],
                            'auto_correct' => $g['auto_correct'],
                            'feedback' => $pq->feedback,
                            'graded_at' => $pq->graded_at?->toIso8601String(),
                            'graded_by' => $pq->graded_by ? ($graderNames[$pq->graded_by] ?? null) : null,
                        ];
                    })
                    ->values(),
            ];
        }

        return Inertia::render('exams/grading', [
            'exam' => [
                'id' => $exam->id,
                'title' => $exam->title,
                'form_title' => $exam->form->title,
            ],
            'answerQuestionCount' => $answerQuestionIds->count(),
            'participants' => $list,
            'selected' => $selected,
            'totalPending' => $list->sum('pending'),
        ]);
    }

    public function update(Request $request, ExamSession $exam, ExamParticipant $participant)
    {
        $this->ensureExamOwner($exam);

        if ($participant->exam_session_id !== $exam->id) {
            abort(404);
        }

        if ($participant->status !== 'finished') {
            throw ValidationException::withMessages(['grades' => 'ตรวจได้เฉพาะผู้ที่ส่งข้อสอบแล้ว']);
        }

        $validated = $request->validate([
            'grades' => ['required', 'array', 'max:500'],
            'grades.*.id' => ['required', 'string'],
            'grades.*.points' => ['nullable', 'numeric', 'min:0'],
            'grades.*.feedback' => ['nullable', 'string', 'max:5000'],
        ], [
            'grades.*.points.numeric' => 'คะแนนต้องเป็นตัวเลข',
            'grades.*.points.min' => 'คะแนนต้องไม่ติดลบ',
            'grades.*.feedback.max' => 'ความเห็นยาวเกิน 5000 ตัวอักษร',
        ]);

        // เฉพาะคำตอบอัตนัยของผู้เข้าสอบคนนี้
        $items = $participant->questions()
            ->with('question')
            ->whereIn('id', collect($validated['grades'])->pluck('id'))
            ->get()
            ->filter(fn ($pq) => $pq->question && GradingService::questionType($pq->question) === 'answer')
            ->keyBy('id');

        $errors = [];
        foreach ($validated['grades'] as $i => $g) {
            $pq = $items->get($g['id']);
            if (!$pq) {
                $errors["grades.$i.id"] = 'ไม่พบคำตอบข้อนี้';
                continue;
            }
            if ($g['points'] !== null && (float) $g['points'] > (float) $pq->question->point) {
                $errors["grades.$i.points"] = "คะแนนต้องไม่เกิน {$pq->question->point} คะแนน (ข้อ {$pq->order})";
            }
        }
        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        $teacherId = Auth::guard('web')->id();

        DB::transaction(function () use ($validated, $items, $teacherId) {
            foreach ($validated['grades'] as $g) {
                $pq = $items->get($g['id']);
                $points = $g['points'] === null ? null : round((float) $g['points'], 2);
                $feedback = isset($g['feedback']) && trim((string) $g['feedback']) !== '' ? trim($g['feedback']) : null;

                $pq->update([
                    'awarded_points' => $points,
                    'feedback' => $feedback,
                    // ล้างคะแนน = กลับไปใช้ผลตรวจอัตโนมัติ
                    'graded_by' => $points === null ? null : $teacherId,
                    'graded_at' => $points === null ? null : now(),
                ]);
            }
        });

        // คำนวณคะแนนรวมใหม่
        $calc = $this->grading->score($participant);
        $participant->update([
            'score' => $calc['score'],
            'correct' => $calc['correct'],
            'wrong' => $calc['wrong'],
        ]);

        try {
            event(new ParticipantUpdated($exam->id, [
                'id' => $participant->id,
                'score' => $calc['score'],
                'correct' => $calc['correct'],
                'wrong' => $calc['wrong'],
            ]));
        } catch (\Throwable $e) {
            Log::warning('Broadcast failed (Reverb offline): ' . $e->getMessage());
        }

        return back()->with('success', "บันทึกคะแนนของ {$participant->name} แล้ว (คะแนนรวม {$calc['score']}/{$calc['total']})");
    }
}
