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

    private function ensureAuthenticated()
    {
        if (!$this->student()) {
            abort(403, 'Unauthorized');
        }
    }

    private function updateAnsweredCount($participant)
    {
        $participant->loadCount([
            'questions as answered_count' => fn ($q) => $q->whereNotNull('question_choice_id'),
            'questions as total_questions_count'
        ]);

        return $participant;
    }

    private function calculateScore($participant)
    {
        $sql = "
        SELECT
            SUM(CASE
                    WHEN c.id = epq.question_choice_id THEN q.point
                    ELSE 0
                END) AS score,

            SUM(q.point) AS total,

            SUM(CASE
                    WHEN c.id = epq.question_choice_id THEN 1
                    ELSE 0
                END) AS correct,

            SUM(CASE
                    WHEN c.id != epq.question_choice_id OR epq.question_choice_id IS NULL THEN 1
                    ELSE 0
                END) AS wrong
        FROM exam_participant_questions epq
        JOIN questions q ON q.id = epq.question_id
        LEFT JOIN question_choices c
            ON c.question_id = q.id
           AND c.is_correct = 1
        WHERE epq.participant_id = ?
    ";

        $result = collect(DB::select($sql, [$participant->id]))->first();

        return [
            'score'   => (int) $result->score,
            'total'   => (int) $result->total,
            'correct' => (int) $result->correct,
            'wrong'   => (int) $result->wrong,
        ];
    }



    private function ensureExamOpen(ExamSession $exam)
    {
        abort_if(!now()->between($exam->start_date, $exam->end_date), 403, 'ข้อสอบยังไม่เปิดรับคำตอบ');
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
            'number' => 'required|integer',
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
                $q->whereNotNull('question_choice_id');
            },
            'questions as total_questions_count'
        ]);
        event(new ParticipantUpdated($exam->id, $participant));
        return redirect()->route('exams.show', $exam);
    }

    public function showExam(ExamSession $exam)
    {
        $this->ensureAuthenticated();
        $this->ensureExamOpen($exam);

        $participant = $this->student()->loadCount('questions');

        $exam->load(['form' => function ($q) {
            $q->withCount('questions');
        }, 'form.owner']);

        $questionsCount = $exam->form->questions_count;
        // ถ้าเริ่มแล้ว แต่ refresh → ใช้ข้อมูลเดิม
        if ($participant->status !== 'not_started') {

            $questions = $participant->questions()
                ->with('question.choices')
                ->orderBy('order')
                ->get()
                ->map(fn($q) => [
                    'id' => $q->id,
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
        $this->ensureAuthenticated();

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
        $this->ensureAuthenticated();
        $this->ensureExamOpen($exam);

        $participant = $this->student();
        if($participant->status == 'finished') {
            return redirect()->route('exams.result', $exam);
        }
        if($participant->status == 'banned'){
            return redirect()->back()->withErrors('Banned');
        }
        // random ครั้งแรกเท่านั้น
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
                $q->whereNotNull('question_choice_id');
            },
            'cheats as cheat_count',
            'questions as total_questions_count'
        ]);
        event(new ParticipantUpdated($exam->id, $participant));
        return redirect()->route('exams.show', $exam);
    }
    public function showResult(ExamSession $exam)
    {
        $this->ensureAuthenticated();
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
        $this->ensureAuthenticated();
        $participant = $this->student();

        if ($participant->status === 'banned') {
            return back()->withErrors('Banned');
        }

        $validated = $request->validate([
            'answers' => ['required', 'array']
        ]);

        $ids = array_keys($validated['answers']);
        $cases = "";

        foreach ($validated['answers'] as $qid => $choiceId) {
            $cases .= "WHEN '{$qid}' THEN '{$choiceId}' ";
        }

        DB::table('exam_participant_questions')
            ->whereIn('id', $ids)
            ->update([
                'question_choice_id' => DB::raw("CASE id {$cases} END")
            ]);

        $participant->loadCount(['cheats as cheat_count']);
        $this->updateAnsweredCount($participant);

        event(new ParticipantUpdated($exam->id, $participant));
    }


    public function monitor(ExamSession $exam)
    {
        $participants = $exam->participants()
            ->withCount([
                'questions as answered_count' => fn($q) => $q->whereNotNull('question_choice_id'),
                'cheats as cheat_count',
            ])
            ->get();

        return Inertia::render('exams/monitor', [
            'exam' => $exam->load(['form' => fn ($q) => $q->withCount('questions')]),
            'participants' => $participants,
            'cheatHistory' => session('cheatHistory', []),
            'selectedStudent' => session('selectedStudent'),
        ]);
    }

    public function allowCheat(ExamSession $exam, ExamParticipant $participant)
    {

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
        $participant->update(['status' => 'started']);
        $participant->loadCount([
            'questions as answered_count' => function($q) {
                $q->whereNotNull('question_choice_id');
            },
            'cheats as cheat_count',
            'questions as total_questions_count'
        ]);
        event(new ParticipantUpdated($exam->id, $participant));
        return redirect()->back()->with('success', 'อนุญาตให้สอบต่อสำเร็จ');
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
                $q->whereNotNull('question_choice_id');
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
    $this->ensureAuthenticated();
    $participant = $this->student();

    if ($participant->status == 'banned') {
        return back()->withErrors('Banned');
    }

    // ตรวจว่าตอบครบ
// 1. คำถามทั้งหมดใน Form (ตาม order จริง)
$totalQuestions = $exam->form->questions()->pluck('id');

// 2. ข้อที่ผู้เข้าสอบตอบแล้ว
$answered = $participant->questions()
    ->whereNotNull('question_choice_id')
    ->pluck('question_id');

// 3. หาข้อที่ยังไม่ตอบ (ได้เป็น question_id)
$missing = $totalQuestions->diff($answered);

// 4. แปลงเป็น question_order ของผู้เข้าสอบ
$missingOrders = $participant->questions()
    ->whereIn('question_id', $missing)
    ->pluck('order')
    ->sort()
    ->values(); // เช่น [2, 5, 7]

if ($missingOrders->isNotEmpty()) {
    return back()->withErrors([
        'exam' => 'กรุณาตอบให้ครบทุกข้อ ข้อที่ยังไม่ตอบ: ' . $missingOrders->implode(', ')
    ]);
}



    // สถานะเสร็จ
    $participant->update([
        'status' => 'finished',
        'finished_at' => now(),
    ]);

    // คำนวณคะแนนทีเดียว
    $calc = $this->calculateScore($participant);

    $participant->update([
        'score' => $calc['score'],
    ]);

    // นับข้อมูลเบา ๆ สำหรับ Monitor เท่านั้น
    $answeredCount = $participant->questions()
        ->whereNotNull('question_choice_id')
        ->count();

    $cheatCount = $participant->cheats()->count();

    // เตรียม payload ที่ “เบามาก”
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

    // ส่ง event ด้วย payload เล็ก ๆ
    event(new ParticipantUpdated($exam->id, $payload));

    return redirect()->route('exams.result', $exam);
}


  


    public function export(ExamSession $exam) {
        $fileName = 'participants.xlsx';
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

                $rows = $participants->map(function ($p) use ($statusMap) {

                    return [
                        'ชื่อ-นามสกุล'       => $p->name,
                        'เลขที่'     => $p->number,
                        'ห้อง'       => $p->room,
                        'คะแนน'      => $p->score,

                        // แปลง status → ภาษาไทย
                        'สถานะ'     => $statusMap[$p->status] ?? $p->status,

                        // แปลงวันที่ → mm/dd/yyyy
                        'ส่งเมื่อ' => $p->finished_at
                            ? \Carbon\Carbon::parse($p->finished_at)
                                ->locale('th')
                                ->translatedFormat('j M ')
                            . (\Carbon\Carbon::parse($p->finished_at)->year + 543)
                            : null,


                    ];
                })->toArray();

                $writer->addRows($rows);
                flush();
        });

        return $writer->toBrowser();
    }

}

