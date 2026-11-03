<?php

namespace App\Providers;

use Illuminate\Support\Facades\Auth;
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
        // หากเปิดผ่าน Cloudflare Tunnel หรือโดเมนภายนอก:
        // 1. บังคับ URL Scheme เป็น https ทั้งหมดเพื่อไม่ให้เบราว์เซอร์มือถือบล็อก Mixed Content
        // 2. ปิดการใช้ public/hot (Vite dev server) อัตโนมัติ เพื่อให้โหลดไฟล์ build ที่คอมไพล์แล้วโดยตรง แก้ปัญหาจอขาว 100%
        if (
            (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') ||
            request()->header('x-forwarded-proto') === 'https' ||
            str_contains(config('app.url'), 'https://') ||
            !in_array(request()->getHost(), ['localhost', '127.0.0.1'])
        ) {
            URL::forceScheme('https');
            Vite::useHotFile(storage_path('hot_disabled'));
        }

        Inertia::share([
            'auth.student' => function () {
                return Auth::guard('student')->user()
                    ? Auth::guard('student')->user()->only('id', 'name', 'number', 'room')
                    : null;
            },
        ]);
    }
}
