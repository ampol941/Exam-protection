<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ClassroomController;
use App\Http\Controllers\CourseController;
use App\Http\Controllers\CourseExamController;
use App\Http\Controllers\StudentCourseController;
use App\Http\Controllers\StudentAuthController;
use App\Http\Controllers\StudentDashboardController;
use App\Http\Controllers\ExamController;
use App\Http\Controllers\FormController;
use App\Http\Controllers\GoogleFormController;
use App\Http\Controllers\LegalPageController;
use App\Http\Controllers\WordImportController;
use App\Http\Middleware\EnsureExamStudent;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    if (auth('web')->check()) {
        return redirect()->route('forms.index');
    }
    if (auth()->guard('student_account')->check()) {
        return redirect()->route('student.dashboard');
    }

    return Inertia::render('home');
})->name('home');

Route::get('/error', function () {
    return Inertia::render('errorPage');
});

Route::middleware(['auth:web'])->prefix('google')->name('google.')->group(function () {
    Route::match(['get', 'post'], '/import', [GoogleFormController::class, 'import'])->name('import');
    Route::get('/form/{formId}', [GoogleFormController::class, 'getForm'])->name('form');
});

Route::get('/privacy-policy', [LegalPageController::class, 'privacy']);
Route::get('/terms-of-service', [LegalPageController::class, 'terms']);

// ===== บัญชีนักเรียน =====
Route::prefix('student')->group(function () {
    Route::middleware(['guest:student_account'])->group(function () {
        Route::get('/login', [StudentAuthController::class, 'showLogin'])->name('student.login');
        Route::post('/login', [StudentAuthController::class, 'login'])->name('student.login.store');
        Route::get('/register', [StudentAuthController::class, 'showRegister'])->name('student.register');
        // ทั้งห้องอาจสมัครพร้อมกันจาก IP เดียว จึงตั้งเพดานไว้สูง
        Route::post('/register', [StudentAuthController::class, 'register'])
            ->middleware('throttle:120,1')
            ->name('student.register.store');
    });

    Route::middleware(['auth:student_account'])->group(function () {
        Route::get('/', [StudentDashboardController::class, 'index'])->name('student.dashboard');
        Route::put('/password', [StudentDashboardController::class, 'updatePassword'])->name('student.password');
        Route::post('/logout', [StudentAuthController::class, 'logout'])->name('student.logout');

        Route::get('/courses/{course}', [StudentCourseController::class, 'show'])->name('student.courses.show');
    });
});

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
        Route::post('/classrooms', [ClassroomController::class, 'store'])->name('classrooms.store');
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

// ===== รายวิชา (ครู): ข้อสอบของวิชาที่ครูสอน =====
// scopeBindings: รายการข้อสอบใน URL ต้องเป็นของรายวิชานั้น
Route::middleware(['auth:web', 'throttle:100,1'])->prefix('courses')->name('courses.')->scopeBindings()->group(function () {
    Route::get('/', [CourseController::class, 'index'])->name('index');
    Route::get('/create', [CourseController::class, 'create'])->name('create');
    Route::post('/', [CourseController::class, 'store'])->name('store');
    Route::get('/{course}', [CourseController::class, 'show'])->name('show');
    Route::get('/{course}/edit', [CourseController::class, 'edit'])->name('edit');
    Route::put('/{course}', [CourseController::class, 'update'])->name('update');
    Route::delete('/{course}', [CourseController::class, 'destroy'])->name('destroy');

    Route::post('/{course}/exams', [CourseExamController::class, 'attach'])->name('exams.attach');
    Route::patch('/{course}/items/{item}', [CourseExamController::class, 'update'])->name('items.update');
    Route::delete('/{course}/items/{item}', [CourseExamController::class, 'destroy'])->name('items.destroy');

    Route::get('/{course}/scores', [CourseExamController::class, 'scores'])->name('scores');
    Route::get('/{course}/scores/export', [CourseExamController::class, 'export'])->name('scores.export');
});

Route::middleware('throttle:120,1')->group(function () {
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::post('/notifications/{id}/open', [NotificationController::class, 'open'])->name('notifications.open');
});

Route::prefix('exams')->group(function () {
    Route::middleware(['throttle:exam'])->group(function () {
        Route::middleware(EnsureExamStudent::class)->group(function () {
            Route::get('/{exam}', [ExamController::class, 'showExam'])->name('exams.show');
            Route::post('/{exam}/start', [ExamController::class, 'startExam'])->name('exams.start');
            Route::post('/{exam}/autosave', [ExamController::class, 'autosave'])->name('exams.autosave');
            Route::post('/{exam}/cheat', [ExamController::class, 'cheat'])->name('exams.cheat');
            Route::get('/{exam}/result', [ExamController::class, 'showResult'])->name('exams.result');
            Route::post('/{exam}/submit', [ExamController::class, 'submitExam'])->name('exams.submit');
            Route::post('/{exam}/force-submit', [ExamController::class, 'forceSubmitExam'])->name('exams.force-submit');
            Route::get('/{exam}/time', [ExamController::class, 'timeStatus'])->name('exams.time');
            Route::post('/{exam}/retake', [ExamController::class, 'retake'])->name('exams.retake');
        });
        Route::get('/{exam}/join', [ExamController::class, 'showJoin'])->name('exams.join');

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
            Route::post('/{exam}/release-results', [ExamController::class, 'releaseResults'])->name('exams.release-results');
            Route::get('/{exam}/grading', [\App\Http\Controllers\GradingController::class, 'index'])->name('exams.grading');
            Route::post('/{exam}/grading/{participant}', [\App\Http\Controllers\GradingController::class, 'update'])->name('exams.grading.update');
            Route::post('/{exam}/hide-results', [ExamController::class, 'hideResults'])->name('exams.hide-results');
            Route::post('/{exam}/retake/open', [ExamController::class, 'openRetake'])->name('exams.retake.open');
            Route::post('/{exam}/retake/close', [ExamController::class, 'closeRetake'])->name('exams.retake.close');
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
