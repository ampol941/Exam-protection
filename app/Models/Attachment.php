<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\Storage;

/**
 * ไฟล์แนบ เก็บใน storage/app/private (ไม่ใช่ public) และส่งผ่าน controller ที่ตรวจสิทธิ์เท่านั้น
 */
class Attachment extends Model
{
    /** ประเภทที่เปิดดูในเบราว์เซอร์ได้ ที่เหลือดาวน์โหลด */
    public const INLINE_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    protected $fillable = ['disk', 'path', 'original_name', 'mime_type', 'size'];

    protected static function booted(): void
    {
        static::deleted(fn (Attachment $file) => Storage::disk($file->disk)->delete($file->path));
    }

    public function attachable(): MorphTo
    {
        return $this->morphTo();
    }

    public function toClient(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->original_name,
            'size' => $this->size,
            'mime' => $this->mime_type,
            'url' => route('attachments.show', $this),
        ];
    }
}
