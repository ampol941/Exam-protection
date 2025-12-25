<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\FormController;
use App\Http\Controllers\ExamController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Middleware\EnsureExamStudent;
Route::get('/', function () {
    if (auth()->check()) {
        return redirect()->route('forms.index');
    }

    return redirect()->route('login');
})->name('home');

Route::middleware(['throttle:5,1'])->group(function () {
  
});
Route::middleware(['guest:web'])->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/login', function () {
            return Inertia::render('login');
        })->name('login');
        Route::post('/login', [AuthController::class, 'login'])->name('auth.login');

    });
});

Route::get('split', function () {
    return Inertia::render('split');
});

Route::middleware(['auth:web', 'throttle:100,1'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('/auth/profile', [AuthController::class, 'profile'])->name('auth.profile');
    Route::put('/auth/profile', [AuthController::class, 'updateProfile'])->name('auth.update.profile');
    Route::put('/auth/change-password', [AuthController::class, 'changePassword'])->name('auth.change.password');
    
    Route::prefix('forms')->group(function () {
        Route::get('/', [FormController::class, 'index'])->name('forms.index');
        Route::post('/', [FormController::class, 'store'])->name('forms.store');
        Route::put('/{form}', [FormController::class, 'update'])->name('forms.update');
        Route::delete('/{form}', [FormController::class, 'destroy'])->name('forms.destroy');
        Route::post('/{form}/exam', [\App\Http\Controllers\FormExamController::class, 'store'])->name('forms.exam.store');
        Route::get('/create', [FormController::class, 'create'])->name('forms.create');
        Route::get('/{form}/edit', [FormController::class, 'edit'])->name('forms.edit');

    });
});


Route::prefix('exams')->group(function () {
     Route::middleware(['throttle:100,1'])->group(function () {
    Route::middleware(EnsureExamStudent::class)->group(function () {
        Route::get('/{exam}', [ExamController::class, 'showExam'])->name('exams.show');
        Route::post('/{exam}/start', [ExamController::class, 'startExam'])->name('exams.start');
        Route::post('/{exam}/autosave', [ExamController::class, 'autosave'])->name('exams.autosave');
        Route::post('/{exam}/cheat', [ExamController::class, 'cheat'])->name('exams.cheat');
        Route::get('/{exam}/result', [ExamController::class, 'showResult'])->name('exams.result');
        Route::post('/{exam}/submit', [ExamController::class, 'submitExam'])->name('exams.submit');
    });
        Route::delete('/{exam}', [ExamController::class, 'destroy']);

        Route::get('/{exam}/join', [ExamController::class, 'showJoin'])->name('exams.join');
        Route::post('/{exam}/join', [ExamController::class, 'storeJoin'])->name('exams.join.store');
        Route::post('/{exam}/kick/{participant}', [ExamController::class, 'kick'])->name('exams.kick');
        Route::post('/{exam}/open', [ExamController::class, 'openExam'])->name('exams.open');
        Route::post('/{exam}/close', [ExamController::class, 'closeExam'])->name('exams.close');
        Route::get('/{exam}/cheat-history/{participant}', [ExamController::class, 'cheatHistory'])->name('exams.cheat-history');;
        Route::post('/{exam}/cheat/allow/{participant}', [ExamController::class, 'allowCheat'])->name('exams.allow-cheat');;
        Route::post('/{exam}/cheat/ban/{participant}', [ExamController::class, 'banCheat'])->name('exams.ban-cheat');;
        Route::get('/{exam}/monitor', [ExamController::class, 'monitor'])->name('exams.monitor');
        Route::get('/{exam}/export', [ExamController::class, 'export'])->name('exams.export');
    });
});

Route::get('/about', function () {
    return Inertia::render('about');
});

Route::get('/test', function () {
    return Inertia::render('demo');
});
