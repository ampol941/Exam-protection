<?php

namespace App\Http\Controllers;

use App\Models\Form;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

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
            'end_date' => 'required|date',
        ]);

        $form->exams()->create([
            'teacher_id' => auth()->id(),
            'title' => $validated['title'],
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
        ]);
        return redirect()->back()->with('success', 'สร้างรอบสอบสำเร็จ');
    }
}
