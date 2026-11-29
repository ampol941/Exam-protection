<?php

namespace App\Http\Controllers;

use App\Events\ParticipantUpdated;
use App\Models\ExamParticipant;
use App\Models\ExamParticipantQuestion;
use App\Models\ExamSession;
use App\Models\Student;
use App\Services\ChoiceShuffler;
use App\Notifications\CourseActivity;
use App\Services\ExamAttemptService;
use App\Services\ExamTimeService;
use App\Services\GradingService;
use App\Services\ParticipantSorter;
use App\Support\InAppBrowser;
use Carbon\Carbon;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Spatie\SimpleExcel\SimpleExcelWriter;

class ExamController extends Controller
{
    /**
     * คำตอบที่ตอบก่อนถูกพักแต่ยังส่งไม่ถึง server (autosave รอส่ง/เน็ตสะดุด) ยังรับได้ภายในช่วงนี้
     */
    private const PAUSE_GRACE_SECONDS = 60;

    /**
     * เหตุการณ์ชนิดเดียวกันภายในกี่วินาทีนับเป็นครั้งเดียว
     */
    private const CHEAT_DEDUPE_SECONDS = 10;

    private function safeBroadcast($event): void
    {
        try {
            event($event);
        } catch (\Throwable $e) {
            Log::warning('Broadcast failed (Reverb offline): ' . $e->getMessage());
        }
    }

    private function student()
    {
        return auth()->guard('student')->user();
    }

    /**
     * อนุญาตเฉพาะครูเจ้าของฟอร์มของรอบสอบนี้
     */
    private function ensureExamOwner(ExamSession $exam): void
    {
        $exam->loadMissing('form');

        if (!$exam->form || $exam->form->owner_id != Auth::guard('web')->id()) {
            abort(403, 'Unauthorized');
        }
    }

    /**
     * อนุญาตเฉพาะเจ้าของรอบสอบ และผู้เข้าสอบต้องอยู่ในรอบสอบนี้จริง
     */
    private function ensureExamOwnerOfParticipant(ExamSession $exam, ExamParticipant $participant): void
    {
        $this->ensureExamOwner($exam);

        if ($participant->exam_session_id !== $exam->id) {
            abort(404);
        }
    }

    /**
     * สร้างชุดข้อสอบของผู้เข้าสอบ: สลับลำดับข้อถ้าเปิด shuffle_questions ไว้
     * ไม่เช่นนั้นเรียงตามลำดับที่ครูตั้งไว้
     */
    private function assignQuestions(ExamParticipant $participant, ExamSession $exam): void
    {
        $form = $exam->form;
        $questions = $form->questions()->orderBy('order')->get();

        if ($form->shuffle_questions) {
            $questions = $questions->shuffle();
        }

        DB::transaction(function () use ($participant, $questions) {
            foreach ($questions->values() as $i => $q) {
                $participant->questions()->create([
                    'question_id' => $q->id,
                    'order' => $i + 1,
                ]);
            }
        });
    }

    private function timer(): ExamTimeService
    {
        return app(ExamTimeService::class);
    }

    /**
     * ปิดการสอบของผู้เข้าสอบ: คำนวณคะแนน บันทึก และแจ้งหน้าคุมสอบ
     */
    private function finalizeParticipant(ExamParticipant $participant, ExamSession $exam): void
    {
        $calc = $this->calculateScore($participant);

        $participant->update([
            'status' => 'finished',
            'finished_at' => now(),
            'score' => $calc['score'],
            'wrong' => $calc['wrong'],
            'correct' => $calc['correct'],
        ]);

        $this->safeBroadcast(new ParticipantUpdated($exam->id, [
            'id'             => $participant->id,
            'number'         => $participant->number,
            'name'           => $participant->name,
            'room'           => $participant->room,
            'status'         => 'finished',
            'score'          => $calc['score'],
            'correct'        => $calc['correct'],
            'wrong'          => $calc['wrong'],
            'answered_count' => $participant->questions()->where(function ($q) {
                $q->whereNotNull('question_choice_id')->orWhereNotNull('question_answer');
            })->count(),
            'cheat_count'    => $participant->cheats()->count(),
        ]));
    }

    /**
     * หมดเวลาแล้ว (รวมเวลาผ่อนผัน) → บังคับส่งทันที คืนค่า true ถ้าปิดการสอบไปแล้ว
     */
    private function finalizeIfOverdue(ExamParticipant $participant, ExamSession $exam, int $graceSeconds = 0): bool
    {
        if (!$this->timer()->isInProgress($participant)) {
            return false;
        }

        if (!$this->timer()->isOverdue($participant, $exam, $graceSeconds)) {
            return false;
        }

        $this->finalizeParticipant($participant, $exam);

        return true;
    }

    /**
     * กวาดปิดการสอบของคนที่หมดเวลาแล้วแต่ไม่ได้กลับมาส่ง (เช่น ปิดเบราว์เซอร์ไป)
     */
    private function finalizeOverdueParticipants(ExamSession $exam): void
    {
        $exam->participants()
            ->whereIn('status', ['started', 'paused'])
            ->whereNotNull('started_at')
            ->get()
            ->each(fn (ExamParticipant $p) => $this->finalizeIfOverdue($p, $exam, ExamTimeService::GRACE_SECONDS));
    }

    private function timePayload(ExamParticipant $participant, ExamSession $exam): array
    {
        $timer = $this->timer();
        $deadline = $timer->deadline($participant, $exam);

        return [
            'time_limit_minutes' => $timer->limitMinutes($exam),
            'deadline' => $deadline?->toIso8601String(),
            'server_now' => now()->format('Y-m-d\TH:i:s.vP'),
        ];
    }

    /**
     * ถูกพักนานเกินช่วงผ่อนผันแล้วหรือยัง คำตอบที่ส่งมาหลังจากนี้ถือว่าทำระหว่างถูกพัก
     */
    private function answersLockedByPause(ExamParticipant $participant): bool
    {
        if ($participant->status !== 'paused') {
            return false;
        }

        $pausedAt = $participant->cheats()->latest()->value('created_at');

        return !$pausedAt || Carbon::parse($pausedAt)->addSeconds(self::PAUSE_GRACE_SECONDS)->isPast();
    }

    private function updateAnsweredCount($participant)
    {
        $participant->loadCount([
            'questions as answered_count' => fn ($q) => $q->where(fn ($w) => $w->whereNotNull('question_choice_id')->orWhereNotNull('question_answer')),
            'questions as total_questions_count'
        ]);

        return $participant;
    }

    private function grading(): GradingService
    {
        return app(GradingService::class);
    }

    /**
     * คะแนนรวม (รวมคะแนนข้อเขียนที่ครูตรวจแล้ว) ดูกติกาใน GradingService
     */
    private function calculateScore($participant)
    {
        return $this->grading()->score($participant);
    }

