<?php

namespace App\Services;

use App\Models\Attachment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;

/**
 * เก็บไฟล์แนบลง storage/app/private (ไม่เปิดสาธารณะ) ใช้ร่วมกับบทเรียน โจทย์งาน และงานที่นักเรียนส่ง
 */
class AttachmentStorage
{
    public const MAX_FILE_KB = 20480;
    public const FILE_TYPES = 'pdf,doc,docx,ppt,pptx,xls,xlsx,odt,odp,ods,txt,csv,zip,jpg,jpeg,png,gif,webp,mp3';

    /**
     * @param  Model  $owner  model ที่มี attachments() (morphMany)
     * @param  array<UploadedFile>  $files
     */
    public static function store(Model $owner, array $files, string $directory): void
    {
        foreach ($files as $file) {
            // นามสกุลจากเนื้อไฟล์ ไม่ใช้ชื่อไฟล์ที่ผู้ใช้ส่งมา
            $path = $file->storeAs($directory, Str::uuid().'.'.($file->extension() ?: 'bin'), 'local');
            $name = Str::limit(str_replace(['/', '\\', "\0"], '_', $file->getClientOriginalName()), 200, '');

            $owner->attachments()->save(new Attachment([
                'disk' => 'local',
                'path' => $path,
                'original_name' => $name ?: 'file',
                'mime_type' => (string) $file->getMimeType(),
                'size' => (int) $file->getSize(),
            ]));
        }
    }

    /**
     * กฎตรวจไฟล์ที่ใช้ร่วมกัน
     */
    public static function rules(int $maxFiles): array
    {
        return [
            'files' => ['sometimes', 'array', 'max:'.max(0, $maxFiles)],
            'files.*' => ['file', 'max:'.self::MAX_FILE_KB, 'mimes:'.self::FILE_TYPES],
            'remove_attachment_ids' => ['sometimes', 'array'],
            'remove_attachment_ids.*' => ['integer'],
        ];
    }

    public static function messages(int $maxFiles): array
    {
        return [
            'files.max' => "แนบไฟล์ได้ไม่เกิน {$maxFiles} ไฟล์",
            'files.*.uploaded' => 'อัปโหลดไฟล์ไม่สำเร็จ ไฟล์อาจใหญ่เกินที่เซิร์ฟเวอร์ตั้งไว้ (upload_max_filesize)',
            'files.*.max' => 'ไฟล์ละไม่เกิน '.(self::MAX_FILE_KB / 1024).' MB',
            'files.*.mimes' => 'ไม่รองรับไฟล์ประเภทนี้ (รองรับ PDF, Office, รูปภาพ, ZIP, MP3) วิดีโอให้ใช้ลิงก์ YouTube',
        ];
    }

    /**
     * จำนวนไฟล์ที่ยังแนบเพิ่มได้ หลังหักไฟล์เดิมที่ไม่ได้ลบ
     */
    public static function remainingSlots(?Model $owner, int $max, array $removeIds): int
    {
        if (! $owner) {
            return $max;
        }
        $kept = $owner->attachments()->whereNotIn('id', $removeIds ?: [0])->count();

        return $max - $kept;
    }
}
