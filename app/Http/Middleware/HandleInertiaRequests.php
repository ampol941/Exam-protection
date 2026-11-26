<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'auth' => [
                'student' => auth()->guard('student')->user(),
                'studentAccount' => fn () => auth()->guard('student_account')->user()?->only('student_number', 'first_name', 'last_name'),
                // ต้องระบุ guard web: ในหน้าที่ใช้ auth:student_account ตัว middleware เปลี่ยน guard หลักเป็นนักเรียน
                // $request->user() จึงได้นักเรียน แล้วแถบเมนูจะแสดงปุ่มของครู (กดแล้วเด้งไปหน้าล็อกอินครู)
                'user' => auth('web')->user(),
            ],
            // กระดิ่งแจ้งเตือนของครูหรือนักเรียนที่ล็อกอินอยู่
            'notifications' => fn () => \App\Http\Controllers\NotificationController::summary(),
            // ลิงก์แบบสอบถาม ส่งเฉพาะ http(s) เพื่อไม่ให้ค่าแปลกใน .env กลายเป็นลิงก์ที่รันสคริปต์ได้
            'feedbackUrl' => self::feedbackUrl(),
        ];
    }

    public static function feedbackUrl(): ?string
    {
        $url = trim((string) config('services.feedback_form.url'));

        return preg_match('#^https?://#i', $url) ? $url : null;
    }
}