    private function syncAnswersFromPayload($participant, array $answers)
    {
        if (empty($answers)) {
            return;
        }

        $ids = array_map('strval', array_keys($answers));

        // ดึงเฉพาะข้อที่เป็นของผู้เข้าสอบคนนี้จริง
        $questions = DB::table('exam_participant_questions')
            ->join('questions', 'exam_participant_questions.question_id', '=', 'questions.id')
            ->whereIn('exam_participant_questions.id', $ids)
            ->where('exam_participant_questions.participant_id', $participant->id)
            ->select(
                'exam_participant_questions.id',
                'exam_participant_questions.question_id',
                'exam_participant_questions.question_choice_id',
                'exam_participant_questions.question_answer',
                'questions.question_type'
            )
            ->get()
            ->keyBy('id');

        if ($questions->isEmpty()) {
            return;
        }

        // ตัวเลือกที่ถูกต้องของแต่ละคำถาม เพื่อกันการส่ง choice id ของข้ออื่นเข้ามา
        $validChoices = DB::table('question_choices')
            ->whereIn('question_id', $questions->pluck('question_id')->unique()->values())
            ->select('id', 'question_id')
            ->get()
            ->groupBy('question_id')
            ->map(fn ($rows) => $rows->pluck('id')->map(fn ($id) => (string) $id)->all());

        // ใช้ query builder แบบ binding ทุกค่า (ห้ามต่อสตริง SQL เอง)
        DB::transaction(function () use ($answers, $questions, $validChoices, $participant) {
            foreach ($answers as $qid => $answer) {
                $question = $questions->get((string) $qid);
                if (!$question) {
                    continue;
                }

                if (!is_null($answer) && !is_scalar($answer)) {
                    continue;
                }

                $value = is_null($answer) ? '' : trim((string) $answer);

                if ($question->question_type === 'choice') {
                    $allowed = $validChoices->get($question->question_id, []);
                    if ($value !== '' && !in_array($value, $allowed, true)) {
                        continue;
                    }

                    $update = [
                        'question_choice_id' => $value === '' ? null : $value,
                        'question_answer' => null,
                    ];
                } elseif ($question->question_type === 'answer') {
                    $update = [
                        'question_answer' => $value === '' ? null : mb_substr((string) $answer, 0, 10000),
                        'question_choice_id' => null,
                    ];
                } else {
                    continue;
                }

                // ไม่มีอะไรเปลี่ยน (autosave ส่งซ้ำ): ไม่ต้องเขียน และไม่แตะเวลาที่ตอบ
                if (
                    (string) ($question->question_choice_id ?? '') === (string) ($update['question_choice_id'] ?? '')
                    && (string) ($question->question_answer ?? '') === (string) ($update['question_answer'] ?? '')
                ) {
                    continue;
                }

                // เวลาที่เปลี่ยนคำตอบล่าสุด
                $update['answered_at'] = now();

                DB::table('exam_participant_questions')
                    ->where('id', $question->id)
                    ->where('participant_id', $participant->id)
                    ->update($update);
            }
        });
    }

private function ensureExamOpen(ExamSession $exam)
{
    // เปิดให้ผู้เข้าสอบสามารถเข้าทำข้อสอบผ่านลิงก์ที่แชร์ได้ตลอดเวลาโดยไม่ต้องกำหนดรอบเวลาเปิด-ปิด
    return;
}

    public function openExam(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);

        if(now()->lt($exam->start_date)){
            $exam->update(['start_date' => now()]);
        }

