<?php

namespace App\Http\Controllers;

use App\Support\CurrentActor;

/**
 * กระดิ่งแจ้งเตือน (ใช้ได้ทั้งครูและนักเรียน) รายการล่าสุดส่งไปทุกหน้าผ่าน HandleInertiaRequests
 */
class NotificationController extends Controller
{
    public function open(string $id)
    {
        $actor = CurrentActor::get();
        abort_unless($actor, 401);
        $notification = $actor->notifications()->whereKey($id)->firstOrFail();
        $notification->markAsRead();

        // เปิดได้เฉพาะ path ภายในระบบ กัน open redirect
        $url = (string) ($notification->data['url'] ?? '/');

        return redirect(str_starts_with($url, '/') && ! str_starts_with($url, '//') ? $url : '/');
    }

    public function readAll()
    {
        $actor = CurrentActor::get();
        abort_unless($actor, 401);
        $actor->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }

    /**
     * ข้อมูลกระดิ่งสำหรับ shared props
     */
    public static function summary(): ?array
    {
        $actor = CurrentActor::get();
        if (! $actor) {
            return null;
        }

        return [
            'unread' => $actor->unreadNotifications()->count(),
            'items' => $actor->notifications()->latest()->limit(10)->get()->map(fn ($n) => [
                'id' => $n->id,
                'title' => $n->data['title'] ?? '',
                'body' => $n->data['body'] ?? '',
                'kind' => $n->data['kind'] ?? '',
                'read' => $n->read_at !== null,
                'created_at' => $n->created_at->toIso8601String(),
            ]),
        ];
    }
}
