<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ExamController;
use App\Http\Controllers\FormController;
use App\Http\Controllers\GoogleFormController;
use App\Http\Controllers\WordImportController;
use App\Http\Middleware\EnsureExamStudent;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    if (auth()->check()) {
        return redirect()->route('forms.index');
    }

    return Inertia::render('home');
})->name('home');

Route::get('/error', function () {
    return Inertia::render('errorPage');
});

Route::middleware(['auth:web'])->prefix('google')->name('google.')->group(function () {
    Route::get('/auth', [GoogleFormController::class, 'auth'])->name('auth');
    Route::get('/callback', [GoogleFormController::class, 'callback'])->name('callback');
    Route::get('/session', [GoogleFormController::class, 'checkSession'])->name('session');
    Route::post('/config', [GoogleFormController::class, 'saveConfig'])->name('config');
    Route::post('/logout', [GoogleFormController::class, 'logout'])->name('logout');
    Route::match(['get', 'post'], '/import', [GoogleFormController::class, 'import'])->name('import');
    Route::get('/form/{formId}', [GoogleFormController::class, 'getForm'])->name('form');
});

Route::view('/privacy-policy', 'privacy-policy');
Route::view('/terms-of-service', 'terms-of-service');

Route::middleware(['guest:web'])->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/login', function () {
            return Inertia::render('login');
        })->name('login');
        Route::post('/login', [AuthController::class, 'login'])->name('auth.login');
    });
});

Route::middleware(['auth:web', 'throttle:100,1'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('/auth/profile', [AuthController::class, 'profile'])->name('auth.profile');
    Route::put('/auth/profile', [AuthController::class, 'updateProfile'])->name('auth.update.profile');
    Route::put('/auth/change-password', [AuthController::class, 'changePassword'])->name('auth.change.password');

    Route::prefix('forms')->group(function () {
        Route::get('/', [FormController::class, 'index'])->name('forms.index');
        Route::post('/', [FormController::class, 'store'])->name('forms.store');
        Route::post('/upload-image', [FormController::class, 'uploadImage'])->name('forms.upload-image');
        Route::post('/import-word', [WordImportController::class, 'import'])->name('forms.import-word');
        Route::match(['get', 'post'], '/{form}/share', [FormController::class, 'share'])->name('forms.share');
        Route::put('/{form}', [FormController::class, 'update'])->name('forms.update');
        Route::delete('/{form}', [FormController::class, 'destroy'])->name('forms.destroy');
        Route::post('/{form}/exam', [\App\Http\Controllers\FormExamController::class, 'store'])->name('forms.exam.store');
        Route::get('/create', [FormController::class, 'create'])->name('forms.create');
        Route::get('/{form}/edit', [FormController::class, 'edit'])->name('forms.edit');
        Route::put('/{form}/exams/{exam}', [\App\Http\Controllers\FormExamController::class, 'update'])->name('forms.exams.update');
    });
});

Route::prefix('exams')->group(function () {
    Route::middleware(['throttle:200,1'])->group(function () {
        Route::middleware(EnsureExamStudent::class)->group(function () {
            Route::get('/{exam}', [ExamController::class, 'showExam'])->name('exams.show');
            Route::post('/{exam}/start', [ExamController::class, 'startExam'])->name('exams.start');
            Route::post('/{exam}/autosave', [ExamController::class, 'autosave'])->name('exams.autosave');
            Route::post('/{exam}/cheat', [ExamController::class, 'cheat'])->name('exams.cheat');
            Route::get('/{exam}/result', [ExamController::class, 'showResult'])->name('exams.result');
            Route::post('/{exam}/submit', [ExamController::class, 'submitExam'])->name('exams.submit');
            Route::post('/{exam}/force-submit', [ExamController::class, 'forceSubmitExam'])->name('exams.force-submit');
            Route::get('/{exam}/time', [ExamController::class, 'timeStatus'])->name('exams.time');
        });
        Route::get('/{exam}/join', [ExamController::class, 'showJoin'])->name('exams.join');
        Route::post('/{exam}/join', [ExamController::class, 'storeJoin'])->name('exams.join.store');

        // เส้นทางสำหรับครู: ต้องล็อกอิน และ ExamController ตรวจว่าเป็นเจ้าของฟอร์มอีกชั้น
        Route::middleware(['auth:web'])->group(function () {
            Route::delete('/{exam}', [ExamController::class, 'destroy']);
            Route::post('/{exam}/kick/{participant}', [ExamController::class, 'kick'])->name('exams.kick');
            Route::post('/{exam}/open', [ExamController::class, 'openExam'])->name('exams.open');
            Route::post('/{exam}/close', [ExamController::class, 'closeExam'])->name('exams.close');
            Route::get('/{exam}/cheat-history/{participant}', [ExamController::class, 'cheatHistory'])->name('exams.cheat-history');
            Route::post('/{exam}/cheat/allow/{participant}', [ExamController::class, 'allowCheat'])->name('exams.allow-cheat');
            Route::post('/{exam}/cheat/ban/{participant}', [ExamController::class, 'banCheat'])->name('exams.ban-cheat');
            Route::get('/{exam}/monitor', [ExamController::class, 'monitor'])->name('exams.monitor');
            Route::post('/{exam}/time-limit', [ExamController::class, 'updateTimeLimit'])->name('exams.time-limit');
            Route::post('/{exam}/extend-time', [ExamController::class, 'extendExamTime'])->name('exams.extend-time');
            Route::post('/{exam}/release-results', [ExamController::class, 'releaseResults'])->name('exams.release-results');
            Route::get('/{exam}/grading', [\App\Http\Controllers\GradingController::class, 'index'])->name('exams.grading');
            Route::get('/{exam}/similarity', [\App\Http\Controllers\SimilarityController::class, 'index'])->name('exams.similarity');
            Route::post('/{exam}/grading/{participant}', [\App\Http\Controllers\GradingController::class, 'update'])->name('exams.grading.update');
            Route::post('/{exam}/hide-results', [ExamController::class, 'hideResults'])->name('exams.hide-results');
            Route::post('/{exam}/extend-time/{participant}', [ExamController::class, 'extendParticipantTime'])->name('exams.extend-time.participant');
            Route::get('/{exam}/export/summary', [ExamController::class, 'exportSummary'])
                ->name('exams.export.summary');
            Route::get('/{exam}/export/all-answers', [ExamController::class, 'exportAllAnswers'])
                ->name('exams.export.allAnswers');
            Route::get('/{exam}/export/pending', [ExamController::class, 'exportPendingAnswers'])
                ->name('exams.export.pending');
            Route::get('/{exam}/export/matrix', [ExamController::class, 'exportAnswerMatrix'])
                ->name('exams.export.matrix');
        });
    });
});

Route::get('/about', function () {
    return Inertia::render('about');
});
