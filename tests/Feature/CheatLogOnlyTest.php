<?php

use App\Models\Classroom;
use App\Models\ExamParticipant;
use App\Models\Form;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;

uses(RefreshDatabase::class);

/**
 * ตรวจพบการโกง: บันทึกให้ครูเห็นอย่างเดียว นักเรียนสอบต่อได้ (คำแนะนำจากอาจารย์ 2026-11-11)
 */
beforeEach(function () {
    $this->withoutVite();
    $this->teacher = User::factory()->create();
    $room = Classroom::create(['name' => 'ชอธ.', 'room' => '3/1']);
    $form = Form::create(['title' => 'สอบ', 'owner_id' => $this->teacher->id]);
    $q = $form->questions()->create(['question_type' => 'choice', 'question_text' => 'ข้อ 1', 'is_required' => true, 'point' => 1, 'order' => 1]);
    $this->correct = $q->choices()->create(['choice_text' => 'ถูก', 'is_correct' => true]);
    $q->choices()->create(['choice_text' => 'ผิด', 'is_correct' => false]);
    $form->classrooms()->sync([$room->id]);
    $this->exam = $form->defaultExamSession();
    $student = Student::create(['student_number' => '60000000001', 'first_name' => 'ก', 'last_name' => 'ข', 'classroom_id' => $room->id, 'password' => 'student-pass-1']);

    $this->actingAs($student, 'student_account')->get("/exams/{$this->exam->id}/join");
    $this->post("/exams/{$this->exam->id}/start");
    $this->participant = auth('student')->user()->refresh();
});

function logCheatEvent($test, string $type = 'tab_switch')
{
    return $test->postJson("/exams/{$test->exam->id}/cheat", ['type' => $type]);
}

test('a detected cheat is recorded but the student keeps taking the exam', function () {
    logCheatEvent($this)->assertOk()->assertJson(['recorded' => true, 'cheat_count' => 1]);

    expect($this->participant->fresh()->status)->toBe('started')
        ->and($this->participant->cheats()->count())->toBe(1);

    // ยังเห็นข้อสอบ และบันทึกคำตอบได้ตามปกติ
    $this->get("/exams/{$this->exam->id}")->assertInertia(fn ($p) => $p->has('questions', 1));
    $pq = $this->participant->questions()->first();
    $this->postJson("/exams/{$this->exam->id}/autosave", ['answers' => [$pq->id => $this->correct->id]])
        ->assertOk()->assertJson(['saved' => true, 'status' => 'started']);
});

test('the same kind of event within 10 seconds counts once, other kinds and later events count again', function () {
    logCheatEvent($this, 'tab_switch')->assertJson(['recorded' => true]);
    logCheatEvent($this, 'tab_switch')->assertJson(['recorded' => false]);
    logCheatEvent($this, 'window_blur')->assertJson(['recorded' => true]);

    Carbon::setTestNow(now()->addSeconds(11));
    logCheatEvent($this, 'tab_switch')->assertJson(['recorded' => true]);
    Carbon::setTestNow();

    expect($this->participant->cheats()->count())->toBe(3);
});

test('reports before starting or after finishing are ignored, and bad types are refused', function () {
    $this->participant->update(['status' => 'finished']);
    logCheatEvent($this)->assertJson(['recorded' => false]);
    logCheatEvent($this, 'screenshot')->assertUnprocessable();

    expect($this->participant->cheats()->count())->toBe(0);
});

test('the teacher can still ban a student who is taking the exam', function () {
    logCheatEvent($this);
    $this->actingAs($this->teacher, 'web')->post("/exams/{$this->exam->id}/cheat/ban/{$this->participant->id}")->assertRedirect();

    expect($this->participant->fresh()->status)->toBe('banned');
    $this->actingAs($this->teacher, 'web')->get("/exams/{$this->exam->id}/monitor")
        ->assertInertia(fn ($p) => $p->where('participants.data.0.cheat_count', 1));
});
