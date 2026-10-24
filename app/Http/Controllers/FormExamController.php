<?php

namespace App\Http\Controllers;

use App\Models\Form;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Carbon\Carbon;
class FormExamController extends Controller
{
    private function ensureUserIsOwner(Form $form) {
        if($form->owner_id != Auth::id()) abort(403, 'Unauthorized');
    }

public function store(Form $form, Request $request) {
    $this->ensureUserIsOwner($form);
    $validated = $request->validate([
        'title' => 'required|string|max:255',
        'start_date' => 'required|date',
        'end_date' => 'required|date|after:start_date',
    ], [
        'end_date.after' => 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น',
    ]);

    $form->exams()->create([
        'teacher_id' => auth()->id(),
        'title' => $validated['title'],
        'start_date' => Carbon::parse($validated['start_date'])->startOfMinute(),
        'end_date' => Carbon::parse($validated['end_date'])->endOfMinute(),
    ]);
    return redirect()->back()->with('success', 'สร้างรอบสอบสำเร็จ');
}

public function update(Form $form, Request $request, $examId) {
    $this->ensureUserIsOwner($form);
    
    $validated = $request->validate([
        'title' => 'required|string|max:255',
        'start_date' => 'required|date',
        'end_date' => 'required|date|after:start_date',
    ], [
        'end_date.after' => 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น',
    ]);

    $exam = $form->exams()->findOrFail($examId);
    
    $exam->update([
        'title' => $validated['title'],
        'start_date' => Carbon::parse($validated['start_date'])->startOfMinute(),
        'end_date' => Carbon::parse($validated['end_date'])->endOfMinute(),
    ]);

    return redirect()->back()->with('success', 'แก้ไขรอบสอบสำเร็จ');
}
}
