<?php

namespace App\Http\Controllers;

use App\Models\Form;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;

class FormController extends Controller
{
    private function devLogin()
    {
        $user = User::find(1);
        Auth::login($user);
    }

    private function ensureUserIsOwner(Form $form) {
        if($form->owner_id != Auth::id()) abort(403, 'Unauthorized');
    }

    private function loadForm(Form $form)
    {
        return $form->load([
            'owner:id,name',
            'questions' => function ($q) {
                $q->select('id', 'form_id', 'question_text as text', 'description', 'is_required as required', 'point', 'order', 'question_type', 'question_answer')
                    ->orderBy('order')
                    ->with([
                        'choices:id,question_id,choice_text as text,is_correct'
                    ]);
            }
        ]);
    }

    public function show(Form $form)
    {
        $this->ensureUserIsOwner($form);
        return Inertia::render('forms/show', [
            'form' => $this->loadForm($form),
        ]);
    }

    public function create()
    {
        return Inertia::render('forms/create');
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string',
            'description' => 'nullable|string',
            'questions' => 'required|array|min:1|max:200',
            'questions.*.id' => 'nullable|string|exists:questions,id',
            'questions.*.type' => 'required|string|in:choice,answer',
            'questions.*.text' => 'required|string',
            'questions.*.description' => 'nullable|string',
            'questions.*.required' => 'required|boolean',
            'questions.*.point' => 'required|numeric|min:0.1',
            'questions.*.order' => 'required|integer|min:1',

            'questions.*.choices' => [
                'array',
                'max:6',
                function ($attribute, $value, $fail) use ($request) {
                    preg_match('/questions\.(\d+)\.choices/', $attribute, $matches);
                    $index = $matches[1];

                    $questionType = $request->input("questions.{$index}.question_type");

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
        ]);

        $validator->after(function ($validator) use ($request) {
            foreach ($request->questions as $i => $q) {
                $type = $q['type'] ?? 'choice';

                if ($type === 'choice') {
                    if (empty($q['choices']) || !is_array($q['choices'])) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            "คำถามแบบเลือกตอบต้องมีตัวเลือกอย่างน้อย 2 ตัวเลือก"
                        );
                        continue;
                    }

                    if (count($q['choices']) < 2) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            "คำถามแบบเลือกตอบต้องมีตัวเลือกอย่างน้อย 2 ตัวเลือก"
                        );
                        continue;
                    }

                    $correctCount = collect($q['choices'])
                        ->where('is_correct', true)
                        ->count();

                    if ($correctCount !== 1) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            "จำเป็นต้องเลือกตัวเลือกข้อที่ถูกต้อง 1 ข้อ"
                        );
                    }
                }
            }
        });

        $validated = $validator->validate();

        $form = Form::create([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'owner_id' => $request->user()->id,
        ]);

        foreach ($validated['questions'] as $q) {
       $type = $q['type'] ?? 'choice';

            $question = $form->questions()->create([
                'question_type'            => $type,
                'question_text'   => $q['text'],
                'description'     => $q['description'] ?? null,
                'is_required'     => $q['required'],
                'point'           => $q['point'],
                'order'           => $q['order'],
                'question_answer' => $type === 'answer' ? ($q['question_answer'] ?? null) : null,
            ]);

            if ($type === 'choice' && !empty($q['choices'])) {
                $question->choices()->createMany(
                    array_map(fn($c) => [
                        'choice_text' => $c['text'],
                        'is_correct'  => $c['is_correct'],
                    ], $q['choices'])
                );
            }
        }

        return redirect()->route('forms.index')->with('success', 'สร้างสำเร็จ');
    }

    public function index(Request $request)
    {

        $search = $request->search;
        $forms = Form::where('owner_id', $request->user()->id)->when($search, function ($q) use ($search) {
            $q->where('title', 'like', "%$search%");
        })->paginate(30);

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
            'questions' => 'required|array|min:1|max:200',
            'questions.*.id' => 'nullable|string|exists:questions,id',
            'questions.*.question_type' => 'required|string|in:choice,answer',
            'questions.*.text' => 'required|string',
            'questions.*.description' => 'nullable|string',
            'questions.*.required' => 'required|boolean',
            'questions.*.point' => 'required|numeric|min:0.1',
            'questions.*.order' => 'required|integer|min:1',

            'questions.*.choices' => [
                'array',
                'max:6',
                function ($attribute, $value, $fail) use ($request) {
                    preg_match('/questions\.(\d+)\.choices/', $attribute, $matches);
                    $index = $matches[1];

                    $questionType = $request->input("questions.{$index}.question_type");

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
        ]);

        $validator->after(function ($validator) use ($request) {
            foreach ($request->questions as $i => $q) {
             $type = $q['question_type'] ?? 'choice';

                if ($type === 'choice') {
                    if (empty($q['choices']) || !is_array($q['choices'])) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            "คำถามแบบเลือกตอบต้องมีตัวเลือกอย่างน้อย 2 ตัวเลือก"
                        );
                        continue;
                    }

                    if (count($q['choices']) < 2) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            "คำถามแบบเลือกตอบต้องมีตัวเลือกอย่างน้อย 2 ตัวเลือก"
                        );
                        continue;
                    }

                    $correctCount = collect($q['choices'])
                        ->where('is_correct', true)
                        ->count();

                    if ($correctCount !== 1) {
                        $validator->errors()->add(
                            "questions.$i.choices",
                            "จำเป็นต้องเลือกตัวเลือกข้อที่ถูกต้อง 1 ข้อ"
                        );
                    }
                }

            }
        });

        $validated = $validator->validate();

        $form->update([
            'title' => $validated['title'],
            'description' => $validated['description'],
        ]);

        $incomingQuestionIds = [];

        foreach ($validated['questions'] as $qData) {
            $type = $qData['question_type'] ?? 'choice';

            $question = $form->questions()->updateOrCreate(
                ['id' => $qData['id'] ?? null],
                [
                    'question_type'            => $type,
                    'question_text'   => $qData['text'],
                    'description'     => $qData['description'],
                    'point'           => $qData['point'],
                    'order'           => $qData['order'],
                    'is_required'     => $qData['required'],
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
                            'is_correct'  => $cData['is_correct'],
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
        $search = $request->search;

        $exams = $form->exams()
            ->select('id', 'form_id', 'teacher_id', 'title', 'start_date', 'end_date')
            ->withCount('participants')
            ->when($search, function ($q) use ($search) {
                $q->where('title', 'like', "%$search%");
            })
            ->orderBy('start_date', 'desc')
            ->paginate(5)
            ->withQueryString();

        return Inertia::render('forms/edit', [
            'formData' => $this->loadForm($form),
            'exams'    => $exams,
        ]);
    }



    public function destroy(Form $form){
        $this->ensureUserIsOwner($form);
        $form->delete();
        return redirect()->route('forms.index')->with('success', 'ลบสำเร็จ');
    }
}
