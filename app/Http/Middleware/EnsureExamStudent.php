<?php

namespace App\Http\Middleware;

use App\Models\ExamSession;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureExamStudent
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $exam = $request->route('exam');
        $examId = $exam instanceof ExamSession ? $exam->id : $exam;

        $currentStudent = auth()->guard('student')->user();
        $valid = $currentStudent && (!$examId || $currentStudent->exam_session_id === $examId);

        if (!$valid) {
            // fetch/JSON (autosave, เช็กเวลา): ตอบ 401 ให้หน้าสอบรู้ว่าเซสชันหลุด แทนการ redirect ไปหน้า HTML
            if ($request->expectsJson()) {
                return response()->json([
                    'error' => 'เซสชันการสอบหมดอายุ กรุณาเข้าสอบใหม่อีกครั้ง',
                    'status' => 'unauthenticated',
                ], 401);
            }

            return redirect()->route('exams.join', $exam);
        }

        return $next($request);
    }
}
