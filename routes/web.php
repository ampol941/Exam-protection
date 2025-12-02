<?php

use App\Events\MessageSent;
use App\Events\ParticipantUpdated;
use App\Http\Controllers\FormController;
use App\Http\Controllers\ExamController;
use App\Models\ExamSession;
use App\Models\Form;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::get('/login', function () {
    return Inertia::render('login');
});

Route::prefix('forms')->group(function () {
    Route::get('/', [FormController::class, 'index'])->name('forms.index');
    Route::post('/', [FormController::class, 'store'])->name('forms.store');
    Route::put('/{form}', [FormController::class, 'update'])->name('forms.update');
    Route::delete('/{form}', [FormController::class, 'destroy'])->name('forms.destroy');
    Route::post('/{form}/exam', [\App\Http\Controllers\FormExamController::class, 'store'])->name('forms.exam.store');
    Route::get('/create', [FormController::class, 'create'])->name('forms.create');
    Route::get('/{form}/edit', [FormController::class, 'edit'])->name('forms.edit');

});

Route::prefix('exams')->group(function () {

    Route::get('/{exam}/join', [ExamController::class, 'showJoin'])->name('exams.join');
    Route::post('/{exam}/join', [ExamController::class, 'storeJoin'])->name('exams.join.store');

    Route::get('/{exam}', [ExamController::class, 'showExam'])->name('exams.show');
    Route::post('/{exam}/start', [ExamController::class, 'startExam'])->name('exams.start');

    Route::post('/{exam}/autosave', [ExamController::class, 'autosave'])->name('exams.autosave');
    Route::post('/{exam}/cheat', [ExamController::class, 'cheat'])->name('exams.cheat');

    Route::post('/{exam}/submit', [ExamController::class, 'submitExam'])->name('exams.submit');
    Route::get('/{exam}/result', [ExamController::class, 'showResult'])->name('exams.result');

    Route::post('/{exam}/open', [ExamController::class, 'openExam'])->name('exams.open');
    Route::post('/{exam}/close', [ExamController::class, 'closeExam'])->name('exams.close');

    Route::get('/{exam}/cheat-history/{participant}', [ExamController::class, 'cheatHistory'])->name('exams.cheat-history');;

    Route::post('/{exam}/cheat/allow/{participant}', [ExamController::class, 'allowCheat'])->name('exams.allow-cheat');;
    Route::post('/{exam}/cheat/ban/{participant}', [ExamController::class, 'banCheat'])->name('exams.ban-cheat');;
    Route::get('/{exam}/monitor', [ExamController::class, 'monitor'])->name('exams.monitor');

    Route::get('/{exam}/export', [ExamController::class, 'export'])->name('exams.export');
});

Route::get('/about', function () {
    return Inertia::render('about');
});

Route::get('/cheat', function () {
    $participant = \App\Models\ExamParticipant::where('id', '019ad570-6ad7-72d3-a91f-2aba9ed94787')->get()->first();
    $participant->cheats()->create([
        'type' => 'fullscreen_exit'
    ]);
});

Route::get('/demo/send/{number}/{status}/{count}', function($number,$status, $count) {
    $participant = \App\Models\ExamParticipant::where('number',$number)->get()->first();
//    $participant->loadCount([
//        'questions as answered_count' => function($q) {
//            $q->whereNotNull('question_choice_id');
//        },
//        'questions as total_questions_count'
//    ]);
    $participant->answered_count = $count ;
    $participant->status = $status;
    event(new ParticipantUpdated('019acde9-560a-7256-8d18-57b1f1f728ed', $participant));
    return "sent!";
});

Route::get('/demo/cheat/{number}/{type}', function($number,$type) {
    $participant = \App\Models\ExamParticipant::where('number',$number)->get()->first();

    event(new \App\Events\ParticipantCheated('019acde9-560a-7256-8d18-57b1f1f728ed', $participant, $type));
    return "sent!";
});

Route::get('whoami', function () {
    return auth()->user();
});
Route::get('/demo/private/{id}', function($id) {
//    $user = auth()->user();
    event(new \App\Events\HelloEvent($id));
    return "sent private!";
});

Route::get('/demo', function() {
  return Inertia::render('demo');
});


//
//Route::get('/exam/{examSession}', [\App\Http\Controllers\ExamController::class, 'show'])->name('exam.join');
//
//Route::post('/exam/{examSession}/join', [\App\Http\Controllers\ExamController::class, 'join'])->name('exam.join');
//
//Route::post('/exam/{examSession}/start', [\App\Http\Controllers\ExamController::class, 'start'])->name('exam.start');


Route::get('/test', function () {
    return Inertia::render('test');
})->name('test');


Route::get('/reverb', function () {
    return Inertia::render('reverb');
})->name('reverb');

Route::get('/teacher', function () {
    return Inertia::render('teacher');
})->name('teacher');

Route::post('/message', function (Request $request) {
    broadcast(new MessageSent($request->user, $request->message));
    return response()->json(['status' => 'Message broadcasted']);
});

Route::get('/action', function (Request $request) {
    broadcast(new \App\Events\FormAction($request->action,$request->name));
    return 'sent';
});

Route::get('/list', function (){
    return Inertia::render('forms/list');
});


Route::get('/b', function (){
//    Form::Create([
//        "title" => "หน่วยที่ 1 วิชาภาษาไทย",
//        "description" => "ให้นักเรียนเลือกคำตอบที่ถูกต้องที่สุด",
//        "owner_id" => "66202040021",
//    ]);
//    \App\Models\Question::Create([
//        'form_id' => 'b11c2527-c5e6-11f0-89c0-c9e0098a9963',
//        'question_text' => 'ไก่กับไข่อะไรเกิดก่อนกัน',
//        'description' => 'ตอบข้อที่ถูกที่สุด',
//        'is_required' => true,
//        'point' => 10,
//        'order' => 1
//    ]);
//    $questions = \App\Models\Question::find('17c0fabb-c5e7-11f0-89c0-c9e0098a9963');
//
//    $questions->choices()->create([
//        "choice_text" => "ไก่",
//        "is_correct" => true,
//    ]);

//    $session = \App\Models\ExamSession::Create([
//        "form_id" => "b11c2527-c5e6-11f0-89c0-c9e0098a9963",
//        "teacher_id" => "66202040021",
//        "exam_code" => "A23rB",
//        "start_date" => Carbon::now(),
//        "end_date" => Carbon::now()->addDay(1),
//    ]);
    $session = ExamSession::find('a537ae98-c5e7-11f0-89c0-c9e0098a9963');
//
    $user = $session->participants()->create([
        "name" => "Mark",
        "number" => "21",
        "room" => "ชพค.3/1",
        "started_at" => Carbon::now(),
    ]);

    dd($user);
//

//    $user = \App\Models\ExamParticipant::find('bc2bea8f-c534-11f0-8a14-cae41bd6e0e2');
//    Auth::guard('student')->login($user);
//
//    dd(Auth::guard('student')->user());

    return "done";
});
