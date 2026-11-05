<?php

use App\Models\ExamSession;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});
Broadcast::channel('online', function ($user) {
    return ['id' => $user->id, 'name' => $user->name];
});

// ข้อมูลผู้เข้าสอบ: ให้ฟังได้เฉพาะอาจารย์เจ้าของแบบทดสอบ
Broadcast::channel('exam.{examId}', function ($user, $examId) {
    return ExamSession::find($examId)?->isOwnedBy($user) ?? false;
});


Broadcast::channel('user.{id}', function ($user, $id) {
    return $user->id === (int) $id;
});

Broadcast::channel('exam.{examId}.user.{userId}', function ($user, $examId, $userId) {
    return $user->id === $userId;
});

Broadcast::channel('exam.{examId}.monitor', function ($user, $examId) {
    if (! ExamSession::find($examId)?->isOwnedBy($user)) {
        return false;
    }

    return [
        'id' => $user->id,
        'name' => $user->name,
        'role' => $user->role,
    ];
});
