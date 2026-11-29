<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use App\Models\Form;
use App\Services\ExamTimeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class FormController extends Controller
{
    private function ensureUserIsOwner(Form $form)
    {
        if ($form->owner_id != Auth::id()) {
            abort(403, 'Unauthorized');
        }
    }

    /**
     * สร้างหรือดึง ExamSession หลักของชุดข้อสอบนี้โดยอัตโนมัติ (ไม่ต้องสร้างรอบสอบเอง)
     */
    private function ensureDefaultExamSession(Form $form)
    {
        return $form->defaultExamSession();
    }

    /**
     * เกณฑ์ผ่านต้องไม่เกินคะแนนเต็มของแบบทดสอบ
     */
    private function validatePassScore($validator, Request $request): void
    {
        $pass = $request->input('pass_score');
        if ($pass === null || $pass === '' || !is_numeric($pass)) {
            return;
        }
        $total = collect($request->input('questions', []))->sum(fn ($q) => is_numeric($q['point'] ?? null) ? (float) $q['point'] : 0);
        if ($total > 0 && (float) $pass > $total) {
            $validator->errors()->add('pass_score', 'เกณฑ์ผ่านต้องไม่เกินคะแนนเต็ม ('.rtrim(rtrim(number_format($total, 2, '.', ''), '0'), '.').' คะแนน)');
        }
    }

    private function loadForm(Form $form)
    {
        return $form->load([
            'owner:id,name',
            'classrooms:id,name,room',
            'questions' => function ($q) {
                $q->select(
                    'id',
                    'form_id',
                    'question_text as text',
                    'description',
                    'image_url',
                    'is_required as required',
                    'point',
                    'order',
                    'question_type',
                    'question_answer'
                )
                    ->orderBy('order')
                    ->with([
                        'choices:id,question_id,choice_text as text,is_correct',
                    ]);
            },
        ]);
    }

    public function share(Form $form)
    {
        $this->ensureUserIsOwner($form);
        $exam = $this->ensureDefaultExamSession($form);

        return response()->json([
            'exam_id' => $exam->id,
            'join_url' => url("/exams/{$exam->id}/join"),
            'monitor_url' => url("/exams/{$exam->id}/monitor"),
        ]);
    }

    public function uploadImage(Request $request)
    {
        $request->validate([
            'image' => 'required|image|mimes:jpeg,jpg,png,gif,webp|max:5120',
        ], [
            'image.required' => 'กรุณาเลือกไฟล์รูปภาพ',
            'image.image' => 'ไฟล์ที่อัปโหลดต้องเป็นรูปภาพเท่านั้น',
            'image.mimes' => 'รองรับเฉพาะไฟล์นามสกุล jpg, jpeg, png, gif, webp',
            'image.max' => 'ขนาดไฟล์รูปภาพต้องไม่เกิน 5MB',
        ]);

        $file = $request->file('image');
        $uploadDir = public_path('uploads/questions');

        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }

        // ใช้นามสกุลจากเนื้อหาไฟล์จริง ห้ามเชื่อชื่อที่ผู้ส่งตั้ง (เช่น รูปชื่อ .html จะกลายเป็น XSS ในโดเมนนี้)
        $filename = Str::uuid()->toString() . '.' . $file->extension();
        $file->move($uploadDir, $filename);

        return response()->json([
            'url' => '/uploads/questions/' . $filename,
        ]);
    }

    public function show(Form $form)
    {
        $this->ensureUserIsOwner($form);

        return Inertia::render('forms/show', [
            'form' => $this->loadForm($form),
        ]);
    }

    public function create(Request $request)
    {
        // สร้างจากหน้ารายวิชา (?course=) แบบทดสอบจะเข้ารายวิชานั้นให้หลังบันทึก
        $course = $request->filled('course')
            ? \App\Models\Course::with('subject')->where('owner_id', $request->user()->id)->find($request->integer('course'))
            : null;

        return Inertia::render('forms/create', [
            'classrooms' => Classroom::options(),
            'courses' => self::courseOptions($request->user()),
            'course' => $course ? ['id' => $course->id, 'title' => $course->title, 'subject_code' => $course->subject->code] : null,
        ]);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string',
            'description' => 'nullable|string',
            'shuffle_questions' => 'sometimes|boolean',
            'shuffle_choices' => 'sometimes|boolean',
            'time_limit_minutes' => 'sometimes|required|integer|min:1|max:600',
            'show_score_immediately' => 'sometimes|boolean',
            'allow_answer_review' => 'sometimes|boolean',
            'allow_exam_review' => 'sometimes|boolean',
            'pass_score' => 'nullable|numeric|min:0.5|max:100000',
            'max_retakes' => 'nullable|integer|min:1|max:5',
            'classroom_ids' => 'sometimes|array',
            'classroom_ids.*' => 'integer|exists:classrooms,id',
            'course_id' => 'nullable|integer',
            'questions' => 'required|array|min:1|max:200',
            'questions.*.id' => 'nullable|string|exists:questions,id',
            'questions.*.type' => 'nullable|string|in:choice,answer',
            'questions.*.question_type' => 'nullable|string|in:choice,answer',
            'questions.*.text' => 'required|string',
            'questions.*.description' => 'nullable|string',
            'questions.*.image_url' => 'nullable|string|max:2048',
            'questions.*.required' => 'required|boolean',
            'questions.*.point' => 'required|numeric|min:0.1',
            'questions.*.order' => 'required|integer|min:1',

            'questions.*.choices' => [
                'array',
                'max:10',
                function ($attribute, $value, $fail) use ($request) {
                    preg_match('/questions\.(\d+)\.choices/', $attribute, $matches);
                    $index = $matches[1];

                    $questionType = $request->input("questions.{$index}.type")
                        ?? $request->input("questions.{$index}.question_type")
                        ?? 'choice';

                    if ($questionType === 'choice') {
                        if (empty($value) || count($value) < 2) {
                            $fail('ตัวเลือก ต้องมีอย่างน้อย 2 รายการ');
                        }
                    }
                },
            ],
            'questions.*.choices.*.id' => 'nullable|string|exists:question_choices,id',
            'questions.*.choices.*.text' => 'required_with:questions.*.choices|string',
            'questions.*.choices.*.is_correct' => 'required_with:questions.*.choices|boolean',

            'questions.*.question_answer' => 'nullable|string',
        ], [
            'time_limit_minutes.required' => 'กรุณาระบุเวลาสอบ',
            'time_limit_minutes.integer' => 'เวลาสอบต้องเป็นจำนวนเต็ม (นาที)',
            'time_limit_minutes.min' => 'เวลาสอบต้องอย่างน้อย 1 นาที',
            'time_limit_minutes.max' => 'เวลาสอบต้องไม่เกิน 600 นาที',
            'pass_score.numeric' => 'เกณฑ์ผ่านต้องเป็นตัวเลข',
            'pass_score.min' => 'เกณฑ์ผ่านต้องมากกว่า 0',
            'max_retakes.min' => 'สอบแก้ได้อย่างน้อย 1 ครั้ง',
            'max_retakes.max' => 'สอบแก้ได้ไม่เกิน 5 ครั้ง',
        ]);

        $validator->after(function ($validator) use ($request) {
            $this->validatePassScore($validator, $request);
            foreach ($request->questions ?? [] as $i => $q) {
                $type = $q['type'] ?? $q['question_type'] ?? 'choice';

                if ($type === 'choice') {
                    if (empty($q['choices']) || !is_array($q['choices']) || count($q['choices']) < 2) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            'คำถามแบบเลือกตอบต้องมีตัวเลือกอย่างน้อย 2 ตัวเลือก'
                        );
                        continue;
                    }

                    $correctCount = collect($q['choices'])
                        ->where('is_correct', true)
                        ->count();

                    if ($correctCount !== 1) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            'จำเป็นต้องเลือกตัวเลือกข้อที่ถูกต้อง 1 ข้อ'
                        );
                    }
                }
            }
        });

        $validated = $validator->validate();

        $course = self::ownedCourse($request, $validated['course_id'] ?? null);

        $form = Form::create([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'shuffle_questions' => $validated['shuffle_questions'] ?? true,
            'shuffle_choices' => $validated['shuffle_choices'] ?? true,
            'time_limit_minutes' => $validated['time_limit_minutes'] ?? 60,
            'show_score_immediately' => $validated['show_score_immediately'] ?? true,
            'allow_answer_review' => $validated['allow_answer_review'] ?? false,
            'allow_exam_review' => $validated['allow_exam_review'] ?? true,
            'pass_score' => $validated['pass_score'] ?? null,
            'max_retakes' => $validated['max_retakes'] ?? 1,
            'owner_id' => $request->user()->id,
        ]);

        $form->classrooms()->sync($validated['classroom_ids'] ?? []);

        foreach ($validated['questions'] as $q) {
            $type = $q['type'] ?? $q['question_type'] ?? 'choice';
            $point = isset($q['point']) && (float) $q['point'] > 0 ? (float) $q['point'] : 1;

            $question = $form->questions()->create([
                'question_type' => $type,
                'question_text' => $q['text'],
                'description' => $q['description'] ?? null,
                'image_url' => !empty($q['image_url']) ? $q['image_url'] : null,
                'is_required' => $q['required'],
                'point' => $point,
                'order' => $q['order'],
                'question_answer' => $type === 'answer' ? ($q['question_answer'] ?? null) : null,
            ]);

            if ($type === 'choice' && !empty($q['choices'])) {
                $question->choices()->createMany(
                    array_map(fn ($c) => [
                        'choice_text' => $c['text'],
                        'is_correct' => (bool) $c['is_correct'],
                    ], $q['choices'])
                );
            }
        }

        // เตรียมลิงก์สอบให้พร้อมใช้งานทันทีเมื่อสร้างชุดข้อสอบเสร็จ
        $this->ensureDefaultExamSession($form);

        if ($course) {
            self::syncCourse($form, $course);

            return redirect()->route('courses.show', $course)->with('success', 'สร้างแบบทดสอบและเพิ่มเข้ารายวิชาแล้ว');
        }

        return redirect()->route('forms.index')->with('success', 'สร้างแบบทดสอบและเตรียมลิงก์สอบสำเร็จ');
    }

    public function index(Request $request)
    {
        $search = $request->search;
        $forms = Form::where('owner_id', $request->user()->id)
            ->when($search, function ($q) use ($search) {
                $q->where('title', 'like', "%$search%");
            })
            ->orderBy('created_at', 'desc')
            ->paginate(30)
            ->through(function (Form $form) {
                $exam = $this->ensureDefaultExamSession($form);

                return [
                    'id' => $form->id,
                    'title' => $form->title,
                    'description' => $form->description,
                    'owner_id' => $form->owner_id,
                    'created_at' => $form->created_at,
                    'updated_at' => $form->updated_at,
                    'exam_id' => $exam->id,
                    'participants_count' => $exam->participants()->count(),
                    'audience' => $exam->audience(),
                ];
            });

        return Inertia::render('forms/list', [
            'forms' => $forms,
        ]);
    }

    public function update(Request $request, Form $form)
    {
        $this->ensureUserIsOwner($form);

        $validator = Validator::make($request->all(), [
            'title' => 'required|string',
            'description' => 'nullable|string',
            'shuffle_questions' => 'sometimes|boolean',
            'shuffle_choices' => 'sometimes|boolean',
            'time_limit_minutes' => 'sometimes|required|integer|min:1|max:600',
            'show_score_immediately' => 'sometimes|boolean',
            'allow_answer_review' => 'sometimes|boolean',
            'allow_exam_review' => 'sometimes|boolean',
            'pass_score' => 'nullable|numeric|min:0.5|max:100000',
            'max_retakes' => 'nullable|integer|min:1|max:5',
            'classroom_ids' => 'sometimes|array',
            'classroom_ids.*' => 'integer|exists:classrooms,id',
            'course_id' => 'nullable|integer',
            'questions' => 'required|array|min:1|max:200',
            'questions.*.id' => 'nullable|string|exists:questions,id',
            'questions.*.question_type' => 'nullable|string|in:choice,answer',
            'questions.*.type' => 'nullable|string|in:choice,answer',
            'questions.*.text' => 'required|string',
            'questions.*.description' => 'nullable|string',
            'questions.*.image_url' => 'nullable|string|max:2048',
            'questions.*.required' => 'required|boolean',
            'questions.*.point' => 'required|numeric|min:0.1',
            'questions.*.order' => 'required|integer|min:1',

            'questions.*.choices' => [
                'array',
                'max:10',
                function ($attribute, $value, $fail) use ($request) {
                    preg_match('/questions\.(\d+)\.choices/', $attribute, $matches);
                    $index = $matches[1];

                    $questionType = $request->input("questions.{$index}.question_type")
                        ?? $request->input("questions.{$index}.type")
                        ?? 'choice';

                    if ($questionType === 'choice') {
                        if (empty($value) || count($value) < 2) {
                            $fail('ตัวเลือก ต้องมีอย่างน้อย 2 รายการ');
                        }
                    }
                },
            ],
            'questions.*.choices.*.id' => 'nullable|string|exists:question_choices,id',
            'questions.*.choices.*.text' => 'required_with:questions.*.choices|string',
            'questions.*.choices.*.is_correct' => 'required_with:questions.*.choices|boolean',

            'questions.*.question_answer' => 'nullable|string',
        ], [
            'time_limit_minutes.required' => 'กรุณาระบุเวลาสอบ',
            'time_limit_minutes.integer' => 'เวลาสอบต้องเป็นจำนวนเต็ม (นาที)',
            'time_limit_minutes.min' => 'เวลาสอบต้องอย่างน้อย 1 นาที',
            'time_limit_minutes.max' => 'เวลาสอบต้องไม่เกิน 600 นาที',
            'pass_score.numeric' => 'เกณฑ์ผ่านต้องเป็นตัวเลข',
            'pass_score.min' => 'เกณฑ์ผ่านต้องมากกว่า 0',
            'max_retakes.min' => 'สอบแก้ได้อย่างน้อย 1 ครั้ง',
            'max_retakes.max' => 'สอบแก้ได้ไม่เกิน 5 ครั้ง',
        ]);

        $validator->after(function ($validator) use ($request) {
            $this->validatePassScore($validator, $request);
            foreach ($request->questions ?? [] as $i => $q) {
                $type = $q['question_type'] ?? $q['type'] ?? 'choice';

                if ($type === 'choice') {
                    if (empty($q['choices']) || !is_array($q['choices']) || count($q['choices']) < 2) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            'คำถามแบบเลือกตอบต้องมีตัวเลือกอย่างน้อย 2 ตัวเลือก'
                        );
                        continue;
                    }

                    $correctCount = collect($q['choices'])
                        ->where('is_correct', true)
                        ->count();

                    if ($correctCount !== 1) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            'จำเป็นต้องเลือกตัวเลือกข้อที่ถูกต้อง 1 ข้อ'
                        );
                    }
                }
            }
        });

        $validated = $validator->validate();

        if (isset($validated['time_limit_minutes'])) {
            $timer = app(ExamTimeService::class);
            $cutShort = $timer->studentsCutShortBy($this->ensureDefaultExamSession($form), (int) $validated['time_limit_minutes']);
            if ($cutShort > 0) {
                throw ValidationException::withMessages(['time_limit_minutes' => $timer->cutShortMessage($cutShort)]);
            }
        }

        $form->update([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'shuffle_questions' => $validated['shuffle_questions'] ?? $form->shuffle_questions,
            'shuffle_choices' => $validated['shuffle_choices'] ?? $form->shuffle_choices,
            'time_limit_minutes' => $validated['time_limit_minutes'] ?? $form->time_limit_minutes,
            'show_score_immediately' => $validated['show_score_immediately'] ?? $form->show_score_immediately,
            'allow_answer_review' => $validated['allow_answer_review'] ?? $form->allow_answer_review,
            'allow_exam_review' => $validated['allow_exam_review'] ?? $form->allow_exam_review,
            'pass_score' => array_key_exists('pass_score', $validated) ? $validated['pass_score'] : $form->pass_score,
            'max_retakes' => $validated['max_retakes'] ?? $form->max_retakes,
        ]);

        if (array_key_exists('course_id', $validated)) {
            self::syncCourse($form, self::ownedCourse($request, $validated['course_id']));
        }
        if (array_key_exists('classroom_ids', $validated)) {
            $form->classrooms()->sync($validated['classroom_ids']);
        }

        // อัปเดตชื่อใน ExamSession หลักให้ตรงกับชื่อฟอร์มด้วย
        $exam = $this->ensureDefaultExamSession($form);
        $exam->update(['title' => $validated['title']]);

        $incomingQuestionIds = [];

        foreach ($validated['questions'] as $qData) {
            $type = $qData['question_type'] ?? $qData['type'] ?? 'choice';
            $point = isset($qData['point']) && (float) $qData['point'] > 0 ? (float) $qData['point'] : 1;

            $question = $form->questions()->updateOrCreate(
                ['id' => $qData['id'] ?? null],
                [
                    'question_type' => $type,
                    'question_text' => $qData['text'],
                    'description' => $qData['description'] ?? null,
                    'image_url' => !empty($qData['image_url']) ? $qData['image_url'] : null,
                    'point' => $point,
                    'order' => $qData['order'],
                    'is_required' => $qData['required'],
                    'question_answer' => $type === 'answer' ? ($qData['question_answer'] ?? null) : null,
                ]
            );

            $incomingQuestionIds[] = $question->id;

            if ($type === 'choice' && !empty($qData['choices'])) {
                $choiceIds = [];

                foreach ($qData['choices'] as $cData) {
                    $choice = $question->choices()->updateOrCreate(
                        ['id' => $cData['id'] ?? null],
                        [
                            'choice_text' => $cData['text'],
                            'is_correct' => (bool) $cData['is_correct'],
                        ]
                    );

                    $choiceIds[] = $choice->id;
                }

                $question->choices()->whereNotIn('id', $choiceIds)->delete();
            } else {
                $question->choices()->delete();
            }
        }

        $form->questions()->whereNotIn('id', $incomingQuestionIds)->delete();

        return back()->with('success', 'อัพเดตสำเร็จ');
    }

    public function edit(Form $form, Request $request)
    {
        $this->ensureUserIsOwner($form);
        $exam = $this->ensureDefaultExamSession($form);

        return Inertia::render('forms/edit', [
            'formData' => $this->loadForm($form)->setAttribute('course_id', \App\Models\CourseItem::courseIdForExam($exam->id)),
            'classrooms' => Classroom::options(),
            'courses' => self::courseOptions($request->user()),
            'exam' => [
                'id' => $exam->id,
                'title' => $exam->title,
                'participants_count' => $exam->participants()->count(),
            ],
            // ใครเข้าสอบได้ ใช้ล็อกปุ่มแชร์ลิงก์จนกว่าจะเลือกชั้นเรียนหรือเพิ่มเข้ารายวิชา
            'audience' => $exam->audience(),
        ]);
    }

    public function destroy(Form $form)
    {
        $this->ensureUserIsOwner($form);
        $form->delete();

        return redirect()->route('forms.index')->with('success', 'ลบสำเร็จ');
    }

    /**
     * รายวิชาที่ครูคนนี้สอน สำหรับช่อง "รายวิชา" ในหน้าสร้าง/แก้ไขแบบทดสอบ (ภาคล่าสุดก่อน)
     *
     * @return list<array{id: int, label: string, archived: bool}>
     */
    public static function courseOptions(?\App\Models\User $user): array
    {
        if (! $user) {
            return [];
        }

        return \App\Models\Course::query()
            ->where('courses.owner_id', $user->id)
            ->with(['subject:id,code', 'term', 'classrooms:id,name,room'])
            ->join('academic_terms', 'academic_terms.id', '=', 'courses.academic_term_id')
            ->orderByDesc('academic_terms.year')->orderByDesc('academic_terms.semester')->orderBy('courses.title')
            ->select('courses.*')
            ->get()
            ->map(fn (\App\Models\Course $c) => [
                'id' => $c->id,
                'label' => trim("{$c->subject?->code} {$c->title}"),
                'detail' => trim('ภาค '.$c->term?->label.($c->classrooms->isNotEmpty() ? ' • '.$c->classrooms->pluck('label')->join(', ') : '')),
                'archived' => $c->status === 'archived',
            ])
            ->values()
            ->all();
    }

    /**
     * รายวิชาที่เลือก ต้องเป็นของครูที่ล็อกอินอยู่ (null = ไม่อยู่ในรายวิชา)
     */
    private static function ownedCourse(Request $request, mixed $courseId): ?\App\Models\Course
    {
        if (empty($courseId)) {
            return null;
        }
        $course = \App\Models\Course::where('owner_id', $request->user()->id)->find($courseId);
        abort_unless($course, 403, 'เพิ่มข้อสอบได้เฉพาะรายวิชาที่คุณสอน');

        return $course;
    }

    /**
     * ย้ายข้อสอบของแบบทดสอบไปอยู่รายวิชาที่เลือก หรือเอาออกจากรายวิชา (null)
     * ข้อสอบหนึ่งชุดอยู่ได้รายวิชาเดียว ถ้าย้ายวิชา รายการเดิมจะถูกลบ
     */
    private static function syncCourse(Form $form, ?\App\Models\Course $course): void
    {
        $exam = $form->defaultExamSession();
        $current = \App\Models\CourseItem::where('itemable_type', \App\Models\CourseItem::EXAM)->where('itemable_id', $exam->id)->first();

        if ($current && $course && (int) $current->course_id === (int) $course->id) {
            return;
        }
        $current?->delete();
        if ($course) {
            CourseExamController::attachForm($course, $form);
        }
    }
}
