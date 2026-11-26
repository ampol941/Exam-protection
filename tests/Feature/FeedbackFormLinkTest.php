<?php

use App\Models\Classroom;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

/**
 * ลิงก์แบบสอบถามความพึงพอใจ ส่งให้ทุกหน้าผ่าน shared prop feedbackUrl
 */
beforeEach(function () {
    $this->withoutVite();
});

it('shares the survey link with teachers and students', function () {
    config(['services.feedback_form.url' => 'https://docs.google.com/forms/d/e/abc/viewform']);

    $this->actingAs(User::factory()->create(), 'web')
        ->get('/forms')
        ->assertInertia(fn (Assert $page) => $page->where('feedbackUrl', 'https://docs.google.com/forms/d/e/abc/viewform'));

    $room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $student = Student::create(['student_number' => '60000000001', 'first_name' => 'ก', 'last_name' => 'ข', 'classroom_id' => $room->id, 'password' => 'student-pass-1']);

    $this->actingAs($student, 'student_account')
        ->get('/student')
        ->assertInertia(fn (Assert $page) => $page->where('feedbackUrl', 'https://docs.google.com/forms/d/e/abc/viewform'));
});

it('hides the survey when the link is empty or not http(s)', function (?string $url) {
    config(['services.feedback_form.url' => $url]);

    $this->actingAs(User::factory()->create(), 'web')
        ->get('/forms')
        ->assertInertia(fn (Assert $page) => $page->where('feedbackUrl', null));
})->with([
    'empty' => [''],
    'null' => [null],
    'javascript' => ['javascript:alert(1)'],
]);
