<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});
Broadcast::channel('online', function ($user) {
    return ['id' => $user->id, 'name' => $user->name];
});

Broadcast::channel('exam.{examId}', function ($user, $examId) {
    Logger('Broadcast auth check', [
        'user_id' => $user?->id,
        'exam_id' => $examId
    ]);
    return true; // หรือเช็คว่าเป็น teacher ก็ได้
});


Broadcast::channel('user.{id}', function ($user, $id) {
    return $user->id === (int) $id;
});

Broadcast::channel('exam.{examId}.user.{userId}', function ($user, $examId, $userId) {
    return $user->id === $userId;
});

Broadcast::channel('exam.{examId}.monitor', function ($user, $examId) {
    return [
        'id' => $user->id,
        'name' => $user->name,
        'role' => $user->role,
    ];
});
