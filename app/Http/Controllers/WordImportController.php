<?php

namespace App\Http\Controllers;

use App\Services\WordExamParserService;
use Illuminate\Http\Request;

class WordImportController extends Controller
{
    public function import(Request $request, WordExamParserService $parser)
    {
        $request->validate([
            'file' => 'required|file|max:25600',
        ], [
            'file.required' => 'กรุณาเลือกไฟล์ข้อสอบ Word (.docx)',
            'file.file' => 'ไฟล์ที่อัปโหลดไม่ถูกต้อง',
            'file.max' => 'ขนาดไฟล์ต้องไม่เกิน 25MB',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());

        if ($ext !== 'docx') {
            return response()->json([
                'error' => 'ระบบรองรับเฉพาะไฟล์ Word นามสกุล .docx เท่านั้น (หากเป็น .doc กรุณากด Save As เป็น .docx ก่อนอัปโหลด)',
            ], 422);
        }

        try {
            $parsed = $parser->parse($file->getRealPath());

            if (empty($parsed['questions'])) {
                return response()->json([
                    'error' => 'ไม่พบข้อสอบที่ตรงตามรูปแบบในไฟล์ Word นี้ กรุณาตรวจสอบว่ามีข้อสอบขึ้นต้นด้วยตัวเลข เช่น 1. 2. 3.',
                ], 422);
            }

            return response()->json([
                'success' => true,
                ...$parsed,
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Word import failed: ' . $e->getMessage(), ['exception' => $e]);

            // ไม่ส่งรายละเอียดภายในระบบ (path, stack) ให้ผู้ใช้ ยกเว้นตอน debug
            $detail = config('app.debug') ? ': ' . $e->getMessage() : ' กรุณาตรวจสอบว่าไฟล์ไม่เสียหายและเป็น .docx จริง';

            return response()->json([
                'error' => 'เกิดข้อผิดพลาดในการอ่านไฟล์ Word' . $detail,
            ], 422);
        }
    }
}
