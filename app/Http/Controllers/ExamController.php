<?php

namespace App\Http\Controllers;

use App\Events\ParticipantUpdated;
use App\Models\ExamParticipant;
use App\Models\ExamParticipantQuestion;
use App\Models\ExamSession;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Spatie\SimpleExcel\SimpleExcelWriter;

class ExamController extends Controller
{
    private function student()
    {
        return auth()->guard('student')->user();
    }

    private function updateAnsweredCount($participant)
    {
        $participant->loadCount([
            'questions as answered_count' => fn ($q) => $q->whereNotNull('question_choice_id')->orWhereNotNull('question_answer'),
            'questions as total_questions_count'
        ]);

        return $participant;
    }

    private function calculateScore($participant)
    {
        $sql = "
        SELECT
            -- คะแนนรวม: choice ที่ถูก + answer ที่ตรงกัน
            SUM(CASE
                    WHEN q.question_type = 'choice' AND c.id = epq.question_choice_id THEN q.point
                    WHEN q.question_type = 'answer' AND LOWER(TRIM(epq.question_answer)) = LOWER(TRIM(q.question_answer)) THEN q.point
                    ELSE 0
                END) AS score,

            -- คะแนนเต็ม
            SUM(q.point) AS total,

            -- จำนวนข้อที่ถูก
            SUM(CASE
                    WHEN q.question_type = 'choice' AND c.id = epq.question_choice_id THEN 1
                    WHEN q.question_type = 'answer' AND LOWER(TRIM(epq.question_answer)) = LOWER(TRIM(q.question_answer)) THEN 1
                    ELSE 0
                END) AS correct,

            -- จำนวนข้อที่ผิด (เฉพาะ choice เท่านั้น, answer ที่ไม่ตรงจะเป็น pending รอครูตรวจ)
            SUM(CASE
                    WHEN q.question_type = 'choice' AND (c.id != epq.question_choice_id OR epq.question_choice_id IS NULL) THEN 1
                    ELSE 0
                END) AS wrong,

            -- จำนวนข้อที่รอครูตรวจ (answer ที่ไม่ตรงกับเฉลย)
            SUM(CASE
                    WHEN q.question_type = 'answer' AND LOWER(TRIM(epq.question_answer)) != LOWER(TRIM(q.question_answer)) THEN 1
                    ELSE 0
                END) AS pending

        FROM exam_participant_questions epq
        JOIN questions q ON q.id = epq.question_id
        LEFT JOIN question_choices c
            ON c.question_id = q.id
           AND c.is_correct = 1
        WHERE epq.participant_id = ?
    ";

        $result = collect(DB::select($sql, [$participant->id]))->first();
        Log::info(json_encode($result));

        return [
            'score'   => (int) $result->score,
            'total'   => (int) $result->total,
            'correct' => (int) $result->correct,
            'wrong'   => (int) $result->wrong,
        ];
    }


    private function syncAnswersFromPayload($participant, array $answers)
    {
        if (empty($answers)) {
            return;
        }

        $ids = array_keys($answers);

        $questions = DB::table('exam_participant_questions')
            ->join('questions', 'exam_participant_questions.question_id', '=', 'questions.id')
            ->whereIn('exam_participant_questions.id', $ids)
            ->where('exam_participant_questions.participant_id', $participant->id)
            ->select('exam_participant_questions.id', 'questions.question_type')
            ->get()
            ->keyBy('id');

        $choiceAnswers = [];
        $textAnswers = [];

        foreach ($answers as $qid => $answer) {
            $question = $questions->get($qid);

            if (!$question) continue;

            if ($question->question_type === 'choice') {
                $choiceAnswers[$qid] = $answer;
            } elseif ($question->question_type === 'answer') {
                $textAnswers[$qid] = $answer;
            }
        }

        if (!empty($choiceAnswers)) {
            $choiceIds = array_keys($choiceAnswers);
            $choiceCases = "";

            foreach ($choiceAnswers as $qid => $choiceId) {
                $escapedChoiceId = addslashes($choiceId);
                $choiceCases .= "WHEN '{$qid}' THEN '{$escapedChoiceId}' ";
            }

            DB::table('exam_participant_questions')
                ->whereIn('id', $choiceIds)
                ->where('participant_id', $participant->id)
                ->update([
                    'question_choice_id' => DB::raw("CASE id {$choiceCases} END"),
                    'question_answer' => null,
                ]);
        }

        if (!empty($textAnswers)) {
            $textIds = array_keys($textAnswers);
            $textCases = "";

            foreach ($textAnswers as $qid => $text) {
                $escapedText = addslashes($text);
                $textCases .= "WHEN '{$qid}' THEN '{$escapedText}' ";
            }

            DB::table('exam_participant_questions')
                ->whereIn('id', $textIds)
                ->where('participant_id', $participant->id)
                ->update([
                    'question_answer' => DB::raw("CASE id {$textCases} END"),
                    'question_choice_id' => null,
                ]);
        }
    }

private function ensureExamOpen(ExamSession $exam)
{
    $now = now()->startOfMinute();
    $start = Carbon::parse($exam->start_date)->startOfMinute();
    $end = Carbon::parse($exam->end_date)->endOfMinute();

    abort_if(!$now->between($start, $end), 403, 'ข้อสอบยังไม่เปิดรับคำตอบ');
}