        return redirect()->back()->with('success', 'เปิดการสอบสำเร็จ');
    }

    public function closeExam(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);

        if(now()->between($exam->start_date, $exam->end_date)){
            $exam->update(['end_date' => now()]);
        }
        return redirect()->back()->with('success', 'ปิดการสอบสำเร็จ');
    }

    /**
     * ทางเข้าข้อสอบ (ลิงก์ที่ครูแชร์และปุ่มในหน้าหลักนักเรียน) ต้องล็อกอินบัญชีนักเรียนก่อน
     * จากนั้นสร้างหรือดึงการเข้าสอบของนักเรียนคนนี้ แล้วล็อกอิน guard student ให้อัตโนมัติ
     */
    public function showJoin(Request $request, ExamSession $exam)
    {
        $this->ensureExamOpen($exam);

        /** @var Student|null $student */
        $student = Auth::guard('student_account')->user();
        if (!$student) {
            return redirect()->guest(route('student.login'));
        }

        $back = fn (string $message) => redirect()->route('student.dashboard')->with('error', $message);

        if (InAppBrowser::detect($request->userAgent())) {
            return $back(InAppBrowser::MESSAGE);
        }

        $exam->loadMissing('form');
        if (!$exam->form || !app(\App\Services\StudentAccess::class)->canSitExam($student, $exam)) {
            return $back('ข้อสอบนี้ไม่ได้มอบให้ชั้นเรียนหรือรายวิชาของคุณ');
        }

        // รอบล่าสุด (สอบแก้มีหลายรอบ)
        $participant = $exam->participants()->where('student_id', $student->id)->orderByDesc('attempt')->first()
            // เข้าสอบด้วยลิงก์แบบเดิมไว้ก่อนมีบัญชี: ผูกกับบัญชีที่มีเลขประจำตัวเดียวกัน
            ?? $this->claimLinkParticipant($exam, $student);

        if (!$participant) {
            // เผยแพร่ผลแล้ว: ไม่รับผู้เข้าสอบใหม่ เพราะคนที่สอบเสร็จอาจส่งเฉลยต่อได้แล้ว
            if ($exam->resultsReleased()) {
                return $back('การสอบนี้ปิดแล้ว เนื่องจากอาจารย์เผยแพร่ผลสอบแล้ว');
            }

            $participant = $this->createParticipant($exam, $student);
        }

        Auth::guard('student')->login($participant);

        if ($participant->status === 'not_started' || $participant->status === null) {
            $this->safeBroadcast(new ParticipantUpdated($exam->id, $participant));
        }

        return redirect()->route($participant->status === 'finished' ? 'exams.result' : 'exams.show', $exam);
    }

    private function claimLinkParticipant(ExamSession $exam, Student $student): ?ExamParticipant
    {
        $participant = $exam->participants()
            ->whereNull('student_id')
            ->where('number', $student->student_number)
            ->first();

        $participant?->update(['student_id' => $student->id]);

        return $participant;
    }

    private function createParticipant(ExamSession $exam, Student $student): ExamParticipant
    {
        $student->loadMissing('classroom');

        try {
            return $exam->participants()->create([
                'student_id' => $student->id,
                'name' => $student->full_name,
                'number' => $student->student_number,
                'room' => $student->classroom?->label ?? '-',
            ]);
        } catch (UniqueConstraintViolationException) {
            // กดเข้าสอบซ้ำพร้อมกัน: อีกคำขอสร้างไว้แล้ว
            return $exam->participants()->where('student_id', $student->id)->orderByDesc('attempt')->firstOrFail();
        }
    }

    public function showExam(ExamSession $exam)
    {
        $this->ensureExamOpen($exam);

        $participant = $this->student()->loadCount('questions');

        // ผู้ที่เริ่มสอบไว้ก่อนมีระบบจับเวลา: เริ่มนับจากตอนนี้
        if ($this->timer()->isInProgress($participant) && !$participant->started_at) {
            $participant->update(['started_at' => now()]);
        }

        if ($this->finalizeIfOverdue($participant, $exam, ExamTimeService::GRACE_SECONDS)) {
            return redirect()->route('exams.result', $exam);
        }

        if($participant->status == 'finished'){
            return redirect()->route('exams.result', $exam);
        }
        $exam->load(['form' => function ($q) {
            $q->withCount('questions');
        }, 'form.owner']);

        $questionsCount = $exam->form->questions_count;
        // ส่งคำถามให้เฉพาะคนที่กำลังสอบ คนที่ถูกพักหรือถูกแบนไม่ต้องได้รับ แม้จะมีหน้าจอบังอยู่
        if ($participant->status === 'started') {
            $shuffler = app(ChoiceShuffler::class);
            $shuffleChoices = (bool) $exam->form->shuffle_choices;

            $questions = $participant->questions()
                ->with('question.choices')
                ->orderBy('order')
                ->get()
                ->map(fn($q) => [
                    'id' => $q->id,
                    'question_answer' => $q->question_answer,
                    'answer_choice' => $q->question_choice_id,
                    // ซ่อนเฉลย (question_answer / is_correct) ไม่ให้ส่งไปถึงเบราว์เซอร์ของนักเรียน
                    // และสลับลำดับตัวเลือกแยกตามผู้เข้าสอบถ้าเปิด shuffle_choices ไว้ (ลำดับคงที่สำหรับคนเดิม)
                    'question' => $q->question
                        ? tap($q->question->makeHidden('question_answer'), function ($question) use ($shuffler, $participant, $shuffleChoices) {
                            $question->choices->each->makeHidden('is_correct');
                            if ($shuffleChoices) {
                                $question->setRelation(
                                    'choices',
                                    $shuffler->shuffle($question->choices, (string) $participant->id, (string) $question->id)
                                );
                            }
                        })
                        : null,
                ]);

            return Inertia::render('exams/show', [
                'exam' => $exam,
                'questions' => $questions,
                'questions_count' => $questionsCount,
                'attempt_label' => $participant->attempt > 1 ? ExamAttemptService::attemptLabel($participant->attempt) : null,
                ...$this->timePayload($participant, $exam),
            ]);
        }

        return Inertia::render('exams/show', [
            'exam' => $exam->load(['form.owner']),
            'questions' => null,
            'questions_count' => $questionsCount,
            'exam_closed' => $participant->attempt > 1 ? !$exam->retakeOpen() : $exam->resultsReleased(),
            'attempt_label' => $participant->attempt > 1 ? ExamAttemptService::attemptLabel($participant->attempt) : null,
            ...$this->timePayload($participant, $exam),
        ]);
    }

    /**
     * บันทึกเหตุการณ์ที่ระบบป้องกันการทุจริตตรวจพบ แล้วแจ้งหน้าคุมสอบ
     * นักเรียนสอบต่อได้ทันที (ไม่พักการสอบ) ครูดูประวัติและระงับการสอบเองได้จากหน้าคุมสอบ
     * ตอบกลับเป็น JSON เพราะหน้าสอบเรียกด้วย fetch
     */
    public function cheat(Request $request, ExamSession $exam)
    {
        $validated = $request->validate([
            'type' => 'required|in:tab_switch,window_blur,exit_fullscreen,screen_resize_split'
        ]);

        $student = $this->student();

        if (!in_array($student->status, ['started', 'paused'], true)) {
            return response()->json(['recorded' => false]);
        }

        // ออกจากหน้าสอบครั้งเดียวอาจยิงหลายเหตุการณ์พร้อมกัน (เช่น blur + hidden) นับครั้งเดียวในช่วงสั้น ๆ
        $recent = $student->cheats()
            ->where('type', $validated['type'])
            ->where('created_at', '>=', now()->subSeconds(self::CHEAT_DEDUPE_SECONDS))
            ->exists();
        if ($recent) {
            return response()->json(['recorded' => false]);
        }

        $student->cheats()->create(['type' => $validated['type']]);

        $this->updateAnsweredCount($student);
        $student->loadCount(['cheats as cheat_count']);
        $this->safeBroadcast(new ParticipantUpdated($exam->id, $student));

        return response()->json(['recorded' => true, 'cheat_count' => (int) $student->cheat_count]);
    }

    public function startExam(Request $request, ExamSession $exam)
    {
        $this->ensureExamOpen($exam);

        $participant = $this->student();
        if($participant->status == 'finished') {
            return redirect()->route('exams.result', $exam);
        }
        if($participant->status == 'banned'){
            return redirect()->back()->withErrors('Banned');
        }
        if (InAppBrowser::detect($request->userAgent())) {
            return redirect()->back()->withErrors(['exam' => InAppBrowser::MESSAGE]);
        }
        $notStarted = !$this->timer()->isInProgress($participant);
        if ($notStarted && $participant->attempt > 1 && !$exam->retakeOpen()) {
            return redirect()->back()->withErrors(['exam' => 'อาจารย์ปิดสอบแก้แล้ว']);
        }
        // รอบสอบแก้เริ่มได้แม้เผยแพร่ผลแล้ว (เฉลยถูกซ่อนตลอดที่เปิดสอบแก้)
        if ($notStarted && $participant->attempt <= 1 && $exam->resultsReleased()) {
            return redirect()->back()->withErrors([
                'exam' => 'การสอบนี้ปิดแล้ว เนื่องจากอาจารย์เผยแพร่ผลสอบไปแล้ว',
            ]);
        }

        // ล็อกแถวของผู้เข้าสอบ กันกดเริ่มซ้ำพร้อมกันแล้วได้ข้อสอบสองชุด
        DB::transaction(function () use ($participant, $exam) {
            ExamParticipant::whereKey($participant->id)->lockForUpdate()->first();

            if ($participant->questions()->count() === 0) {
                $this->assignQuestions($participant, $exam);
            }
        });

        if ($this->finalizeIfOverdue($participant, $exam, ExamTimeService::GRACE_SECONDS)) {
            return redirect()->route('exams.result', $exam);
        }

        // ถูกพักเพราะสงสัยว่าโกง: กลับเข้าสอบได้เมื่อครูอนุญาตเท่านั้น (allowCheat)
        if ($participant->status === 'paused') {
            return redirect()->route('exams.show', $exam);
        }

        // เริ่มนับเวลาครั้งแรกที่กดเริ่มสอบเท่านั้น (รีเฟรช/กดเริ่มซ้ำไม่รีเซ็ตเวลา)
        $participant->update([
            'status' => 'started',
            'started_at' => $participant->started_at ?? now(),
        ]);

        $participant->loadCount([
            'questions as answered_count' => function($q) {
                $q->where(fn ($w) => $w->whereNotNull('question_choice_id')->orWhereNotNull('question_answer'));
            },
            'cheats as cheat_count',
            'questions as total_questions_count'
        ]);
        $this->safeBroadcast(new ParticipantUpdated($exam->id, $participant));
        return redirect()->route('exams.show', $exam);
    }

    public function showResult(ExamSession $exam)
    {
        $participant = $this->student();

        if ($participant->status !== 'finished') {
            return redirect()->route('exams.show', $exam);
        }

        $exam->loadMissing('form');
        $form = $exam->form;
        $released = $exam->resultsReleased();

        // คะแนน: แสดงทันทีถ้าครูอนุญาต ไม่เช่นนั้นรอครูกดเผยแพร่
        $scoreVisible = $form->show_score_immediately || $released;
        // เฉลย/ข้อที่ผิด: ต้องเปิดสวิตช์ และครูต้องกดเผยแพร่แล้วเท่านั้น (กันคนสอบเสร็จก่อนแคปเฉลยไปให้เพื่อน)
        // ระหว่างเปิดสอบแก้ ซ่อนเฉลยจากทุกคน เพราะสอบแก้ใช้ข้อสอบชุดเดิม
        $reviewVisible = $form->allow_answer_review && $released && !$exam->retakeOpen();

        $result = $scoreVisible ? $this->calculateScore($participant) : null;

        return Inertia::render('exams/result', [
            'id'           => $exam->id,
            'formTitle'    => $form->title,
            'scoreVisible' => $scoreVisible,
            'score'        => $result['score'] ?? null,
            'totalScore'   => $result['total'] ?? null,
            'correct'      => $result['correct'] ?? null,
            'wrong'        => $result['wrong'] ?? null,
            // ครูเปิดให้ดูเฉลยแต่ยังไม่เผยแพร่ → หน้าเว็บรอและเช็กเป็นระยะ
            'reviewPending' => $form->allow_answer_review && !$reviewVisible,
            'scorePending'  => !$scoreVisible,
            'review'        => $reviewVisible ? $this->buildAnswerReview($participant, $exam) : null,
            // ย้อนดูข้อสอบได้ทันทีหลังส่ง ไม่มีเฉลย (ถ้าเห็นเฉลยแล้วไม่ต้องส่งซ้ำ)
            'examReview'    => !$reviewVisible && $form->allow_exam_review ? $this->buildExamReview($participant, $exam) : null,
            'retake'        => $this->retakeInfo($participant, $exam, $scoreVisible),
        ]);
    }

    /**
     * ข้อมูลสอบแก้สำหรับหน้าผลสอบ (null = ข้อสอบนี้ไม่มีสอบแก้)
     */
    private function retakeInfo(ExamParticipant $participant, ExamSession $exam, bool $scoreVisible): ?array
    {
        $form = $exam->form;
        if (!$participant->student_id || !ExamAttemptService::enabled($form)) {
            return null;
        }

        $service = app(ExamAttemptService::class);
        $attempts = $service->attempts($exam, $participant->student_id);
        $effective = ExamAttemptService::effectiveScore($attempts, $form->pass_score);
        $passed = ExamAttemptService::passed($effective, $form->pass_score);
        $blocker = $service->retakeBlocker($exam, $attempts);

        return [
            'pass_score' => $form->pass_score,
            'attempt' => $participant->attempt,
            'attempt_label' => ExamAttemptService::attemptLabel($participant->attempt),
            // คะแนนแต่ละรอบและผลผ่าน แสดงเมื่อคะแนนแสดงได้เท่านั้น
            'attempts' => $scoreVisible ? $attempts->where('status', 'finished')->map(fn ($a) => [
                'label' => ExamAttemptService::attemptLabel($a->attempt),
                'score' => $a->score !== null ? (float) $a->score : null,
                'capped' => $a->attempt > 1 && $a->score !== null && (float) $a->score > $form->pass_score,
            ])->values() : [],
            'effective_score' => $scoreVisible ? $effective : null,
            'passed' => $scoreVisible ? $passed : null,
            'can_retake' => $blocker === null,
            // บอกเหตุผลเฉพาะคนที่รู้แล้วว่าไม่ผ่าน
            'blocker' => $scoreVisible && $passed === false ? $blocker : null,
            'retakes_left' => max(0, (int) $form->max_retakes - ($attempts->count() - 1)),
        ];
    }

    /**
     * นักเรียนที่ไม่ผ่านขอสอบแก้: สร้างรอบใหม่แล้วเข้าหน้าสอบ (ยังไม่เริ่มนับเวลาจนกดเริ่ม)
     */
    public function retake(Request $request, ExamSession $exam)
    {
        $current = $this->student();
        $exam->loadMissing('form');

        if (InAppBrowser::detect($request->userAgent())) {
            return back()->withErrors(['retake' => InAppBrowser::MESSAGE]);
        }
        if (!$current->student_id) {
            return back()->withErrors(['retake' => 'สอบแก้ได้เฉพาะผู้ที่เข้าสอบด้วยบัญชีนักเรียน']);
        }
        // การเข้าสอบในเซสชันต้องเป็นของบัญชีนักเรียนที่ล็อกอินอยู่ (กันเครื่องที่ใช้ร่วมกัน)
        if ((int) Auth::guard('student_account')->id() !== (int) $current->student_id) {
            return back()->withErrors(['retake' => 'กรุณาเข้าข้อสอบใหม่จากหน้าหลักของคุณ']);
        }

        $service = app(ExamAttemptService::class);
        $result = DB::transaction(function () use ($exam, $current, $service) {
            // ล็อกทุกรอบของนักเรียนคนนี้ กันกดสอบแก้ซ้อนกันแล้วได้สองรอบ
            $attempts = $exam->participants()->where('student_id', $current->student_id)
                ->orderBy('attempt')->lockForUpdate()->get();

            if ($blocker = $service->retakeBlocker($exam, $attempts)) {
                return $blocker;
            }

            $student = Student::with('classroom')->find($current->student_id);
            $latest = $attempts->last();

            return $exam->participants()->create([
                'student_id' => $current->student_id,
                'attempt' => $latest->attempt + 1,
                'name' => $student?->full_name ?? $latest->name,
                'number' => $latest->number,
                'room' => $student?->classroom?->label ?? $latest->room,
            ]);
        });

        if (is_string($result)) {
            return back()->withErrors(['retake' => $result]);
        }

        Auth::guard('student')->login($result);
        $this->safeBroadcast(new ParticipantUpdated($exam->id, $result));

        return redirect()->route('exams.show', $exam);
    }

    /**
     * ครูเปิดสอบแก้: ซ่อนเฉลยไว้ เพราะสอบแก้ใช้ข้อสอบชุดเดิม และแจ้งเตือนนักเรียนที่ไม่ผ่าน
     */
    public function openRetake(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        if (!ExamAttemptService::enabled($exam->form)) {
            return back()->withErrors(['retake' => 'ตั้ง "เกณฑ์ผ่าน" ในหน้าแก้ไขแบบทดสอบก่อน จึงจะเปิดสอบแก้ได้']);
        }

        $hidAnswers = $exam->form->allow_answer_review;
        $exam->form->update(['allow_answer_review' => false]);
        $exam->update(['retake_opened_at' => now()]);

        $studentIds = $exam->participants()->whereNotNull('student_id')->distinct()->pluck('student_id');
        $failed = collect(app(ExamAttemptService::class)->summaries([$exam->id], $studentIds)[$exam->id] ?? [])
            ->filter(fn ($s) => $s['passed'] === false && $s['latest_status'] === 'finished' && $s['attempts'] - 1 < (int) $exam->form->max_retakes)
            ->keys();
        Notification::send(
            Student::whereIn('id', $failed)->get(),
            new CourseActivity('retake', "เปิดสอบแก้: {$exam->form->title}", 'เข้าสอบแก้ได้แล้ว คะแนนสอบแก้คิดได้ไม่เกินเกณฑ์ผ่าน', route('exams.join', $exam, false)),
        );

        return back()->with('success', 'เปิดสอบแก้แล้ว แจ้งเตือนนักเรียนที่มีสิทธิ์ '.$failed->count().' คน'
            .($hidAnswers ? ' และซ่อนเฉลยไว้ (เปิดเฉลยใหม่ได้หลังปิดสอบแก้)' : ''));
    }

    public function closeRetake(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $exam->update(['retake_opened_at' => null]);

        return back()->with('success', 'ปิดสอบแก้แล้ว คนที่กำลังสอบแก้อยู่ทำต่อจนส่งได้');
    }

    /**
     * รายการเฉลยรายข้อของผู้เข้าสอบ (เรียงตามลำดับที่ผู้เข้าสอบเห็น รวมลำดับตัวเลือกที่ถูกสลับ)
     */
    private function buildAnswerReview(ExamParticipant $participant, ExamSession $exam): array
    {
        $shuffler = app(ChoiceShuffler::class);
        $grading = $this->grading();
        $shuffleChoices = (bool) $exam->form->shuffle_choices;

        return $participant->questions()
            ->with('question.choices')
            ->orderBy('order')
            ->get()
            ->filter(fn ($pq) => $pq->question !== null)
            ->map(function ($pq) use ($shuffler, $grading, $shuffleChoices, $participant) {
                $question = $pq->question;
                $type = GradingService::questionType($question);
                $g = $grading->grade($pq, $question);

                $base = [
                    'order' => (int) $pq->order,
                    'text' => $question->question_text,
                    'description' => $question->description,
                    'image_url' => $question->image_url,
                    'type' => $type,
                    'point' => (float) $question->point,
                    'awarded' => $g['points'],
                    'result' => $g['status'],
                    'feedback' => $pq->feedback,
                ];

                if ($type === 'choice') {
                    $choices = $shuffleChoices
                        ? $shuffler->shuffle($question->choices, (string) $participant->id, (string) $question->id)
                        : $question->choices->values();

                    return $base + [
                        'choices' => $choices->map(fn ($c) => [
                            'id' => $c->id,
                            'text' => $c->choice_text,
                            'is_correct' => (bool) $c->is_correct,
                            'selected' => $c->id === $pq->question_choice_id,
                        ])->values()->all(),
                    ];
                }

                return $base + [
                    'student_answer' => $pq->question_answer,
                    'correct_answer' => $question->question_answer,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * ข้อสอบพร้อมคำตอบของผู้เข้าสอบ สำหรับย้อนดูก่อนเผยแพร่ผล
     * ห้ามใส่ is_correct, เฉลย, คะแนนรายข้อ หรือความเห็นจากครู เพราะคนอื่นอาจยังสอบอยู่
     */
    private function buildExamReview(ExamParticipant $participant, ExamSession $exam): array
    {
        $shuffler = app(ChoiceShuffler::class);
        $shuffleChoices = (bool) $exam->form->shuffle_choices;

        return $participant->questions()
            ->with('question.choices')
            ->orderBy('order')
            ->get()
            ->filter(fn ($pq) => $pq->question !== null)
            ->map(function ($pq) use ($shuffler, $shuffleChoices, $participant) {
                $question = $pq->question;
                $type = GradingService::questionType($question);

                $base = [
                    'order' => (int) $pq->order,
                    'text' => $question->question_text,
                    'description' => $question->description,
                    'image_url' => $question->image_url,
                    'type' => $type,
                    'point' => (float) $question->point,
                ];

                if ($type === 'choice') {
                    $choices = $shuffleChoices
                        ? $shuffler->shuffle($question->choices, (string) $participant->id, (string) $question->id)
                        : $question->choices->values();

                    return $base + [
                        'choices' => $choices->map(fn ($c) => [
                            'id' => $c->id,
                            'text' => $c->choice_text,
                            'selected' => $c->id === $pq->question_choice_id,
                        ])->values()->all(),
                    ];
                }

                return $base + ['student_answer' => $pq->question_answer];
            })
            ->values()
            ->all();
    }

    /**
     * ครูเผยแพร่ผลสอบ/เฉลย: ทำได้เมื่อไม่มีใครกำลังสอบอยู่ และหลังจากนี้จะไม่รับผู้เข้าสอบใหม่
     */
    public function releaseResults(Request $request, ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $validated = $request->validate(['show_answers' => ['sometimes', 'boolean']]);
        $this->finalizeOverdueParticipants($exam);

        $inProgress = $exam->participants()->whereIn('status', ['started', 'paused'])->count();
        if ($inProgress > 0) {
            return back()->withErrors([
                'release' => "ยังมีผู้เข้าสอบที่กำลังทำข้อสอบอยู่ {$inProgress} คน กรุณารอให้ส่งครบก่อนเผยแพร่ผลสอบ",
            ]);
        }

        if (array_key_exists('show_answers', $validated)) {
            // ระหว่างเปิดสอบแก้ห้ามเปิดเฉลย
            $exam->form->update(['allow_answer_review' => $validated['show_answers'] && !$exam->retakeOpen()]);
        }

        $exam->update(['results_released_at' => now()]);

        return back()->with('success', 'เผยแพร่ผลสอบแล้ว (ปิดรับผู้เข้าสอบใหม่)');
    }

    /**
     * ครูยกเลิกการเผยแพร่ผลสอบ/เฉลย (เปิดรับผู้เข้าสอบอีกครั้ง)
     */
    public function hideResults(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);

        $exam->update(['results_released_at' => null]);

        return back()->with('success', 'ยกเลิกการเผยแพร่ผลสอบแล้ว');
    }

    /**
     * บันทึกคำตอบอัตโนมัติ (เรียกด้วย fetch จากหน้าสอบ ตอบกลับเป็น JSON เสมอ)
     * หน้าสอบเก็บคิวคำตอบไว้ใน localStorage และส่งซ้ำได้ จึงต้องทำงานแบบ idempotent
     */
    public function autosave(Request $request, ExamSession $exam)
    {
        $participant = $this->student();

        if ($participant->status === 'banned') {
            return response()->json(['saved' => false, 'status' => 'banned'], 403);
        }

        // ส่งข้อสอบแล้ว ห้ามแก้คำตอบอีก
        if ($participant->status === 'finished') {
            return response()->json(['saved' => false, 'status' => 'finished']);
        }

        // หมดเวลาเกินช่วงผ่อนผัน: ไม่รับคำตอบเพิ่ม และปิดการสอบ
        if ($this->finalizeIfOverdue($participant, $exam, ExamTimeService::GRACE_SECONDS)) {
            return response()->json(['saved' => false, 'status' => 'finished']);
        }

        // ถูกพักเกินช่วงผ่อนผัน: ไม่รับคำตอบ หน้าเว็บเก็บคำตอบไว้ในเครื่องและส่งใหม่หลังครูอนุญาต
        if ($this->answersLockedByPause($participant)) {
            return response()->json(['saved' => false, 'status' => 'paused'], 403);
        }

        $validated = $request->validate([
            'answers' => ['required', 'array', 'max:500'],
        ]);

        $this->syncAnswersFromPayload($participant, $validated['answers']);

        $participant->loadCount(['cheats as cheat_count']);
        $this->updateAnsweredCount($participant);

        $this->safeBroadcast(new ParticipantUpdated($exam->id, $participant));

        return response()->json([
            'saved' => true,
            'status' => $participant->status,
            'answered_count' => (int) $participant->answered_count,
            ...$this->timePayload($participant, $exam),
        ]);
    }

    public function monitor(Request $request, ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $this->finalizeOverdueParticipants($exam);

        $perPage = min(max((int) $request->input('perPage', 10), 1), 100);
        $page = max((int) $request->input('page', 1), 1);
        $search = $request->input('search', '');
        $sort = (string) $request->input('sort', ParticipantSorter::DEFAULT_FIELD);
        $sort = ParticipantSorter::isSortable($sort) ? $sort : ParticipantSorter::DEFAULT_FIELD;
        $direction = $request->input('direction') === 'desc' ? 'desc' : 'asc';

        $matching = $exam->participants();

        if ($search) {
            $matching->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('number', 'like', "%{$search}%")
                    ->orWhere('room', 'like', "%{$search}%");
            });
        }

        $timer = $this->timer();
        $exam->load(['form' => fn ($q) => $q->withCount('questions')]);

        // เรียงทั้งห้องก่อนแล้วค่อยตัดหน้า ไม่อย่างนั้นจะเรียงได้แค่ในหน้าที่เปิดอยู่
        $ordered = app(ParticipantSorter::class)->sort(
            (clone $matching)
                ->select(['id', 'student_id', 'attempt', 'status', 'number', 'name', 'room', 'score', 'correct', 'wrong'])
                ->withCount('cheats as cheat_count')
                ->get(),
            $sort,
            $direction
        );
        // สอบแก้: คะแนนที่ใช้และผลผ่านของนักเรียนแต่ละคน
        $retakeEnabled = ExamAttemptService::enabled($exam->form);
        $summaries = $retakeEnabled
            ? (app(ExamAttemptService::class)->summaries([$exam->id], $ordered->pluck('student_id')->filter()->unique())[$exam->id] ?? [])
            : [];
        $resultFilter = $request->input('result') === 'failed' && $retakeEnabled ? 'failed' : null;
        if ($resultFilter) {
            // เฉพาะรอบล่าสุดของคนที่ยังไม่ผ่าน
            $latestIds = $ordered->whereNotNull('student_id')->groupBy('student_id')->map(fn ($rows) => $rows->sortBy('attempt')->last()->id);
            $ordered = $ordered->filter(fn ($p) => $p->student_id
                && ($summaries[$p->student_id]['passed'] ?? null) === false
                && $latestIds[$p->student_id] === $p->id)->values();
        }
        $pageIds = $ordered->forPage($page, $perPage)->pluck('id')->values();

        $items = (clone $matching)
            ->whereIn('id', $pageIds)
            ->withCount([
                'questions as answered_count' => fn($q) => $q->where(function ($query) {
                    $query->whereNotNull('question_choice_id')
                        ->orWhereNotNull('question_answer');
                }),
                'cheats as cheat_count',
            ])
            ->get()
            ->sortBy(fn (ExamParticipant $p) => $pageIds->search($p->id))
            ->values()
            ->map(function (ExamParticipant $p) use ($timer, $exam, $summaries) {
                $p->setAttribute('deadline', $timer->deadline($p, $exam)?->toIso8601String());
                $p->setAttribute('attempt_label', ExamAttemptService::attemptLabel((int) $p->attempt));
                $summary = $p->student_id ? ($summaries[$p->student_id] ?? null) : null;
                $p->setAttribute('effective_score', $summary['score'] ?? null);
                $p->setAttribute('passed', $summary['passed'] ?? null);

                return $p;
            });

        $participants = new LengthAwarePaginator($items, $ordered->count(), $perPage, $page, ['path' => $request->url()]);

        return Inertia::render('exams/monitor', [
            'exam' => $exam,
            'participants' => $participants,
            // ใครเข้าสอบได้ เตือนครูเมื่อไม่มีนักเรียนคนไหนเข้าได้ (รายชื่อจะไม่ขึ้นในหน้านี้เลย)
            'audience' => $exam->audience(),
            'resultSettings' => [
                'released_at' => $exam->results_released_at?->toIso8601String(),
                'show_score_immediately' => (bool) $exam->form->show_score_immediately,
                'allow_answer_review' => (bool) $exam->form->allow_answer_review,
                'in_progress_count' => $exam->participants()->whereIn('status', ['started', 'paused'])->count(),
                'has_answer_questions' => $exam->form->questions()->where('question_type', 'answer')->exists(),
                'pending_grading_count' => $this->grading()->pendingCountForExam($exam->id),
            ],
            'retakeSettings' => [
                'enabled' => $retakeEnabled,
                'pass_score' => $exam->form->pass_score,
                'max_retakes' => (int) $exam->form->max_retakes,
                'open' => $exam->retakeOpen(),
                'failed_count' => collect($summaries)->where('passed', false)->count(),
                'passed_count' => collect($summaries)->where('passed', true)->count(),
            ],
            'timeSettings' => [
                'time_limit_minutes' => $timer->limitMinutes($exam),
                'min_limit_minutes' => ExamTimeService::MIN_LIMIT_MINUTES,
                'max_limit_minutes' => ExamTimeService::MAX_LIMIT_MINUTES,
                'server_now' => now()->format('Y-m-d\TH:i:s.vP'),
            ],
            'cheatHistory' => session('cheatHistory', []),
            'selectedStudent' => session('selectedStudent'),
            'filters' => [
                'search' => $search,
                'sort' => $sort,
                'direction' => $direction,
                'result' => $resultFilter,
            ],
        ]);
    }

    public function destroy(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);

        $exam->delete();

        return back()->with('success', 'ลบรอบสอบเรียบร้อยแล้ว');
    }

