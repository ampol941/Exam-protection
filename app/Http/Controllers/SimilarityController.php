<?php

namespace App\Http\Controllers;

use App\Models\ExamSession;
use App\Services\AnswerSimilarityService;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * หน้าวิเคราะห์ความเหมือนของคำตอบ (หาคู่ที่อาจลอกกัน) สำหรับครูเจ้าของแบบทดสอบ
 */
class SimilarityController extends Controller
{
    public function index(ExamSession $exam, AnswerSimilarityService $similarity)
    {
        $exam->loadMissing('form');

        if (!$exam->form || $exam->form->owner_id != Auth::guard('web')->id()) {
            abort(403, 'Unauthorized');
        }

        return Inertia::render('exams/similarity', [
            'exam' => [
                'id' => $exam->id,
                'title' => $exam->title,
                'form_title' => $exam->form->title,
            ],
            'analysis' => $similarity->analyze($exam),
            'nearTimeSeconds' => AnswerSimilarityService::NEAR_TIME_SECONDS,
        ]);
    }
}
