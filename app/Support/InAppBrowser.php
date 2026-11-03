<?php

namespace App\Support;

/**
 * ตรวจจับ In-App Browser ของ Facebook Messenger / Facebook และ LINE จาก User-Agent
 * (ใช้คู่กับ resources/js/lib/inAppBrowser.ts ฝั่งหน้าเว็บ)
 */
class InAppBrowser
{
    public static function detect(?string $userAgent): ?string
    {
        if (!$userAgent) {
            return null;
        }

        if (preg_match('/FBAN|FBAV|FBIOS|FB_IAB/i', $userAgent)) {
            return 'messenger';
        }

        if (preg_match('/\bLine\//', $userAgent)) {
            return 'line';
        }

        return null;
    }

    public const MESSAGE = 'ไม่อนุญาตให้ทำข้อสอบผ่านเบราว์เซอร์ของ Messenger หรือ LINE กรุณาเปิดลิงก์ด้วย Chrome หรือ Safari';
}
