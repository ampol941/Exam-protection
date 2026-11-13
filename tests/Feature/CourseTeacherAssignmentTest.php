<?php

use App\Filament\Resources\Courses\Pages\ManageCourses;
use App\Models\AcademicTerm;
use App\Models\Course;
use App\Models\Form;
use App\Models\Subject;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Livewire\Livewire;

uses(RefreshDatabase::class);

/**
 * ผู้ดูแลกำหนดว่ารายวิชาไหนครูคนไหนสอน ครูเห็นเฉพาะรายวิชาของตัวเอง
 */
beforeEach(function () {
    $this->withoutVite();
    $this->admin = User::factory()->create(['role' => 'admin']);
    $this->thai = User::factory()->create(['name' => 'ครูภาษาไทย', 'email' => 'thai@college.test']);
    $this->web = User::factory()->create(['name' => 'ครูเว็บ', 'email' => 'web@college.test']);
    $term = AcademicTerm::create(['year' => 2569, 'semester' => 2, 'is_current' => true]);
    $make = fn (string $code, string $name) => Course::create([
        'subject_id' => Subject::create(['code' => $code, 'name' => $name])->id,
        'academic_term_id' => $term->id, 'owner_id' => $this->thai->id, 'title' => $name, 'status' => 'published',
    ]);
    $this->thaiCourse = $make('20000-1103', 'ภาษาไทยธุรกิจ');
    $this->webCourse = $make('21910-2016', 'การสร้างเว็บไซต์สำหรับธุรกิจดิจิทัล');
    $this->oopCourse = $make('21910-2011', 'การเขียนโปรแกรมเชิงวัตถุเบื้องต้น');
});

function asAdmin($test)
{
    $test->actingAs($test->admin, 'web');
    Filament::setCurrentPanel(Filament::getPanel('admin'));
}

test('an admin assigns one course to another teacher, and each teacher sees only their own courses', function () {
    asAdmin($this);
    Livewire::test(ManageCourses::class)
        ->callTableAction('edit', $this->webCourse, ['owner_id' => $this->web->id, 'status' => 'published'])
        ->assertHasNoTableActionErrors();

    expect($this->webCourse->fresh()->owner_id)->toBe($this->web->id);

    $this->actingAs($this->web, 'web')->get('/courses')
        ->assertInertia(fn (AssertableInertia $p) => $p->has('courses', 1)->where('courses.0.title', 'การสร้างเว็บไซต์สำหรับธุรกิจดิจิทัล'));
    $this->actingAs($this->thai, 'web')->get('/courses')
        ->assertInertia(fn (AssertableInertia $p) => $p->has('courses', 2));
    $this->actingAs($this->thai, 'web')->get("/courses/{$this->webCourse->id}")->assertForbidden();
});

test('an admin moves several courses to a teacher at once', function () {
    asAdmin($this);
    Livewire::test(ManageCourses::class)
        ->callTableBulkAction('assignTeacher', [$this->webCourse, $this->oopCourse], ['owner_id' => $this->web->id])
        ->assertHasNoTableBulkActionErrors();

    expect(Course::where('owner_id', $this->web->id)->count())->toBe(2)
        ->and($this->thaiCourse->fresh()->owner_id)->toBe($this->thai->id);
});

test('exams inside a course move to the new teacher so they can monitor and grade them', function () {
    $form = Form::create(['title' => 'สอบเว็บ', 'owner_id' => $this->thai->id]);
    $exam = $form->defaultExamSession();
    $this->webCourse->items()->create(['course_section_id' => $this->webCourse->sections()->create(['title' => 'หน่วย 1'])->id, 'itemable_type' => 'exam', 'itemable_id' => $exam->id]);
    $otherForm = Form::create(['title' => 'ข้อสอบอื่นของครูไทย', 'owner_id' => $this->thai->id]);

    $this->webCourse->update(['owner_id' => $this->web->id]);

    expect($form->fresh()->owner_id)->toBe($this->web->id)
        ->and($exam->fresh()->teacher_id)->toBe($this->web->id)
        ->and($otherForm->fresh()->owner_id)->toBe($this->thai->id);
    $this->actingAs($this->web, 'web')->get("/exams/{$exam->id}/monitor")->assertOk();
    $this->actingAs($this->thai, 'web')->get("/exams/{$exam->id}/monitor")->assertForbidden();
});

test('teachers cannot open the course assignment page', function () {
    $this->actingAs($this->thai, 'web')->get('/admin/courses')->assertForbidden();
});
