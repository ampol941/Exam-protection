<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use Illuminate\Http\Request;

/**
 * ครูเพิ่มชั้นเรียนได้จากหน้าสร้าง/แก้ไขแบบทดสอบ ชั้นเรียนใช้ร่วมกันทุกครู
 */
class ClassroomController extends Controller
{
    public function store(Request $request)
    {
        $request->merge([
            'name' => Classroom::normalizeName((string) $request->input('name')),
            'room' => Classroom::normalizeName((string) $request->input('room')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'room' => ['nullable', 'string', 'max:20'],
        ], [
            'name.required' => 'กรุณาระบุชื่อชั้นเรียน',
            'room.max' => 'ห้องยาวได้ไม่เกิน 20 ตัวอักษร',
        ]);

        $classroom = Classroom::firstOrCreate([
            'name' => $validated['name'],
            'room' => (string) ($validated['room'] ?? ''),
        ]);

        return response()->json($classroom->only('id', 'name', 'room', 'label'), $classroom->wasRecentlyCreated ? 201 : 200);
    }
}
