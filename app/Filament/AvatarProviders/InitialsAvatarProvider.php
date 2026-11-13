<?php

namespace App\Filament\AvatarProviders;

use Filament\AvatarProviders\Contracts\AvatarProvider;
use Filament\Facades\Filament;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Model;

/**
 * รูปโปรไฟล์ตัวอักษรย่อ สร้างในระบบเป็น SVG
 * ค่าเริ่มต้นของ Filament ดึงรูปจาก ui-avatars.com ซึ่งส่งชื่อผู้ใช้ออกไปภายนอก และใช้ไม่ได้ถ้าเซิร์ฟเวอร์ออกเน็ตไม่ได้
 */
class InitialsAvatarProvider implements AvatarProvider
{
    public function get(Model|Authenticatable $record): string
    {
        $initials = collect(preg_split('/\s+/u', trim((string) Filament::getNameForDefaultAvatar($record))))
            ->map(fn (string $word) => mb_substr(preg_replace('/^[^\p{L}\p{N}]+/u', '', $word), 0, 1))
            ->filter()
            ->take(2)
            ->join('');

        $text = htmlspecialchars(mb_strtoupper($initials ?: '?'), ENT_QUOTES | ENT_XML1);

        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'
            .'<rect width="64" height="64" fill="#1976d2"/>'
            .'<text x="50%" y="50%" dy=".35em" text-anchor="middle" fill="#ffffff" '
            .'font-family="Kanit, sans-serif" font-size="26" font-weight="600">'.$text.'</text>'
            .'</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }
}
