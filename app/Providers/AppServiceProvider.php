<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // ชื่อสั้นในคอลัมน์ *_type แทนชื่อคลาส เปลี่ยนชื่อคลาสภายหลังได้โดยข้อมูลไม่เสีย
        \Illuminate\Database\Eloquent\Relations\Relation::morphMap([
            'lesson' => \App\Models\Lesson::class,
            'exam' => \App\Models\ExamSession::class,
            'assignment' => \App\Models\Assignment::class,
            'submission' => \App\Models\AssignmentSubmission::class,
            'user' => \App\Models\User::class,
            'student' => \App\Models\Student::class,
        ]);

        // บังคับ https เฉพาะเมื่อ APP_URL เป็น https ถ้าบังคับทุกโดเมน เซิร์ฟเวอร์ที่เปิดด้วย http จะโหลดหน้าเว็บไม่ขึ้น
        // ส่วนการเข้าผ่าน proxy (Tunnel, nginx) TrustConfiguredProxies จัดการ scheme ให้ตามแต่ละคำขอ
        if (str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        // เปิดจากโดเมนอื่นนอกจาก localhost: ใช้ไฟล์ build เสมอ ไม่ใช้ Vite dev server (กันจอขาวบนมือถือ)
        if (!in_array(request()->getHost(), ['localhost', '127.0.0.1'], true)) {
            Vite::useHotFile(storage_path('hot_disabled'));
        }

        // นับแยกรายคน ไม่ใช่ราย IP เพราะนักเรียนทั้งห้องอาจออกอินเทอร์เน็ตด้วย IP เดียวกัน
        RateLimiter::for('exam', function (Request $request) {
            $userKey = $request->user()?->getAuthIdentifier() ?? Auth::guard('student')->id();

            return $userKey !== null
                ? Limit::perMinute(200)->by("exam-user:{$userKey}")
                : Limit::perMinute(1000)->by("exam-guest:{$request->ip()}");
        });

        Inertia::share([
            'auth.student' => function () {
                return Auth::guard('student')->user()
                    ? Auth::guard('student')->user()->only('id', 'name', 'number', 'room')
                    : null;
            },
        ]);
    }
}