    public function openExam(ExamSession $exam)
    {
        if(now()->lt($exam->start_date)){
            $exam->update(['start_date' => now()]);
        }

        return redirect()->back()->with('success', 'เปิดการสอบสำเร็จ');
    }

    public function closeExam(ExamSession $exam)
    {
        if(now()->between($exam->start_date, $exam->end_date)){
            $exam->update(['end_date' => now()]);
        }
        return redirect()->back()->with('success', 'ปิดการสอบสำเร็จ');
    }

    public function showJoin(ExamSession $exam)
    {
        $this->ensureExamOpen($exam);
        if(auth()->guard('student')->check() && $exam->id == auth()->guard('student')->user()->exam_session_id){
            return redirect()->route('exams.show', $exam);
        }
        return Inertia::render('exams/join', [
            'exam' => $exam->load('form')
        ]);
    }

    public function storeJoin(Request $request, ExamSession $exam)
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('exam_participants', 'name')
                    ->where(fn ($q) => $q->where('exam_session_id', $exam->id)),
            ],
            'number' => [
                'required',
            'integer',
            Rule::unique('exam_participants', 'number')
                    ->where(fn ($q) => $q->where('exam_session_id', $exam->id)),
            ],
            'room' => 'required|string|max:255',
        ]);
        if(auth()->guard('student')->check() && $exam->id == auth()->guard('student')->user()->exam_session_id){
            return redirect()->route('exams.show', $exam);
        }
        $participant = $exam->participants()->create($validated);
        Auth::guard('student')->login($participant);
        $participant->refresh();
        $participant->loadCount([
            'questions as answered_count' => function($q) {
                $q->whereNotNull('question_choice_id')->orWhereNotNull('question_answer');
            },
            'questions as total_questions_count'
        ]);
        event(new ParticipantUpdated($exam->id, $participant));
        return redirect()->route('exams.show', $exam);
    }

    public function showExam(ExamSession $exam)
    {
        $this->ensureExamOpen($exam);

        $participant = $this->student()->loadCount('questions');
        if($participant->status == 'finished'){
            return redirect()->route('exams.result', $exam);
        }
        $exam->load(['form' => function ($q) {
            $q->withCount('questions');
        }, 'form.owner']);

        $questionsCount = $exam->form->questions_count;
        if ($participant->status !== 'not_started') {

            $questions = $participant->questions()
                ->with('question.choices')
                ->orderBy('order')
                ->get()
                ->map(fn($q) => [
                    'id' => $q->id,
                    'question_answer' => $q->question_answer,
                    'answer_choice' => $q->question_choice_id,
                    'question' => $q->question,
                ]);

            return Inertia::render('exams/show', [
                'exam' => $exam,
                'questions' => $questions,
                'questions_count' => $questionsCount
            ]);
        }

        return Inertia::render('exams/show', [
            'exam' => $exam->load(['form.owner']),
            'questions' => null,
            'questions_count' => $questionsCount
        ]);
    }

    public function cheat(Request $request, ExamSession $exam)
    {
        $validated = $request->validate([
            'type' => 'required|in:tab_switch,exit_fullscreen,screen_resize_split'
        ]);

        $student = $this->student();

        if($student->status !== 'started') {
            return;
        }

        $student->update(['status' => 'paused']);

        $this->updateAnsweredCount($student);

        $student->cheats()->create([
            'type' => $validated['type'],
        ]);
        $student->load(['cheats'])->loadCount(['cheats as cheat_count']);

        event(new ParticipantUpdated($exam->id, $student));

        Log::debug("User {$student->name} cheated: {$validated['type']}");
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

        if ($participant->questions()->count() === 0) {
            $questions = $exam->form->questions()->get()->shuffle();

            DB::transaction(function () use ($participant, $questions) {
                foreach ($questions as $i => $q) {
                    $participant->questions()->create([
                        'question_id' => $q->id,
                        'order' => $i + 1,
                    ]);
                }
            });
        }

        $participant->update(['status' => 'started']);

        $participant->loadCount([
            'questions as answered_count' => function($q) {
                $q->whereNotNull('question_choice_id')->orWhereNotNull('question_answer');
            },
            'cheats as cheat_count',
            'questions as total_questions_count'
        ]);
        event(new ParticipantUpdated($exam->id, $participant));
        return redirect()->route('exams.show', $exam);
    }

    public function showResult(ExamSession $exam)
    {
        $participant = $this->student();

        if ($participant->status !== 'finished') {
            return redirect()->route('exams.show', $exam);
        }

        $result = $this->calculateScore($participant);

        return Inertia::render('exams/result', [
            'id'         => $exam->id,
            'score'      => $result['score'],
            'totalScore' => $result['total'],
            'correct'    => $result['correct'],
            'wrong'      => $result['wrong'],
        ]);
    }

    public function autosave(Request $request, ExamSession $exam)
    {
        $participant = $this->student();

        if ($participant->status === 'banned') {
            return back()->withErrors('Banned');
        }

        $validated = $request->validate([
            'answers' => ['required', 'array']
        ]);

        $this->syncAnswersFromPayload($participant, $validated['answers']);

        $participant->loadCount(['cheats as cheat_count']);
        $this->updateAnsweredCount($participant);

        event(new ParticipantUpdated($exam->id, $participant));
    }

    public function monitor(Request $request, ExamSession $exam)
    {
        $perPage = $request->input('perPage', 10);
        $page = $request->input('page', 1);
        $search = $request->input('search', '');

        $query = $exam->participants()
            ->withCount([
                'questions as answered_count' => fn($q) => $q->where(function ($query) {
                    $query->whereNotNull('question_choice_id')
                        ->orWhereNotNull('question_answer');
                }),
                'cheats as cheat_count',
            ]);

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('number', 'like', "%{$search}%")
                    ->orWhere('room', 'like', "%{$search}%");
            });
        }

        $participants = $query->paginate($perPage, ['*'], 'page', $page);

        return Inertia::render('exams/monitor', [
            'exam' => $exam->load(['form' => fn ($q) => $q->withCount('questions')]),
            'participants' => $participants,
            'cheatHistory' => session('cheatHistory', []),
            'selectedStudent' => session('selectedStudent'),
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function destroy(ExamSession $exam)
    {
        $exam->delete();

        return back()->with('success', 'ลบรอบสอบเรียบร้อยแล้ว');
    }

public function allowCheat(Request $request, ExamSession $exam, ExamParticipant $participant)
{
    $resetAnswers = $request->boolean('reset_answers', true);

    if ($resetAnswers) {
        $participant->questions()->delete();
        $questions = $exam->form->questions()->get()->shuffle();

        DB::transaction(function () use ($participant, $questions) {
            foreach ($questions as $i => $q) {
                $participant->questions()->create([
                    'question_id' => $q->id,
                    'order' => $i + 1,
                ]);
            }
        });
    }

    $participant->update(['status' => 'started']);

    $participant->loadCount([
        'questions as answered_count' => function($q) {
            $q->whereNotNull('question_choice_id')->orWhereNotNull('question_answer');
        },
        'cheats as cheat_count',
        'questions as total_questions_count'
    ]);

    event(new ParticipantUpdated($exam->id, $participant));

    $message = $resetAnswers 
        ? 'อนุญาตให้สอบต่อและรีเซ็ตคำตอบสำเร็จ' 
        : 'อนุญาตให้สอบต่อสำเร็จ';

    return redirect()->back()->with('success', $message);
}

    public function kick(ExamSession $exam, ExamParticipant $participant)
    {
        $participant->delete();

        return redirect()->back()->with('success', 'เตะผู้เข้าร่วมสำเร็จ');
    }

    public function banCheat(ExamSession $exam, ExamParticipant $participant)
    {
        $participant->update(['status' => 'banned']);
        $participant->loadCount([
            'questions as answered_count' => function($q) {
                $q->whereNotNull('question_choice_id')->orWhereNotNull('question_answer');
            },
            'cheats as cheat_count',
            'questions as total_questions_count'
        ]);
        event(new ParticipantUpdated($exam->id, $participant));
        return redirect()->back()->with('success', 'ระงับการสอบสำเร็จ');
    }

    public function cheatHistory(ExamSession $exam, ExamParticipant $participant)
    {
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
        $participant = $this->student();

        if ($participant->status == 'banned') {
            return back()->withErrors('Banned');
        }

        $validated = $request->validate([
            'answers' => ['nullable', 'array']
        ]);

        if (!empty($validated['answers'])) {
            $this->syncAnswersFromPayload($participant, $validated['answers']);
        }

        $totalQuestions = $exam->form->questions()->pluck('id');

        $answered = $participant->questions()
            ->where(function ($query) {
                $query->whereNotNull('question_choice_id')
                    ->orWhereNotNull('question_answer');
            })
            ->pluck('question_id');

        $missing = $totalQuestions->diff($answered);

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

        $calc = $this->calculateScore($participant);

        $participant->update([
            'status' => 'finished',
            'finished_at' => now(),
            'score' => $calc['score'],
            'wrong' => $calc['wrong'],
            'correct' => $calc['correct'],
        ]);

        $answeredCount = $participant->questions()
            ->where(function ($query) {
                $query->whereNotNull('question_choice_id')
                    ->orWhereNotNull('question_answer');
            })
            ->count();

        $cheatCount = $participant->cheats()->count();

        $payload = [
            'id'             => $participant->id,
            'number'         => $participant->number,
            'name'           => $participant->name,
            'room'           => $participant->room,
            'status'         => 'finished',
            'score'          => $calc['score'],
            'correct'        => $calc['correct'],
            'wrong'          => $calc['wrong'],
            'answered_count' => $answeredCount,
            'cheat_count'    => $cheatCount,
        ];

        event(new ParticipantUpdated($exam->id, $payload));

        return redirect()->route('exams.result', $exam);
    }

    public function forceSubmitExam(Request $request, ExamSession $exam)
    {
        $participant = $this->student();

        if ($participant->status == 'banned') {
            return back()->withErrors('Banned');
        }

        $validated = $request->validate([
            'answers' => ['nullable', 'array']
        ]);

        if (!empty($validated['answers'])) {
            $this->syncAnswersFromPayload($participant, $validated['answers']);
        }

        $calc = $this->calculateScore($participant);

        $participant->update([
            'status' => 'finished',
            'finished_at' => now(),
            'score' => $calc['score'],
            'wrong' => $calc['wrong'],
            'correct' => $calc['correct'],
        ]);

        $answeredCount = $participant->questions()
            ->where(function ($query) {
                $query->whereNotNull('question_choice_id')
                    ->orWhereNotNull('question_answer');
            })
            ->count();

        $cheatCount = $participant->cheats()->count();

        $payload = [
            'id'             => $participant->id,
            'number'         => $participant->number,
            'name'           => $participant->name,
            'room'           => $participant->room,
            'status'         => 'finished',
            'score'          => $calc['score'],
            'correct'        => $calc['correct'],
            'wrong'          => $calc['wrong'],
            'answered_count' => $answeredCount,
            'cheat_count'    => $cheatCount,
        ];

        event(new ParticipantUpdated($exam->id, $payload));

        return redirect()->route('exams.result', $exam);
    }

    public function exportSummary(ExamSession $exam)
    {
        $fileName = "exam_{$exam->id}_summary.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $statusMap = [
            'not_started' => 'ยังไม่เริ่ม',
            'started'     => 'อยู่ระหว่างการทำ',
            'paused'      => 'อยู่ระหว่างการตรวจสอบ',
            'banned'      => 'ระงับการสอบ',
            'finished'    => 'เสร็จสิ้น',
        ];

        ExamParticipant::where('exam_session_id', $exam->id)
            ->chunk(500, function ($participants) use ($writer, $statusMap) {
                $rows = $participants->map(fn($p) => [
                    'ชื่อ-นามสกุล'          => $p->name,
                    'รหัสประจำตัวนักเรียน'  => $p->number,
                    'ห้อง'                  => $p->room,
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
        $fileName = "exam_{$exam->id}_all_answers.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $questions = $exam->form->questions()->orderBy('order')->get();

        ExamParticipant::where('exam_session_id', $exam->id)
            ->with(['questions' => fn($q) => $q->with('question')])
            ->chunk(200, function ($participants) use ($writer, $questions) {
                foreach ($participants as $participant) {
                    foreach ($participant->questions->sortBy('order') as $pq) {
                        $question = $pq->question;
                        $correctAnswer = $this->getCorrectAnswer($question);
                        $studentAnswer = $this->getStudentAnswer($pq, $question);
                        $isCorrect = $this->checkAnswer($pq, $question);

                        $writer->addRow([
                            'ชื่อ-นามสกุล'          => $participant->name,
                            'รหัสนักเรียน'          => $participant->number,
                            'ห้อง'                  => $participant->room,
                            'ข้อที่'                => $pq->order,
                            'ประเภทคำถาม'           => $question->question_type->value === 'choice' ? 'ปรนัย' : 'อัตนัย',
                            'คำถาม'                 => strip_tags($question->question_text),
                            'คำตอบนักเรียน'         => $studentAnswer,
                            'เฉลย'                  => $correctAnswer,
                            'คะแนนเต็ม'             => $question->point,
                            'สถานะ'                 => $isCorrect === true ? 'ถูก'
                                : ($isCorrect === false ? 'ผิด' : 'รอตรวจ'),
                            'คะแนนที่ได้'           => $isCorrect === true ? $question->point : 0,
                        ]);
                    }
                }
                flush();
            });

        return $writer->toBrowser();
    }

    public function exportPendingAnswers(ExamSession $exam)
    {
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

                        $isExactMatch = strtolower(trim($pq->question_answer))
                            === strtolower(trim($question->question_answer));

                        if ($isExactMatch) continue;

                        $writer->addRow([
                            'ชื่อ-นามสกุล'          => $participant->name,
                            'รหัสนักเรียน'          => $participant->number,
                            'ห้อง'                  => $participant->room,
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
        $fileName = "exam_{$exam->id}_answer_matrix.xlsx";
        $writer = SimpleExcelWriter::streamDownload($fileName);

        $questions = $exam->form->questions()->orderBy('order')->get();

        $headers = ['ชื่อ-นามสกุล', 'รหัสนักเรียน', 'ห้อง', 'คะแนนรวม'];
        foreach ($questions as $q) {
            $headers[] = "ข้อ {$q->order}";
            $headers[] = "ข้อ {$q->order} (สถานะ)";
        }

        $writer->addRow($headers);

        ExamParticipant::where('exam_session_id', $exam->id)
            ->with(['questions' => fn($q) => $q->with('question')])
            ->chunk(200, function ($participants) use ($writer, $questions) {
                foreach ($participants as $participant) {
                    $row = [
                        $participant->name,
                        $participant->number,
                        $participant->room,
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

                        $studentAnswer = $this->getStudentAnswer($pq, $question);
                        $isCorrect = $this->checkAnswer($pq, $question);

                        $row[] = $studentAnswer;
                        $row[] = $isCorrect === true ? '✓'
                            : ($isCorrect === false ? '✗' : '⏳');
                    }

                    $writer->addRow($row);
                }
                flush();
            });

        return $writer->toBrowser();
    }

    private function getCorrectAnswer($question)
    {
        if ($question->question_type->value === 'choice') {
            $correct = $question->choices()->where('is_correct', true)->first();
            return $correct ? $correct->choice_text : '-';
        }
        return $question->question_answer ?? '-';
    }

    private function getStudentAnswer($pq, $question)
    {
        if ($question->question_type->value === 'choice') {
            if (!$pq->question_choice_id) return '-';
            $choice = $question->choices()->find($pq->question_choice_id);
            return $choice ? $choice->choice_text : '-';
        }
        return $pq->question_answer ?? '-';
    }

    private function checkAnswer($pq, $question)
    {
        if ($question->question_type === 'choice') {
            $correct = $question->choices()->where('is_correct', true)->first();
            if (!$correct || !$pq->question_choice_id) return false;
            return $pq->question_choice_id === $correct->id;
        }

        if (!$pq->question_answer) return false;

        $isExact = strtolower(trim($pq->question_answer))
            === strtolower(trim($question->question_answer));

        return $isExact ? true : null;
    }
}