public function allowCheat(Request $request, ExamSession $exam, ExamParticipant $participant)
{
        $this->ensureExamOwnerOfParticipant($exam, $participant);

    $resetAnswers = $request->boolean('reset_answers', false);

    if ($resetAnswers) {
        DB::transaction(function () use ($participant, $exam) {
            ExamParticipant::whereKey($participant->id)->lockForUpdate()->first();
            $participant->questions()->delete();
            $this->assignQuestions($participant, $exam);
        });
    }

    $participant->update(['status' => 'started']);

    $participant->loadCount([
        'questions as answered_count' => function($q) {
            $q->where(fn ($w) => $w->whereNotNull('question_choice_id')->orWhereNotNull('question_answer'));
        },
        'cheats as cheat_count',
        'questions as total_questions_count'
    ]);

    $this->safeBroadcast(new ParticipantUpdated($exam->id, $participant));

    $message = $resetAnswers 
        ? 'อนุญาตให้สอบต่อและรีเซ็ตคำตอบสำเร็จ' 
        : 'อนุญาตให้สอบต่อสำเร็จ';

    return redirect()->back()->with('success', $message);
}

    public function kick(ExamSession $exam, ExamParticipant $participant)
    {
        $this->ensureExamOwnerOfParticipant($exam, $participant);

        $participant->delete();

        return redirect()->back()->with('success', 'เตะผู้เข้าร่วมสำเร็จ');
    }

    public function banCheat(ExamSession $exam, ExamParticipant $participant)
    {
        $this->ensureExamOwnerOfParticipant($exam, $participant);

        $participant->update(['status' => 'banned']);
        $participant->loadCount([
            'questions as answered_count' => function($q) {
                $q->where(fn ($w) => $w->whereNotNull('question_choice_id')->orWhereNotNull('question_answer'));
            },
            'cheats as cheat_count',
            'questions as total_questions_count'
        ]);
        $this->safeBroadcast(new ParticipantUpdated($exam->id, $participant));
        return redirect()->back()->with('success', 'ระงับการสอบสำเร็จ');
    }

    public function cheatHistory(ExamSession $exam, ExamParticipant $participant)
    {
        $this->ensureExamOwnerOfParticipant($exam, $participant);

        $cheats = $participant->cheats()
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(fn($c) => [
                'type' => $c->type,
                'time' => $c->created_at->format('H:i:s'),
            ]);

        return back()->with([
            'cheatHistory' => $cheats,
            'selectedStudent' => $participant->only(['id', 'name']),
        ]);
    }

    public function submitExam(Request $request, ExamSession $exam)
    {
        return $this->handleSubmission($request, $exam, requireAllAnswered: true);
    }

    /**
     * ส่งข้อสอบแบบบังคับ (เช่น หมดเวลา) โดยไม่ต้องตอบครบทุกข้อ
     */
    public function forceSubmitExam(Request $request, ExamSession $exam)
    {
        return $this->handleSubmission($request, $exam, requireAllAnswered: false);
    }

    private function handleSubmission(Request $request, ExamSession $exam, bool $requireAllAnswered)
    {
        $participant = $this->student();

        // ส่งไปแล้ว: ไม่คำนวณคะแนนซ้ำ
        if ($participant->status === 'finished') {
            return redirect()->route('exams.result', $exam);
        }

        if ($participant->status === 'banned') {
            return back()->withErrors('Banned');
        }

        $validated = $request->validate([
            'answers' => ['nullable', 'array']
        ]);

        $timer = $this->timer();

        // หลังหมดเวลาเกินช่วงผ่อนผัน: ไม่รับคำตอบที่ส่งมาเพิ่ม
        $isPaused = $participant->status === 'paused';

        // ถูกพักอยู่: ส่งจบเองไม่ได้จนกว่าครูจะอนุญาตหรือหมดเวลา
        if ($isPaused && !$timer->isOverdue($participant, $exam)) {
            return redirect()->route('exams.show', $exam);
        }

        $acceptAnswers = !$timer->isOverdue($participant, $exam, ExamTimeService::GRACE_SECONDS)
            && !$this->answersLockedByPause($participant);
        if ($acceptAnswers && !empty($validated['answers'])) {
            $this->syncAnswersFromPayload($participant, $validated['answers']);
        }

        // หมดเวลาแล้ว: ส่งได้แม้ยังตอบไม่ครบ
        if ($timer->isOverdue($participant, $exam)) {
            $requireAllAnswered = false;
        }

        $answeredScope = fn ($query) => $query->where(function ($q) {
            $q->whereNotNull('question_choice_id')
                ->orWhereNotNull('question_answer');
        });

        if ($requireAllAnswered) {
            $answered = $answeredScope($participant->questions())->pluck('question_id');
            $missing = $exam->form->questions()->pluck('id')->diff($answered);

            $missingOrders = $participant->questions()
                ->whereIn('question_id', $missing)
                ->pluck('order')
                ->sort()
                ->values();

            if ($missingOrders->isNotEmpty()) {
                return back()->withErrors([
                    'exam' => 'กรุณาตอบให้ครบทุกข้อ ข้อที่ยังไม่ตอบ: ' . $missingOrders->implode(', ')
                ]);
            }
        }

        $this->finalizeParticipant($participant, $exam);

        return redirect()->route('exams.result', $exam);
    }

    /**
     * สถานะเวลาของผู้เข้าสอบ (หน้าสอบเรียกเป็นระยะ เพื่อรับเวลาที่ครูเพิ่มให้)
     */
    public function timeStatus(ExamSession $exam)
    {
        $participant = $this->student();

        $this->finalizeIfOverdue($participant, $exam, ExamTimeService::GRACE_SECONDS);

        return response()->json([
            'status' => $participant->status,
            ...$this->timePayload($participant, $exam),
        ]);
    }

    /**
     * ครูตั้งเวลาสอบจากหน้าคุมสอบ มีผลกับผู้เข้าสอบทุกคนทันที
     */
    public function updateTimeLimit(Request $request, ExamSession $exam)
    {
        $this->ensureExamOwner($exam);

        $validated = $request->validate([
            'minutes' => ['required', 'integer', 'min:' . ExamTimeService::MIN_LIMIT_MINUTES, 'max:' . ExamTimeService::MAX_LIMIT_MINUTES],
        ], [
            'minutes.required' => 'กรุณาระบุเวลาสอบ',
            'minutes.integer' => 'เวลาสอบต้องเป็นจำนวนเต็ม (นาที)',
            'minutes.min' => 'เวลาสอบต้องอย่างน้อย ' . ExamTimeService::MIN_LIMIT_MINUTES . ' นาที',
            'minutes.max' => 'เวลาสอบต้องไม่เกิน ' . ExamTimeService::MAX_LIMIT_MINUTES . ' นาที',
        ]);

        $cutShort = $this->timer()->studentsCutShortBy($exam, $validated['minutes']);
        if ($cutShort > 0) {
            return back()->withErrors(['minutes' => $this->timer()->cutShortMessage($cutShort)]);
        }

        $exam->form->update(['time_limit_minutes' => $validated['minutes']]);

        return back()->with('success', "ตั้งเวลาสอบเป็น {$validated['minutes']} นาทีแล้ว");
    }

    public function exportSummary(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $this->finalizeOverdueParticipants($exam);

        $fileName = "exam_{$exam->id}_summary.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $statusMap = [
            'not_started' => 'ยังไม่เริ่ม',
            'started'     => 'อยู่ระหว่างการทำ',
            'paused'      => 'อยู่ระหว่างการตรวจสอบ',
            'banned'      => 'ระงับการสอบ',
            'finished'    => 'เสร็จสิ้น',
        ];

        $exam->loadMissing('form');
        $retake = ExamAttemptService::enabled($exam->form);
        $summaries = $retake
            ? (app(ExamAttemptService::class)->summaries([$exam->id], $exam->participants()->whereNotNull('student_id')->distinct()->pluck('student_id'))[$exam->id] ?? [])
            : [];

        ExamParticipant::where('exam_session_id', $exam->id)->orderBy('number')->orderBy('attempt')
            ->chunk(500, function ($participants) use ($writer, $statusMap, $retake, $summaries) {
                $rows = $participants->map(fn($p) => [
                    'ชื่อ-นามสกุล'          => $p->name,
                    'รหัสประจำตัวนักเรียน'  => $p->number,
                    'ชั้น/ห้อง'             => $p->room,
                    ...($retake ? [
                        'รอบ'                 => ExamAttemptService::attemptLabel((int) $p->attempt),
                        'คะแนนที่ใช้ (ทุกรอบ)' => $p->student_id ? ($summaries[$p->student_id]['score'] ?? null) : $p->score,
                        'ผล'                  => match ($p->student_id ? ($summaries[$p->student_id]['passed'] ?? null) : null) {
                            true => 'ผ่าน', false => 'ไม่ผ่าน', default => '',
                        },
                    ] : []),
                    'คะแนนที่ได้'           => $p->score,
                    'ถูก'                   => $p->correct,
                    'ผิด'                   => $p->wrong,
                    'สถานะ'                 => $statusMap[$p->status] ?? $p->status,
                    'ส่งเมื่อ'              => $p->finished_at
                        ? Carbon::parse($p->finished_at)->locale('th')->translatedFormat('j M ')
                        . (Carbon::parse($p->finished_at)->year + 543)
                        : null,
                ])->toArray();

                $writer->addRows($rows);
                flush();
            });

        return $writer->toBrowser();
    }

    public function exportAllAnswers(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $this->finalizeOverdueParticipants($exam);

        $fileName = "exam_{$exam->id}_all_answers.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $questions = $exam->form->questions()->orderBy('order')->get();

        ExamParticipant::where('exam_session_id', $exam->id)
            ->with(['questions' => fn($q) => $q->with('question.choices')])
            ->chunk(200, function ($participants) use ($writer, $questions) {
                foreach ($participants as $participant) {
                    foreach ($participant->questions->sortBy('order') as $pq) {
                        $question = $pq->question;
                        if (!$question) continue;
                        $correctAnswer = $this->getCorrectAnswer($question);
                        $studentAnswer = $this->getStudentAnswer($pq, $question);
                        $g = $this->grading()->grade($pq, $question);

                        $writer->addRow([
                            'ชื่อ-นามสกุล'          => $participant->name,
                            'รหัสนักเรียน'          => $participant->number,
                            'ชั้น/ห้อง'             => $participant->room,
                            'ข้อที่'                => $pq->order,
                            'ประเภทคำถาม'           => $question->question_type->value === 'choice' ? 'ปรนัย' : 'อัตนัย',
                            'คำถาม'                 => strip_tags($question->question_text),
                            'คำตอบนักเรียน'         => $studentAnswer,
                            'เฉลย'                  => $correctAnswer,
                            'คะแนนเต็ม'             => $question->point,
                            'สถานะ'                 => self::STATUS_LABELS[$g['status']] ?? $g['status'],
                            'คะแนนที่ได้'           => $g['points'],
                            'ความเห็นจากผู้ตรวจ'      => $pq->feedback ?? '',
                        ]);
                    }
                }
                flush();
            });

        return $writer->toBrowser();
    }

    public function exportPendingAnswers(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $this->finalizeOverdueParticipants($exam);

        $fileName = "exam_{$exam->id}_pending_review.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $answerQuestionIds = $exam->form->questions()
            ->where('question_type', 'answer')
            ->pluck('id');

        ExamParticipant::where('exam_session_id', $exam->id)
            ->where('status', 'finished')
            ->with(['questions' => function ($q) use ($answerQuestionIds) {
                $q->whereIn('question_id', $answerQuestionIds)
                    ->whereNotNull('question_answer')
                    ->with('question');
            }])
            ->chunk(200, function ($participants) use ($writer) {
                foreach ($participants as $participant) {
                    foreach ($participant->questions as $pq) {
                        $question = $pq->question;

                        // เฉพาะข้อที่ยังรอตรวจ (ไม่ตรงเฉลยและครูยังไม่ได้ให้คะแนน)
                        if (!$question || $this->grading()->grade($pq, $question)['status'] !== GradingService::PENDING) continue;

                        $writer->addRow([
                            'ชื่อ-นามสกุล'          => $participant->name,
                            'รหัสนักเรียน'          => $participant->number,
                            'ชั้น/ห้อง'             => $participant->room,
                            'ข้อที่'                => $pq->order,
                            'คำถาม'                 => strip_tags($question->question_text),
                            'คำตอบนักเรียน'         => $pq->question_answer,
                            'เฉลยในระบบ'            => $question->question_answer,
                            'คะแนนเต็ม'             => $question->point,
                            'คะแนนที่ให้ (กรอกเอง)' => '',
                        ]);
                    }
                }
                flush();
            });

        return $writer->toBrowser();
    }

    public function exportAnswerMatrix(ExamSession $exam)
    {
        $this->ensureExamOwner($exam);
        $this->finalizeOverdueParticipants($exam);

        $fileName = "exam_{$exam->id}_answer_matrix.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $questions = $exam->form->questions()->orderBy('order')->get();

        $headers = ['ชื่อ-นามสกุล', 'รหัสนักเรียน', 'ชั้น/ห้อง', 'รอบ', 'คะแนนรวม'];
        foreach ($questions as $q) {
            $headers[] = "ข้อ {$q->order}";
            $headers[] = "ข้อ {$q->order} (สถานะ)";
        }

        $writer->addRow($headers);

        ExamParticipant::where('exam_session_id', $exam->id)
            ->with(['questions' => fn($q) => $q->with('question.choices')])
            ->chunk(200, function ($participants) use ($writer, $questions) {
                foreach ($participants as $participant) {
                    $row = [
                        $participant->name,
                        $participant->number,
                        $participant->room,
                        ExamAttemptService::attemptLabel((int) $participant->attempt),
                        $participant->score,
                    ];

                    $answersMap = $participant->questions->keyBy('question_id');

                    foreach ($questions as $question) {
                        $pq = $answersMap->get($question->id);

                        if (!$pq) {
                            $row[] = '-';
                            $row[] = 'ไม่ตอบ';
                            continue;
                        }

                        $question->setRelation('choices', $pq->question?->choices ?? $question->choices);
                        $studentAnswer = $this->getStudentAnswer($pq, $question);
                        $g = $this->grading()->grade($pq, $question);

                        $row[] = $studentAnswer;
                        $row[] = self::STATUS_SYMBOLS[$g['status']] ?? $g['status'];
                    }

                    $writer->addRow($row);
                }
                flush();
            });

        return $writer->toBrowser();
    }

    private function getCorrectAnswer($question)
    {
        if (GradingService::questionType($question) === 'choice') {
            $correct = $question->choices->firstWhere('is_correct', true);
            return $correct ? $correct->choice_text : '-';
        }
        return $question->question_answer ?? '-';
    }

    private function getStudentAnswer($pq, $question)
    {
        if (GradingService::questionType($question) === 'choice') {
            if (!$pq->question_choice_id) return '-';
            $choice = $question->choices->firstWhere('id', $pq->question_choice_id);
            return $choice ? $choice->choice_text : '-';
        }
        return $pq->question_answer ?? '-';
    }

    private const STATUS_LABELS = [
        GradingService::CORRECT => 'ถูก',
        GradingService::WRONG => 'ผิด',
        GradingService::PARTIAL => 'ได้บางส่วน',
        GradingService::PENDING => 'รอตรวจ',
        GradingService::UNANSWERED => 'ไม่ตอบ',
    ];

    private const STATUS_SYMBOLS = [
        GradingService::CORRECT => '✓',
        GradingService::WRONG => '✗',
        GradingService::PARTIAL => '◐',
        GradingService::PENDING => '⏳',
        GradingService::UNANSWERED => '-',
    ];
}